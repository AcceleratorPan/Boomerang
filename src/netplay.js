import {Grid,Walls} from './arena.js'
import {TAPS,pack,unpack,intent,immediateInput} from './input.js'

export const STEP=1/120
const PREDICT=24, UNACKED=56, SLOTS=64
const instant=new Set(['throw','recall','cut','push','dash','warp'])

// Clone the whole graph together: tiles, loans, split volleys and collision sets
// contain shared references. Only the two spatial indices need their methods back.
function restore(game,source) {
  const {emit,...state}=source
  Object.assign(game,structuredClone(state))
  Object.setPrototypeOf(game.blocks,Walls.prototype)
  Object.setPrototypeOf(game.field,Grid.prototype)
}
function simulate(game,side,local,bits,point) {
  const inputs=[]
  inputs[side]=intent(game,side,unpack(local.bits,local.point))
  inputs[1-side]=intent(game,1-side,unpack(bits,point))
  game.step(STEP,inputs)
}

export class Rollback {
  constructor(game,side,epoch,send) {
    this.game=game
    this.side=side
    this.epoch=epoch
    this.send=send
    this.frame=this.received=this.acked=this.confirmed=0
    this.sent=this.changed=this.bank=0
    this.local=Array.from({length:SLOTS},()=>({bits:0,point:0}))
    this.peer=Array.from({length:SLOTS},()=>({bits:0,point:0}))
    this.truth=Object.create(Object.getPrototypeOf(game))
    restore(this.truth,game)
    // Local actions give feedback immediately. Confirm damage, loot and other
    // irreversible effects only once, even when several ticks must be replayed.
    this.emit=game.emit
    game.emit=(name,p,data)=>{
      if(this.replaying || p.id!==side || !instant.has(name)) return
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
  receive(words,read) {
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
    // An input can arrive just before its local tick. Use the same bounded
    // credit as a local press, and settle late inputs without waiting for rAF.
    if(edge>this.frame) this.press(read,false)
    if(edge>this.frame) return
    this.settle()
    return true
  }
  predict(n) {
    const local=this.local[n%SLOTS],remote=this.peer[Math.min(n,this.received)%SLOTS]
    local.guess=n<=this.received?remote.bits:remote.bits&~TAPS
    local.target=remote.point
    simulate(this.game,this.side,local,local.guess,local.target)
  }
  advance([bits,point],immediate=false) {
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
      simulate(this.truth,this.side,local,remote.bits,remote.point)
      if(this.truth.winner!==undefined) {
        Object.assign(this.game,this.truth,{emit:this.emit})
        this.flush(true)
        return true
      }
    }
    if(dirty) {
      restore(this.game,this.truth)
      this.replaying=true
      for(let n=this.confirmed+1;n<=this.frame;n++) this.predict(n)
      this.replaying=false
    }
    return false
  }
  flush(final=false) {
    // Any packet can repair a lost or reordered input. Acknowledged steady
    // controls need only the three-word header, at 30 Hz rather than 120 Hz.
    if(!final && this.sent>=this.changed && this.frame-this.sent<4 &&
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
    this.send(packet,final || this.blocked,(this.frame-this.acked)*STEP*1000)
    this.sent=this.frame
    this.lastSent=performance.now()
  }
  // A move and a throw often arrive between the same two draws. Charge both
  // ticks to the next draw so rapid input cannot speed up the simulation.
  press(read,action) {
    if(this.truth.winner!==undefined || this.blocked || this.bank<(action?-STEP:0)) return
    this.bank-=STEP
    this.advance(pack(read()),true)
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
        this.bank-=STEP
      }
      if(this.settle()) return true
    }
    if(this.blocked) this.bank=0
    this.flush()
    return false
  }
}
