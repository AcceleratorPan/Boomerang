// A room lives for one pair of sockets. Signaling and round boundaries always
// use WSS. Either input path can deliver the same numbered ticks.
function path(channel) {
  channel.binaryType='arraybuffer'
  return {channel,samples:[],seq:0,sent:0,pong:0,ms:Infinity}
}
export class Pair {
  constructor(code,ui) {
    this.ui=ui
    this.openRelay(code,true)
  }
  openRelay(code,retry) {
    const {ui}=this
    const url=new URL('ws',location.href)
    url.protocol=location.protocol==='https:'?'wss:':'ws:'
    const ws=new WebSocket(url,'spin-1')
    this.relay=path(ws)
    // Only retry the handshake. Replaying a sent room code can evict the pair.
    const timeout=()=>this.close(1006)
    this.pending=setTimeout(()=>{
      if(!retry) return timeout()
      ws.onopen=ws.onclose=ws.onmessage=null
      ws.close()
      this.openRelay(code,false)
    },retry?4000:8000)
    ws.onopen=()=>{
      clearTimeout(this.pending)
      this.pending=setTimeout(timeout,10000)
      ws.send(code||'create')
    }
    ws.onclose=e=>this.close(e.code)
    ws.onmessage=({data})=>{
      if(this.side===undefined) {
        clearTimeout(this.pending)
        if(data!=='0' && data!=='1') return ui.waiting(data)
        this.side=Number(data)
        this.route=this.relay
        this.probe()
        this.timer=setInterval(()=>this.probe(),500)
        this.connect()
        ui.paired()
      } else if(typeof data==='string') {
        let msg
        try {msg=JSON.parse(data)} catch {return this.close(1008)}
        if(!Array.isArray(msg)) return this.close(1008)
        if(msg[0]==='ice' || msg[0]==='sdp') this.signal(...msg)
        else ui.control(...msg)
      } else this.receive(this.relay,data)
    }
  }
  send(...message) {
    if(this.relay.channel.readyState===WebSocket.OPEN) this.relay.channel.send(JSON.stringify(message))
  }
  async connect() {
    if(!window.RTCPeerConnection) return
    try {
      const pc=this.pc=new RTCPeerConnection({iceServers:[{urls:'stun:game.acceleratorpan.cn:3478'}]})
      pc.onicecandidate=({candidate})=>{if(candidate) this.send('ice',candidate)}
      pc.onconnectionstatechange=()=>{
        if(pc.connectionState==='failed') this.dropDirect()
      }
      const listen=channel=>{
        const direct=this.direct=path(channel)
        channel.onopen=()=>this.ping(direct)
        channel.onmessage=e=>this.receive(direct,e.data)
        channel.onclose=()=>this.dropDirect()
      }
      if(this.side===0) {
        listen(pc.createDataChannel('input',{ordered:false,maxRetransmits:0}))
        await pc.setLocalDescription()
        this.send('sdp',pc.localDescription)
      } else pc.ondatachannel=e=>listen(e.channel)
    } catch {this.dropDirect()}
  }
  signal(type,value) {
    const pc=this.pc
    if(!pc) return
    // Apply trickled candidates in signaling order, after the remote description.
    this.signals=(this.signals||Promise.resolve()).then(async()=>{
      if(pc!==this.pc) return
      if(type==='ice') await pc.addIceCandidate(value)
      else {
        await pc.setRemoteDescription(value)
        if(this.side===1) {
          await pc.setLocalDescription()
          this.send('sdp',pc.localDescription)
        }
      }
    }).catch(()=>this.dropDirect())
  }
  dropDirect() {
    const pc=this.pc
    this.direct=this.pc=null
    pc?.close()
    this.choose()
  }
  ping(p) {
    if(p.channel.readyState!=='open' && p.channel.readyState!==WebSocket.OPEN) return
    if(p.sent>p.pong) p.samples.length=0
    p.sent=performance.now()
    p.channel.send(new Uint32Array([0,++p.seq]))
  }
  probe() {
    // Probe both paths rapidly only while choosing between viable routes.
    const interval=this.route===this.direct?7900:this.direct?.channel.readyState==='open'?0:1900
    if(!this.relay.seq || performance.now()-this.relay.sent>=interval) {
      if(interval) this.relay.samples.length=0
      this.ping(this.relay)
    }
    if(this.direct) this.ping(this.direct)
    this.choose()
  }
  choose() {
    const d=this.direct,r=this.relay
    this.route=d && d.samples.length>=2 && d.ms<=r.ms+2?d:r
    if(!this.closed) this.ui.status(this.route!==r,Math.round(this.route.ms))
  }
  receive(p,data) {
    if(this.closed || (p!==this.relay && p!==this.direct) || !(data instanceof ArrayBuffer) ||
      data.byteLength%4 || data.byteLength>460) return
    const words=new Uint32Array(data)
    if(words.length!==2) return this.ui.input(words)
    if(!words[0]) {
      words[0]=1
      p.channel.send(words)
    } else if(words[0]===1 && words[1]===p.seq && p.pong!==p.sent) {
      const now=performance.now()
      p.pong=p.sent
      p.samples.push(now-p.sent)
      if(p.samples.length>6) p.samples.shift()
      p.ms=Math.max(...p.samples)
      this.choose()
      if(p===this.direct && p.samples.length===1) this.ping(p)
    }
  }
  input(words,reliable,unconfirmedMs,changed) {
    // ICE can still report "connected" during a one-way outage. Don't wait
    // for its timeout or exhaust the prediction window before relaying.
    if(this.route===this.direct && unconfirmedMs>this.direct.ms+90) {
      this.direct.samples.length=0
      this.choose()
    }
    const route=this.route
    const direct=!reliable && route===this.direct && route.channel.readyState==='open' &&
      route.channel.bufferedAmount<8192
    const channel=direct?route.channel:this.relay.channel
    if(!direct && channel.readyState!==WebSocket.OPEN) return
    if(!reliable && channel.bufferedAmount>=8192) return
    if(!direct) {
      // WSS preserves order, so discard history already sent on this socket.
      // Direct packets still carry everything since the peer's actual ACK.
      const epoch=words[0],frame=words[1]
      if(epoch===this.relay.epoch && !reliable) {
        const count=changed>this.relay.frame?frame-this.relay.frame:0
        const offset=words.length-3-2*count
        if(offset>0) words=words.copyWithin(offset,0,3).subarray(offset)
      }
      this.relay.epoch=epoch
      this.relay.frame=frame
    }
    channel.send(words)
    if(route===this.relay) return route
  }
  close(reason) {
    if(this.closed) return
    this.closed=true
    clearTimeout(this.pending)
    clearInterval(this.timer)
    this.dropDirect()
    this.relay.channel.onmessage=null
    this.relay.channel.close()
    if(reason) this.ui.ended(reason)
  }
}
