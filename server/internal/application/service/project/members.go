package project

import (
	"context"
	"time"

	"task-trail/internal/application/dto"
	"task-trail/internal/application/transaction"
	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/factory"
	"task-trail/internal/domain/repository"
	"task-trail/internal/domain/service"
)

// ListMembersService returns the project members: any member can see them.
type ListMembersService struct {
	members repository.ProjectMemberRepository
}

func (s *ListMembersService) Execute(ctx context.Context, userID, projectID string) ([]*repository.MemberView, error) {
	member, err := s.members.Get(ctx, entity.ProjectID(projectID), entity.UserID(userID))
	if err != nil {
		return nil, err
	}
	return s.members.List(ctx, member.ProjectID)
}

// AddMembersService invites emails to a project: the owner or an administrator (ADR-0016).
type AddMembersService struct {
	txManager    transaction.TxManager
	access       *access
	inviter      *inviter
	boardChanges service.BoardChangePublisher
}

func (s *AddMembersService) Execute(ctx context.Context, userID, projectID string, emails []string) ([]dto.InvitationResult, error) {
	by, err := s.access.currentUser(ctx, userID)
	if err != nil {
		return nil, err
	}
	env, err := s.inviter.env(ctx)
	if err != nil {
		return nil, err
	}
	var invitations []*invitation
	f := func(ctx context.Context) error {
		project, member, err := s.access.lock(ctx, projectID, userID)
		if err != nil {
			return err
		}
		if err := project.RequireActive(); err != nil {
			return err
		}
		if err := member.RequireManager(); err != nil {
			return err
		}
		invitations, err = s.inviter.invite(ctx, env, project, by, emails)
		return err
	}
	if err := s.txManager.DoWithTx(ctx, f); err != nil {
		return nil, err
	}
	for _, invitation := range invitations {
		if invitation.result.Outcome == dto.InvitationAdded {
			s.boardChanges.ProjectsChanged(ctx, entity.ProjectID(projectID))
			break
		}
	}
	s.inviter.send(ctx, env, invitations)
	return results(invitations), nil
}

// ChangeRoleService: the owner sets a member's role to administrator or member.
type ChangeRoleService struct {
	txManager transaction.TxManager
	clock     service.Clock
	access    *access
	members   repository.ProjectMemberRepository
	users     repository.UserRepository
}

func (s *ChangeRoleService) Execute(ctx context.Context, userID, projectID, targetID string, role entity.ProjectRole) (*repository.MemberView, error) {
	var view *repository.MemberView
	f := func(ctx context.Context) error {
		project, member, err := s.access.lock(ctx, projectID, userID)
		if err != nil {
			return err
		}
		if err := project.RequireActive(); err != nil {
			return err
		}
		// Not the owner: 403, even if there is no such member
		if err := member.RequireOwner(); err != nil {
			return err
		}
		target, err := s.members.Get(ctx, project.ID, entity.UserID(targetID))
		if err != nil {
			return err
		}
		if err := member.ChangeRoleOf(target, role, s.clock.Now()); err != nil {
			return err
		}
		if err := s.members.UpdateRole(ctx, target); err != nil {
			return err
		}
		user, err := s.users.GetByID(ctx, target.UserID)
		if err != nil {
			return err
		}
		view = &repository.MemberView{User: user, Member: target}
		return nil
	}
	if err := s.txManager.DoWithTx(ctx, f); err != nil {
		return nil, err
	}
	return view, nil
}

// RemoveMemberService removes a member; their tasks in the project are left without an assignee.
type RemoveMemberService struct {
	txManager    transaction.TxManager
	clock        service.Clock
	access       *access
	members      repository.ProjectMemberRepository
	leaver       *leaver
	boardChanges service.BoardChangePublisher
}

func (s *RemoveMemberService) Execute(ctx context.Context, userID, projectID, targetID string) error {
	if err := s.txManager.DoWithTx(ctx, func(ctx context.Context) error {
		project, member, err := s.access.lock(ctx, projectID, userID)
		if err != nil {
			return err
		}
		if err := project.RequireActive(); err != nil {
			return err
		}
		// A member gets 403, even if there is nobody to remove
		if err := member.RequireManager(); err != nil {
			return err
		}
		target, err := s.members.Get(ctx, project.ID, entity.UserID(targetID))
		if err != nil {
			return err
		}
		if err := member.CheckRemove(target); err != nil {
			return err
		}
		return s.leaver.leave(ctx, target, member.UserID, s.clock.Now())
	}); err != nil {
		return err
	}
	s.boardChanges.ProjectsChanged(ctx, entity.ProjectID(projectID))
	return nil
}

// LeaveService leaves a project: an administrator or a member, an archived project too (ADR-0027).
// The leaver's tasks in the project are left without an assignee.
type LeaveService struct {
	txManager    transaction.TxManager
	clock        service.Clock
	access       *access
	members      repository.ProjectMemberRepository
	leaver       *leaver
	boardChanges service.BoardChangePublisher
}

func (s *LeaveService) Execute(ctx context.Context, userID, projectID string) error {
	if err := s.txManager.DoWithTx(ctx, func(ctx context.Context) error {
		_, member, err := s.access.lock(ctx, projectID, userID)
		if err != nil {
			return err
		}
		if err := member.CheckLeave(); err != nil {
			return err
		}
		return s.leaver.leave(ctx, member, member.UserID, s.clock.Now())
	}); err != nil {
		return err
	}
	s.boardChanges.ProjectsChanged(ctx, entity.ProjectID(projectID))
	return nil
}

// leaver removes members from a project.
type leaver struct {
	members  repository.ProjectMemberRepository
	tasks    repository.TaskRepository
	events   repository.TaskEventRepository
	newEvent *factory.TaskEventFactory
}

// leave removes the membership and unassigns the person from the project's tasks, archived ones
// included; each such task gets an assignee_changed event by actor (ADR-0028).
func (l *leaver) leave(ctx context.Context, m *entity.ProjectMember, actor entity.UserID, now time.Time) error {
	if err := l.members.Remove(ctx, m.ProjectID, m.UserID); err != nil {
		return err
	}
	ids, err := l.tasks.UnassignInProject(ctx, m.ProjectID, m.UserID, now)
	if err != nil {
		return err
	}
	for _, id := range ids {
		from := m.UserID
		if err := l.events.Create(ctx, l.newEvent.AssigneeChanged(id, actor, &from, nil, now)); err != nil {
			return err
		}
	}
	return nil
}
