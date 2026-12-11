package boardevent_test

import (
	"sync"
	"testing"

	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/service"
	"task-trail/internal/infrastructure/service/boardevent"
)

const (
	boardA = entity.BoardID("8d0c1f0e-6f2a-4b8e-9a1c-0d2e3f4a5b6c")
	boardB = entity.BoardID("5f0c1b52-8d4e-4a8b-9c7e-2b1d3f4a5c6e")
	userA  = entity.UserID("0c5c37ac-3ef6-4b2d-9e2b-547f1fd2378c")
	userB  = entity.UserID("9d8c7b6a-5e4f-4d3c-8b2a-1f0e9d8c7b6a")
)

func changed(boardID entity.BoardID) service.BoardEvent {
	return service.BoardEvent{Kind: service.BoardEventChanged, BoardID: boardID}
}

func requireEvent(t *testing.T, events <-chan service.BoardEvent, want service.BoardEvent) {
	t.Helper()
	if got := <-events; got != want {
		t.Fatalf("event %+v, expected %+v", got, want)
	}
}

func requireNoEvent(t *testing.T, events <-chan service.BoardEvent) {
	t.Helper()
	select {
	case event, ok := <-events:
		t.Fatalf("unexpected event %+v, channel open %v", event, ok)
	default:
	}
}

func requireClosed(t *testing.T, events <-chan service.BoardEvent) {
	t.Helper()
	if event, ok := <-events; ok {
		t.Fatalf("channel remains open with event %+v", event)
	}
}

func TestHubBoardAndUserIsolation(t *testing.T) {
	hub := boardevent.NewHub()
	first, cancelFirst := hub.Subscribe(boardA, userA)
	second, cancelSecond := hub.Subscribe(boardA, userB)
	otherBoard, cancelOther := hub.Subscribe(boardB, userA)
	defer cancelSecond()
	defer cancelOther()

	hub.Publish(changed(boardA))
	requireEvent(t, first, changed(boardA))
	requireEvent(t, second, changed(boardA))
	requireNoEvent(t, otherBoard)

	cancelFirst()
	cancelFirst()
	requireClosed(t, first)
	hub.Publish(changed(boardA))
	requireEvent(t, second, changed(boardA))
	requireNoEvent(t, otherBoard)
}

func TestHubFullQueueDisconnectsOnlySlowSubscriber(t *testing.T) {
	hub := boardevent.NewHub()
	slow, cancelSlow := hub.Subscribe(boardA, userA)
	healthy, cancelHealthy := hub.Subscribe(boardA, userB)
	defer cancelSlow()
	defer cancelHealthy()

	for range 16 {
		hub.Publish(changed(boardA))
		requireEvent(t, healthy, changed(boardA))
	}
	if len(slow) != 16 || cap(slow) != 16 {
		t.Fatalf("queue length/capacity %d/%d", len(slow), cap(slow))
	}
	hub.Publish(changed(boardA))
	requireEvent(t, healthy, changed(boardA))
	for range 16 {
		requireEvent(t, slow, changed(boardA))
	}
	requireClosed(t, slow)
	cancelSlow()
}

func TestHubDeletedIsBufferedBeforeEOF(t *testing.T) {
	hub := boardevent.NewHub()
	events, cancel := hub.Subscribe(boardA, userA)
	defer cancel()
	otherBoard, cancelOther := hub.Subscribe(boardB, userA)
	defer cancelOther()

	hub.Publish(changed(boardA))
	deleted := service.BoardEvent{Kind: service.BoardEventDeleted, BoardID: boardA}
	hub.Publish(deleted)
	requireEvent(t, events, changed(boardA))
	requireEvent(t, events, deleted)
	requireClosed(t, events)
	requireNoEvent(t, otherBoard)
}

func TestHubDisconnectMemberTargetsOnlyBoardAndUser(t *testing.T) {
	hub := boardevent.NewHub()
	first, cancelFirst := hub.Subscribe(boardA, userA)
	second, cancelSecond := hub.Subscribe(boardA, userA)
	otherUser, cancelUser := hub.Subscribe(boardA, userB)
	otherBoard, cancelBoard := hub.Subscribe(boardB, userA)
	defer cancelFirst()
	defer cancelSecond()
	defer cancelUser()
	defer cancelBoard()

	hub.DisconnectMember(boardA, userA)
	requireClosed(t, first)
	requireClosed(t, second)
	requireNoEvent(t, otherUser)
	requireNoEvent(t, otherBoard)
	hub.Publish(changed(boardA))
	hub.Publish(changed(boardB))
	requireEvent(t, otherUser, changed(boardA))
	requireEvent(t, otherBoard, changed(boardB))
}

func TestHubConcurrentPublicationCancellationAndDisconnect(t *testing.T) {
	hub := boardevent.NewHub()
	const count = 8
	channels := make([]<-chan service.BoardEvent, 0, count)
	cancels := make([]func(), 0, count)
	for range count {
		events, cancel := hub.Subscribe(boardA, userA)
		channels = append(channels, events)
		cancels = append(cancels, cancel)
	}

	var wg sync.WaitGroup
	for range count {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for range 100 {
				hub.Publish(changed(boardA))
			}
		}()
	}
	for _, cancel := range cancels {
		wg.Add(1)
		go func() {
			defer wg.Done()
			cancel()
			cancel()
		}()
	}
	wg.Add(1)
	go func() {
		defer wg.Done()
		hub.DisconnectMember(boardA, userA)
	}()
	wg.Wait()
	for _, events := range channels {
		for range events {
		}
	}
}
