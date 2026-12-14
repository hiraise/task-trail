package v1

import (
	"bytes"
	"testing"

	"task-trail/test/contract"
)

func TestBoardEventHeartbeatFrame(t *testing.T) {
	contract.Load(t)
	var output bytes.Buffer
	flushes := 0
	writer := boardEventFrameWriter{writer: &output, flush: func() { flushes++ }}
	if err := writer.write(boardEventHeartbeatFrame); err != nil {
		t.Fatal(err)
	}
	if output.String() != ": keep-alive\n\n" || flushes != 1 {
		t.Fatalf("heartbeat %q, flushes %d", output.String(), flushes)
	}
}
