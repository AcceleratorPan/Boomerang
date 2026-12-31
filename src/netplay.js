import {TAPS,pack,unpack,intent,immediateInput} from './input.js'

export const STEP=1/120
const PREDICT=24, UNACKED=56, SLOTS=64
const instant=new Set(['throw','recall','cut','push','dash','warp'])

// Each world has its own wall grid. A fuse marks a barrel that may have
// moved, even after water put it out. Swings and slabs can reference walls.
function sameWalls(game,source) {
  if(!game.blocks || source.slabs || source.actors.some(p=>p.hitSet.size)) return false
  return source.blocks.all.every((b,i)=>{
    const other=game.blocks.all[i]
    return b.open===other.open && b.fuse===undefined && other.fuse===undefined
  })
}
// Match state contains plain records, sparse grid cells, contact sets and a
// typed walkability cache. Preserve aliases between players, loans and volleys.
function copy(value,seen) {
  if(value===null || typeof value!=='object') return value
  const previous=seen.get(value)
  if(previous) return previous
  if(ArrayBuffer.isView(value)) return value.slice()
  if(value instanceof Set) {
    const result=new Set()
    seen.set(value,result)
    for(const item of value) result.add(copy(item,seen))
    return result
  }
  const result=Array.isArray(value)?new Array(value.length):Object.create(Object.getPrototypeOf(value))
  seen.set(value,result)
  for(const key of Object.keys(value)) result[key]=copy(value[key],seen)
  return result
}
function restore(game,source) {
  const seen=new Map()
  // Tiles are immutable, and a portal latch compares them by identity.
  seen.set(source.arena,source.arena)
  for(const pad of source.arena.pads) seen.set(pad,pad)
  for(const gate of source.arena.portals) seen.set(gate,gate)
  if(sameWalls(game,source)) seen.set(source.blocks,game.blocks)
  if(game.field && !game.patches.size && !source.patches.size) seen.set(source.field,game.field)
  for(const key of Object.keys(source)) if(key!=='emit') game[key]=copy(source[key],seen)
}
function inputsFor(game,side,local,bits,point) {
  const inputs=[]
  inputs[side]=intent(game,side,unpack(local.bits,local.point))
  inputs[1-side]=intent(game,1-side,unpack(bits,point))
  return inputs
}

export class Rollback {
  constructor(game,side,epoch,send) {
    this.game=game
    this.side=side
    this.epoch=epoch
    this.send=send
    this.frame=this.received=this.acked=this.confirmed=0
    this.sent=this.changed=this.effect=this.pending=this.bank=0
    this.interval=4
    this.local=Array.from({length:SLOTS},()=>({bits:0,point:0}))
    this.peer=Array.from({length:SLOTS},()=>({bits:0,point:0}))
    this.truth=Object.create(Object.getPrototypeOf(game))
    restore(this.truth,game)
    // Local actions give feedback immediately. Confirm damage, loot and other
    // irreversible effects only once, even when several ticks must be replayed.
    this.emit=game.emit
    game.emit=(name,p,data)=>{
      if(p.id!==side || !instant.has(name)) {
        this.effect=this.replaying || this.frame
        return
      }
      if(this.replaying) return
      this.local[this.frame%SLOTS].echo=name
      this.emit(name,p,data)
    }
    this.truth.emit=(name,p,data)=>{
      if(p.id===side && this.local[this.confirmed%SLOTS].echo===name) return
      this.emit(name,p,data)
    }
  }
  get blocked() {
    return this.frame-this.received>=PREDICT || this.frame-this.acked>=UNACKED
  }
  receive(words,read,elapsed=0) {
    const [epoch,last,ack]=words
    const count=(words.length-3)/2
    if(epoch!==this.epoch || !Number.isInteger(count) || count<0 || count>UNACKED ||
      ack>this.frame || last>this.frame+PREDICT || count>last) return
    this.acked=Math.max(this.acked,ack)
    if(last<=this.received || (count && last-count>this.received)) return
    let edge=0
    for(let n=this.received+1;n<=last;n++) {
      const cmd=this.peer[n%SLOTS],prev=this.peer[(n-1)%SLOTS]
      if(count) {
        const i=3+2*(n-last+count-1)
        cmd.bits=words[i]&0xffffff
        cmd.point=words[i+1]
        if(!edge && immediateInput(cmd.bits,prev.bits)) edge=n
      } else {
        cmd.bits=prev.bits&~TAPS
        cmd.point=prev.point
      }
    }
    this.received=last
    if(!read || !edge || this.truth.winner!==undefined) return
    if(edge>this.frame) {
      // Include time earned since the last refresh. Borrow at most the same
      // two ticks as a local move followed by a throw, or wait for the draw.
      if((edge-this.frame-2)*STEP>this.bank+elapsed || edge-this.acked>UNACKED) return
      const cmd=pack(read())
      while(this.frame<edge) {
        this.advance(cmd,this.frame+1===edge)
        cmd[0]&=~TAPS
      }
    }
    this.settle()
    return true
  }
  predict(n) {
    const local=this.local[n%SLOTS],remote=this.peer[Math.min(n,this.received)%SLOTS]
    local.guess=n<=this.received?remote.bits:remote.bits&~TAPS
    local.target=remote.point
    local.inputs=inputsFor(this.game,this.side,local,local.guess,local.target)
    this.game.step(STEP,local.inputs)
  }
  advance([bits,point],immediate=false) {
    this.bank-=STEP
    const prev=this.local[this.frame%SLOTS]
    const cmd=this.local[++this.frame%SLOTS]
    cmd.bits=bits
    cmd.point=point
    cmd.echo=null
    if(bits!==(prev.bits&~TAPS) || prev.point!==point) this.changed=this.frame
    if(immediate) this.flush()
    this.predict(this.frame)
  }
  // The confirmed simulation advances once per tick. Only a wrong prediction
  // needs a copy and replay, so there is no per-tick snapshot or history of worlds.
  settle() {
    if(this.truth.winner!==undefined) return true
    let dirty=false
    while(this.confirmed<Math.min(this.frame,this.received)) {
      const idx=++this.confirmed%SLOTS,local=this.local[idx],remote=this.peer[idx]
      dirty ||= local.guess!==remote.bits || local.target!==remote.point
      // Reuse aim and steering until a mismatch changes the world they used.
      this.truth.step(STEP,dirty?inputsFor(this.truth,this.side,local,remote.bits,remote.point):local.inputs)
      if(this.truth.winner!==undefined) {
        Object.assign(this.game,this.truth,{emit:this.emit})
        this.flush(true)
        return true
      }
    }
    if(dirty) {
      restore(this.game,this.truth)
      for(let n=this.confirmed+1;n<=this.frame;n++) {
        this.replaying=n
        this.predict(n)
      }
      this.replaying=0
    }
    return false
  }
  flush(final=false) {
    // Never postpone a changed input or a predicted hit, pickup or round end.
    if(!final && this.sent>=this.changed && this.sent>=this.effect && this.frame-this.sent<this.interval &&
      (!this.blocked || (this.frame===this.sent && performance.now()-this.lastSent<32))) return
    const count=this.changed>this.acked?this.frame-this.acked:0
    const packet=new Uint32Array(3+2*count)
    packet[0]=this.epoch
    packet[1]=this.frame
    packet[2]=this.received
    for(let i=0;i<count;i++) {
      const cmd=this.local[(this.acked+1+i)%SLOTS]
      packet[3+2*i]=cmd.bits
      packet[4+2*i]=cmd.point
    }
    // Measure loss from a packet that actually went out, not from unsent
    // ticks or an older ACK on the relay while switching back to direct.
    if(this.acked>=this.pending) this.pending=this.frame
    const relay=this.send(packet,final || this.blocked,(this.frame-this.pending)*STEP*1000,this.changed)
    if(relay) this.pending=0
    // Reserve one-way transit plus 50 ms of jitter inside the prediction
    // window. On an unordered path, keep repairing losses every four ticks.
    const transit=Math.ceil((relay?.ms??Infinity)/(2000*STEP))
    this.interval=Math.max(4,PREDICT-6-transit)
    this.sent=this.frame
    this.lastSent=performance.now()
  }
  // A move and a throw often arrive between the same two draws. Charge both
  // ticks to the next draw so rapid input cannot speed up the simulation.
  press(read,action) {
    if(this.truth.winner!==undefined || this.blocked || this.bank<(action?-STEP:0)) return
    this.advance(pack(read()),true)
    return true
  }
  step(elapsed,read) {
    if(this.settle()) return true
    // Recover time after a slow render without accumulating a backlog while stalled.
    this.bank=Math.min(this.bank+elapsed,10*STEP)
    if(this.received>this.frame+4) this.bank=Math.max(this.bank,Math.min(10,this.received-this.frame)*STEP)
    if(this.bank>=STEP && !this.blocked) {
      const cmd=pack(read())
      while(this.bank>=STEP && !this.blocked) {
        this.advance(cmd)
        cmd[0]&=~TAPS
      }
      if(this.settle()) return true
    }
    if(this.blocked) this.bank=0
    this.flush()
    return false
  }
}
