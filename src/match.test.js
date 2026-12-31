import test from 'node:test'
import assert from 'node:assert/strict'
import {Match,HEALTH,LIMIT,ROUNDS} from './match.js'
import {W,D,R,islands,inside,pools,Walls,BOX,PEPPER,SODA,BELL,GATE,detour,triangle,corners} from './arena.js'
import {hands,shoot,headingTo,mindBlade,canRecall,canTeleport,loanLeft,LOCK,LOAN} from './projectiles.js'
import {MIND_RADIUS} from './powers.js'
import {blastProps,strike,SPLASH} from './terrain.js'

const dt=1/120
function duel() {
  const game=new Match({island:0,picks:[0,1],humans:2,pool:[]})
  game.blocks=new Walls([])
  Object.assign(game.players[0],{x:-4,z:0})
  Object.assign(game.players[1],{x:2,z:.5})
  return game
}
function advance(g,frames) {
  for(let i=0;i<frames;i++) g.step(dt)
}
test('A wall rebounds a throw and recall returns it to the moving player',()=>{
  const g=duel(), [a,b]=g.players
  b.z=4
  g.blocks=new Walls([[0,0,1,3]])
  shoot(g,a)
  advance(g,30)
  assert.equal(g.rings[0].bounces,1)
  assert.ok(g.rings[0].vx<0)
  a.z=-3
  shoot(g,a)
  advance(g,32)
  assert.equal(hands(a),1)
})
test('Parry reverses ownership and scores for the defender',()=>{
  const g=duel()
  g.players[0].hp=1
  shoot(g,g.players[0])
  advance(g,31)
  g.step(dt,[undefined,{x:-1,z:0,cut:true}])
  advance(g,50)
  assert.equal(g.winner,1)
  assert.deepEqual(g.kills,[0,1])
  g.reset()
  assert.deepEqual(g.score,[0,1])
  assert.equal(g.rings.length,0)
})
test('A swing can parry a blade only after it clears the wall corner',()=>{
  const g=new Match({island:0,humans:2,picks:[0,1],pool:[]}),[a,b]=g.players
  Object.assign(a,{x:-14.6,z:-.39})
  Object.assign(b,{x:-18.79,z:.82})
  const h=headingTo(a,-3.38,0)
  g.step(dt,[{x:0,z:0,throw:true,aim:[Math.cos(h),Math.sin(h)]}])
  advance(g,17)
  g.step(dt,[undefined,{x:0,z:0,cut:true,aim:[1,0]}])
  advance(g,3)
  assert.equal(g.rings[0].owner,a.id)
  advance(g,2)
  assert.equal(g.rings[0].owner,b.id)
})
test('Same-tick contacts resolve nearest first for regular throws, ice blasts and moon guards',()=>{
  for(const island of [0,10]) for(const blast of [false,true]) for(const reverse of [false,true]) {
    const g=new Match({island,humans:3,picks:[0,1,2],pool:[]}),[a,b,c]=g.players
    g.actors=reverse?[c,a,b]:[a,b,c]
    const x=island===10?-7.8:0,z=island===10?8.3:0
    Object.assign(a,{x,z})
    Object.assign(b,{x:x+4,z})
    Object.assign(c,{x:x+4.03,z:z+1.09})
    if(blast) {g.collect(a,'ice');g.collect(a,'blast')}
    const h=headingTo(a,3.4,.545)
    g.step(dt,[{x:0,z:0,throw:true,aim:[Math.cos(h),Math.sin(h)]}])
    advance(g,22)
    if(island===10) {
      assert.equal(g.rings[0].owner,b.id)
      assert.ok(!b.guard && !b.frozen && !c.frozen && b.hp===HEALTH && c.hp===HEALTH)
    } else {
      assert.equal(b.hp,HEALTH-1)
      assert.ok(blast?c.frozen>0 && c.hp===HEALTH:c.hp===HEALTH-1)
    }
  }
})
test('A fallen defender loses only the pieces they reflected before those pieces can hit back',()=>{
  for(const split of [false,true]) {
    const g=duel(),[a,b]=g.players
    Object.assign(a,{x:-3.5,hp:1})
    Object.assign(b,{x:3.5,z:0,hp:1})
    if(split) g.collect(a,'split')
    g.patch(b.x,b.z,'fire',a.id)
    const shot=headingTo(a,7,0),cut=headingTo(b,-6,0)
    advance(g,258)
    g.step(dt,[{x:0,z:0,throw:true,aim:[Math.cos(shot),Math.sin(shot)]}])
    advance(g,29)
    g.step(dt,[undefined,{x:0,z:0,cut:true,aim:[Math.cos(cut),Math.sin(cut)]}])
    advance(g,31)
    const volley=g.rings[0].volley,kept=g.rings.filter(r=>r.owner===a.id)
    assert.ok(kept.length<g.rings.length)
    advance(g,1)
    assert.equal(g.winner,a.id)
    assert.deepEqual(g.rings,kept)
    assert.equal(volley.left,kept.length)
    assert.equal(hands(a),kept.length?0:1)
  }
})
test('One swing can parry each blade once, even between two simultaneous swings',()=>{
  for(const split of [false,true]) {
    const g=duel(),[a,b]=g.players,owners=[]
    Object.assign(a,{x:0,z:0})
    Object.assign(b,{x:split?5.6:3.2,z:0})
    g.collect(a,split?'split':'extra')
    g.emit=(name,r)=>{if(name==='parry') owners.push(r.owner)}
    for(let i=0;i<45;i++) g.step(dt,[
      {x:0,z:0,throw:i===0,cut:!split && i===3},
      {x:0,z:0,cut:i===(split?24:0)}
    ])
    assert.deepEqual(owners,split?[1,1,1,1,1]:[1,0])
  }
})
test('A thrower can send their own blade back out with a swing or moon seal before catching it',()=>{
  for(const [island,x,z,bx] of [[0,0,0,4.5],[10,-3.8,7.7,1.02]]) {
    const g=new Match({island,humans:2,picks:[0,1],pool:[]}),[a,b]=g.players
    Object.assign(a,{x,z})
    Object.assign(b,{x:bx,z})
    if(island===0) g.collect(a,'extra')
    for(let i=1;i<=41;i++) g.step(dt,[
      {x:1,z:0,steer:[1,0],throw:i===1,cut:island===0 && i===26},
      {x:0,z:0,cut:i===15}
    ])
    assert.equal(b.hp,HEALTH-1)
  }
})
test('Even an early third bounce lets the original thrower recall a deflected blade after the pickup window',()=>{
  const g=duel(),[a,b]=g.players
  shoot(g,a)
  const blade=g.rings[0]
  Object.assign(blade,{owner:b.id,x:W-.35,bounces:2})
  advance(g,1)
  assert.equal(blade.phase,'ground')
  advance(g,LOCK/dt-1)
  shoot(g,a)
  assert.equal(blade.phase,'ground')
  g.step(dt,[{x:0,z:0,throw:true}])
  assert.equal(blade.phase,'fast')
})
function clash(g) {
  const [a,b]=g.players
  Object.assign(a,{ax:1,az:0})
  Object.assign(b,{x:4,z:0,ax:-1,az:0})
  shoot(g,a)
  shoot(g,b)
  advance(g,48)
}
function takeBlade(g,p,r) {
  Object.assign(p,{x:r.x,z:r.z})
  advance(g,1)
}
test('Opposing blades clash once, separate and drop before either fighter takes damage',()=>{
  const g=duel(),[a,b]=g.players,events=[]
  g.emit=name=>events.push(name)
  clash(g)
  assert.equal(events.filter(e=>e==='clash').length,1)
  assert.deepEqual(g.players.map(p=>p.hp),[HEALTH,HEALTH])
  assert.ok(g.rings[1].x-g.rings[0].x>2)
  for(const p of [a,b]) shoot(g,p)
  assert.deepEqual(g.rings.map(b=>b.phase),['ground','ground'])
  advance(g,LOCK/dt+1)
  for(const p of [a,b]) shoot(g,p)
  advance(g,24)
  assert.deepEqual(g.players.map(hands),[1,1])
  assert.equal(g.rings.length,0)
})
test('Nearby split clashes share feedback while every pair falls and distant clashes stay distinct',()=>{
  const g=new Match({humans:4,island:0,pool:[]})
  g.blocks=new Walls([])
  let calls=0
  g.emit=name=>{if(name==='clash') calls++}
  for(const p of g.players) {
    Object.assign(p,{x:p.id%2?4.5:-4.5,z:p.id<2?0:4,ax:p.id%2?-1:1,az:0})
    g.collect(p,'split')
    shoot(g,p)
  }
  advance(g,31)
  assert.equal(g.rings.filter(r=>r.phase==='fall').length,20)
  assert.equal(calls,2)
})
test('Only a successful manual recall breaks disguise and signals once for the whole volley',()=>{
  const g=duel(),[a,b]=g.players,recall={x:0,z:0,throw:true}
  let calls=0
  g.emit=name=>{if(name==='recall') calls++}
  g.collect(a,'hide')
  g.collect(a,'split')
  g.collect(b,'split')
  clash(g)
  advance(g,80)
  g.step(dt,[recall])
  assert.ok(a.hidden && calls===0)
  advance(g,80)
  g.step(dt,[recall])
  assert.ok(!a.hidden && calls===1)
  assert.equal(g.rings.filter(r=>r.phase==='fast').length,5)
})
test('A locked first blade still allows recall of a second throw',()=>{
  const g=duel(),[a]=g.players
  g.collect(a,'extra')
  clash(g)
  a.ax=-1
  shoot(g,a)
  advance(g,18)
  assert.equal(g.rings.find(r=>canRecall(g,a,r)),g.rings[2])
  shoot(g,a)
  assert.deepEqual(g.rings.map(r=>r.phase),['ground','ground','fast'])
})
test('A dash collects both drops, then fires the stolen blade and the personal blade in succession',()=>{
  const g=duel(),[a,b]=g.players
  clash(g)
  for(let i=0;i<52;i++) g.step(dt,[{x:1,z:0,dash:i===0}])
  assert.deepEqual(g.players.map(hands),[2,0])
  assert.equal(g.rings.length,0)
  assert.equal(a.borrowed.id,b.id)
  assert.ok(!a.power.extra)
  shoot(g,b)
  assert.equal(g.rings.length,0)
  shoot(g,a)
  assert.equal(g.rings[0].owner,a.id)
  assert.equal(g.rings[0].id,b.id)
  assert.equal(hands(a),1)
  advance(g,18)
  shoot(g,a)
  assert.equal(hands(a),0)
  advance(g,220)
  assert.equal(b.hp,HEALTH-1)
  assert.deepEqual(g.players.map(hands),[1,1])
  assert.deepEqual(g.players.map(p=>p.thrown),[0,0])
  assert.equal(g.rings.length,0)
})
test('A borrowed throw hitting two fighters in one tick only hits the nearer one in either order',()=>{
  for(const reverse of [false,true]) {
    const g=new Match({island:0,humans:3,picks:[0,1,2],pool:[]}),[a,b,c]=g.players
    g.actors=reverse?[c,a,b]:[a,b,c]
    Object.assign(a,{x:-4,z:0})
    Object.assign(c,{x:4.108,z:1.09})
    clash(g)
    for(let i=0;i<52;i++) g.step(dt,[{x:1,z:0,dash:i===0}])
    assert.equal(a.borrowed.id,b.id)
    const angle=headingTo(a,b.x-a.x-.6,.545)
    g.step(dt,[{x:0,z:0,aim:[Math.cos(angle),Math.sin(angle)],throw:true}])
    advance(g,25)
    assert.deepEqual([b.hp,c.hp],[HEALTH-1,HEALTH])
  }
})
test('Vent flames spare the thrower and stop on the first return tick for borrowed blades only',()=>{
  for(const borrowed of [true,false]) {
    const g=onIsland('vent'),[a]=g.players
    if(borrowed) {
      g.time=6.5
      Object.assign(a,{x:-4,z:0})
      clash(g)
      for(const r of g.rings.slice()) takeBlade(g,a,r)
      advance(g,10)
    } else g.time=7
    Object.assign(a,{x:-1.52,z:6.6,ax:1,az:0,vx:2.6})
    shoot(g,a)
    advance(g,9)
    assert.ok(g.rings[0].power.fire && !g.patches.size && !a.burned)
    advance(g,84)
    const count=g.patches.size
    assert.ok(count>0 && [...g.patches].every(f=>f.owner===a.id))
    advance(g,140)
    assert.equal(g.rings.length,0)
    assert.ok(borrowed?g.patches.size===count:g.patches.size>count)
  }
})
test('An unused stolen blade returns on timeout, elimination or reset without changing powers',()=>{
  for(const end of ['timeout','thief','owner','reset','extra']) {
    const g=duel(),[a,b]=g.players
    clash(g)
    for(const r of g.rings.slice()) takeBlade(g,a,r)
    assert.equal(hands(a),2)
    if(end==='reset') g.reset()
    else if(end==='extra') g.collect(a,'extra')
    else if(end==='timeout') advance(g,LOAN/dt)
    else {
      const loser=end==='thief'?a:b
      loser.hp=1
      g.hit(loser,1-loser.id,1,0)
      assert.ok(!a.borrowed && b.thrown===0)
    }
    advance(g,1)
    assert.ok(!g.players[0].borrowed)
    assert.deepEqual(g.players.map(hands),[end==='extra'?2:1,1])
    assert.deepEqual(g.players.map(p=>p.thrown),[0,0])
  }
})
test('A loan starts at four seconds and expires before throw input on tick 480',()=>{
  for(const frame of [49,484]) {
    const g=duel(),[a,b]=g.players
    clash(g)
    advance(g,frame-49)
    takeBlade(g,a,g.rings[1])
    assert.equal(Math.ceil(loanLeft(g,a)),LOAN)
    advance(g,LOAN/dt-1)
    assert.equal(a.borrowed.id,b.id)
    g.step(dt,[{x:0,z:0,throw:true}])
    assert.equal(b.thrown,0)
    assert.ok(!a.borrowed && !g.rings.some(r=>r.borrower))
  }
})
test('An expiring loan cancels a swing only if it leaves both hands empty',()=>{
  for(const spare of [false,true]) {
    const g=duel(),[a,b]=g.players
    clash(g)
    if(spare) takeBlade(g,a,g.rings[0])
    takeBlade(g,a,g.rings.at(-1))
    advance(g,LOAN/dt-2)
    Object.assign(b,{x:a.x+2.45,z:a.z})
    g.step(dt,[{x:1,z:0,cut:true}])
    assert.ok(a.cut>0 && b.hp===HEALTH)
    advance(g,1)
    assert.ok(!a.borrowed && a.cutCD>0)
    assert.equal(a.cut>0,spare)
    assert.equal(b.hp,spare?HEALTH-1:HEALTH)
  }
})
test('Eliminating the lender cancels an empty parry before the same blade reaches the borrower',()=>{
  for(const near of [false,true]) {
    const g=new Match({island:13,humans:3,picks:[0,1,2],pool:[]}),[b,c,a]=g.players
    Object.assign(b,{x:-4,z:0})
    Object.assign(a,{x:-4,z:5})
    clash(g)
    takeBlade(g,c,g.rings[0])
    assert.equal(c.borrowed.id,b.id)
    Object.assign(b,{x:0,z:0,hp:1})
    Object.assign(c,{x:.08,z:1.09})
    Object.assign(a,{x:-4,z:near?.545:0})
    const h=headingTo(a,near?3.4:4,0)
    g.step(dt,[,,{x:0,z:0,throw:true,aim:[Math.cos(h),Math.sin(h)]}])
    advance(g,near?21:19)
    g.step(dt,[,{x:0,z:0,cut:true,aim:[-Math.sqrt(.96),.2]}])
    assert.ok(!b.alive && !hands(c) && !c.cut)
    assert.equal(g.rings.at(-1).phase,'back')
    assert.equal(c.hp,near?HEALTH-1:HEALTH)
  }
})
test('A borrower eliminated earlier in the same tick cannot turn a win into a draw',()=>{
  const g=duel(),[a,b]=g.players
  g.collect(a,'extra')
  clash(g)
  for(const r of g.rings.slice()) takeBlade(g,b,r)
  advance(g,15)
  for(const p of g.players) {
    Object.assign(p,{x:p.id?6:-6,z:0,vx:0,vz:0,hp:1,side:1})
    const aim=headingTo(p,-2*p.x,0)
    p.ax=Math.cos(aim)
    p.az=Math.sin(aim)
    shoot(g,p)
  }
  advance(g,80)
  assert.equal(g.winner,a.id)
  assert.deepEqual(g.kills,[1,0])
  assert.equal(a.thrown,1)
  assert.ok(!g.rings.some(r=>r.borrower))
})
test('A stolen split piece clashes with its recalled siblings and returns once if its borrower falls',()=>{
  const g=new Match({humans:3,picks:[0,1,2],island:0,pool:[]}),[a,b,c]=g.players
  g.blocks=new Walls([])
  Object.assign(a,{x:-4,z:0})
  Object.assign(c,{x:10,z:5,ax:1,az:0,hp:1})
  g.collect(a,'split')
  clash(g)
  const piece=g.rings.find(r=>r.id===a.id && r.phase==='ground')
  takeBlade(g,c,piece)
  shoot(g,a)
  shoot(g,c)
  const loan=g.rings.at(-1)
  advance(g,11)
  assert.equal(loan.phase,'fall')
  assert.equal(g.rings.filter(r=>r.volley===piece.volley && r.phase==='fall').length,2)
  g.hit(c,b.id,1,0)
  advance(g,1)
  assert.ok(!g.rings.includes(loan))
  advance(g,LOCK/dt+24)
  shoot(g,a)
  advance(g,60)
  assert.equal(piece.volley.left,0)
  assert.equal(a.thrown,0)
})
test('A clash disarms an explosive and a stolen split piece returns once without a homing hit',()=>{
  const g=duel(),[a,b]=g.players
  g.collect(a,'split')
  g.collect(b,'blast')
  clash(g)
  const piece=g.rings.find(r=>r.id===a.id && r.phase==='ground')
  const bomb=g.rings.find(r=>r.id===b.id)
  assert.ok(!bomb.power.blast && b.power.blast)
  Object.assign(b,{x:piece.x,z:piece.z,ax:0,az:1})
  advance(g,1)
  shoot(g,a)
  advance(g,45)
  assert.equal(piece.volley.left,1)
  assert.equal(hands(a),0)
  assert.equal(b.borrowed,piece)
  shoot(g,b)
  advance(g,230)
  assert.equal(piece.volley.left,0)
  assert.equal(a.hp,HEALTH)
  assert.equal(hands(a),1)
  assert.deepEqual(g.rings,[bomb])
  assert.equal(bomb.phase,'ground')
})
test('Blades meeting at a portal exit separate and can be recalled after an early clash',()=>{
  const g=duel(),[a,b]=g.players,[entry,exit]=g.arena.portals
  Object.assign(a,{x:entry.x-1.53,z:entry.z})
  Object.assign(b,{x:entry.x+1.53,z:entry.z})
  shoot(g,a)
  shoot(g,b)
  advance(g,1)
  assert.ok(g.rings.every(r=>r.phase==='fall' && r.x===exit.x && r.z===exit.z))
  advance(g,24+LOCK/dt)
  assert.ok(g.rings[0].x<exit.x && g.rings[1].x>exit.x)
  shoot(g,a)
  advance(g,260)
  assert.equal(hands(a),1)
  assert.equal(hands(b),0)
})
test('Simultaneous drops fill personal hands before a steal in either throw order',()=>{
  for(const extra of [true,false]) for(const id of [0,1]) {
    const g=duel(),[entry]=g.arena.portals,a=g.players[id],b=g.players[1-id]
    Object.assign(a,{x:entry.x-1.53,z:entry.z})
    Object.assign(b,{x:entry.x+1.53,z:entry.z})
    if(extra) g.collect(b,'extra')
    g.step(dt,g.players.map(p=>({x:0,z:0,throw:true,aim:[p===a?1:-1,0]})))
    const walk=[]
    walk[b.id]={x:-1,z:0}
    for(let i=0;i<7;i++) g.step(dt,walk)
    advance(g,13)
    assert.deepEqual([hands(a),hands(b)],[0,2])
    assert.deepEqual(g.rings.map(r=>[r.id,r.phase]),extra?[[a.id,'ground']]:[])
    if(extra) assert.ok(!canRecall(g,a,g.rings[0]))
    assert.equal(b.borrowed?.id,extra?undefined:a.id)
  }
})
test('A rival filling their hands by pickup or theft frees a contested blade without a false steal',()=>{
  for(const steal of [false,true]) {
    const g=new Match({humans:4,island:0,pool:[]}),[a,b,c,d]=g.players,thieves=[]
    g.collect(a,'extra')
    g.collect(b,'extra')
    Object.assign(c,{x:-4,z:0,ax:1,az:0})
    Object.assign(steal?d:b,{x:4,z:0,ax:-1,az:0})
    Object.assign(a,{x:.2,z:-2.83,ax:0,az:1})
    Object.assign(steal?b:d,{x:.2,z:5.17,ax:0,az:-1})
    for(const p of steal?[c,d,a,b]:[c,a,b,d]) shoot(g,p)
    advance(g,48)
    g.emit=(name,p)=>{if(name==='steal') thieves.push(p.id)}
    Object.assign(a,{x:-.71,z:.08})
    Object.assign(b,{x:.54,z:0})
    advance(g,1)
    assert.deepEqual(g.rings.map(r=>r.id),[c.id,steal?b.id:d.id])
    assert.deepEqual(g.players.map(hands),[2,2,0,0])
    assert.deepEqual(thieves,steal?[b.id]:[])
  }
})
test('A deflected blade returns before a steal when the deflector falls',()=>{
  const g=new Match({humans:3,island:0,picks:[0,1,2],pool:[]}),[a,b,c]=g.players
  Object.assign(a,{x:-4,z:0})
  g.collect(c,'extra')
  clash(g)
  const [drop]=g.rings
  shoot(g,c)
  g.rings.at(-1).owner=b.id
  Object.assign(b,{hp:1,burned:dt,burnFrom:a.id})
  takeBlade(g,c,drop)
  assert.deepEqual(g.rings,[drop])
  assert.deepEqual([hands(a),hands(c)],[0,2])
})
test('Filling both hands returns a loan before its owner can steal another drop',()=>{
  for(const extra of [true,false]) {
    const g=new Match({humans:4,island:0,pool:[]}),[a,b,c,d]=g.players
    Object.assign(a,{x:-4,z:0})
    if(extra) g.collect(a,'extra')
    g.collect(b,'extra')
    for(const p of [c,d]) {
      Object.assign(p,{x:p===c?-4:4,z:5.5,ax:p===c?1:-1,az:0})
      shoot(g,p)
    }
    clash(g)
    const [drop,,own,loan]=g.rings
    takeBlade(g,a,loan)
    assert.equal(a.borrowed,loan)
    Object.assign(a,{x:own.x,z:own.z})
    if(!extra) {
      advance(g,1)
      g.drop={x:a.x,z:a.z,type:'extra',until:g.time+1}
    }
    takeBlade(g,b,drop)
    assert.ok(g.rings.includes(drop))
    assert.deepEqual([hands(a),hands(b),hands(c)],[2,2,0])
  }
})
test('A closer thief beats the original owner to a contested drop',()=>{
  const g=duel(),[a,b]=g.players
  clash(g)
  const [blade]=g.rings
  Object.assign(a,{x:blade.x-.8,z:blade.z})
  Object.assign(b,{x:blade.x+.4,z:blade.z})
  advance(g,1)
  assert.equal(b.borrowed,blade)
})
test('A bot retrieves its own blade, steals the other and gets credit for the finishing throw',()=>{
  const g=duel(),[a,b]=g.players
  clash(g)
  a.x=-19
  g.humans=1
  g.difficulty=1
  advance(g,155)
  assert.equal(hands(b),2)
  assert.equal(b.borrowed.id,a.id)
  Object.assign(a,{x:b.x-3,z:b.z,hp:1})
  b.think=0
  advance(g,90)
  assert.equal(g.winner,b.id)
  assert.deepEqual(g.kills,[0,1])
})
test('A bot checks cover for a borrowed blade and ignores its harmless return',t=>{
  const g=duel(),[a,b]=g.players
  clash(g)
  for(const r of g.rings.slice()) takeBlade(g,b,r)
  advance(g,15)
  g.collect(b,'drill')
  b.x=4
  g.blocks=new Walls([[0,0,1,4]])
  g.bot(b)
  assert.ok(!b.windup)
  shoot(g,b)
  Object.assign(g.rings[0],{phase:'back',owner:a.id,x:b.x-1,vx:18})
  t.mock.method(Math,'random',()=>0)
  const input=g.bot(b)
  assert.ok(!input.dash && !input.cut)
  assert.equal(b.windup,'throw')
})
test('A dash avoids a hit and a shield absorbs only one',()=>{
  const g=duel(), [a,b]=g.players
  shoot(g,a)
  advance(g,30)
  g.step(dt,[undefined,{x:0,z:1,dash:true}])
  advance(g,20)
  assert.ok(b.alive)
  b.power.shield=true
  g.hit(b,0,1,0)
  assert.ok(b.hp===HEALTH && !b.power.shield)
  advance(g,90)
  g.hit(b,0,1,0)
  assert.equal(b.hp,HEALTH-1)
})
test('The returning blade can hit a player missed on the way out',()=>{
  const g=duel(), [a,b]=g.players
  b.z=-3
  shoot(g,a)
  advance(g,64)
  b.z=.48
  shoot(g,a)
  advance(g,30)
  assert.equal(b.hp,HEALTH-1)
})
test('Bots finish a round on each island and stay in the arena',()=>{
  for(const island of islands.keys()) {
    const g=new Match({humans:0,island})
    advance(g,120*(LIMIT+30))
    assert.notEqual(g.winner,undefined)
    for(const p of g.players) assert.ok(Math.abs(p.x)<=W && Math.abs(p.z)<=D)
  }
})
test('A long aimed throw reaches the cursor and steering curves around cover',()=>{
  const g=duel(), [a,b]=g.players
  b.x=7; b.z=0
  const angle=headingTo(a,b.x-a.x,b.z-a.z)
  g.step(dt,[{x:0,z:0,aim:[Math.cos(angle),Math.sin(angle)],throw:true}])
  advance(g,75)
  assert.equal(b.hp,HEALTH-1)
  g.reset()
  g.blocks=new Walls([[0,0,.9,1]])
  Object.assign(g.players[0],{x:-5,z:0})
  for(let i=0;i<47;i++) g.step(dt,[{x:0,z:0,throw:i===0,steer:[0,-1]}])
  assert.ok(g.rings[0].z< -1.3)
  assert.equal(g.rings[0].bounces,0)
})
test('One neutral pickup at a time, with 12 seconds of downtime after pickup or expiry',()=>{
  const g=new Match({humans:4,pool:['extra','shield']})
  advance(g,120*6)
  assert.equal(g.drop,null)
  advance(g,121)
  const first=g.drop
  assert.ok(first)
  Object.assign(g.players[0],{x:first.x,z:first.z})
  advance(g,1)
  assert.ok(g.players[0].power[first.type])
  advance(g,120*12-2)
  assert.equal(g.drop,null)
  advance(g,4)
  assert.notEqual(g.drop.type,first.type)
  advance(g,120*14)
  assert.equal(g.drop,null)
  advance(g,120*11)
  assert.equal(g.drop,null)
  advance(g,121)
  assert.ok(g.drop)
})
test('The first pickup favors a regular power without ignoring a restricted pool',()=>{
  const g=new Match({pool:['shield','zone','reverse']})
  g.bag=['shield','zone','reverse']
  g.spawn()
  assert.equal(g.drop.type,'shield')
  assert.deepEqual(g.bag,['zone','reverse'])
  const zone=new Match({pool:['zone']})
  zone.spawn()
  assert.equal(zone.drop.type,'zone')
})
test('Power slots stay clear of walls on each map and use the selected pool',()=>{
  for(const island of islands.keys()) {
    const g=new Match({island,humans:4,pool:['fire','ice','extra','shield','warp']})
    const seen=new Set()
    for(let i=0;i<g.pool.length;i++){
      g.spawn()
      seen.add(g.drop.type)
      assert.ok(!inside(g.drop.x,g.drop.z,g.blocks,.8))
      g.clearDrop()
    }
    assert.deepEqual(seen,new Set(g.pool))
  }
})
test('A swing damages with either hand armed and only shoves with both empty',()=>{
  for(const mode of ['held','away','spare']) {
    const g=duel(),[a,b]=g.players
    if(mode==='spare') g.collect(a,'extra')
    if(mode!=='held') {
      a.ax=-1
      shoot(g,a)
      advance(g,21)
    }
    b.x=a.x+1.22; b.z=a.z
    g.step(dt,[{x:1,z:0,cut:true}])
    assert.equal(b.hp,mode==='away'?HEALTH:HEALTH-1)
    if(mode==='away') assert.ok(b.vx>10 && b.stun>0)
  }
})
test('Replacing the last held extra blade during a swing cancels the attack',()=>{
  const g=onIsland('surf'),[a,b]=g.players
  g.time=7
  g.pool=['shield']
  Object.assign(a,{x:-1.4,z:0})
  Object.assign(b,{x:2.1,z:0})
  for(const type of ['extra','phase','haste']) g.collect(a,type)
  g.step(dt,[{x:0,z:0,throw:true,aim:[-1,0]}])
  advance(g,18)
  for(let i=0;i<11;i++) g.step(dt,[{x:1,z:0,cut:i===0},{x:-1,z:0}])
  assert.ok(a.power.shield && !hands(a) && !a.cut && a.cutCD>0)
  assert.equal(b.hp,HEALTH)
})
test('A shove cannot send a frozen fighter sliding across the arena',()=>{
  const g=duel(),[a,b]=g.players
  a.ax=-1
  shoot(g,a)
  b.x=a.x+1.22
  b.z=a.z
  const start=b.x
  g.freeze(b)
  g.step(dt,[{x:1,z:0,cut:true}])
  advance(g,120)
  assert.ok(b.frozen>0)
  assert.equal(b.x,start)
  assert.equal(b.vx,0)
  g.collect(a,'extra')
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.equal(b.hp,HEALTH-1)
  assert.equal(b.frozen,0)
})
test('A shove interrupts a bot winding up a throw',()=>{
  const g=new Match({island:0,picks:[0,1],pool:[]}),[a,b]=g.players
  Object.assign(a,{x:-4,z:0,ax:-1})
  Object.assign(b,{x:-2.8,z:0,think:.25,windup:'throw'})
  shoot(g,a)
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.ok(b.stun>0 && !b.windup)
  advance(g,32)
  assert.equal(b.thrown,0)
})
test('A simultaneous melee clashes and cover blocks a hit',()=>{
  const g=duel(),[a,b]=g.players
  b.x=a.x+2; b.z=0
  g.step(dt,[{x:1,z:0,cut:true},{x:-1,z:0,cut:true}])
  assert.ok(a.alive && b.alive && a.vx<0 && b.vx>0)
  advance(g,70)
  a.x=-1; b.x=1
  g.blocks=new Walls([[0,0,.86,3]])
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.equal(b.hp,HEALTH)
})
test('Fighters at the exact same exit separate without movement input',()=>{
  const g=duel(),[a,b]=g.players
  Object.assign(b,{x:a.x,z:a.z})
  advance(g,6)
  assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>1.03)
})
test('A fighter inside a wall is pushed through the nearest face',()=>{
  const g=duel(),a=g.players[0]
  g.blocks=new Walls([[-4,0,2,4]])
  a.x=-3.3
  advance(g,1)
  assert.equal(a.x,-3+.52)
  assert.equal(a.z,0)
})
test('Three slots include shields, replace the oldest first and swap ice for fire without another eviction',()=>{
  const g=duel(),a=g.players[0]
  for(const name of ['shield','fire','extra','ice']) g.collect(a,name)
  assert.deepEqual(Object.keys(a.power),['shield','extra','ice'])
  assert.equal(g.collect(a,'shield'),false)
  g.collect(a,'drill')
  assert.deepEqual(Object.keys(a.power),['extra','ice','drill'])
  g.collect(a,'shield')
  assert.deepEqual(Object.keys(a.power),['ice','drill','shield'])
  g.hit(a,1,0,0)
  assert.equal(a.hp,HEALTH)
  for(const name of ['haste','reverse','zone']) g.collect(a,name)
  assert.deepEqual(Object.keys(a.power),['ice','drill','haste'])
  advance(g,18)
  g.step(dt,[{x:1,z:0}])
  assert.ok(a.vx<0)
  g.reset()
  g.collect(g.players[0],'giant')
  assert.deepEqual(Object.keys(g.players[0].power),['drill','haste','giant'])
  assert.equal(g.players[0].reverse,0)
})
test('Replacing disguise or decoy removes the active effect on the pickup tick',()=>{
  for(const type of ['hide','decoy']) {
    const g=duel(),a=g.players[0]
    for(const name of [type,'haste','shield']) g.collect(a,name)
    if(type==='hide') {advance(g,100);assert.ok(a.hidden)}
    else {g.step(dt,[{x:1,z:0,dash:true}]);assert.ok(g.actors.at(-1).fake)}
    g.drop={x:a.x,z:a.z,type:'extra',until:5}
    advance(g,1)
    assert.deepEqual(Object.keys(a.power),['haste','shield','extra'])
    assert.ok(!a.hidden && !g.actors.some(p=>p.fake && p.alive))
  }
})
test('Haste, wall dash and a single independent decoy work together',()=>{
  const g=duel(),a=g.players[0]
  g.blocks=new Walls([[-2,0,1,3]])
  for(const name of ['phase','haste','decoy']) g.collect(a,name)
  g.step(dt,[{x:1,z:0,dash:true}])
  advance(g,21)
  assert.ok(a.x>0 && a.dashCD<.5)
  const fake=g.actors.at(-1)
  assert.ok(fake.fake && fake.source===a.id)
  advance(g,60)
  g.step(dt,[{x:0,z:-1,dash:true}])
  assert.equal(g.actors.length,3)
  g.hit(fake,1,1,0)
  assert.ok(!fake.alive && !g.kills[1])
})
test('A decoy starts without its source’s fire, invulnerability or movement effects',()=>{
  for(const status of ['burn','hurt']) {
    const g=duel(),a=g.players[0]
    g.collect(a,'decoy')
    g.collect(a,'reverse')
    a.boost=1
    if(status==='burn') g.ignite(a,1)
    else {g.hit(a,1,1,0);advance(g,18)}
    g.step(dt,[{x:1,z:0,dash:true}])
    const fake=g.actors.at(-1)
    assert.ok(fake.fake && a.reverse>0 && a.boost>0)
    assert.equal(fake.burned,0)
    assert.equal(fake.reverse,0)
    assert.equal(fake.boost,0)
    g.hit(fake,1,1,0)
    assert.equal(fake.alive,false)
  }
})
test('A 150 ms dash accepts the next action after exactly 18 steps at 120 Hz',()=>{
  const g=duel(),a=g.players[0]
  g.collect(a,'phase')
  g.step(dt,[{x:1,z:0,dash:true}])
  advance(g,17)
  g.step(dt,[{x:0,z:0,throw:true}])
  assert.equal(a.dash,0)
  assert.equal(a.thrown,1)
})
test('Being pushed breaks disguise unless the wall prevents movement',()=>{
  for(const x of [0,W-R]) {
    const g=duel(),[a,b]=g.players
    a.x=x
    Object.assign(b,{x:x-2,z:0})
    g.collect(a,'hide')
    g.collect(b,'haste')
    advance(g,100)
    assert.ok(a.hidden)
    for(let i=0;i<60;i++) g.step(dt,[undefined,{x:1,z:0}])
    if(x===0) assert.ok(a.x>1 && !a.hidden && a.idle===0)
    else assert.ok(a.x===x && a.hidden)
  }
})
test('Wind and ice drift delay disguise until the fighter settles',()=>{
  for(const island of [8,4]) {
    const g=new Match({island,picks:[0,1],humans:2,pool:[]}),a=g.players[0]
    g.collect(a,'hide')
    g.collect(a,'haste')
    Object.assign(a,island===8?{x:8,z:-4}:{x:-13,z:-3.1})
    if(island===4) for(let i=0;i<35;i++) g.step(dt,[{x:1,z:0}])
    advance(g,96)
    const x=a.x
    advance(g,1)
    assert.ok(a.x>x && !a.hidden)
    advance(g,203)
    assert.ok(a.hidden)
  }
})
test('An idle disguise breaks on throwing, a warp catches and cancels an explosive',()=>{
  for(const id of [0,1]) {
    const g=duel(),a=g.players[id],target=g.players[1-id]
    for(const name of ['hide','warp','blast']) g.collect(a,name)
    advance(g,110)
    assert.ok(a.hidden)
    g.step(dt,{[id]:{x:0,z:0,throw:true}})
    assert.ok(!a.hidden)
    advance(g,19)
    const b=g.rings[0]
    Object.assign(target,{x:b.x,z:b.z})
    g.step(dt,{[id]:{x:0,z:0,dash:true}})
    assert.equal(a.x,b.x)
    assert.equal(a.z,b.z)
    assert.equal(target.hp,HEALTH-1)
    assert.ok(Math.hypot(a.x-target.x,a.z-target.z)>1.03)
    assert.equal(g.rings.length,0)
    assert.equal(hands(a),1)
  }
})
test('Either player can dodge a warp strike by dashing on the same frame',()=>{
  for(const id of [0,1]) for(const dash of [false,true]) {
    const g=duel(),a=g.players[id],target=g.players[1-id],dir=id?-1:1
    Object.assign(a,{x:-2*dir,z:0})
    Object.assign(target,{x:2*dir,z:0})
    g.collect(a,'warp')
    g.step(dt,{[id]:{x:0,z:0,aim:[dir,0],throw:true}})
    advance(g,19)
    g.step(dt,{[id]:{x:0,z:0,dash:true},[target.id]:{x:dir,z:0,dash}})
    assert.equal(target.hp,dash?HEALTH:HEALTH-1)
    assert.equal(target.dash>0,dash)
  }
})
test('A dash can dodge a splash or landing wave in either player order',()=>{
  for(const kind of ['surf','bloom']) for(const id of [0,1]) {
    const g=onIsland(kind),a=g.players[id],b=g.players[1-id]
    if(kind==='bloom') {
      Object.assign(a,{x:-11.3,z:0,ax:1})
      Object.assign(b,{x:-3,z:0})
      advance(g,63)
    } else {
      Object.assign(a,{x:3.8,z:7.25})
      Object.assign(b,{x:7.5,z:7.25})
    }
    g.step(dt,{[id]:{x:1,z:0,cut:kind==='surf'},[b.id]:{x:1,z:0,dash:true}})
    assert.ok(b.dash>0 && !b.stun)
  }
})
test('Warping to a returning blade breaks an idle disguise until the fighter stands still again',()=>{
  const g=duel(),[a,b]=g.players
  b.z=6
  g.collect(a,'hide')
  g.collect(a,'warp')
  shoot(g,a)
  advance(g,122)
  assert.ok(a.hidden)
  const [blade]=g.rings
  Object.assign(b,{x:blade.x,z:blade.z})
  g.step(dt,[{x:0,z:0,dash:true}])
  assert.equal(b.hp,HEALTH-1)
  assert.ok(!a.hidden)
  advance(g,94)
  assert.ok(!a.hidden)
  advance(g,3)
  assert.ok(a.hidden)
})
test('A blocked first blade prevents a warp even with a second blade in the open',()=>{
  const g=duel(),[a]=g.players
  g.blocks=new Walls([[0,0,1,1]])
  for(const name of ['warp','drill','extra']) g.collect(a,name)
  shoot(g,a)
  advance(g,29)
  shoot(g,a)
  const [first,second]=g.rings
  assert.ok(!canTeleport(g,first) && canTeleport(g,second))
  assert.ok(!g.bot(a).dash)
  g.step(dt,[{x:0,z:0,dash:true}])
  assert.equal(a.dash,.15)
  first.x=W-first.radius
  assert.ok(!canTeleport(g,first))
})
test('A bot saves its ice shot until an offensive warp can actually hit',()=>{
  const g=duel(),[a,b]=g.players
  for(const name of ['warp','ice']) g.collect(a,name)
  shoot(g,a)
  const [blade]=g.rings
  Object.assign(blade,{age:.3,x:b.x-1.6,z:b.z})
  assert.ok(!g.bot(a).dash)
  blade.x=b.x-.96
  b.grace=.5
  assert.ok(!g.bot(a).dash)
  b.grace=0
  const input=g.bot(a)
  assert.ok(input.dash)
  g.step(dt,[input])
  assert.equal(b.hp,HEALTH-1)
  assert.equal(g.rings.length,0)
})
test('Drilling starts on gate entry and allows contact on the first step outside',()=>{
  const g=onIsland('dock'),[a,b]=g.players
  Object.assign(a,{x:4,z:0})
  Object.assign(b,{x:8.95,z:0})
  g.collect(a,'drill')
  const h=headingTo(a,b.x-a.x,0)
  g.step(dt,[{x:0,z:0,throw:true,aim:[Math.cos(h),Math.sin(h)]}])
  const [blade]=g.rings
  advance(g,20)
  assert.ok(blade.drilling)
  advance(g,20)
  assert.ok(blade.drilling && b.hp===HEALTH)
  advance(g,1)
  assert.ok(!blade.drilling && b.hp===HEALTH-1)
})
test('Drill slows inside cover, mind control stops walking and recalls on release',()=>{
  const g=duel(),[a,b]=g.players
  b.z=6
  g.blocks=new Walls([[-1.5,0,1,4]])
  g.collect(a,'mind')
  g.collect(a,'drill')
  shoot(g,a)
  advance(g,13)
  const guide={x:1,z:0,hold:true,steer:[1,0]}
  g.step(dt,[{...guide,throw:true}])
  for(let i=0;i<5;i++) g.step(dt,[guide])
  const blade=g.rings[0]
  assert.ok(blade.drilling && blade.guided)
  const before=blade.x
  g.step(dt,[guide])
  assert.ok(blade.x-before < blade.vx*dt*.5)
  for(let i=0;i<26;i++) g.step(dt,[guide])
  assert.ok(blade.x>0 && !blade.bounces && a.x<=-4)
  advance(g,1)
  assert.equal(blade.phase,'fast')
  advance(g,50)
  assert.equal(hands(a),1)
})
const steerRight={x:0,z:0,hold:true,aim:[1,0],steer:[1,0]}
test('Freezing releases mind control and suspends steering of personal and borrowed blades until thaw',()=>{
  for(const mode of ['own','borrowed','mind']) {
    const g=duel(),[a,b]=g.players
    if(mode==='borrowed') {
      clash(g)
      for(const r of g.rings.slice()) takeBlade(g,a,r)
      advance(g,10)
    }
    if(mode==='mind') g.collect(a,'mind')
    b.z=8
    g.patch(a.x,a.z,'ice',b.id)
    shoot(g,a)
    for(let i=0;i<49;i++) g.step(dt,[steerRight])
    const [blade]=g.rings,turn={x:0,z:0,hold:true,steer:[0,-1]}
    g.step(dt,[turn])
    assert.ok(a.frozen>0 && !a.guiding && !a.steer)
    if(mode==='mind') {
      assert.equal(blade.phase,'fast')
      continue
    }
    for(let i=0;i<6;i++) g.step(dt,[turn])
    assert.ok(blade.vz>0)
    for(let i=0;i<3;i++) g.step(dt,[{...turn,dash:true}])
    for(let i=0;i<6;i++) g.step(dt,[turn])
    assert.ok(a.frozen<=0 && blade.vz<0)
  }
})
test('Mind shots can slide along the radius and steer back, with or against the wind',()=>{
  for(const wind of [0,1,-1]) {
    const g=wind?onIsland('wind'):duel(),[a,b]=g.players
    if(wind) Object.assign(a,{x:wind>0?-11:4,z:-4})
    b.z=10
    g.collect(a,'mind')
    const guide=wind<0?{...steerRight,aim:[-1,0],steer:[-1,0]}:steerRight
    g.step(dt,[{...guide,throw:true}])
    const blade=g.rings[0],distance=()=>Math.hypot(blade.x-a.x,blade.z-a.z)
    for(let i=1;i<180;i++) {
      g.step(dt,[guide])
      assert.ok(distance()<=MIND_RADIUS+1e-9)
    }
    assert.ok(blade.guided && distance()>MIND_RADIUS-.01)
    for(let i=0;i<18;i++) g.step(dt,[{...guide,steer:[0,1]}])
    assert.ok(blade.z>a.z+1 && distance()<=MIND_RADIUS+1e-9)
    for(let i=0;i<24;i++) g.step(dt,[{...guide,steer:[-guide.aim[0],0]}])
    assert.ok(blade.guided && distance()<MIND_RADIUS-1)
  }
})
test('A mind blade held against a wall at the radius rebounds only once and stays controlled',()=>{
  const g=onIsland('surf'),[a]=g.players
  Object.assign(a,{x:-19.41,z:-.79})
  g.collect(a,'mind')
  g.step(dt,[{...steerRight,throw:true}])
  for(let i=1;i<130;i++) g.step(dt,[steerRight])
  for(let i=0;i<25;i++) g.step(dt,[{...steerRight,steer:[0,-1]}])
  const [blade]=g.rings
  assert.ok(blade.bounces===1 && blade.vx>0)
  assert.ok(a.guiding && blade.guided)
  assert.ok(Math.hypot(blade.x-a.x,blade.z-a.z)<=MIND_RADIUS+1e-9)
  assert.ok(!inside(blade.x,blade.z,g.blocks,blade.radius))
})
test('Holding a mind blade against a wall or arena edge does not repeat the impact',()=>{
  for(const [x,z,dir] of [[-6,-3.1,-1],[20,0,1]]) {
    const g=onIsland('surf'),[a]=g.players,aim=[dir,0]
    Object.assign(a,{x,z})
    g.collect(a,'mind')
    const input={x:dir,z:0,aim,steer:aim,hold:true}
    g.step(dt,[{...input,throw:true}])
    for(let i=1;i<120;i++) g.step(dt,[input])
    const [blade]=g.rings,hits=blade.bounces
    for(let i=0;i<10;i++) g.step(dt,[input])
    assert.ok(hits>0 && blade.bounces===hits)
  }
})
test('A guided blade hits a two-wall corner once per continuous contact',()=>{
  const g=onIsland('dock'),[a]=g.players,s=Math.SQRT1_2,aim=[s,s]
  Object.assign(a,{x:4.2,z:1.3})
  g.collect(a,'mind')
  const input={x:1,z:1,aim,steer:aim,hold:true}
  g.step(dt,[{...input,throw:true}])
  for(let i=1;i<120;i++) g.step(dt,[input])
  const [blade]=g.rings,hits=blade.bounces
  for(let i=0;i<24;i++) g.step(dt,[input])
  assert.ok(hits>0 && blade.bounces===hits)
  for(let i=0;i<14;i++) g.step(dt,[{...input,steer:[-s,-s]}])
  for(let i=0;i<40 && blade.bounces===hits;i++) g.step(dt,[input])
  assert.equal(blade.bounces,hits+1)
})
test('The wind keeps a drifting mind blade’s trail and ground marks moving',()=>{
  for(const type of ['fire','ice']) {
    const g=onIsland('wind'),[a]=g.players
    Object.assign(a,{x:-11,z:-4})
    g.collect(a,'mind')
    g.collect(a,type)
    for(let i=1;i<=80;i++) g.step(dt,[{x:0,z:0,aim:[1,0],hold:true,throw:i===1}])
    const [b]=g.rings,last=[...g.patches].at(-1)
    assert.ok(b.vx<.01 && b.motionX>8.9)
    assert.ok(last.type===type && b.x-last.x<.47)
  }
})
test('A portal jump does not add distance to a blade’s trail',()=>{
  const g=duel(),[a]=g.players,[entry]=g.arena.portals
  Object.assign(a,{x:entry.x-3,z:entry.z})
  g.collect(a,'fire')
  shoot(g,a)
  advance(g,11)
  assert.ok(g.rings[0].crossed && g.patches.size===1)
  advance(g,2)
  assert.equal(g.patches.size,2)
})
test('Portals end out-of-range control without relocating the exit, unguided shots still pass through',()=>{
  for(const type of ['mind','blast','tap']) {
    const g=duel(),a=g.players[0],exit=g.arena.portals[1]
    Object.assign(a,{x:type==='blast'?-12:-16,z:-8})
    g.collect(a,'mind')
    if(type==='blast') g.collect(a,'blast')
    shoot(g,a)
    const [blade]=g.rings
    for(let i=0;i<45 && !blade.crossed;i++) g.step(dt,type==='tap'?[]:[steerRight])
    assert.equal(blade.x,exit.x)
    assert.equal(blade.z,exit.z)
    assert.equal(blade.phase,type==='tap'?'out':type==='blast'?'fuse':'fast')
    assert.ok(!a.guiding && !blade.guided)
    g.step(dt,[{...steerRight,x:1}])
    assert.ok(!a.guiding && !blade.guided && a.vx>0)
  }
})
test('A fighter crossing a portal releases a distant guided shot without pulling it along',()=>{
  const g=duel(),a=g.players[0],[entry,exit]=g.arena.portals
  Object.assign(a,{x:entry.x-1.75,z:entry.z})
  g.collect(a,'mind')
  const guide={x:0,z:0,hold:true,aim:[-1,0],steer:[-1,0]}
  for(let i=0;i<20;i++) g.step(dt,[{...guide,throw:i===0}])
  const [b]=g.rings
  assert.ok(b.guided)
  g.step(dt,[{...guide,x:1,dash:true}])
  g.step(dt,[guide])
  assert.ok(a.tile===exit && !a.guiding && !b.guided && b.phase==='fast' && b.x<entry.x)
})
test('Warping to the first split blade keeps only the blades still in range under control',()=>{
  for(const distant of [false,true]) {
    const g=duel(),[a,b]=g.players
    b.z=10
    for(const name of ['mind','split','warp']) g.collect(a,name)
    for(let i=1;i<=40;i++) g.step(dt,[{...steerRight,x:1,throw:i===1}])
    const [first,...rest]=g.rings
    const far=distant && rest.pop()
    if(far) far.x=a.x-10
    g.step(dt,[{...steerRight,x:1,dash:true}])
    assert.ok(first.gone && a.guiding && g.rings.length===4)
    assert.ok(rest.every(r=>r.guided && r.phase==='out'))
    if(far) assert.ok(!far.guided && far.phase==='fast' && a.x-far.x>MIND_RADIUS)
    advance(g,1)
    assert.ok(!a.guiding && rest.every(r=>!r.guided && r.phase==='fast'))
  }
})
test('Mind keeps a spread fan and releasing a guided explosive preserves the original fuse',()=>{
  const g=duel(),[a,b]=g.players
  b.z=11
  for(const name of ['mind','split','blast']) g.collect(a,name)
  shoot(g,a)
  for(let i=0;i<65;i++) g.step(dt,[steerRight])
  assert.equal(g.rings.length,4)
  assert.ok(g.rings.every(r=>r.guided))
  const z=g.rings.map(r=>r.z)
  assert.ok(Math.max(...z)-Math.min(...z)>3)
  advance(g,1)
  assert.ok(g.rings.every(r=>!r.guided && r.phase==='fuse' && !r.vx && !r.vz))
  advance(g,45)
  assert.equal(g.rings.length,0)
  assert.equal(hands(a),1)
})
test('Only eligible shots guide, losing mind and extra mid-flight releases both without a spare hand',()=>{
  const g=duel(),[a,b]=g.players
  b.z=10
  g.collect(a,'extra')
  shoot(g,a)
  advance(g,20)
  g.collect(a,'mind')
  assert.ok(!mindBlade(g,a))
  shoot(g,a)
  for(let i=0;i<20;i++) g.step(dt,[steerRight])
  const [plain,controlled]=g.rings
  assert.equal(mindBlade(g,a),controlled)
  assert.ok(!plain.guided && controlled.guided)
  for(const type of ['haste','shield','drill']) g.collect(a,type)
  g.step(dt,[steerRight])
  assert.ok(!a.guiding && !controlled.guided && controlled.phase==='fast')
  assert.equal(a.thrown,2)
  advance(g,20)
  assert.equal(a.thrown,1)
  assert.equal(hands(a),0)
  shoot(g,a)
  advance(g,65)
  assert.equal(hands(a),1)
  assert.equal(a.thrown,0)
})
test('A split throw uses one hand until all five blades return, four with fire or blast',()=>{
  for(const combo of [null,'fire','blast']) {
    const g=duel(),[a,b]=g.players
    b.z=7
    g.collect(a,'split')
    if(combo) g.collect(a,combo)
    shoot(g,a)
    advance(g,31)
    assert.equal(g.rings.length,combo?4:5)
    assert.equal(hands(a),0)
    shoot(g,a)
    advance(g,41)
    if(combo==='blast'){
      assert.equal(hands(a),0)
      advance(g,45)
    }
    assert.equal(hands(a),1)
    assert.equal(g.rings.length,0)
  }
})
test('A fire trail spreads by contact, water extinguishes it, and repeated dashes break ice',()=>{
  const g=duel(),[a,b]=g.players
  g.patch(a.x,a.z,'fire',b.id)
  b.x=a.x+1.1; b.z=0
  advance(g,1)
  assert.ok(a.burned>0 && b.burned>0)
  a.x=pools[0][0]; a.z=pools[0][1]
  g.patch(b.x,b.z,'ice',a.id)
  advance(g,55)
  assert.ok(!a.burned && !b.burned && b.frozen>0)
  for(let i=0;i<3;i++) g.step(dt,[undefined,{x:1,z:0,dash:true}])
  assert.ok(b.frozen<=0 && b.grace>0)
})
test('Contact fire cannot reignite a fighter on blue ice or an ice trail, only after leaving',()=>{
  for(const island of [0,4]) {
    const g=new Match({island,humans:2,picks:[0,1],pool:[]}),[a,b]=g.players
    Object.assign(a,island===4?{x:13.65,z:3.1}:{x:0,z:0})
    Object.assign(b,{x:a.x+1.1,z:a.z})
    if(island===0) g.patch(a.x,a.z,'ice',a.id)
    g.patch(b.x,b.z,'fire',b.id)
    advance(g,20)
    assert.ok(!a.burned && b.burned>0)
    a.z+=1.1
    b.z+=1.1
    advance(g,1)
    assert.ok(a.burned>0 && (island===4 || a.cold>0))
  }
})
test('Contact fire spreads just one step per tick in either update order',()=>{
  for(const reverse of [false,true]) {
    const g=new Match({island:0,humans:2,picks:[0,1,2]}),[a,b,c]=g.players
    g.actors=reverse?[b,c,a]:[a,b,c]
    for(const p of g.players) Object.assign(p,{x:1.1*p.id,z:0})
    g.ignite(a,a.id)
    advance(g,1)
    assert.ok(b.burned && !c.burned)
    advance(g,1)
    assert.ok(c.burned && c.burnFrom===a.id)
  }
})
test('An erupting vent only ignites a fighter once the ice underfoot disappears',()=>{
  const g=onIsland('vent'),a=g.players[0],[[x,z]]=g.arena.pads
  let burns=0
  g.emit=name=>{if(name==='burn') burns++}
  g.time=7
  Object.assign(a,{x,z})
  g.patch(x,z,'ice',a.id)
  advance(g,20)
  assert.ok(a.cold>0 && !a.burned && burns===0)
  g.removePatch([...g.patches][0])
  advance(g,1)
  assert.ok(a.burned>0 && a.burnFrom===-1 && burns===1)
})
test('Fire explosion leaves a burning perimeter, ice explosion freezes at range',()=>{
  for(const type of ['fire','ice']){
    const g=duel(),[a,b]=g.players
    g.collect(a,'blast'); g.collect(a,type)
    b.x=9.7; b.z=6
    shoot(g,a)
    advance(g,115)
    assert.equal(g.rings.length,0)
    if(type==='ice') assert.ok(b.frozen>0 && b.alive)
    else assert.ok(g.patches.size>15 && b.alive)
  }
})
test('Soda douses only the overlapping portion of a fire ring from the same blast',()=>{
  const g=new Match({island:0,picks:[0,1,2],humans:3,pool:[]}),[a,b,c]=g.players
  const soda=g.blocks.all.find(r=>r.type===SODA && r.x>0)
  Object.assign(a,{x:0,z:7.25})
  Object.assign(b,{x:4,z:7.25})
  Object.assign(c,{x:3.45,z:10.23})
  g.collect(a,'fire')
  g.collect(a,'blast')
  const angle=headingTo(a,4,0)
  g.step(dt,[{x:0,z:0,aim:[Math.cos(angle),Math.sin(angle)],throw:true}])
  advance(g,27)
  assert.ok(soda.open && !c.burned && b.hp===HEALTH-1)
  assert.ok(g.patches.size>0 && [...g.patches].every(f=>Math.hypot(f.x-soda.x,f.z-soda.z)>=SPLASH))
})
test('An ice explosion damages or breaks a shield on direct hit, and freezes bystanders only',()=>{
  for(const shield of [false,true]) {
    const g=new Match({island:0,picks:[0,1,2],humans:3,pool:[]}),[a,b,c]=g.players
    g.blocks=new Walls([])
    Object.assign(a,{x:-4,z:0,ax:1,az:0})
    Object.assign(b,{x:2,z:.5})
    Object.assign(c,{x:2,z:3})
    if(shield) g.collect(b,'shield')
    g.collect(a,'blast')
    g.collect(a,'ice')
    shoot(g,a)
    advance(g,45)
    assert.equal(b.hp,shield?HEALTH:HEALTH-1)
    assert.ok(!b.power.shield && !b.frozen)
    assert.ok(c.hp===HEALTH && c.frozen>0)
  }
})
test('The first dash does not shorten the time to put out a fire with the second',()=>{
  const g=duel(),a=g.players[0]
  const run={x:0,z:1,dash:true}
  g.ignite(a,1)
  advance(g,75)
  g.step(dt,[run])
  advance(g,127)
  assert.ok(a.alive && a.burned>0)
  g.step(dt,[run])
  assert.ok(a.alive && !a.burned)
})
test('Natural shrinking expires only the zone pickup and cannot be delayed by a last-second pickup',()=>{
  for(const type of ['zone','shield']) {
    const g=new Match({island:0,humans:2,picks:[0,1],pool:[type]})
    g.time=LIMIT-1
    g.spawn()
    g.time=LIMIT-dt
    advance(g,1)
    if(type==='zone') assert.equal(g.drop,null)
    else assert.equal(g.drop.until,LIMIT+13)
  }
  const g=new Match({island:0,humans:2,picks:[0,1],pool:['zone']})
  g.time=LIMIT-.25
  Object.assign(g.players[0],{x:0,z:0})
  advance(g,1)
  assert.equal(g.zone.owner,0)
  assert.equal(g.zone.start,LIMIT)
})
test('A picked-up ring closes on the collector and credits their elimination',()=>{
  const g=duel(),[a,b]=g.players
  a.x=-12; b.x=12
  g.drop={type:'zone',x:a.x,z:a.z,until:5}
  advance(g,3)
  assert.ok(b.alive && g.zone.x===a.x)
  advance(g,120*13)
  assert.equal(g.winner,a.id)
  assert.equal(g.kills[a.id],1)
})
test('Three hearts with recovery time, a single elimination and a full refill next round',()=>{
  const g=duel(),b=g.players[1]
  for(let i=2;i>=0;i--){
    g.hit(b,0,1,0)
    g.hit(b,0,1,0)
    assert.equal(b.hp,i)
    assert.equal(b.alive,i>0)
    advance(g,120*2)
    assert.equal(g.winner,i>0?undefined:0)
  }
  assert.deepEqual(g.kills,[1,0])
  g.reset()
  assert.equal(g.players[1].hp,3)
  assert.equal(g.zone.start,60)
})
test('Seven rounds count draws and rank the whole match, including ties',()=>{
  const g=duel()
  for(const winner of [0,0,0,-1,1,1,1]) {
    if(g.winner!==undefined) g.reset()
    for(const p of g.players) if(p.id!==winner) {
      p.hp=1
      g.hit(p,winner,1,0)
    }
    g.step(dt)
    assert.equal(g.winner,winner)
  }
  assert.equal(g.round,7)
  assert.equal(g.nextMap,undefined)
  assert.deepEqual(g.score,[3,3])
  assert.ok(g.standings().every(p=>p.first))
  g.kills[0]++
  assert.deepEqual(g.standings().map(p=>p.first),[true,false])
  g.score[1]++
  assert.equal(g.standings()[0].id,1)
})
test('A shuffled match draws seven distinct islands from sixteen and keeps the lineup, scores and powers',()=>{
  assert.equal(islands.length,16)
  const bots=islands.map((_,i)=>i<5?1+i%2:3)
  const g=new Match({humans:1,picks:[4],bots})
  const kinds=g.roster.map(p=>p.kind)
  assert.equal(new Set(kinds).size,4)
  const seen=new Set()
  let playedWithFour=false
  for(let i=1;i<=ROUNDS;i++) {
    seen.add(g.map)
    const count=bots[g.map]+1
    assert.equal(g.players.length,count)
    assert.deepEqual(g.players.map(p=>p.kind),kinds.slice(0,count))
    for(const p of g.players) assert.ok(!inside(p.x,p.z,g.blocks,.52))
    if(count===4) {
      if(playedWithFour) assert.ok(g.players[3].power.drill && g.score[3]===2)
      else {g.collect(g.players[3],'drill'); g.score[3]=2; playedWithFour=true}
    }
    if(i===ROUNDS) break
    const next=g.nextMap
    g.reset()
    assert.equal(g.map,next)
  }
  assert.equal(seen.size,7)
  assert.equal(g.nextMap,undefined)
})
test('A fixed map respects the four-player cap and allows two humans alone',()=>{
  for(const [bots,count] of [[3,4],[0,2]]) {
    const fixed=new Match({humans:2,picks:[2,1],island:1,bots:[2,bots,2]})
    assert.equal(fixed.roster.length,count)
    fixed.reset()
    assert.equal(fixed.map,1)
    assert.equal(fixed.players.length,count)
  }
})
test('Three and four fighters share starting positions and update order over seven rounds',()=>{
  for(const points of [triangle,corners]) {
    const g=new Match({island:0,humans:2,picks:points.map((_,i)=>i)})
    const counts=g.players.map(()=>points.map(()=>0))
    for(let round=0;round<ROUNDS;round++) {
      if(round) g.reset()
      const seats=g.players.map(p=>points.findIndex(([x,z])=>x===p.x && z===p.z))
      assert.equal(new Set(seats).size,points.length)
      for(const p of g.players) {
        const slot=seats[p.id]
        assert.equal(g.actors[slot],p)
        counts[p.id][slot]++
      }
    }
    for(const row of counts) assert.equal(Math.max(...row)-Math.min(...row),1)
  }
})
test('A bot can pick either of two equally good targets irrespective of player order',t=>{
  const g=new Match({island:0,picks:[0,1,2],humans:2})
  g.blocks=new Walls([])
  const [a,b,c]=g.players
  Object.assign(a,{x:-7,z:0})
  Object.assign(b,{x:7,z:0})
  Object.assign(c,{x:0,z:0})
  let roll=.25
  t.mock.method(Math,'random',()=>roll)
  const first=g.bot(c).aim[0]
  roll=.75
  assert.ok(first*g.bot(c).aim[0]<0)
})
test('A bot holds an explosive blade at splash distance and throws from farther out',()=>{
  const g=duel(),[a,b]=g.players
  g.humans=1
  g.collect(b,'blast')
  Object.assign(b,{x:a.x+3,z:a.z})
  g.bot(b)
  assert.notEqual(b.windup,'throw')
  b.x=a.x+6
  g.bot(b)
  assert.equal(b.windup,'throw')
})
test('Easy bots run slower than humans and telegraph the direction of a throw before release',()=>{
  const g=new Match({island:0,picks:[0,1],difficulty:0,pool:[]})
  g.blocks=new Walls([])
  const [a,b]=g.players
  Object.assign(a,{x:-9,z:0})
  Object.assign(b,{x:-1,z:0,think:2,walk:{x:1,z:0}})
  for(let i=0;i<120;i++) g.step(dt,[{x:1,z:0}])
  assert.ok(Math.abs(b.vx/a.vx-.62)<.01)
  b.think=b.fire=0
  advance(g,1)
  assert.equal(b.windup,'throw')
  const aim=b.az
  a.z=5
  advance(g,45)
  assert.equal(g.rings.length,0)
  assert.equal(b.az,aim)
  advance(g,18)
  assert.equal(g.rings.length,1)
  assert.ok(g.rings[0].vx<0)
})
test('Throws, dashes and armed cuts open a wooden shortcut for this round only',()=>{
  for(const action of ['throw','dash','cut']) {
    const g=new Match({island:0,humans:2,picks:[0,1]}),a=g.players[0]
    const [x,z]=g.arena.blocks.find(b=>b[4]===BOX)
    assert.ok(inside(x,z,g.blocks,.5))
    Object.assign(a,{x:x-2,z})
    g.step(dt,[{x:1,z:0,[action]:true}])
    advance(g,25)
    assert.ok(!inside(x,z,g.blocks,.5))
    g.reset()
    assert.ok(inside(x,z,g.blocks,.5))
  }
})
test('Explosive barrels warn, damage once, then ignite their neighbors',()=>{
  const g=duel(),[a,b]=g.players
  g.blocks=new Walls([[-2,0,1,1,PEPPER],[1,0,1,1,PEPPER],[3,0,1,1,BOX]])
  Object.assign(b,{x:0,z:1})
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.ok(g.blocks.all[0].fuse>1)
  a.x=-9
  advance(g,128)
  assert.ok(g.blocks.all[0].open && g.blocks.all[1].fuse>g.time)
  advance(g,36)
  assert.ok(g.blocks.all.every(b=>b.open))
  assert.equal(b.hp,HEALTH-1)
})
test('Barrel blasts and chained soda respect a new dash and expired protection',()=>{
  for(const timer of ['dash','grace']) {
    const g=duel(),[a,b]=g.players
    g.blocks=new Walls([[-1,0,1,1,PEPPER],[-1,2,1,1,SODA]])
    g.blocks.barrels[0].fuse=dt
    b[timer]=dt
    g.step(dt,[{x:1,z:0,dash:true}])
    assert.ok(g.blocks.all.every(block=>block.open))
    assert.ok(a.dash>0 && !a.stun && a.hp===HEALTH)
    assert.equal(b.hp,HEALTH-1)
    assert.ok(b.vz<0)
  }
})
test('A cut sends a barrel sliding, an empty hand can bat it back without extending the fuse',()=>{
  const g=duel(),[a,b]=g.players
  g.blocks=new Walls([[-2,0,1.38,1.38,PEPPER]])
  const [barrel]=g.blocks.barrels
  a.hp=1
  Object.assign(b,{x:3,z:0,ax:1})
  detour(a,b,g.blocks)
  const route=g.blocks.walkable
  shoot(g,b)
  g.step(dt,[{x:1,z:0,cut:true}])
  const due=barrel.fuse
  advance(g,50)
  assert.ok(barrel.x>1 && barrel.x<b.x && !inside(-2,0,g.blocks,.5))
  assert.ok(inside(barrel.x,barrel.z,g.blocks,.5))
  assert.equal(g.blocks.walkable,route)
  const middle=Math.floor(D)*(W*2+1)+W
  assert.equal(route[middle-2],1)
  assert.equal(route[middle+Math.round(barrel.x)],0)
  assert.equal(hands(b),0)
  g.step(dt,[undefined,{x:-1,z:0,cut:true}])
  assert.ok(barrel.vx<0 && barrel.owner===b.id)
  assert.equal(barrel.fuse,due)
  advance(g,80)
  assert.ok(barrel.open && b.hp===HEALTH)
  assert.deepEqual(g.kills,[0,1])
})
test('A standard bot can bat a lit barrel back with a normal cut',()=>{
  const g=new Match({island:0,picks:[0,1],difficulty:1,pool:[]}),[a,b]=g.players
  g.blocks=new Walls([[0,0,1.38,1.38,PEPPER]])
  Object.assign(a,{x:-2,z:0})
  Object.assign(b,{x:3,z:0,think:.1})
  g.step(dt,[{x:1,z:0,cut:true}])
  advance(g,14)
  const [barrel]=g.blocks.barrels
  assert.ok(b.cut>0 && barrel.owner===b.id && barrel.vx<0)
})
test('A sliding barrel crosses the portal and soda stops and extinguishes it at its new position',()=>{
  const g=duel(),[a]=g.players,[entry,exit]=g.arena.portals
  g.blocks=new Walls([[entry.x-3,entry.z,1.38,1.38,PEPPER],[exit.x+4,exit.z,1.38,1.38,SODA]])
  const [barrel,soda]=g.blocks.all
  Object.assign(a,{x:entry.x-5,z:entry.z})
  g.step(dt,[{x:1,z:0,cut:true}])
  advance(g,22)
  assert.ok(barrel.x>exit.x && barrel.z===exit.z && barrel.fuse)
  const x=barrel.x
  strike(g,soda,0)
  advance(g,131)
  assert.ok(!barrel.fuse && !barrel.open && barrel.x===x)
  assert.ok(inside(x,exit.z,g.blocks,.52))
})
test('Soda knocks fighters away, douses fires and cancels a lit fuse',()=>{
  const g=duel(),[a,b]=g.players
  g.blocks=new Walls([[-2,0,1,1,SODA],[1,0,1,1,PEPPER]])
  g.blocks.all[1].fuse=1
  g.patch(-3,0,'fire',0)
  g.patch(6,0,'fire',0)
  g.ignite(a,1)
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.ok(!a.burned && !g.blocks.all[1].fuse && b.vx>0)
  assert.equal(g.patches.size,1)
  assert.equal(g.field.near(-3,0).length,0)
})
test('A soda splash blocks contact fire in both directions just for the impact tick',()=>{
  for(const cut of [false,true]) for(const source of ['inside','outside','both']) {
    const g=new Match({island:0,humans:2,picks:[0,1,2]}),[a,b,c]=g.players
    Object.assign(a,{x:7.65,z:7.25,ax:-1,az:0})
    if(!cut) shoot(g,a)
    advance(g,6)
    Object.assign(b,{x:1.35,z:7.25})
    Object.assign(c,{x:1.1,z:6.17})
    if(source!=='outside') g.ignite(b,a.id)
    if(source!=='inside') g.ignite(c,a.id)
    g.step(dt,[{x:0,z:0,cut}])
    assert.ok(!b.burned)
    assert.equal(c.burned>0,source!=='inside')
    advance(g,1)
    assert.equal(b.burned>0,source!=='inside')
  }
})
test('Soda douses nearby fuses lit by the same blast regardless of map order',()=>{
  for(const reverse of [false,true]) {
    const g=duel()
    g.blocks=new Walls([[-2.5,0,1,1,SODA],[.5,0,1,1,PEPPER],[2.5,0,1,1,PEPPER]])
    const [soda,near,far]=g.blocks.all
    if(reverse) g.blocks.all.reverse()
    blastProps(g,{x:0,z:0},3,0)
    assert.ok(soda.open && !near.fuse && far.fuse>g.time)
  }
})
test('Simultaneous hits douse a newly lit barrel in either player order',()=>{
  for(const red of ['cut','throw']) for(const blue of ['cut','throw']) for(const id of [0,1]) {
    const g=onIsland('surf'),events=[]
    Object.assign(g.players[id],{x:2.5,z:3.1})
    Object.assign(g.players[1-id],{x:3.65,z:7.25})
    g.emit=name=>events.push(name)
    for(const action of ['throw','cut']) {
      const input={x:0,z:0,aim:[1,0],[action]:true}
      g.step(dt,{[id]:red===action?input:undefined,[1-id]:blue===action?input:undefined})
      if(action==='throw') advance(g,5)
    }
    assert.deepEqual(events.filter(n=>n==='fuse' || n==='splash'),['fuse','splash'])
    assert.ok(g.blocks.barrels.every(b=>!b.fuse && !b.vx && !b.vz))
  }
})
test('Simultaneous blasts leave no lit fuse or fire inside the splash in either order',()=>{
  for(const id of [0,1]) {
    const g=onIsland('surf'),a=g.players[id]
    const soda=g.blocks.all.find(b=>b.type===SODA && b.x>0)
    Object.assign(a,{x:-.25,z:3.1})
    Object.assign(g.players[1-id],{x:.9,z:7.25})
    for(const p of g.players) {g.collect(p,'mind');g.collect(p,'blast')}
    g.collect(a,'fire')
    for(let i=0;i<111;i++) {
      const input={x:0,z:0,aim:[1,0],steer:[1,0],throw:i===0,hold:i<20}
      g.step(dt,[input,input])
    }
    assert.ok(soda.open && g.blocks.barrels.every(b=>!b.fuse))
    assert.ok(g.patches.size>0 && [...g.patches].every(f=>Math.hypot(f.x-soda.x,f.z-soda.z)>=SPLASH))
  }
})
test('A giant swing bats a barrel before the same swing douses it regardless of map order',()=>{
  for(const reverse of [false,true]) {
    const g=onIsland('surf'),a=g.players[0],events=[]
    if(reverse) g.blocks.all.reverse()
    Object.assign(a,{x:4.2,z:5.17})
    g.collect(a,'giant')
    g.emit=name=>events.push(name)
    g.step(dt,[{x:0,z:0,aim:[1,0],cut:true}])
    assert.deepEqual(events.filter(n=>n==='bat' || n==='splash'),['bat','splash'])
    assert.ok(g.blocks.barrels.every(b=>!b.fuse && !b.vx && !b.vz))
  }
})
test('An element crossing a grid boundary refreshes, expires and cancels its opposite',()=>{
  const g=duel()
  g.patch(2.96,0,'fire',0)
  g.patch(8,0,'fire',0)
  advance(g,100)
  g.patch(3.1,0,'fire',0)
  advance(g,310)
  assert.equal(g.patches.size,1)
  g.patch(3.1,0,'ice',0)
  assert.equal(g.patches.size,0)
})
test('A refreshed flame credits its latest owner for a new burn',()=>{
  const g=duel(),[a,b]=g.players
  a.hp=1
  g.patch(a.x,a.z,'fire',a.id)
  g.patch(a.x+.1,a.z,'fire',b.id)
  assert.equal(g.patches.size,1)
  advance(g,322)
  assert.deepEqual(g.kills,[0,1])
})
test('Hitting the pier bell opens both gates, and they wait for a clear crossing',()=>{
  const g=new Match({island:2,humans:2,picks:[0,1],pool:[]})
  const bell=g.blocks.all.find(b=>b.type===BELL)
  const gates=g.blocks.all.filter(b=>b.type===GATE)
  const a=g.players[0]
  const around=()=>Math.abs(Math.sin(detour({x:11,z:0},{x:-11,z:0},g.blocks)))
  assert.ok(around()>.1)
  Object.assign(a,{x:bell.x-2,z:bell.z})
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.ok(gates.every(b=>b.open))
  assert.ok(around()<.01)
  Object.assign(a,{x:gates[0].x,z:0})
  advance(g,735)
  assert.ok(gates.every(b=>b.open))
  a.x=0
  advance(g,35)
  assert.ok(gates.every(b=>!b.open))
  assert.ok(around()>.1)
})
test('A guided blade must leave the pier bell before it can ring again',()=>{
  const g=onIsland('dock'),[a]=g.players,events=[]
  Object.assign(a,{x:11.5,z:-4.1})
  g.collect(a,'mind')
  g.emit=name=>{if(name==='bell' || name==='close') events.push(name)}
  g.step(dt,[{...steerRight,throw:true}])
  for(let i=1;i<750;i++) g.step(dt,[steerRight])
  assert.deepEqual(events,['bell','close'])
  for(let i=0;i<12;i++) g.step(dt,[{...steerRight,steer:[-1,0]}])
  for(let i=0;i<30;i++) g.step(dt,[steerRight])
  assert.deepEqual(events,['bell','close','bell'])
})
test('A guided blade must leave a doused barrel before it can relight it',()=>{
  const g=onIsland('surf'),[a,b]=g.players,events=[]
  Object.assign(a,{x:1,z:3.1})
  Object.assign(b,{x:3.7,z:7.25})
  g.collect(a,'mind')
  g.emit=name=>{if(name==='fuse' || name==='splash') events.push(name)}
  g.step(dt,[{...steerRight,throw:true}])
  for(let i=2;i<=60;i++) g.step(dt,[steerRight,{x:0,z:0,aim:[1,0],cut:i===50}])
  assert.deepEqual(events,['fuse','splash'])
  for(let i=0;i<12;i++) g.step(dt,[{...steerRight,steer:[-1,0]}])
  for(let i=0;i<30;i++) g.step(dt,[steerRight])
  assert.deepEqual(events,['fuse','splash','fuse'])
})
test('Every portal pair carries throws and fighters both ways and unlocks only after leaving',()=>{
  for(const island of islands.keys()) for(const i of [0,1]) {
    const g=new Match({island,humans:2,picks:[0,1]})
    const {portals}=g.arena,entry=portals[i],exit=portals[1-i],ax=i?-1:1
    const a=g.players[0]
    Object.assign(a,{x:entry.x-3*ax,z:entry.z,ax})
    shoot(g,a)
    advance(g,15)
    const b=g.rings[0]
    assert.ok((b.x-exit.x)*ax>0 && b.vx*ax>0 && b.crossed)
    Object.assign(a,entry,{vx:0,vz:0})
    advance(g,5)
    assert.ok(a.x===exit.x && a.z===exit.z)
    a.x+=2*ax
    advance(g,1)
    Object.assign(a,exit)
    advance(g,1)
    assert.ok(a.x===entry.x && a.z===entry.z)
  }
})
test('Warping keeps a portal exit locked but still activates a surf pad',()=>{
  for(const portal of [true,false]) {
    const g=duel(),[a]=g.players,[entry,exit]=g.arena.portals
    const [x,z]=portal?[entry.x,entry.z]:g.arena.pads[0]
    Object.assign(a,{x:x-3,z})
    g.collect(a,'warp')
    shoot(g,a)
    advance(g,12)
    const [blade]=g.rings
    assert.equal(blade.tile,portal?exit:g.arena.pads[0])
    g.step(dt,[{x:0,z:0,dash:true}])
    assert.equal(a.x,blade.x)
    assert.equal(a.z,blade.z)
    if(portal) assert.equal(a.tile,exit)
    else assert.ok(a.boost>0)
  }
})
test('Warping to a recalled blade locks its current portal instead of its previous exit',()=>{
  const g=onIsland('portal'),a=g.players[0],entry=g.arena.portals[1]
  Object.assign(a,{x:17.4,z:-7.08})
  g.collect(a,'warp')
  const angle=headingTo(a,entry.x-a.x,entry.z-a.z)
  const aim=[Math.cos(angle),Math.sin(angle)]
  for(let i=1;i<=280;i++) g.step(dt,[{x:0,z:0,aim,throw:i===1 || i===14}])
  const [blade]=g.rings
  g.step(dt,[{x:0,z:0,dash:true}])
  assert.ok(a.tile===entry && a.x===blade.x && a.z===blade.z)
})
test('Warping from blue ice to a portal ends sliding and lets the fire trail burn',()=>{
  const g=onIsland('rink'),a=g.players[0],[exit,entry]=g.arena.portals
  Object.assign(a,{x:10,z:3.1})
  g.collect(a,'warp')
  g.collect(a,'fire')
  advance(g,1)
  const angle=headingTo(a,entry.x-a.x,entry.z-a.z)
  g.step(dt,[{x:0,z:0,aim:[Math.cos(angle),Math.sin(angle)],throw:true}])
  advance(g,36)
  assert.ok(a.sliding && g.rings[0].crossed)
  g.step(dt,[{x:0,z:0,dash:true}])
  assert.ok(!a.sliding && a.tile===exit)
  advance(g,60)
  assert.ok(a.x===exit.x && a.z===exit.z && a.burned>0)
})
test('A returning or recalled blade can cross a portal without looping past its owner',()=>{
  for(const phase of ['back','fast']) {
    const g=new Match({island:3,humans:2,picks:[0,1]})
    const a=g.players[0], [exit,entry]=g.arena.portals
    Object.assign(a,{x:entry.x*1.2,z:entry.z*1.2})
    shoot(g,a)
    const b=g.rings[0]
    Object.assign(b,{phase,x:entry.x*.85,z:entry.z*.85,age:.3})
    advance(g,10)
    assert.ok(b.crossed && Math.abs(b.x-exit.x)<2)
    advance(g,240)
    assert.equal(hands(a),1)
  }
})
test('A parried recall can re-enter its portal only after leaving the exit',()=>{
  for(const frames of [6,7]) {
    const g=onIsland('portal'),[a,b]=g.players,[exit,entry]=g.arena.portals
    Object.assign(a,{x:entry.x*1.2,z:entry.z*1.2})
    Object.assign(b,{x:exit.x+2.4,z:exit.z-1})
    shoot(g,a)
    const [blade]=g.rings
    Object.assign(blade,entry,{phase:'fast',age:.3})
    advance(g,frames)
    g.step(dt,[undefined,{x:-1,z:0,cut:true}])
    assert.equal(blade.owner,b.id)
    advance(g,1)
    assert.equal(blade.tile,frames===7?entry:exit)
  }
})
test('A new recall after a clash unlocks the portal only if the blade left its exit',()=>{
  for(const [x,destination] of [[15.85,0],[16,1]]) {
    const g=onIsland('portal'),[a,b]=g.players
    Object.assign(a,{x:20,z:-5.9})
    Object.assign(b,{x,z:-2.86})
    const shot=headingTo(a,-5.5,0),counter=headingTo(b,0,-3)
    for(let i=1;i<=80;i++) g.step(dt,[
      {x:0,z:0,aim:[Math.cos(shot),Math.sin(shot)],throw:i===1 || i===46},
      {x:0,z:0,aim:[Math.cos(counter),Math.sin(counter)],throw:i===42}
    ])
    const [blade]=g.rings
    assert.equal(blade.phase,'ground')
    advance(g,LOCK/dt)
    a.x=12.7
    shoot(g,a)
    advance(g,1)
    assert.equal(blade.tile,g.arena.portals[destination])
  }
})
test('Spring flowers carry fighters over a hedge and the landing pushes neighbors',()=>{
  const g=new Match({island:1,humans:2,picks:[0,1]})
  const [a,b]=g.players
  Object.assign(a,{x:-11.3,z:0})
  Object.assign(b,{x:-3,z:0})
  advance(g,34)
  g.hit(a,1,0,1)
  assert.ok(a.air>0 && a.hp===HEALTH)
  advance(g,31)
  assert.ok(a.x>-6 && a.air<=0 && b.vx>0)
})
test('A burning flower jumper only touches ice and spreads fire on landing',()=>{
  for(const landOnIce of [false,true]) {
    const g=onIsland('bloom'),[a,b]=g.players,walk=[{x:0,z:1}]
    Object.assign(a,{x:-11.3,z:-1.75})
    Object.assign(b,{x:a.x,z:4.2})
    g.patch(a.x,a.z,'fire',b.id)
    g.patch(a.x,landOnIce?5.2:1.95,'ice',b.id)
    g.step(dt,walk)
    const burned=a.burned
    for(let i=1;i<77;i++) g.step(dt,walk)
    assert.ok(a.air>0 && a.burned>0 && a.burned<burned && !b.burned)
    g.step(dt,walk)
    assert.ok(!a.air && b.vz<0)
    assert.equal(a.burned>0,!landOnIce)
    assert.equal(b.burned>0,!landOnIce)
  }
})
test('A surf pad accelerates walkers and blades, blue ice preserves momentum, vents heat blades only during eruption',()=>{
  for(const island of [0,4,5]) {
    const g=new Match({island,humans:2,picks:[0,1]})
    const a=g.players[0],[[x,z]]=g.arena.pads
    Object.assign(a,{x,z})
    advance(g,1)
    if(island===4) {
      a.vx=5
      g.ignite(a,1)
      advance(g,8)
      assert.ok(a.sliding && a.vx>3.8 && !a.burned)
      continue
    }
    if(island===5) {assert.equal(a.burned,0);g.time=7}
    shoot(g,a)
    advance(g,1)
    if(island===0) assert.ok(a.boost>1 && g.rings[0].vx>23)
    else assert.ok(a.burned>0 && g.rings[0].power.fire && !a.power.fire)
  }
})

function onIsland(kind) {
  return new Match({island:islands.findIndex(a=>a.kind===kind),humans:2,picks:[0,1],pool:[]})
}
test('Night market portals refresh a dash and ring counters hit harder without renewing the fuse',()=>{
  const market=onIsland('portal'),p=market.players[0]
  Object.assign(p,market.arena.portals[0],{dashCD:.8})
  market.step(dt)
  assert.equal(p.dashCD,0)
  const g=onIsland('ring'),[a,b]=g.players,[barrel]=g.blocks.barrels
  Object.assign(a,{x:barrel.x-2,z:barrel.z})
  strike(g,barrel,b.id)
  const due=barrel.fuse
  g.step(dt,[{x:1,z:0,cut:true}])
  assert.ok(barrel.vx>13 && barrel.owner===a.id && barrel.fuse===due)
})
test('Honey slows walkers and outbound throws but preserves dash range',()=>{
  const g=onIsland('honey'),[a]=g.players
  Object.assign(a,{x:-11,z:0,vx:5.96})
  g.step(dt,[{x:1,z:0}])
  assert.ok(a.x>-11 && a.x< -10.97)
  shoot(g,a)
  const start=a.x
  g.step(dt,[{x:1,z:0,dash:true}])
  assert.ok(g.rings[0].x-start<.08 && a.x-start>.16)
})
test('The two wind lanes push both a stationary player and a crosswind throw in opposite directions',()=>{
  const g=onIsland('wind')
  for(const [i,[,z]] of g.arena.pads.entries()) {
    const p=g.players[i]
    Object.assign(p,{x:0,z,ax:0,az:1})
    shoot(g,p)
  }
  g.step(dt)
  const [a,b]=g.players,[one,two]=g.rings
  assert.ok(one.x>a.x && a.x>0 && two.x<b.x && b.x<0)
})
test('A pinball pad repels a fighter and reflects an incoming blade once',()=>{
  const g=onIsland('pinball'),[a,b]=g.players
  Object.assign(a,{x:-9.44,z:0})
  Object.assign(b,{x:6.49,z:0,ax:1})
  shoot(g,b)
  advance(g,2)
  assert.ok(a.vx<0 && a.stun>0)
  assert.ok(g.rings[0].vx<0)
})
test('A moon seal parries once, cannot recharge in place and times out after two seconds',()=>{
  const g=onIsland('moon'),[a,b]=g.players
  Object.assign(a,{x:-12.8,z:-2})
  Object.assign(b,{x:-10,z:-2})
  g.step(dt)
  assert.equal(a.guard,2)
  shoot(g,b)
  advance(g,16)
  assert.ok(g.rings[0].owner===a.id && g.rings[0].vx>0)
  assert.equal(a.hp,HEALTH)
  assert.equal(a.guard,0)
  Object.assign(a,{x:3.8,z:-7.7})
  g.step(dt)
  assert.equal(a.guard,2)
  advance(g,240)
  assert.equal(a.guard,0)
})
test('A decoy on a moon seal cannot become the owner of a reflected blade',()=>{
  const g=onIsland('moon'),[a,b]=g.players
  Object.assign(a,{x:-12.8,z:-2})
  g.collect(a,'decoy')
  g.dash(a,0,1)
  const fake=g.actors[2]
  fake.think=3
  Object.assign(b,{x:-10,z:-2})
  shoot(g,b)
  advance(g,16)
  assert.equal(fake.alive,false)
  assert.equal(g.rings[0].owner,b.id)
})
test('A train warns before crossing, hits once, spares a dash and reverses on the next pass',()=>{
  const g=onIsland('train'),[a,b]=g.players
  g.time=3
  g.step(dt)
  assert.ok(g.train.warning && g.train.x< -W)
  Object.assign(a,{x:0,z:0})
  Object.assign(b,{x:1.61,z:0})
  g.time=5.69
  g.step(dt,[undefined,{x:0,z:1,dash:true}])
  advance(g,25)
  assert.ok(!g.train.warning && a.hp===HEALTH-1 && b.hp===HEALTH)
  g.time=11
  g.step(dt)
  assert.ok(g.train.warning && g.train.x>W && g.train.dir===-1)
  Object.assign(a,{x:0,z:0,hp:1,grace:0})
  g.drop={x:0,z:0,type:'drill',until:18}
  g.time=13.69
  g.step(dt)
  assert.ok(!a.alive && !a.power.drill)
})
test('Pearls stay for injured players, heal only once and refill next round',()=>{
  const g=onIsland('pearl'),[a]=g.players
  Object.assign(a,g.pearls[0])
  g.step(dt)
  assert.equal(g.pearls.length,2)
  a.hp=1
  advance(g,4)
  assert.equal(a.hp,2)
  assert.equal(g.pearls.length,1)
  g.reset()
  assert.equal(g.pearls.length,2)
})
test('Only an outbound blade reflects off an energized grid',()=>{
  for(const [time,phase,reflect] of [[0,'out',true],[3.5,'out',false],[0,'fast',false]]) {
    const g=onIsland('grid'),[a]=g.players
    Object.assign(a,{x:-3,z:0})
    g.time=time
    shoot(g,a)
    const [b]=g.rings
    Object.assign(b,{x:-6.43,z:0,phase})
    g.step(dt)
    assert.equal(b.vx<0,reflect)
    assert.equal(b.bounces,Number(reflect))
  }
})
test('A guided blade rebounds once per continuous contact with a live grid',()=>{
  for(const drill of [false,true]) {
    const g=onIsland('grid'),[a]=g.players
    Object.assign(a,{x:0,z:0})
    g.collect(a,'mind')
    if(drill) g.collect(a,'drill')
    g.step(dt,[{...steerRight,throw:true}])
    for(let i=1;i<240;i++) g.step(dt,[steerRight])
    const [blade]=g.rings
    assert.equal(blade.bounces,1)
    assert.ok(blade.x<g.arena.pads[1][0])
    for(let i=0;i<14;i++) g.step(dt,[{...steerRight,steer:[-1,0]}])
    for(let i=0;i<45;i++) g.step(dt,[steerRight])
    assert.equal(blade.bounces,2)
  }
})
test('Temple walls alternate and wait for a player and a dropped blade to clear the slot',()=>{
  const g=onIsland('ruins'),[a]=g.players
  const closed=g.slabs.find(b=>!b.open),open=g.slabs.find(b=>b.open)
  Object.assign(a,{x:open.x,z:open.z})
  g.time=5
  g.step(dt)
  assert.ok(closed.open && open.open)
  shoot(g,a)
  const [b]=g.rings
  b.phase='ground'
  a.x=5
  g.step(dt)
  assert.ok(open.open)
  b.x=-5
  g.step(dt)
  assert.ok(!open.open && inside(open.x,open.z,g.blocks,.5))
  g.time=10
  g.step(dt)
  assert.ok(open.open && !closed.open)
})
test('Passing above or below the same planet bends a throw toward it without changing speed',()=>{
  for(const side of [-1,1]) {
    const g=onIsland('orbit'),a=g.players[0]
    const [x,z]=g.arena.pads[0]
    Object.assign(a,{x,z:z+side*2})
    shoot(g,a)
    g.step(dt)
    const [b]=g.rings
    assert.ok(b.vz*side<0)
    assert.ok(Math.abs(Math.hypot(b.vx,b.vz)-18)<1e-8)
  }
})
