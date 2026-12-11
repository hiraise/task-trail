// Package task holds the task use cases: each change is its own operation (ADR-0002), statuses
// are fixed (ADR-0003), deletion is soft (ADR-0001). Any member of a task's project sees and changes
// it; a non-member gets ENTITY_NOT_FOUND: the task's existence is not revealed (ADR-0018).
package task

import (
	"context"
	"slices"
	"time"

	"task-trail/internal/application/transaction"
	"task-trail/internal/domain"
	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/factory"
	"task-trail/internal/domain/repository"
	"task-trail/internal/domain/service"
)

type TaskModule struct {
	ListInProject  *ListProjectTasksService
	ListAssigned   *ListAssignedTasksService
	Get            *GetTaskService
	Create         *CreateTaskService
	Update         *UpdateTaskService
	ChangeStatus   *ChangeStatusService
	ChangePriority *ChangePriorityService
	ChangeDueDate  *ChangeDueDateService
	ChangeAssignee *ChangeAssigneeService
	ChangeParent   *ChangeParentService
	ListSubtasks   *ListSubtasksService
	Move           *MoveTaskService
	SetLabels      *SetLabelsService
	SetArchived    *SetTaskArchivedService
	Delete         *DeleteTaskService
	ListComments   *ListCommentsService
	CreateComment  *CreateCommentService
	EditComment    *EditCommentService
	DeleteComment  *DeleteCommentService
	ListEvents     *ListEventsService
	// ListAttachments, UploadAttachment and DeleteAttachment — files of tasks (ADR-0037).
	ListAttachments  *ListAttachmentsService
	UploadAttachment *UploadAttachmentService
	DeleteAttachment *DeleteAttachmentService
}

// Deps are the dependencies of the task module.
type Deps struct {
	TxManager    transaction.TxManager
	Clock        service.Clock
	BoardChanges service.BoardChangePublisher
	ProjectRepo  repository.ProjectRepository
	MemberRepo   repository.ProjectMemberRepository
	TaskRepo     repository.TaskRepository
	TaskFactory  *factory.TaskFactory
	UserRepo     repository.UserRepository
	// CommentRepo, CommentFactory, EventRepo and EventFactory — the task feed (ADR-0028).
	CommentRepo    repository.CommentRepository
	CommentFactory *factory.CommentFactory
	EventRepo      repository.TaskEventRepository
	EventFactory   *factory.TaskEventFactory
	// LabelRepo — labels of tasks (ADR-0035).
	LabelRepo repository.LabelRepository
	// AttachmentRepo, FileRepo, FileFactory and FileStorage — attachments of tasks (ADR-0037).
	AttachmentRepo repository.AttachmentRepository
	FileRepo       repository.FileRepository
	FileFactory    *factory.FileFactory
	FileStorage    service.FileStorage
	// NotificationRepo and NotificationFactory — notifications about changes (ADR-0038).
	NotificationRepo    repository.NotificationRepository
	NotificationFactory *factory.NotificationFactory
}

func New(d Deps) *TaskModule {
	e := &editor{
		txManager: d.TxManager, clock: d.Clock, boardChanges: d.BoardChanges,
		projects: d.ProjectRepo, members: d.MemberRepo, tasks: d.TaskRepo,
		events: d.EventRepo, newEvent: d.EventFactory, labels: d.LabelRepo,
		notifications: d.NotificationRepo, newNotification: d.NotificationFactory,
	}
	feed := &feed{members: d.MemberRepo, tasks: d.TaskRepo, users: d.UserRepo}
	return &TaskModule{
		ListInProject:   &ListProjectTasksService{members: d.MemberRepo, tasks: d.TaskRepo},
		ListAssigned:    &ListAssignedTasksService{tasks: d.TaskRepo},
		Get:             &GetTaskService{members: d.MemberRepo, tasks: d.TaskRepo},
		Create:          &CreateTaskService{editor: e, factory: d.TaskFactory},
		Update:          &UpdateTaskService{editor: e},
		ChangeStatus:    &ChangeStatusService{editor: e},
		ChangePriority:  &ChangePriorityService{editor: e},
		ChangeDueDate:   &ChangeDueDateService{editor: e},
		ChangeAssignee:  &ChangeAssigneeService{editor: e},
		ChangeParent:    &ChangeParentService{editor: e},
		ListSubtasks:    &ListSubtasksService{feed: feed},
		Move:            &MoveTaskService{editor: e},
		SetLabels:       &SetLabelsService{editor: e},
		SetArchived:     &SetTaskArchivedService{editor: e},
		Delete:          &DeleteTaskService{editor: e},
		ListComments:    &ListCommentsService{feed: feed, comments: d.CommentRepo},
		CreateComment:   &CreateCommentService{editor: e, feed: feed, comments: d.CommentRepo, factory: d.CommentFactory},
		EditComment:     &EditCommentService{editor: e, feed: feed, comments: d.CommentRepo},
		DeleteComment:   &DeleteCommentService{editor: e, comments: d.CommentRepo},
		ListEvents:      &ListEventsService{feed: feed, events: d.EventRepo},
		ListAttachments: &ListAttachmentsService{feed: feed, attachments: d.AttachmentRepo},
		UploadAttachment: &UploadAttachmentService{
			editor: e, feed: feed, attachments: d.AttachmentRepo, files: d.FileRepo, factory: d.FileFactory, storage: d.FileStorage,
		},
		DeleteAttachment: &DeleteAttachmentService{editor: e, attachments: d.AttachmentRepo, files: d.FileRepo},
	}
}

// editor changes tasks under the lock of their project (TaskRepository).
type editor struct {
	txManager    transaction.TxManager
	clock        service.Clock
	boardChanges service.BoardChangePublisher
	projects     repository.ProjectRepository
	members      repository.ProjectMemberRepository
	tasks        repository.TaskRepository
	events       repository.TaskEventRepository
	newEvent     *factory.TaskEventFactory
	labels       repository.LabelRepository
	// notifications and newNotification — notifications of the people a change concerns (ADR-0038).
	notifications   repository.NotificationRepository
	newNotification *factory.NotificationFactory
}

// record writes task history rows in the current transaction (ADR-0028).
func (e *editor) record(ctx context.Context, events ...*entity.TaskEvent) error {
	for _, ev := range events {
		if err := e.events.Create(ctx, ev); err != nil {
			return err
		}
	}
	return nil
}

// notify writes notifications in the current transaction, like history (ADR-0038).
func (e *editor) notify(ctx context.Context, notifications ...*entity.Notification) error {
	if len(notifications) == 0 {
		return nil
	}
	return e.notifications.Create(ctx, notifications...)
}

// notifyEach makes a notification of the kind about the task for each recipient; set fills
// the kind's fields, nil — none.
func (e *editor) notifyEach(task *entity.Task, recipients []entity.UserID, actor entity.UserID,
	kind entity.NotificationKind, now time.Time, set func(n *entity.Notification),
) []*entity.Notification {
	notifications := make([]*entity.Notification, 0, len(recipients))
	for _, userID := range recipients {
		n := e.newNotification.New(userID, task.ID, &actor, kind, now)
		if set != nil {
			set(n)
		}
		notifications = append(notifications, n)
	}
	return notifications
}

// mentioned — those of ids who are members of the task's project, without the author, in the order of
// ids (ADR-0039).
func (e *editor) mentioned(ctx context.Context, task *entity.Task, author entity.UserID, ids []entity.UserID) ([]entity.UserID, error) {
	ids = slices.DeleteFunc(ids, func(id entity.UserID) bool { return id == author })
	if len(ids) == 0 {
		return nil, nil
	}
	members, err := e.members.FilterMembers(ctx, task.ProjectID, ids)
	if err != nil {
		return nil, err
	}
	return slices.DeleteFunc(ids, func(id entity.UserID) bool { return !slices.Contains(members, id) }), nil
}

// assigned — the notification of a new assignee; none when there is no assignee or the actor
// assigned themselves (ADR-0038).
func (e *editor) assigned(task *entity.Task, actor entity.UserID, now time.Time) []*entity.Notification {
	if task.AssigneeID == nil || *task.AssigneeID == actor {
		return nil
	}
	return e.notifyEach(task, []entity.UserID{*task.AssigneeID}, actor, entity.NotifyAssigned, now, nil)
}

// lock locks the task's project and the also projects until the end of the transaction and finds the task,
// userID's membership in its project and the locked projects.
func (e *editor) lock(ctx context.Context, taskID, userID string, also ...entity.ProjectID) (*entity.Task, *entity.ProjectMember, map[entity.ProjectID]*entity.Project, error) {
	task, err := e.tasks.Get(ctx, entity.TaskID(taskID))
	if err != nil {
		return nil, nil, nil, err
	}
	locked := map[entity.ProjectID]*entity.Project{}
	for locked[task.ProjectID] == nil {
		if err := e.lockProjects(ctx, locked, append([]entity.ProjectID{task.ProjectID}, also...)); err != nil {
			return nil, nil, nil, err
		}
		// While waiting for the lock, the task may have been moved or deleted. Now, if its project
		// is locked, the task does not change until the end of the transaction
		if task, err = e.tasks.Get(ctx, task.ID); err != nil {
			return nil, nil, nil, err
		}
	}
	member, err := e.members.Get(ctx, task.ProjectID, entity.UserID(userID))
	if err != nil {
		return nil, nil, nil, err
	}
	return task, member, locked, nil
}

// lockProjects locks the ids projects, except those already in locked, in ascending ID order: this way
// two opposite task moves do not wait for each other. Each locked project is added to locked.
func (e *editor) lockProjects(ctx context.Context, locked map[entity.ProjectID]*entity.Project, ids []entity.ProjectID) error {
	slices.Sort(ids)
	for _, id := range slices.Compact(ids) {
		if locked[id] != nil {
			continue
		}
		project, err := e.projects.GetForUpdate(ctx, id)
		if err != nil {
			return err
		}
		locked[id] = project
	}
	return nil
}

// edit is a change of a task by a member of its project: in a transaction under the project lock
// (and the also projects) it applies apply and writes the task and the history rows apply returns,
// none if nothing changed (ADR-0028). apply gets the locked projects.
// The task and its project must be active (ADR-0027); unless allowResolved is true, the task must
// also be unresolved (ADR-0044). An also project is checked by apply, after the membership in it:
// a non-member does not learn that it is archived.
func (e *editor) edit(ctx context.Context, userID, taskID string, also []entity.ProjectID, allowResolved bool,
	apply func(ctx context.Context, task *entity.Task, projects map[entity.ProjectID]*entity.Project, now time.Time) ([]*entity.TaskEvent, error),
) (*entity.Task, error) {
	var task *entity.Task
	var projectIDs []entity.ProjectID
	f := func(ctx context.Context) error {
		t, _, projects, err := e.lock(ctx, taskID, userID, also...)
		if err != nil {
			return err
		}
		projectIDs = append(projectIDs, t.ProjectID)
		if err := projects[t.ProjectID].RequireActive(); err != nil {
			return err
		}
		if err := t.RequireActive(); err != nil {
			return err
		}
		if !allowResolved {
			if err := t.RequireUnresolved(); err != nil {
				return err
			}
		}
		events, err := apply(ctx, t, projects, e.clock.Now())
		if err != nil {
			return err
		}
		projectIDs = append(projectIDs, t.ProjectID)
		if err := e.tasks.Update(ctx, t); err != nil {
			return err
		}
		if err := e.record(ctx, events...); err != nil {
			return err
		}
		task = t
		return nil
	}
	if err := e.txManager.DoWithTx(ctx, f); err != nil {
		return nil, err
	}
	e.boardChanges.ProjectsChanged(ctx, projectIDs...)
	return task, nil
}

// assignee returns assigneeID's membership in the project; nil means no assignee. A non-member gives
// ASSIGNEE_NOT_MEMBER: an error in the request data, not a missing resource.
func (e *editor) assignee(ctx context.Context, projectID entity.ProjectID, assigneeID *string) (*entity.ProjectMember, error) {
	if assigneeID == nil {
		return nil, nil
	}
	member, err := e.members.Get(ctx, projectID, entity.UserID(*assigneeID))
	if domain.HasCode(err, domain.EntityNotFound) {
		return nil, domain.ErrAssigneeNotMember("projectID", projectID, "assigneeID", *assigneeID)
	}
	return member, err
}
