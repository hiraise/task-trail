package boardchange_test

import (
	"context"
	"errors"
	"testing"
	"time"

	"task-trail/internal/application/service/boardchange"
	"task-trail/internal/application/service/user"
	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/service"
	"task-trail/test/clock"
	"task-trail/test/mocks"
	"task-trail/test/txtest"

	"go.uber.org/mock/gomock"
)

const (
	userID     = entity.UserID("0c5c37ac-3ef6-4b2d-9e2b-547f1fd2378c")
	projectID  = entity.ProjectID("5f0c1b52-8d4e-4a8b-9c7e-2b1d3f4a5c6e")
	otherID    = entity.ProjectID("1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d")
	boardID    = entity.BoardID("8d0c1f0e-6f2a-4b8e-9a1c-0d2e3f4a5b6c")
	otherBoard = entity.BoardID("2a4f43bd-b9b4-4f4a-b1e8-2eb8ce9dc65e")
)

type testLogger struct {
	errors []string
}

func (l *testLogger) Debug(string, ...any) {}
func (l *testLogger) Info(string, ...any)  {}
func (l *testLogger) Warn(string, ...any)  {}
func (l *testLogger) Error(msg string, _ ...any) {
	l.errors = append(l.errors, msg)
}

func TestProjectsChangedResolvesAndDeduplicates(t *testing.T) {
	ctrl := gomock.NewController(t)
	boards := mocks.NewMockBoardRepository(ctrl)
	events := mocks.NewMockBoardEventPublisher(ctrl)
	publisher := boardchange.NewPublisher(boards, events, &testLogger{})
	gomock.InOrder(
		boards.EXPECT().ListIDsByProjects(txtest.OutsideTx, []entity.ProjectID{projectID, otherID}).
			Return([]entity.BoardID{boardID, boardID, otherBoard}, nil),
		events.EXPECT().Publish(service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID}),
		events.EXPECT().Publish(service.BoardEvent{Kind: service.BoardEventChanged, BoardID: otherBoard}),
	)

	publisher.ProjectsChanged(context.Background(), projectID, projectID, otherID, projectID)
}

func TestProjectsChangedEmptyInputSkipsRepository(t *testing.T) {
	ctrl := gomock.NewController(t)
	publisher := boardchange.NewPublisher(
		mocks.NewMockBoardRepository(ctrl), mocks.NewMockBoardEventPublisher(ctrl), &testLogger{})
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	publisher.ProjectsChanged(ctx)
}

func TestMemberProfileChangedPublishesMemberBoards(t *testing.T) {
	ctrl := gomock.NewController(t)
	boards := mocks.NewMockBoardRepository(ctrl)
	events := mocks.NewMockBoardEventPublisher(ctrl)
	publisher := boardchange.NewPublisher(boards, events, &testLogger{})
	boards.EXPECT().ListIDsByMember(txtest.OutsideTx, userID).Return([]entity.BoardID{boardID}, nil)
	events.EXPECT().Publish(service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID})

	publisher.MemberProfileChanged(context.Background(), userID)
}

func TestResolverFailureDoesNotFailMutation(t *testing.T) {
	ctrl := gomock.NewController(t)
	tx := mocks.NewMockTxManager(ctrl)
	users := mocks.NewMockUserRepository(ctrl)
	boards := mocks.NewMockBoardRepository(ctrl)
	events := mocks.NewMockBoardEventPublisher(ctrl)
	log := &testLogger{}
	publisher := boardchange.NewPublisher(boards, events, log)
	module := user.New(user.Deps{
		TxManager: tx, Clock: clock.New(time.Date(2026, 12, 11, 12, 0, 0, 0, time.UTC)),
		UserRepo: users, BoardChanges: publisher,
	})
	account := &entity.UserAccount{ID: userID, Email: "ivan@example.com"}
	txtest.Expect(tx)
	users.EXPECT().GetForUpdate(txtest.InTx, userID).Return(account, nil)
	users.EXPECT().Update(txtest.InTx, account).Return(nil)
	boards.EXPECT().ListIDsByMember(txtest.OutsideTx, userID).Return(nil, errors.New("database unavailable"))
	name := "Иван"

	got, err := module.Rename.Execute(context.Background(), string(userID), &name)
	if err != nil || got != account {
		t.Fatalf("mutation result %+v, error %v", got, err)
	}
	if len(log.errors) != 1 {
		t.Fatalf("resolver errors logged: %v", log.errors)
	}
}
