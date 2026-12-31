import test from 'node:test'
import assert from 'node:assert/strict'
import {Pair} from './transport.js'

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
