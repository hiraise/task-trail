package user_test

import (
	"context"
	"errors"
	"testing"

	"task-trail/internal/domain/entity"
	"task-trail/test/mocks"
	"task-trail/test/txtest"

	"go.uber.org/mock/gomock"
)

func expectProfileChangeAfterCommit(t *testing.T, committed *bool) func(*mocks.MockBoardChangePublisher) {
	t.Helper()
	return func(changes *mocks.MockBoardChangePublisher) {
		changes.EXPECT().MemberProfileChanged(txtest.OutsideTx, userID).Do(func(context.Context, entity.UserID) {
			if !*committed {
				t.Error("profile change published before the transaction committed")
			}
		})
	}
}

func TestRenamePublishesAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProfileChangeAfterCommit(t, &committed))
	txtest.ExpectCommit(d.tx, &committed)
	d.users.EXPECT().GetForUpdate(txtest.InTx, userID).Return(account(nil), nil)
	d.users.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
	name := "Иван Петров"

	if _, err := module.Rename.Execute(context.Background(), string(userID), &name); err != nil {
		t.Fatal(err)
	}
}

func TestAvatarPublishesAfterCommit(t *testing.T) {
	committed := false
	module, d := newModuleWithChanges(t, expectProfileChangeAfterCommit(t, &committed))
	d.storage.EXPECT().Save(txtest.OutsideTx, gomock.Any(), gomock.Any()).Return(nil)
	txtest.ExpectCommit(d.tx, &committed)
	d.users.EXPECT().GetForUpdate(txtest.InTx, userID).Return(account(nil), nil)
	d.files.EXPECT().Create(txtest.InTx, gomock.Any()).Return(nil)
	d.users.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)

	if _, err := module.UploadAvatar.Execute(context.Background(), string(userID), pngUpload(t)); err != nil {
		t.Fatal(err)
	}
}

func TestProfileRollbackPublishesNothing(t *testing.T) {
	module, d := newModuleWithChanges(t, func(*mocks.MockBoardChangePublisher) {})
	failure := errors.New("commit failed")
	txtest.ExpectRollback(d.tx, failure)
	d.users.EXPECT().GetForUpdate(txtest.InTx, userID).Return(account(nil), nil)
	d.users.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
	name := "Иван Петров"

	if _, err := module.Rename.Execute(context.Background(), string(userID), &name); !errors.Is(err, failure) {
		t.Fatalf("error %v", err)
	}
}
