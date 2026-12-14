package boardchange

import (
	"context"

	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/repository"
	"task-trail/internal/domain/service"
	"task-trail/internal/pkg/logger"
)

type Publisher struct {
	boards repository.BoardRepository
	events service.BoardEventPublisher
	logger logger.Logger
}

func NewPublisher(boards repository.BoardRepository, events service.BoardEventPublisher, logger logger.Logger) *Publisher {
	return &Publisher{boards: boards, events: events, logger: logger}
}

func (p *Publisher) ProjectsChanged(ctx context.Context, projectIDs ...entity.ProjectID) {
	projectIDs = unique(projectIDs)
	if len(projectIDs) == 0 {
		return
	}
	boardIDs, err := p.boards.ListIDsByProjects(ctx, projectIDs)
	if err != nil {
		p.logger.Error("board change resolution failed", "error", err, "projectIDs", projectIDs)
		return
	}
	p.publish(boardIDs)
}

func (p *Publisher) MemberProfileChanged(ctx context.Context, userID entity.UserID) {
	boardIDs, err := p.boards.ListIDsByMember(ctx, userID)
	if err != nil {
		p.logger.Error("board member profile change resolution failed", "error", err, "userID", userID)
		return
	}
	p.publish(boardIDs)
}

func (p *Publisher) publish(boardIDs []entity.BoardID) {
	for _, boardID := range unique(boardIDs) {
		p.events.Publish(service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID})
	}
}

func unique[T comparable](ids []T) []T {
	seen := make(map[T]struct{}, len(ids))
	out := make([]T, 0, len(ids))
	for _, id := range ids {
		if _, ok := seen[id]; ok {
			continue
		}
		seen[id] = struct{}{}
		out = append(out, id)
	}
	return out
}
