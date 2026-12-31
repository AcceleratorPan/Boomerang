package main

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"
)

func TestRoom(t *testing.T) {
	s := httptest.NewServer(newLobby())
	defer s.Close()
	url := "ws" + strings.TrimPrefix(s.URL, "http") + "/boomerang/ws"
	dialer := websocket.Dialer{Subprotocols: []string{protocol}}
	if _, res, err := dialer.Dial(url, http.Header{"Origin": {"https://example.org"}}); err == nil || res == nil || res.StatusCode != http.StatusUnauthorized {
		t.Fatalf("unexpected origin response: %v, %v", res, err)
	}
	open := func(msg string) *websocket.Conn {
		t.Helper()
		c, _, err := dialer.Dial(url, http.Header{"Origin": {origin}})
		if err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { c.Close() })
		c.SetReadDeadline(time.Now().Add(3 * time.Second))
		if err = c.WriteMessage(websocket.TextMessage, []byte(msg)); err != nil {
			t.Fatal(err)
		}
		return c
	}
	read := func(c *websocket.Conn, kind int) []byte {
		t.Helper()
		k, p, err := c.ReadMessage()
		if err != nil || k != kind {
			t.Fatalf("packet type %d: %v", k, err)
		}
		return p
	}
	closed := func(c *websocket.Conn, code int) {
		t.Helper()
		if _, _, err := c.ReadMessage(); !websocket.IsCloseError(err, code) {
			t.Fatalf("expected close %d, got %v", code, err)
		}
	}
	host := open("create")
	code := string(read(host, websocket.TextMessage))
	if len(code) != 6 {
		t.Fatal("invalid room code")
	}
	guest := open(code)
	if string(read(host, websocket.TextMessage)) != "0" || string(read(guest, websocket.TextMessage)) != "1" {
		t.Fatal("seat mismatch")
	}
	closed(open(code), 4004)
	packet := []byte{9, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0}
	if err := guest.WriteMessage(websocket.BinaryMessage, packet); err != nil {
		t.Fatal(err)
	}
	if !bytes.Equal(read(host, websocket.BinaryMessage), packet) {
		t.Fatal("input packet changed")
	}
	if err := host.WriteMessage(websocket.TextMessage, []byte(`["pause",true]`)); err != nil {
		t.Fatal(err)
	}
	if string(read(guest, websocket.TextMessage)) != `["pause",true]` {
		t.Fatal("control packet changed")
	}
	host.Close()
	closed(guest, 4001)
}
