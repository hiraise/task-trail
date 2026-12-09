package entity

import (
	"slices"
	"strings"
	"time"

	"task-trail/internal/domain"
)

type TaskID string

// Task — a project task. Fields are fixed (ADR-0004), each change is a separate operation
// (ADR-0002). Deleted softly: alone or together with the project (ADR-0001).
type Task struct {
	ID        TaskID
	ProjectID ProjectID
	// Number — sequential within the project, never reused (ADR-0026).
	Number int
	// ProjectKey — the key of the task's project; read-only, repositories fill it from projects.key.
	ProjectKey  ProjectKey
	Name        string
	Description *string
	Status      TaskStatus
	Priority    TaskPriority
	// DueDate — a calendar day at 00:00 UTC (ADR-0034); nil — no due date.
	DueDate  *time.Time
	AuthorID UserID
	// AssigneeID — the assignee, a member of the task's project, or nil.
	AssigneeID *UserID
	// ArchivedAt — when the task was archived; nil — the task is active (ADR-0027).
	ArchivedAt *time.Time
	// ProjectArchived — whether the task's project is archived; read-only, repositories fill it
	// from projects.archived_at.
	ProjectArchived bool
	// Labels — read-only, repositories fill it from task_labels, ordered by name (ADR-0035).
	Labels []Label
	// ParentID — the parent task, nil — not a subtask; set only through AttachTo (ADR-0036).
	ParentID *TaskID
	// SubtasksTotal and SubtasksDone — read-only, repositories fill them: non-deleted, non-archived
	// subtasks, and those of them in a resolved status.
	SubtasksTotal int
	SubtasksDone  int
	CreatedAt     time.Time
	UpdatedAt     time.Time
}

// TaskDraft — the fields a new task is created with. An empty Priority means PriorityNormal;
// a nil DueDate — no due date.
type TaskDraft struct {
	Name        string
	Description *string
	Status      TaskStatus
	Priority    TaskPriority
	DueDate     *time.Time
}

// NewTask — a new task from draft with number number of project projectKey;
// assignee — the assignee's membership in the project or nil.
func NewTask(id TaskID, projectID ProjectID, projectKey ProjectKey, number int, authorID UserID, draft TaskDraft, assignee *ProjectMember, now time.Time) (*Task, error) {
	priority := draft.Priority
	if priority == "" {
		priority = PriorityNormal
	}
	t := &Task{
		ID:          id,
		ProjectID:   projectID,
		ProjectKey:  projectKey,
		Number:      number,
		Name:        draft.Name,
		Description: draft.Description,
		Status:      draft.Status,
		Priority:    priority,
		DueDate:     draft.DueDate,
		AuthorID:    authorID,
		CreatedAt:   now,
		UpdatedAt:   now,
	}
	if err := t.AssignTo(assignee, now); err != nil {
		return nil, err
	}
	return t, nil
}

// Key — the task key, like DS-12.
func (t *Task) Key() string {
	return t.ProjectKey.TaskKey(t.Number)
}

// Archive puts the task into the archive: it becomes read-only until restored (ADR-0027).
// An archived task stays as it is.
func (t *Task) Archive(now time.Time) {
	if t.ArchivedAt != nil {
		return
	}
	t.ArchivedAt = &now
	t.UpdatedAt = now
}

// Restore returns the task from the archive; an active task stays as it is.
func (t *Task) Restore(now time.Time) {
	if t.ArchivedAt == nil {
		return
	}
	t.ArchivedAt = nil
	t.UpdatedAt = now
}

// RequireActive: an archived task is changed only by restoring or deleting it — TASK_ARCHIVED.
// The task's project is checked separately, with Project.RequireActive.
func (t *Task) RequireActive() error {
	if t.ArchivedAt != nil {
		return domain.ErrTaskArchived("taskID", t.ID)
	}
	return nil
}

// RequireUnresolved: a resolved task is changed only by reopening or an allowed lifecycle action.
func (t *Task) RequireUnresolved() error {
	if t.Status.IsResolved() {
		return domain.ErrTaskResolved("taskID", t.ID)
	}
	return nil
}

func (t *Task) Rename(name string, now time.Time) {
	t.Name = name
	t.UpdatedAt = now
}

// Describe changes the description; nil — no description.
func (t *Task) Describe(description *string, now time.Time) {
	t.Description = description
	t.UpdatedAt = now
}

func (t *Task) ChangeStatus(status TaskStatus, now time.Time) {
	t.Status = status
	t.UpdatedAt = now
}

func (t *Task) ChangePriority(priority TaskPriority, now time.Time) {
	t.Priority = priority
	t.UpdatedAt = now
}

// SetDueDate sets the due date (a value from NewDueDate or ParseDueDate); nil removes it.
func (t *Task) SetDueDate(date *time.Time, now time.Time) {
	t.DueDate = date
	t.UpdatedAt = now
}

// NewDueDate — a due date: the calendar day at 00:00 UTC (ADR-0034).
func NewDueDate(year int, month time.Month, day int) time.Time {
	return time.Date(year, month, day, 0, 0, 0, 0, time.UTC)
}

// ParseDueDate parses a due date written as YYYY-MM-DD; the result is 00:00 UTC.
func ParseDueDate(s string) (time.Time, error) {
	return time.Parse(time.DateOnly, s)
}

// FormatDueDate writes a due date as YYYY-MM-DD — in responses and in history.
func FormatDueDate(t time.Time) string {
	return t.UTC().Format(time.DateOnly)
}

// SameDueDate — both dates are absent, or both are set to the same calendar day.
func SameDueDate(a, b *time.Time) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return FormatDueDate(*a) == FormatDueDate(*b)
}

// AssignTo sets the assignee by their project membership; nil removes the assignee.
// The assignee must be a member of the task's project.
func (t *Task) AssignTo(assignee *ProjectMember, now time.Time) error {
	if assignee == nil {
		t.AssigneeID = nil
		t.UpdatedAt = now
		return nil
	}
	if assignee.ProjectID != t.ProjectID {
		return domain.ErrAssigneeNotMember("taskID", t.ID, "projectID", t.ProjectID, "assigneeID", assignee.UserID)
	}
	id := assignee.UserID
	t.AssigneeID = &id
	t.UpdatedAt = now
	return nil
}

// MoveTo moves the task to project projectID with key projectKey, where it gets number number;
// the status is kept. assignee — the current assignee's membership in the new project or nil:
// a non-member of the new project does not stay the assignee.
func (t *Task) MoveTo(projectID ProjectID, projectKey ProjectKey, number int, assignee *ProjectMember, now time.Time) {
	stays := t.AssigneeID != nil && assignee != nil &&
		assignee.ProjectID == projectID && assignee.UserID == *t.AssigneeID
	t.ProjectID = projectID
	t.ProjectKey = projectKey
	t.Number = number
	if !stays {
		t.AssigneeID = nil
	}
	t.UpdatedAt = now
}

// AttachTo makes the task a subtask of parent (ADR-0036): one level, the same project, not itself.
// hasSubtasks — whether the task has subtasks of its own. An archived or resolved parent is read-only.
func (t *Task) AttachTo(parent *Task, hasSubtasks bool, now time.Time) error {
	switch {
	case parent.ID == t.ID, parent.ProjectID != t.ProjectID, parent.ParentID != nil, hasSubtasks:
		return domain.ErrTaskParentInvalid("taskID", t.ID, "parentID", parent.ID)
	}
	if err := parent.RequireActive(); err != nil {
		return err
	}
	if err := parent.RequireUnresolved(); err != nil {
		return err
	}
	id := parent.ID
	t.ParentID = &id
	t.UpdatedAt = now
	return nil
}

// Detach makes the task an ordinary task, not a subtask.
func (t *Task) Detach(now time.Time) {
	t.ParentID = nil
	t.UpdatedAt = now
}

// SetLabels sets the task's labels, ordered by name ignoring case, then ID (ADR-0035).
func (t *Task) SetLabels(labels []Label, now time.Time) {
	sorted := slices.Clone(labels)
	if sorted == nil {
		sorted = []Label{}
	}
	slices.SortFunc(sorted, func(a, b Label) int {
		if c := strings.Compare(strings.ToLower(a.Name), strings.ToLower(b.Name)); c != 0 {
			return c
		}
		return strings.Compare(string(a.ID), string(b.ID))
	})
	t.Labels = sorted
	t.UpdatedAt = now
}
