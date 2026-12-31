import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {serve} from '../server.mjs'

test('A room admits one friend, relays binary input unchanged and closes together',async t=>{
  const server=serve(0)
  t.after(async()=>{
    for(const s of server.clients) s.terminate()
    await new Promise(resolve=>server.close(resolve))
  })
  await once(server,'listening')
  const url='ws://127.0.0.1:'+server.address().port+'/boomerang/ws'
  const open=async(origin='https://game.acceleratorpan.cn')=>{
    const s=new WebSocket(url,'spin-1',{origin})
    await once(s,'open')
    return s
  }
  await assert.rejects(open('https://example.org'),/401/)
  const a=await open(),b=await open()
  a.send('create')
  const [code]=await once(a,'message')
  const pair=Promise.all([once(a,'message'),once(b,'message')])
  b.send(code.toString())
  assert.deepEqual((await pair).map(([v])=>v.toString()),['0','1'])
  const extra=await open()
  extra.send(code.toString())
  assert.equal((await once(extra,'close'))[0],4004)
  const packet=new Uint32Array([9,1,0,1,0])
  b.send(packet)
  const [data,binary]=await once(a,'message')
  assert.ok(binary)
  assert.deepEqual(data,Buffer.from(packet.buffer))
  a.close()
  assert.equal((await once(b,'close'))[0],4001)
})
