package project_test

import (
	"context"
	"errors"
	"testing"

	"task-trail/internal/application/dto"
	"task-trail/internal/application/service/project"
	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/repository"
	"task-trail/internal/domain/service"
	"task-trail/test/mocks"
	"task-trail/test/txtest"

	"go.uber.org/mock/gomock"
)

func expectProjectLock(d *deps, role entity.ProjectRole) {
	d.projects.EXPECT().GetForUpdate(txtest.InTx, projectID).
		Return(&entity.Project{ID: projectID, Name: "Дизайн-система"}, nil)
	d.members.EXPECT().Get(txtest.InTx, projectID, ownerID).
		Return(&entity.ProjectMember{ProjectID: projectID, UserID: ownerID, Role: role}, nil)
}

func expectProjectChangeAfterCommit(t *testing.T, committed *bool) func(*mocks.MockBoardChangePublisher) {
	t.Helper()
	return func(changes *mocks.MockBoardChangePublisher) {
		changes.EXPECT().ProjectsChanged(txtest.OutsideTx, projectID).Do(func(context.Context, ...entity.ProjectID) {
			if !*committed {
				t.Error("project change published before the transaction committed")
			}
		})
	}
}

func TestProjectMutationsPublishAfterCommit(t *testing.T) {
	name := "Новое имя"
	for title, c := range map[string]struct {
		expect func(*deps)
		run    func(*project.ProjectModule) error
	}{
		"update": {
			expect: func(d *deps) {
				expectProjectLock(d, entity.RoleAdmin)
				d.projects.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
				d.projects.EXPECT().GetView(txtest.InTx, projectID, ownerID).Return(&repository.ProjectView{}, nil)
			},
			run: func(m *project.ProjectModule) error {
				_, err := m.Update.Execute(context.Background(), string(ownerID), string(projectID), dto.ProjectChanges{Name: &name})
				return err
			},
		},
		"archive": {
			expect: func(d *deps) {
				expectProjectLock(d, entity.RoleOwner)
				d.projects.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
				d.projects.EXPECT().GetView(txtest.InTx, projectID, ownerID).Return(&repository.ProjectView{}, nil)
			},
			run: func(m *project.ProjectModule) error {
				_, err := m.SetArchived.Execute(context.Background(), string(ownerID), string(projectID), true)
				return err
			},
		},
		"delete": {
			expect: func(d *deps) {
				expectProjectLock(d, entity.RoleOwner)
				d.projects.EXPECT().SoftDelete(txtest.InTx, projectID, now).Return(nil)
			},
			run: func(m *project.ProjectModule) error {
				return m.Delete.Execute(context.Background(), string(ownerID), string(projectID))
			},
		},
	} {
		t.Run(title, func(t *testing.T) {
			committed := false
			module, d := newModuleWithChanges(t, expectProjectChangeAfterCommit(t, &committed))
			txtest.ExpectCommit(d.tx, &committed)
			c.expect(d)
			if err := c.run(module); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestProjectRollbackPublishesNothing(t *testing.T) {
	module, d := newModuleWithChanges(t, func(*mocks.MockBoardChangePublisher) {})
	failure := errors.New("commit failed")
	txtest.ExpectRollback(d.tx, failure)
	expectProjectLock(d, entity.RoleOwner)
	d.projects.EXPECT().SoftDelete(txtest.InTx, projectID, now).Return(nil)

	if err := module.Delete.Execute(context.Background(), string(ownerID), string(projectID)); !errors.Is(err, failure) {
		t.Fatalf("error %v", err)
	}
}

func TestProjectMembershipPublishesAfterCommit(t *testing.T) {
	t.Run("remove", func(t *testing.T) {
		committed := false
		module, d := newModuleWithChanges(t, expectProjectChangeAfterCommit(t, &committed))
		txtest.ExpectCommit(d.tx, &committed)
		expectProjectLock(d, entity.RoleOwner)
		target := &entity.ProjectMember{ProjectID: projectID, UserID: annaID, Role: entity.RoleMember}
		d.members.EXPECT().Get(txtest.InTx, projectID, annaID).Return(target, nil)
		d.members.EXPECT().Remove(txtest.InTx, projectID, annaID).Return(nil)
		d.tasks.EXPECT().UnassignInProject(txtest.InTx, projectID, annaID, now).Return(nil, nil)

		if err := module.RemoveMember.Execute(context.Background(), string(ownerID), string(projectID), string(annaID)); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("leave", func(t *testing.T) {
		committed := false
		module, d := newModuleWithChanges(t, expectProjectChangeAfterCommit(t, &committed))
		txtest.ExpectCommit(d.tx, &committed)
		expectProjectLock(d, entity.RoleMember)
		d.members.EXPECT().Remove(txtest.InTx, projectID, ownerID).Return(nil)
		d.tasks.EXPECT().UnassignInProject(txtest.InTx, projectID, ownerID, now).Return(nil, nil)

		if err := module.Leave.Execute(context.Background(), string(ownerID), string(projectID)); err != nil {
			t.Fatal(err)
		}
	})
}

func TestAddedMembersPublishOnceBeforeMail(t *testing.T) {
	committed, published := false, false
	module, d := newModuleWithChanges(t, func(changes *mocks.MockBoardChangePublisher) {
		changes.EXPECT().ProjectsChanged(txtest.OutsideTx, projectID).Do(func(context.Context, ...entity.ProjectID) {
			if !committed {
				t.Error("member addition published before the transaction committed")
			}
			published = true
		})
	})
	mail := &entity.MailSettings{Host: "smtp.example.com", Port: 587}
	d.expectEnv(mail)
	txtest.ExpectCommit(d.tx, &committed)
	expectProjectLock(d, entity.RoleOwner)
	otherUserID := entity.UserID("7e6d5c4b-3a29-4817-a6f5-e4d3c2b1a098")
	for email, id := range map[entity.Email]entity.UserID{"anna@example.com": annaID, "ivan@example.com": otherUserID} {
		d.users.EXPECT().GetByEmail(txtest.InTx, email).Return(&entity.UserAccount{ID: id, Email: email}, nil)
		d.members.EXPECT().Get(txtest.InTx, projectID, id).Return(nil, notFound())
	}
	d.members.EXPECT().Add(txtest.InTx, gomock.Any()).Times(2).Return(nil)
	d.mailer.EXPECT().Send(txtest.OutsideTx, mail, gomock.Any()).Times(2).DoAndReturn(
		func(context.Context, *entity.MailSettings, service.Letter) error {
			if !published {
				t.Error("mail sent before board changes were published")
			}
			return nil
		})

	got, err := module.AddMembers.Execute(context.Background(), string(ownerID), string(projectID),
		[]string{"anna@example.com", "ivan@example.com"})
	if err != nil {
		t.Fatal(err)
	}
	for _, result := range got {
		if result.Outcome != dto.InvitationAdded {
			t.Fatalf("results %+v", got)
		}
	}
}

func TestInvitedAndExistingMembersPublishNothing(t *testing.T) {
	module, d := newModuleWithChanges(t, func(*mocks.MockBoardChangePublisher) {})
	d.expectEnv(nil)
	txtest.Expect(d.tx)
	expectProjectLock(d, entity.RoleOwner)
	d.users.EXPECT().GetByEmail(txtest.InTx, entity.Email("new@example.com")).Return(nil, notFound())
	d.invitations.EXPECT().Create(txtest.InTx, gomock.Any()).Return(nil)
	d.users.EXPECT().GetByEmail(txtest.InTx, owner().Email).Return(owner(), nil)
	d.members.EXPECT().Get(txtest.InTx, projectID, ownerID).Return(&entity.ProjectMember{Role: entity.RoleOwner}, nil)

	if _, err := module.AddMembers.Execute(context.Background(), string(ownerID), string(projectID),
		[]string{"new@example.com", "owner@example.com"}); err != nil {
		t.Fatal(err)
	}
}
