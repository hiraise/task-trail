package service

import (
	"context"

	"task-trail/internal/domain/entity"
)

// BoardChangePublisher resolves affected boards after a successful commit and sends invalidation hints.
type BoardChangePublisher interface {
	ProjectsChanged(ctx context.Context, projectIDs ...entity.ProjectID)
	MemberProfileChanged(ctx context.Context, userID entity.UserID)
}
