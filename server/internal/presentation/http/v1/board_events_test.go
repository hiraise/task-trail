package v1_test

import (
	"bufio"
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"task-trail/test/apitest"
	"task-trail/test/contract"
)

type boardStreamFrame struct {
	raw   string
	event string
	data  string
	retry string
}

func readBoardStreamFrame(reader *bufio.Reader) (boardStreamFrame, error) {
	var frame boardStreamFrame
	for {
		line, err := reader.ReadString('\n')
		frame.raw += line
		if err != nil {
			return frame, err
		}
		trimmed := strings.TrimSuffix(strings.TrimSuffix(line, "\n"), "\r")
		if trimmed == "" {
			return frame, nil
		}
		switch {
		case strings.HasPrefix(trimmed, "event:"):
			frame.event = strings.TrimSpace(strings.TrimPrefix(trimmed, "event:"))
		case strings.HasPrefix(trimmed, "data:"):
			frame.data = strings.TrimSpace(strings.TrimPrefix(trimmed, "data:"))
		case strings.HasPrefix(trimmed, "retry:"):
			frame.retry = strings.TrimSpace(strings.TrimPrefix(trimmed, "retry:"))
		}
	}
}

func TestBoardEventsRejectsGuest(t *testing.T) {
	s := apitest.New(t, contract.Load(t))
	rec := s.Do(http.MethodGet, "/v1/boards/8d0c1f0e-6f2a-4b8e-9a1c-0d2e3f4a5b6c/events", nil)
	apitest.RequireError(t, rec, http.StatusUnauthorized, "UNAUTHENTICATED")
}

func TestBoardEventsRejectsNonMember(t *testing.T) {
	s := apitest.New(t, contract.Load(t))
	_, _, _, design, _ := boardTeam(t, s)
	created := createBoard(t, s, "Релиз", []string{design})
	login(t, s, "petr@example.com", password)
	rec := s.Do(http.MethodGet, "/v1/boards/"+created.ID+"/events", nil)
	apitest.RequireError(t, rec, http.StatusNotFound, "NOT_FOUND")
	if contentType := rec.Header().Get("Content-Type"); !strings.HasPrefix(contentType, "application/json") {
		t.Fatalf("error Content-Type %q, body %q", contentType, rec.Body.String())
	}
}

func TestBoardEventsRetryRenameAndCancellation(t *testing.T) {
	validator := contract.Load(t)
	s := apitest.New(t, validator)
	registerAdmin(t, s)
	projectID := createProject(t, s, "Дизайн").Project.ID
	created := createBoard(t, s, "Релиз", []string{projectID})
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	req, res, err := s.Stream(ctx, "/v1/boards/"+created.ID+"/events")
	if err != nil {
		t.Fatal(err)
	}
	if res.StatusCode != http.StatusOK || res.Header.Get("Content-Type") != "text/event-stream" ||
		res.Header.Get("Cache-Control") != "no-cache" || res.Header.Get("X-Accel-Buffering") != "no" {
		t.Fatalf("stream response %d, headers %v", res.StatusCode, res.Header)
	}
	reader := bufio.NewReader(res.Body)
	retry, err := readBoardStreamFrame(reader)
	if err != nil {
		t.Fatal(err)
	}
	if retry.raw != "retry: 3000\n\n" || retry.retry != "3000" {
		t.Fatalf("initial frame %q", retry.raw)
	}

	rec := s.Do(http.MethodPatch, "/v1/boards/"+created.ID, map[string]any{"name": "Релиз 2"})
	apitest.RequireStatus(t, rec, http.StatusOK)
	changed, err := readBoardStreamFrame(reader)
	if err != nil {
		t.Fatal(err)
	}
	wantFrame := "event: changed\ndata: {\"boardId\":\"" + created.ID + "\"}\n\n"
	if changed.raw != wantFrame || changed.event != "changed" {
		t.Fatalf("changed frame %q, expected %q", changed.raw, wantFrame)
	}
	var data map[string]string
	if err := json.Unmarshal([]byte(changed.data), &data); err != nil {
		t.Fatal(err)
	}
	if len(data) != 1 || data["boardId"] != created.ID || strings.Contains(changed.raw, "\nid:") {
		t.Fatalf("event data %v, raw frame %q", data, changed.raw)
	}
	validator.CheckStream(t, req, res.StatusCode, res.Header, []byte(retry.raw+changed.raw))

	cancel()
	if _, err := readBoardStreamFrame(reader); err == nil {
		t.Fatal("stream read succeeded after request cancellation")
	}
	if strings.Contains(retry.raw+changed.raw, `"code"`) {
		t.Fatal("JSON error middleware corrupted the event stream")
	}
}
