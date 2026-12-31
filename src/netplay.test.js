import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from './match.js'
import {Rollback,STEP} from './netplay.js'
import {intent,pack,unpack} from './input.js'

const idle={x:0,z:0,flags:0}
const setup={humans:2,picks:[0,1],seed:521}
function command(frame,side) {
  const n=frame+side*37
  const flags=(n%109===3?1:0)|(n%217===38?2:0)|(n%163===111?4:0)|(n%109<15?8:0)
  return {x:n%300>150?-.84:.84,z:n%72>35?.74:-.74,flags:flags|32,target:[n%41-20,side?7:-9]}
}

test('Lost, duplicated and reordered ticks converge to the same simulation and effects',()=>{
  const sent=[[],[]],events=[[],[],[]]
  const matches=events.map(log=>new Match(setup,(name,p)=>log.push(name+':'+p.id)))
  const links=matches.slice(0,2).map((g,i)=>new Rollback(g,i,19,(packet,final)=>{
    if(final || packet[1]%11) sent[1-i].push({packet,at:tick+(final?1:2+packet[1]%7)})
  }))
  let tick=0
  const done=[false,false]
  while(tick++<1020 && !done.every(Boolean)) {
    for(const [side,link] of links.entries()) {
      if(done[side]) continue
      sent[side]=sent[side].filter(({packet,at})=>{
        if(at>tick) return true
        link.receive(packet)
        if(at%3===0) link.receive(packet)
        return false
      })
      done[side]=link.step(STEP,()=>command(link.frame+1,side))
    }
  }
  for(const s of links) s.flush(true)
  for(const [i,s] of links.entries()) {
    if(done[i]) continue
    s.receive(sent[i].at(-1).packet)
    s.settle()
  }
  const end=links[0].confirmed
  assert.equal(links[1].confirmed,end)
  assert.ok(end>1000 || done.every(Boolean))
  const ref=matches[2]
  for(let n=1;n<=end;n++) ref.step(STEP,[0,1].map(i=>intent(ref,i,unpack(...pack(command(n,i))))))
  const {emit,...expected}=ref
  for(const [i,s] of links.entries()) {
    const {emit,...actual}=s.truth
    assert.deepEqual(actual,expected)
    // Local feedback can precede remote events, but must never fire twice.
    assert.deepEqual(events[i].toSorted(),events[2].toSorted())
  }
})

test('Respond locally before the first packet, never replay a tap, repair a stalled path',()=>{
  const a=new Match(setup),b=new Match(setup),out=[]
  let toB,toA
  a.emit=name=>out.push(name)
  const left=new Rollback(a,0,17,p=>{toB=p})
  const right=new Rollback(b,1,17,p=>{toA=p})
  left.step(STEP,()=>({...idle,flags:1}))
  assert.equal(a.rings.length,1)
  assert.equal(left.confirmed,0)
  assert.equal(toB[1],1)
  for(let i=0;i<40;i++) {
    left.step(STEP,()=>idle)
    right.step(STEP,()=>idle)
  }
  assert.equal(left.blocked,true)
  left.receive(new Uint32Array([16,24,24]))
  assert.equal(left.received,0)
  left.receive(toA)
  right.receive(toB)
  left.settle()
  right.settle()
  assert.equal(left.blocked,false)
  assert.equal(left.confirmed,24)
  assert.equal(right.confirmed,24)
  assert.deepEqual(a.rings,b.rings)
  assert.equal(out.filter(e=>e==='throw').length,1)
  right.flush(true)
  left.receive(toA)
  for(let i=0;i<4;i++) left.step(STEP,()=>idle)
  assert.equal(toB.byteLength,12)
})

test('A press sends before the next render without gaining simulation time',()=>{
  const game=new Match(setup), packets=[]
  const peer=new Rollback(game,1,42,packet=>packets.push(packet))
  const fire=()=>({...idle,flags:1})
  peer.press(()=>({...idle,x:1}),false)
  assert.equal(packets.length,1)
  assert.equal(packets[0][1],1)
  peer.press(fire,true)
  assert.equal(packets.length,2)
  assert.equal(game.rings[0].owner,1)
  peer.press(fire,true)
  peer.step(STEP*2,()=>idle)
  assert.equal(peer.frame,2)
})

test('Remote movement starts before the next draw, without advancing twice or during pause',()=>{
  let packet
  const left=new Rollback(new Match(setup),0,42,p=>{packet=p})
  const right=new Rollback(new Match(setup),1,42,()=>{})
  left.press(()=>({...idle,x:1}),false)
  assert.ok(right.receive(packet,()=>idle))
  assert.equal(right.confirmed,1)
  assert.equal(right.truth.players[0].x,left.game.players[0].x)
  assert.ok(!right.receive(packet,()=>idle))
  right.step(STEP,()=>idle)
  assert.equal(right.frame,1)
  left.step(2*STEP,()=>({...idle,x:.85}))
  assert.ok(!right.receive(packet,()=>idle))
  assert.equal(right.received,2)
  left.step(STEP,()=>idle)
  right.receive(packet)
  assert.equal(right.received,3)
  assert.equal(right.confirmed,1)
  right.step(2*STEP,()=>idle)
  assert.equal(right.confirmed,3)
})

test('A remote edge two ticks ahead borrows exactly two ticks',()=>{
  let packet
  const a=new Rollback(new Match(setup),0,9,p=>{packet=p})
  const b=new Rollback(new Match(setup),1,9,()=>{})
  a.step(STEP,()=>idle)
  a.step(STEP,()=>({...idle,x:1}))
  assert.ok(b.receive(packet,()=>idle))
  assert.equal(b.confirmed,2)
  b.press(()=>({...idle,flags:1}),true)
  b.step(2*STEP,()=>idle)
  assert.equal(b.frame,2)
  assert.equal(b.game.rings.length,0)
  assert.equal(b.game.players[0].x,a.game.players[0].x)
})

test('A mid-refresh update counts earned time once and samples a held tap once',()=>{
  const game=new Match(setup)
  const link=new Rollback(game,1,9,()=>{})
  const packet=new Uint32Array([9,3,0,0,0,0,0,...pack({...idle,x:1})])
  let reads=0
  assert.ok(link.receive(packet,()=>{reads++;return {...idle,flags:1}},STEP))
  assert.equal(link.confirmed,3)
  assert.equal(reads,1)
  assert.equal(link.local[2].bits,0)
  assert.equal(link.local[3].bits,0)
  link.step(3*STEP,()=>idle)
  assert.equal(link.frame,3)
  assert.equal(game.rings.length,1)
})

test('Rollback reuses independent intact grids but restores a predicted wall change',()=>{
  const game=new Match({...setup,island:0})
  const link=new Rollback(game,1,9,()=>{})
  const {blocks,field}=game
  const correct=(n,x)=>{
    link.step(STEP,()=>idle)
    link.receive(new Uint32Array([9,n,n,...pack({...idle,x})]),()=>idle)
  }
  correct(1,1)
  assert.equal(game.blocks,blocks)
  assert.equal(game.field,field)
  assert.notEqual(blocks,link.truth.blocks)
  blocks.setOpen(blocks.all[0])
  assert.equal(link.truth.blocks.all[0].open,false)
  correct(2,-1)
  assert.notEqual(game.blocks,blocks)
  assert.equal(game.blocks.all[0].open,false)
  const b=game.blocks.all[0]
  assert.ok(game.blocks.near(b.x,b.z).includes(b))
})

test('A rollback copy keeps portal latches, slab contacts, powers and patch indices linked',()=>{
  const game=new Match({...setup,island:14})
  const p=game.players[0]
  p.tile=game.arena.portals[0]
  p.hitSet.add(game.slabs[0])
  game.collect(p,'ice')
  game.patch(0,0,'ice',0)
  const {truth}=new Rollback(game,0,9,()=>{})
  const q=truth.players[0]
  assert.equal(q.tile,truth.arena.portals[0])
  assert.ok(q.hitSet.has(truth.slabs[0]))
  assert.ok(truth.blocks.all.includes(truth.slabs[0]))
  assert.notEqual(truth.slabs[0],game.slabs[0])
  assert.equal(q.power,truth.roster[0].power)
  assert.notEqual(q.power,p.power)
  const patch=truth.field.near(0,0)[0]
  assert.ok(truth.patches.has(patch))
  truth.removePatch(patch)
  assert.equal(game.patches.size,1)
})

test('Seven rounds wait for the final reliable input and ignore late packets from the previous map',()=>{
  const games=[new Match(setup),new Match(setup)]
  const wire=[]
  for(let round=1;round<=7;round++) {
    const links=games.map((game,side)=>{
      if(round>1) game.reset()
      game.players[0].hp=1
      game.zone.start=-22
      return new Rollback(game,side,round+8,(packet,final)=>{wire[side]={packet,final}})
    })
    assert.equal(games[0].map,games[1].map)
    if(round>1) {
      links[0].receive(wire[1].packet)
      assert.equal(links[0].received,0)
    }
    for(const p of links) assert.equal(p.step(4*STEP,()=>({...idle,x:1})),false)
    assert.ok(links[0].receive(wire[1].packet,()=>idle))
    const finalPacket=wire[0].packet
    assert.equal(links[0].step(STEP,()=>idle),true)
    assert.ok(wire[0].final)
    assert.equal(wire[0].packet,finalPacket)
    links[1].receive(wire[0].packet)
    assert.equal(links[1].step(STEP,()=>idle),true)
    assert.ok(wire[1].final)
    assert.deepEqual(games[0].score,[0,round])
    assert.deepEqual(games[1].standings(),games[0].standings())
  }
})
