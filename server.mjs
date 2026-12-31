import {randomBytes} from 'node:crypto'
import {WebSocket,WebSocketServer} from 'ws'

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const roomCode=()=>Array.from(randomBytes(6),b=>alphabet[b&31]).join('')

export function serve(port=3336,origin='https://game.acceleratorpan.cn') {
  const rooms=new Map()
  const server=new WebSocketServer({
    host:'127.0.0.1',port,path:'/boomerang/ws',maxPayload:16384,
    verifyClient:info=>info.origin===origin && info.req.headers['sec-websocket-protocol']==='spin-1' &&
      server.clients.size<128
  })
  server.on('connection',socket=>{
    let since=Date.now(),bytes=0,messages=0
    socket.expires=since+15000
    socket.alive=true
    socket.on('pong',()=>{socket.alive=true})
    socket.on('error',()=>socket.terminate())
    socket.on('close',()=>{
      if(rooms.get(socket.code)===socket) rooms.delete(socket.code)
      socket.peer?.close(4001)
    })
    socket.on('message',(data,binary)=>{
      const now=Date.now()
      if(now-since>=1000) {since=now;messages=bytes=0}
      bytes+=data.length
      if(++messages>180 || bytes>128*1024) return socket.close(1008)
      const peer=socket.peer
      if(peer) {
        if(peer.readyState!==WebSocket.OPEN) return
        // Forward the original buffer. No simulation, JSON, compression or per-room timer.
        if(binary && (data.length<8 || data.length>460 || data.length%4)) return socket.close(1008)
        if(peer.bufferedAmount>32768) return peer.close(1013)
        peer.send(data,{binary})
        return
      }
      if(binary || socket.code || data.length>6) return socket.close(1008)
      const code=data.toString()
      if(code==='create') {
        do socket.code=roomCode()
        while(rooms.has(socket.code))
        rooms.set(socket.code,socket)
        socket.expires=now+600000
        return socket.send(socket.code)
      }
      const host=rooms.get(code)
      if(host?.readyState!==WebSocket.OPEN) return socket.close(4004)
      rooms.delete(code)
      socket.peer=host
      host.peer=socket
      host.send('0')
      socket.send('1')
    })
  })
  const heartbeat=setInterval(()=>{
    const now=Date.now()
    for(const s of server.clients) {
      if(!s.alive) {s.terminate();continue}
      if(!s.peer && now>=s.expires) {s.close(4008);continue}
      s.alive=false
      s.ping()
    }
  },15000)
  server.on('close',()=>clearInterval(heartbeat))
  return server
}

if(import.meta.main) serve()
