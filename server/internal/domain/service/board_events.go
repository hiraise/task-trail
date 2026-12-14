package service

import "task-trail/internal/domain/entity"

type BoardEventKind string

const (
	BoardEventChanged BoardEventKind = "changed"
	BoardEventDeleted BoardEventKind = "deleted"
)

// BoardEvent is an invalidation hint; board data is fetched through the ordinary API (ADR-0047).
type BoardEvent struct {
	Kind    BoardEventKind
	BoardID entity.BoardID
}

// BoardEventPublisher publishes only after a successful commit. Delivery never fails a mutation.
type BoardEventPublisher interface {
	Publish(event BoardEvent)
	DisconnectMember(boardID entity.BoardID, userID entity.UserID)
}

// BoardEventSubscriber subscribes a member to one board. Cancel is idempotent.
type BoardEventSubscriber interface {
	Subscribe(boardID entity.BoardID, userID entity.UserID) (<-chan BoardEvent, func())
}
