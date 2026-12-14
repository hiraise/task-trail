package v1_test

import (
	"bufio"
	"context"
	"encoding/json"
	"errors"
	"io"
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

func openBoardStream(t *testing.T, s *apitest.Server, boardID string) *bufio.Reader {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	t.Cleanup(cancel)
	_, res, err := s.Stream(ctx, "/v1/boards/"+boardID+"/events")
	if err != nil {
		t.Fatal(err)
	}
	if res.StatusCode != http.StatusOK {
		t.Fatalf("stream status %d", res.StatusCode)
	}
	reader := bufio.NewReader(res.Body)
	retry, err := readBoardStreamFrame(reader)
	if err != nil || retry.retry != "3000" {
		t.Fatalf("initial frame %q, error %v", retry.raw, err)
	}
	return reader
}

func requireBoardEvent(t *testing.T, reader *bufio.Reader, kind, boardID string) boardStreamFrame {
	t.Helper()
	frame, err := readBoardStreamFrame(reader)
	if err != nil {
		t.Fatal(err)
	}
	if frame.event != kind || frame.data != `{"boardId":"`+boardID+`"}` {
		t.Fatalf("event frame %+v", frame)
	}
	return frame
}

func requireBoardStreamEOF(t *testing.T, reader *bufio.Reader) {
	t.Helper()
	frame, err := readBoardStreamFrame(reader)
	if !errors.Is(err, io.EOF) {
		t.Fatalf("stream frame %q, error %v, want EOF", frame.raw, err)
	}
}

func TestBoardEventsVisibleMutations(t *testing.T) {
	s := apitest.New(t, contract.Load(t))
	_, _, _, design, backend := boardTeam(t, s)
	created := createBoard(t, s, "Релиз", []string{design, backend})
	moved := createTask(t, s, design, "Кнопка", "")
	label := createLabel(t, s, design, "Баг", "red")
	reader := openBoardStream(t, s, created.ID)
	mutations := []struct {
		name   string
		method string
		path   string
		body   any
	}{
		{"task move", http.MethodPatch, "/v1/tasks/" + moved.ID + "/project", map[string]any{"projectId": backend}},
		{"project update", http.MethodPatch, "/v1/projects/" + design, map[string]any{"name": "Дизайн 2"}},
		{"project member addition", http.MethodPost, "/v1/projects/" + backend + "/members", map[string]any{"emails": []string{"ivan@example.com"}}},
		{"label update", http.MethodPatch, "/v1/projects/" + design + "/labels/" + label.ID, map[string]any{"name": "Ошибка"}},
		{"profile rename", http.MethodPatch, "/v1/users/me", map[string]any{"username": "Новое имя"}},
		{"profile avatar", http.MethodPatch, "/v1/users/me/avatar", avatar("photo.png", pngImage(t))},
	}
	for _, mutation := range mutations {
		t.Run(mutation.name, func(t *testing.T) {
			rec := s.Do(mutation.method, mutation.path, mutation.body)
			apitest.RequireStatus(t, rec, http.StatusOK)
			requireBoardEvent(t, reader, "changed", created.ID)
		})
	}
}

func TestBoardEventsMemberRemovalAndLeave(t *testing.T) {
	for _, removal := range []bool{true, false} {
		name := "leave"
		if removal {
			name = "removal"
		}
		t.Run(name, func(t *testing.T) {
			s := apitest.New(t, contract.Load(t))
			_, ivan, _, design, _ := boardTeam(t, s)
			created := createBoard(t, s, "Релиз", []string{design}, ivan.ID)
			owner := openBoardStream(t, s, created.ID)
			login(t, s, "ivan@example.com", password)
			member := openBoardStream(t, s, created.ID)
			if removal {
				login(t, s, "admin@example.com", password)
				apitest.RequireStatus(t, s.Do(http.MethodDelete,
					"/v1/boards/"+created.ID+"/members/"+ivan.ID, nil), http.StatusNoContent)
			} else {
				apitest.RequireStatus(t, s.Do(http.MethodDelete,
					"/v1/boards/"+created.ID+"/leave", nil), http.StatusNoContent)
			}

			requireBoardEvent(t, owner, "changed", created.ID)
			requireBoardStreamEOF(t, member)
		})
	}
}

func TestBoardEventsDeletionClosesStream(t *testing.T) {
	s := apitest.New(t, contract.Load(t))
	registerAdmin(t, s)
	projectID := createProject(t, s, "Дизайн").Project.ID
	created := createBoard(t, s, "Релиз", []string{projectID})
	reader := openBoardStream(t, s, created.ID)

	apitest.RequireStatus(t, s.Do(http.MethodDelete, "/v1/boards/"+created.ID, nil), http.StatusNoContent)
	requireBoardEvent(t, reader, "deleted", created.ID)
	requireBoardStreamEOF(t, reader)
	rec := s.Do(http.MethodGet, "/v1/boards/"+created.ID+"/events", nil)
	apitest.RequireError(t, rec, http.StatusNotFound, "NOT_FOUND")
}
