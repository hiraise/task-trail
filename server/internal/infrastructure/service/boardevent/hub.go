// Package boardevent provides the in-process board invalidation channel (ADR-0047).
package boardevent

import (
	"sync"

	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/service"
)

const subscriberQueueSize = 16

type subscription struct {
	userID entity.UserID
	events chan service.BoardEvent
}

// Hub keeps bounded subscriber queues for one server instance.
type Hub struct {
	mu          sync.Mutex
	nextID      uint64
	subscribers map[entity.BoardID]map[uint64]*subscription
}

func NewHub() *Hub {
	return &Hub{subscribers: make(map[entity.BoardID]map[uint64]*subscription)}
}

func (h *Hub) Subscribe(boardID entity.BoardID, userID entity.UserID) (<-chan service.BoardEvent, func()) {
	h.mu.Lock()
	h.nextID++
	id := h.nextID
	sub := &subscription{userID: userID, events: make(chan service.BoardEvent, subscriberQueueSize)}
	if h.subscribers[boardID] == nil {
		h.subscribers[boardID] = make(map[uint64]*subscription)
	}
	h.subscribers[boardID][id] = sub
	h.mu.Unlock()

	var once sync.Once
	cancel := func() {
		once.Do(func() {
			h.mu.Lock()
			h.removeLocked(boardID, id, sub)
			h.mu.Unlock()
		})
	}
	return sub.events, cancel
}

// Publish never waits for a receiver. A full queue disconnects its subscriber.
func (h *Hub) Publish(event service.BoardEvent) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, sub := range h.subscribers[event.BoardID] {
		select {
		case sub.events <- event:
			if event.Kind == service.BoardEventDeleted {
				h.removeLocked(event.BoardID, id, sub)
			}
		default:
			h.removeLocked(event.BoardID, id, sub)
		}
	}
}

func (h *Hub) DisconnectMember(boardID entity.BoardID, userID entity.UserID) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for id, sub := range h.subscribers[boardID] {
		if sub.userID == userID {
			h.removeLocked(boardID, id, sub)
		}
	}
}

func (h *Hub) removeLocked(boardID entity.BoardID, id uint64, sub *subscription) {
	subscribers := h.subscribers[boardID]
	if subscribers[id] != sub {
		return
	}
	delete(subscribers, id)
	if len(subscribers) == 0 {
		delete(h.subscribers, boardID)
	}
	close(sub.events)
}
