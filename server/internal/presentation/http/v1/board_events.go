package v1

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"task-trail/internal/domain/entity"
	"task-trail/internal/domain/service"

	"github.com/gin-gonic/gin"
)

const (
	boardEventRetryFrame     = "retry: 3000\n\n"
	boardEventHeartbeatFrame = ": keep-alive\n\n"
	boardEventHeartbeat      = 20 * time.Second
	boardEventLifetime       = 10 * time.Minute
)

type boardEventFrameWriter struct {
	writer io.Writer
	flush  func()
}

func (w boardEventFrameWriter) write(frame string) error {
	if _, err := io.WriteString(w.writer, frame); err != nil {
		return err
	}
	w.flush()
	return nil
}

func boardEventFrame(event service.BoardEvent) (string, error) {
	data, err := json.Marshal(struct {
		BoardID entity.BoardID `json:"boardId"`
	}{BoardID: event.BoardID})
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("event: %s\ndata: %s\n\n", event.Kind, data), nil
}

func (r *boardRoutes) events(c *gin.Context) {
	boardID, err := pathID(c, "boardId")
	if err != nil {
		_ = c.Error(err)
		return
	}
	userID := r.userID(c)
	// Subscribe before the access check so deletion or member removal between them closes this stream too.
	events, cancel := r.eventSubscriber.Subscribe(entity.BoardID(boardID), entity.UserID(userID))
	defer cancel()
	if _, err := r.services.Get.Execute(c, userID, boardID); err != nil {
		_ = c.Error(err)
		return
	}

	c.Header("Content-Type", "text/event-stream")
	c.Header("Cache-Control", "no-cache")
	c.Header("X-Accel-Buffering", "no")
	c.Status(http.StatusOK)
	writer := boardEventFrameWriter{writer: c.Writer, flush: c.Writer.Flush}
	if err := writer.write(boardEventRetryFrame); err != nil {
		return
	}

	heartbeat := time.NewTicker(boardEventHeartbeat)
	defer heartbeat.Stop()
	lifetime := time.NewTimer(boardEventLifetime)
	defer lifetime.Stop()
	for {
		select {
		case <-c.Request.Context().Done():
			return
		case <-heartbeat.C:
			if err := writer.write(boardEventHeartbeatFrame); err != nil {
				return
			}
		case <-lifetime.C:
			return
		case event, ok := <-events:
			if !ok {
				return
			}
			frame, err := boardEventFrame(event)
			if err != nil {
				return
			}
			if err := writer.write(frame); err != nil {
				return
			}
			if event.Kind == service.BoardEventDeleted {
				return
			}
		}
	}
}
