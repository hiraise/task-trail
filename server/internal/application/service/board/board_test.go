package board_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"task-trail/internal/application/service/board"
	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/repository"
	"task-trail/internal/domain/service"
	"task-trail/test/clock"
	"task-trail/test/mocks"

	"go.uber.org/mock/gomock"
)

const (
	boardID = entity.BoardID("8d0c1f0e-6f2a-4b8e-9a1c-0d2e3f4a5b6c")
	ownerID = entity.UserID("0c5c37ac-3ef6-4b2d-9e2b-547f1fd2378c")
)

var now = time.Date(2026, 12, 11, 12, 0, 0, 0, time.UTC)

type deps struct {
	tx     *mocks.MockTxManager
	boards *mocks.MockBoardRepository
	events *mocks.MockBoardEventPublisher
}

func newModule(t *testing.T) (*board.BoardModule, *deps) {
	t.Helper()
	ctrl := gomock.NewController(t)
	d := &deps{
		tx:     mocks.NewMockTxManager(ctrl),
		boards: mocks.NewMockBoardRepository(ctrl),
		events: mocks.NewMockBoardEventPublisher(ctrl),
	}
	return board.New(board.Deps{
		TxManager: d.tx,
		Clock:     clock.New(now),
		BoardRepo: d.boards,
		Events:    d.events,
	}), d
}

func expectRename(d *deps, entityBoard *entity.Board, view *repository.BoardView) {
	d.boards.EXPECT().GetForUpdate(gomock.Any(), boardID).Return(entityBoard, nil)
	d.boards.EXPECT().IsMember(gomock.Any(), boardID, ownerID).Return(true, nil)
	d.boards.EXPECT().Update(gomock.Any(), entityBoard).Return(nil)
	d.boards.EXPECT().GetView(gomock.Any(), boardID, ownerID).Return(view, nil)
}

func TestRenamePublishesOnceAfterCommit(t *testing.T) {
	module, d := newModule(t)
	entityBoard := &entity.Board{ID: boardID, OwnerID: ownerID, Name: "Old"}
	view := &repository.BoardView{Board: entityBoard}
	expectRename(d, entityBoard, view)
	committed := false
	d.tx.EXPECT().DoWithTx(gomock.Any(), gomock.Any()).DoAndReturn(
		func(ctx context.Context, fn func(context.Context) error) error {
			if err := fn(ctx); err != nil {
				return err
			}
			committed = true
			return nil
		})
	d.events.EXPECT().Publish(service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID}).Do(
		func(service.BoardEvent) {
			if !committed {
				t.Error("event published before the transaction committed")
			}
		})

	got, err := module.Rename.Execute(context.Background(), string(ownerID), string(boardID), "New")
	if err != nil {
		t.Fatal(err)
	}
	if got != view || got.Board.Name != "New" || !got.Board.UpdatedAt.Equal(now) {
		t.Fatalf("renamed view %+v", got)
	}
}

func TestRenameRollbackPublishesNothing(t *testing.T) {
	module, d := newModule(t)
	entityBoard := &entity.Board{ID: boardID, OwnerID: ownerID, Name: "Old"}
	expectRename(d, entityBoard, &repository.BoardView{Board: entityBoard})
	failure := errors.New("commit failed")
	d.tx.EXPECT().DoWithTx(gomock.Any(), gomock.Any()).DoAndReturn(
		func(ctx context.Context, fn func(context.Context) error) error {
			if err := fn(ctx); err != nil {
				return err
			}
			return failure
		})

	got, err := module.Rename.Execute(context.Background(), string(ownerID), string(boardID), "New")
	if !errors.Is(err, failure) || got != nil {
		t.Fatalf("view %+v, error %v", got, err)
	}
}
