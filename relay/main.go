package main

import (
	"bytes"
	"crypto/rand"
	"log"
	"net/http"
	"sync"
	"sync/atomic"
	"time"
	"unicode/utf8"

	"github.com/gorilla/websocket"
)

const origin = "https://game.acceleratorpan.cn"
const protocol = "spin-1"

type client struct {
	*websocket.Conn
	peer atomic.Pointer[client]
}

type lobby struct {
	rooms sync.Map // room code -> single host handoff
	slots chan struct{}
}

func newLobby() *lobby {
	return &lobby{slots: make(chan struct{}, 128)}
}

func roomCode() string {
	const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	var b [6]byte
	rand.Read(b[:])
	for i := range b {
		b[i] = alphabet[b[i]&31]
	}
	return string(b[:])
}

func (p *client) end(code int) {
	p.WriteControl(websocket.CloseMessage, websocket.FormatCloseMessage(code, ""), time.Now().Add(time.Second))
	p.Close()
}

func (p *client) send(kind int, data []byte) error {
	p.SetWriteDeadline(time.Now().Add(2 * time.Second))
	return p.WriteMessage(kind, data)
}

func (p *client) heartbeat(done <-chan struct{}) {
	ticker := time.NewTicker(15 * time.Second)
	defer ticker.Stop()
	expires := time.Now().Add(10 * time.Minute)
	for {
		select {
		case <-done:
			return
		case now := <-ticker.C:
			if p.peer.Load() == nil && !now.Before(expires) {
				p.end(4008)
				return
			}
			if p.WriteControl(websocket.PingMessage, nil, now.Add(time.Second)) != nil {
				p.Close()
				return
			}
		}
	}
}

var upgrade = websocket.Upgrader{
	Subprotocols: []string{protocol},
	CheckOrigin:  func(r *http.Request) bool { return r.Header.Get("Origin") == origin },
}

func (l *lobby) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if r.URL.Path != "/boomerang/ws" {
		http.NotFound(w, r)
		return
	}
	if !upgrade.CheckOrigin(r) || r.Header.Get("Sec-WebSocket-Protocol") != protocol {
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	select {
	case l.slots <- struct{}{}:
		defer func() { <-l.slots }()
	default:
		w.WriteHeader(http.StatusTooManyRequests)
		return
	}
	conn, err := upgrade.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	p := &client{Conn: conn}
	defer func() {
		p.Close()
		if peer := p.peer.Load(); peer != nil {
			peer.end(4001)
		}
	}()
	p.SetReadLimit(16384)
	p.SetReadDeadline(time.Now().Add(15 * time.Second))
	kind, data, err := p.ReadMessage()
	if err != nil {
		return
	}
	if kind != websocket.TextMessage || len(data) > 6 {
		p.end(1008)
		return
	}
	code := string(data)
	if code == "create" {
		// Publish the host only after its code has been sent. No network
		// write holds a lock shared by other rooms.
		invite := make(chan *client, 1)
		for {
			code = roomCode()
			if _, used := l.rooms.LoadOrStore(code, invite); !used {
				break
			}
		}
		defer l.rooms.CompareAndDelete(code, invite)
		if p.send(websocket.TextMessage, []byte(code)) != nil {
			close(invite)
			return
		}
		invite <- p
	} else {
		var host *client
		if invite, ok := l.rooms.LoadAndDelete(code); ok {
			host = <-invite.(chan *client)
		}
		if host == nil {
			p.end(4004)
			return
		}
		// Send the guest's seat before allowing the host to relay to it.
		p.peer.Store(host)
		if p.send(websocket.TextMessage, []byte("1")) != nil {
			return
		}
		host.peer.Store(p)
		if host.send(websocket.TextMessage, []byte("0")) != nil {
			return
		}
	}
	p.SetReadDeadline(time.Now().Add(32 * time.Second))
	p.SetPongHandler(func(string) error { return p.SetReadDeadline(time.Now().Add(32 * time.Second)) })
	done := make(chan struct{})
	defer close(done)
	go p.heartbeat(done)

	// One reader writes directly to the other socket. Reuse its payload buffer
	// and apply backpressure at the write instead of enqueuing stale inputs.
	var buf bytes.Buffer
	start := time.Now()
	messages, size := 0, 0
	for {
		kind, reader, err := p.NextReader()
		if err != nil {
			return
		}
		buf.Reset()
		if _, err := buf.ReadFrom(reader); err != nil {
			return
		}
		now := time.Now()
		if now.Sub(start) >= time.Second {
			start = now
			messages, size = 0, 0
		}
		messages++
		size += buf.Len()
		peer := p.peer.Load()
		if peer == nil || messages > 180 || size > 128*1024 ||
			(kind == websocket.BinaryMessage && (buf.Len() < 8 || buf.Len() > 460 || buf.Len()%4 != 0)) ||
			(kind == websocket.TextMessage && !utf8.Valid(buf.Bytes())) {
			p.end(1008)
			return
		}
		if peer.send(kind, buf.Bytes()) != nil {
			return
		}
	}
}

func main() {
	server := http.Server{Addr: "127.0.0.1:3336", Handler: newLobby(), ReadHeaderTimeout: 5 * time.Second, MaxHeaderBytes: 16384}
	log.Fatal(server.ListenAndServe())
}
