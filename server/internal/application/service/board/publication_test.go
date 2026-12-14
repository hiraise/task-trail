package board_test

import (
	"context"
	"errors"
	"testing"

	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/repository"
	"task-trail/internal/domain/service"
	"task-trail/test/txtest"

	"go.uber.org/mock/gomock"
)

const memberID = entity.UserID("9d8c7b6a-5e4f-4d3c-8b2a-1f0e9d8c7b6a")

func expectBoardLock(d *deps, actor entity.UserID) {
	d.boards.EXPECT().GetForUpdate(gomock.Any(), boardID).
		Return(&entity.Board{ID: boardID, OwnerID: ownerID, Name: "Релиз"}, nil)
	d.boards.EXPECT().IsMember(gomock.Any(), boardID, actor).Return(true, nil)
}

func expectEventAfterCommit(t *testing.T, d *deps, committed *bool, event service.BoardEvent) *gomock.Call {
	t.Helper()
	return d.events.EXPECT().Publish(event).Do(func(service.BoardEvent) {
		if !*committed {
			t.Error("event published before the transaction committed")
		}
	})
}

func TestBoardMutationsPublishAfterCommit(t *testing.T) {
	t.Run("projects", func(t *testing.T) {
		module, d := newModule(t)
		committed := false
		txtest.ExpectCommit(d.tx, &committed)
		expectBoardLock(d, ownerID)
		d.boards.EXPECT().ReplaceProjects(gomock.Any(), boardID, ownerID, gomock.Any()).Return(nil)
		d.boards.EXPECT().GetView(gomock.Any(), boardID, ownerID).Return(&repository.BoardView{}, nil)
		expectEventAfterCommit(t, d, &committed, service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID})

		if _, err := module.SetProjects.Execute(context.Background(), string(ownerID), string(boardID), nil); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("members added", func(t *testing.T) {
		module, d := newModule(t)
		committed := false
		txtest.ExpectCommit(d.tx, &committed)
		expectBoardLock(d, ownerID)
		d.boards.EXPECT().AddMembers(gomock.Any(), boardID, gomock.Any(), now).Return(nil)
		d.boards.EXPECT().GetView(gomock.Any(), boardID, ownerID).Return(&repository.BoardView{}, nil)
		expectEventAfterCommit(t, d, &committed, service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID})

		if _, err := module.AddMembers.Execute(context.Background(), string(ownerID), string(boardID), nil); err != nil {
			t.Fatal(err)
		}
	})

	t.Run("deleted", func(t *testing.T) {
		module, d := newModule(t)
		committed := false
		txtest.ExpectCommit(d.tx, &committed)
		expectBoardLock(d, ownerID)
		d.boards.EXPECT().Delete(gomock.Any(), boardID).Return(nil)
		expectEventAfterCommit(t, d, &committed, service.BoardEvent{Kind: service.BoardEventDeleted, BoardID: boardID})

		if err := module.Delete.Execute(context.Background(), string(ownerID), string(boardID)); err != nil {
			t.Fatal(err)
		}
	})
}

func TestRemoveMemberDisconnectsBeforePublication(t *testing.T) {
	module, d := newModule(t)
	committed := false
	txtest.ExpectCommit(d.tx, &committed)
	expectBoardLock(d, ownerID)
	d.boards.EXPECT().RemoveMember(gomock.Any(), boardID, memberID).Return(nil)
	gomock.InOrder(
		d.events.EXPECT().DisconnectMember(boardID, memberID).Do(func(entity.BoardID, entity.UserID) {
			if !committed {
				t.Error("member disconnected before the transaction committed")
			}
		}),
		expectEventAfterCommit(t, d, &committed, service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID}),
	)

	if err := module.RemoveMember.Execute(context.Background(), string(ownerID), string(boardID), string(memberID)); err != nil {
		t.Fatal(err)
	}
}

func TestLeaveDisconnectsBeforePublication(t *testing.T) {
	module, d := newModule(t)
	committed := false
	txtest.ExpectCommit(d.tx, &committed)
	expectBoardLock(d, memberID)
	d.boards.EXPECT().RemoveMember(gomock.Any(), boardID, memberID).Return(nil)
	gomock.InOrder(
		d.events.EXPECT().DisconnectMember(boardID, memberID).Do(func(entity.BoardID, entity.UserID) {
			if !committed {
				t.Error("member disconnected before the transaction committed")
			}
		}),
		expectEventAfterCommit(t, d, &committed, service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID}),
	)

	if err := module.Leave.Execute(context.Background(), string(memberID), string(boardID)); err != nil {
		t.Fatal(err)
	}
}

func TestBoardRollbackPublishesNothing(t *testing.T) {
	module, d := newModule(t)
	failure := errors.New("commit failed")
	txtest.ExpectRollback(d.tx, failure)
	expectBoardLock(d, ownerID)
	d.boards.EXPECT().Delete(gomock.Any(), boardID).Return(nil)

	if err := module.Delete.Execute(context.Background(), string(ownerID), string(boardID)); !errors.Is(err, failure) {
		t.Fatalf("error %v", err)
	}
}
