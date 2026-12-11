package task_test

import (
	"context"
	"errors"
	"testing"

	"task-trail/internal/application/dto"
	"task-trail/internal/domain/entity"
	"task-trail/test/mocks"
	"task-trail/test/txtest"

	"go.uber.org/mock/gomock"
)

func expectProjectsAfterCommit(t *testing.T, committed *bool, ids ...entity.ProjectID) func(*mocks.MockBoardChangePublisher) {
	t.Helper()
	args := make([]any, 0, len(ids))
	for _, id := range ids {
		args = append(args, id)
	}
	return func(changes *mocks.MockBoardChangePublisher) {
		changes.EXPECT().ProjectsChanged(txtest.OutsideTx, args...).Do(func(_ context.Context, _ ...entity.ProjectID) {
			if !*committed {
				t.Error("board changes published before the transaction committed")
			}
		})
	}
}

func expectStatusEdit(d *deps) {
	d.tasks.EXPECT().Get(txtest.InTx, taskID).Return(stored(designID, nil), nil).Times(2)
	d.projects.EXPECT().GetForUpdate(txtest.InTx, designID).Return(project(designID), nil)
	d.members.EXPECT().Get(txtest.InTx, designID, userID).Return(member(designID, userID), nil)
	d.tasks.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
	d.expectEvents(1)
}

func TestEditPublishesAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProjectsAfterCommit(t, &committed, designID, designID))
	txtest.ExpectCommit(d.tx, &committed)
	expectStatusEdit(d)

	if _, err := module.ChangeStatus.Execute(context.Background(), string(userID), string(taskID), entity.StatusDone); err != nil {
		t.Fatal(err)
	}
	if !committed {
		t.Fatal("transaction did not commit")
	}
}

func TestEditRollbackPublishesNothing(t *testing.T) {
	module, d := newModuleWithChanges(t, func(*mocks.MockBoardChangePublisher) {})
	failure := errors.New("commit failed")
	txtest.ExpectRollback(d.tx, failure)
	expectStatusEdit(d)

	if _, err := module.ChangeStatus.Execute(context.Background(), string(userID), string(taskID), entity.StatusDone); !errors.Is(err, failure) {
		t.Fatalf("error %v", err)
	}
}

func TestMovePublishesOldAndNewProjectsAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProjectsAfterCommit(t, &committed, designID, backendID))
	txtest.ExpectCommit(d.tx, &committed)
	gomock.InOrder(
		d.tasks.EXPECT().Get(txtest.InTx, taskID).Return(stored(designID, nil), nil),
		d.projects.EXPECT().GetForUpdate(txtest.InTx, backendID).Return(project(backendID), nil),
		d.projects.EXPECT().GetForUpdate(txtest.InTx, designID).Return(project(designID), nil),
		d.tasks.EXPECT().Get(txtest.InTx, taskID).Return(stored(designID, nil), nil),
		d.members.EXPECT().Get(txtest.InTx, designID, userID).Return(member(designID, userID), nil),
		d.members.EXPECT().Get(txtest.InTx, backendID, userID).Return(member(backendID, userID), nil),
		d.projects.EXPECT().NextTaskNumber(txtest.InTx, backendID).Return(4, nil),
		d.labels.EXPECT().ClearTask(txtest.InTx, taskID).Return(nil),
		d.tasks.EXPECT().DetachSubtasks(txtest.InTx, taskID, now).Return(nil, nil),
		d.tasks.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil),
	)
	d.expectEvents(1)

	if _, err := module.Move.Execute(context.Background(), string(userID), string(taskID), string(backendID)); err != nil {
		t.Fatal(err)
	}
}

func TestCreatePublishesAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProjectsAfterCommit(t, &committed, designID))
	txtest.ExpectCommit(d.tx, &committed)
	d.projects.EXPECT().GetForUpdate(txtest.InTx, designID).Return(project(designID), nil)
	d.members.EXPECT().Get(txtest.InTx, designID, userID).Return(member(designID, userID), nil)
	d.projects.EXPECT().NextTaskNumber(txtest.InTx, designID).Return(3, nil)
	d.tasks.EXPECT().Create(txtest.InTx, gomock.Any()).Return(nil)
	d.labels.EXPECT().ListByIDs(txtest.InTx, designID, []entity.LabelID{}).Return(nil, nil)
	d.labels.EXPECT().ReplaceForTask(txtest.InTx, gomock.Any(), []entity.LabelID{}).Return(nil)
	d.expectEvents(1)

	if _, err := module.Create.Execute(context.Background(), string(userID),
		dto.CreateTask{ProjectID: string(designID), Name: "Кнопка"}); err != nil {
		t.Fatal(err)
	}
}

func TestArchivePublishesAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProjectsAfterCommit(t, &committed, designID))
	txtest.ExpectCommit(d.tx, &committed)
	d.tasks.EXPECT().Get(txtest.InTx, taskID).Return(stored(designID, nil), nil).Times(2)
	d.projects.EXPECT().GetForUpdate(txtest.InTx, designID).Return(project(designID), nil)
	d.members.EXPECT().Get(txtest.InTx, designID, userID).Return(member(designID, userID), nil)
	d.tasks.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
	d.expectEvents(1)

	if _, err := module.SetArchived.Execute(context.Background(), string(userID), string(taskID), true); err != nil {
		t.Fatal(err)
	}
}

func TestDeletePublishesAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProjectsAfterCommit(t, &committed, designID))
	txtest.ExpectCommit(d.tx, &committed)
	d.tasks.EXPECT().Get(txtest.InTx, taskID).Return(stored(designID, nil), nil).Times(2)
	d.projects.EXPECT().GetForUpdate(txtest.InTx, designID).Return(project(designID), nil)
	d.members.EXPECT().Get(txtest.InTx, designID, userID).Return(member(designID, userID), nil)
	d.tasks.EXPECT().DetachSubtasks(txtest.InTx, taskID, now).Return(nil, nil)
	d.tasks.EXPECT().SoftDelete(txtest.InTx, taskID, now).Return(nil)

	if err := module.Delete.Execute(context.Background(), string(userID), string(taskID)); err != nil {
		t.Fatal(err)
	}
}
