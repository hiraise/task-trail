package label_test

import (
	"context"
	"errors"
	"testing"

	"task-trail/internal/application/dto"
	"task-trail/internal/application/service/label"
	"task-trail/internal/domain/entity"
	"task-trail/test/mocks"
	"task-trail/test/txtest"

	"go.uber.org/mock/gomock"
)

func expectLabelChangeAfterCommit(t *testing.T, committed *bool) func(*mocks.MockBoardChangePublisher) {
	t.Helper()
	return func(changes *mocks.MockBoardChangePublisher) {
		changes.EXPECT().ProjectsChanged(txtest.OutsideTx, projectID).Do(func(context.Context, ...entity.ProjectID) {
			if !*committed {
				t.Error("label change published before the transaction committed")
			}
		})
	}
}

func TestLabelMutationsPublishAfterCommit(t *testing.T) {
	color := entity.LabelGreen
	for title, c := range map[string]struct {
		expect func(*deps)
		run    func(*label.LabelModule) error
	}{
		"update": {
			expect: func(d *deps) {
				d.expectLock(false, entity.RoleAdmin)
				d.labels.EXPECT().Get(txtest.InTx, projectID, labelID).Return(stored(), nil)
				d.labels.EXPECT().Update(txtest.InTx, gomock.Any()).Return(nil)
			},
			run: func(m *label.LabelModule) error {
				_, err := m.Update.Execute(context.Background(), string(userID), string(projectID), string(labelID), dto.LabelChanges{Color: &color})
				return err
			},
		},
		"delete": {
			expect: func(d *deps) {
				d.expectLock(false, entity.RoleOwner)
				d.labels.EXPECT().Get(txtest.InTx, projectID, labelID).Return(stored(), nil)
				d.labels.EXPECT().Delete(txtest.InTx, labelID).Return(nil)
			},
			run: func(m *label.LabelModule) error {
				return m.Delete.Execute(context.Background(), string(userID), string(projectID), string(labelID))
			},
		},
	} {
		t.Run(title, func(t *testing.T) {
			committed := false
			module, d := newModuleWithChanges(t, expectLabelChangeAfterCommit(t, &committed))
			txtest.ExpectCommit(d.tx, &committed)
			c.expect(d)
			if err := c.run(module); err != nil {
				t.Fatal(err)
			}
		})
	}
}

func TestLabelRollbackPublishesNothing(t *testing.T) {
	module, d := newModuleWithChanges(t, func(*mocks.MockBoardChangePublisher) {})
	failure := errors.New("commit failed")
	txtest.ExpectRollback(d.tx, failure)
	d.expectLock(false, entity.RoleOwner)
	d.labels.EXPECT().Get(txtest.InTx, projectID, labelID).Return(stored(), nil)
	d.labels.EXPECT().Delete(txtest.InTx, labelID).Return(nil)

	if err := module.Delete.Execute(context.Background(), string(userID), string(projectID), string(labelID)); !errors.Is(err, failure) {
		t.Fatalf("error %v", err)
	}
}
