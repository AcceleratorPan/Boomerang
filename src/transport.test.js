import test from 'node:test'
import assert from 'node:assert/strict'
import {Pair} from './transport.js'
import {Rollback,STEP} from './netplay.js'
import {Match} from './match.js'

const idle=()=>({x:0,z:0,flags:0})
function room() {
  const wire=[]
  const channel=readyState=>({readyState,bufferedAmount:0,send:words=>wire.push(words)})
  const relay={channel:channel(WebSocket.OPEN),ms:52}
  const direct={channel:channel('open'),samples:[1,1],ms:1}
  const pair=Object.assign(Object.create(Pair.prototype),{relay,direct,route:relay,ui:{status(){}}})
  const game=new Match({humans:2,picks:[0,1],seed:521})
  const link=new Rollback(game,0,9,pair.input.bind(pair))
  return {wire,pair,link}
}

test('Ordered controls omit repeats, preserve an intervening lost direct turn and reset on a new round',()=>{
  const {wire,pair,link}=room()
  for(let i=0;i<15;i++) link.step(STEP,()=>({...idle(),x:1}))
  assert.deepEqual(wire.map(p=>[p[1],p.length]),[[1,5],[15,3]])
  link.step(STEP,idle)
  assert.equal(wire[2].length,5)
  pair.choose()
  link.step(STEP,()=>({...idle(),x:-1}))
  assert.equal(pair.route,pair.direct)
  assert.equal(wire[3].length,3+2*17)
  pair.route=pair.relay
  link.step(STEP,idle)
  assert.equal(wire[4].length,7)
  const remote=new Rollback(new Match({humans:2,picks:[0,1],seed:521}),1,9,()=>{})
  for(const index of [0,1,2,4]) remote.receive(wire[index])
  assert.equal(remote.received,18)
  assert.equal(remote.peer[17].bits<<16>>24,-127)
  assert.equal(remote.peer[18].bits,0)
  pair.input(new Uint32Array([10,1,0,1,0]),false,0,1)
  assert.deepEqual([...wire.at(-1)],[10,1,0,1,0])
})

test('A fresh direct packet gets its ACK window, a silent path still falls back before blocking',()=>{
  const {wire,pair,link}=room()
  pair.choose()
  for(let n=1;n<=12;n++) {
    if(n===4) link.receive(new Uint32Array([9,3,1]))
    link.step(STEP,n<4?()=>({...idle(),x:1}):idle)
  }
  assert.equal(pair.route,pair.direct)
  assert.equal(wire.at(-1)[1],12)
  for(let n=13;n<=16;n++) link.step(STEP,idle)
  assert.equal(pair.route,pair.relay)
  assert.equal(link.blocked,false)
})

test('A predicted hit sends a checkpoint before the next quiet relay update',()=>{
  const {wire,link}=room()
  const walk=()=>({...idle(),x:1})
  link.step(STEP,walk)
  link.game.zone.start=-23
  link.step(STEP,walk)
  assert.ok(link.game.players[0].hp<3)
  assert.deepEqual(wire.map(p=>p[1]),[1,2])
})

test('Retry a stalled handshake once, never replay a room code or expire an invitation',t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const sockets=[],sent=[],ended=[]
  const original=globalThis.WebSocket
  globalThis.location=new URL('https://game.acceleratorpan.cn/boomerang/')
  globalThis.WebSocket=class {
    constructor() {sockets.push(this)}
    send(value) {sent.push(value)}
    close() {this.closed=true;this.onclose?.({code:1006})}
  }
  t.after(()=>{globalThis.WebSocket=original;delete globalThis.location})
  const ui={ended:code=>ended.push(code),waiting:()=>{}}
  new Pair('ABC345',ui)
  t.mock.timers.tick(4000)
  assert.equal(sockets[0].closed,true)
  sockets[1].onopen()
  t.mock.timers.tick(10000)
  assert.deepEqual(sent,['ABC345'])
  assert.deepEqual(ended,[1006])
  assert.equal(sockets.length,2)

  const host=new Pair('',ui)
  sockets[2].onopen()
  sockets[2].onmessage({data:'ABC345'})
  t.mock.timers.tick(20000)
  assert.deepEqual(sent,['ABC345','create'])
  assert.equal(sockets[2].closed,undefined)
  host.close()
  new Pair('',ui).close()
  t.mock.timers.tick(20000)
  assert.equal(sockets.length,4)
  assert.deepEqual(ended,[1006])
})
