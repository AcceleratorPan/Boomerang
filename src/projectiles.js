import {W,D,R,BELL,PEPPER,GRAVITY,PORTAL_RADIUS,dist,dist2,clamp,collide,inside,clearPath} from './arena.js'
import {strikeOnContact,pads,travel,crossesGrid,blastProps} from './terrain.js'
import {MIND_RADIUS} from './powers.js'

const TURN=.51, RANGE_TIME=.78
export const FALL=.16, LOCK=1.2, LOAN=4
const speed=p=>p.power.haste?22:18
const ownHands=p=>Math.max(0,(p.power.extra?2:1)-p.thrown)
export const hands=p=>Math.min(2,ownHands(p)+(p.borrowed?1:0))
export function cancelEmptySwing(p) {
  if(p.armed && !hands(p)) p.cut=0
}
export const canTake=(p,b)=>p.id===b.id || (!p.borrowed && ownHands(p)<2)
export const loanLeft=(g,p)=>p.borrowed.until-g.time-1e-10
export const locked=(g,b)=>b.phase==='fall' || (b.phase==='ground' && g.time<b.unlock)
export const blastRadius=b=>b.power.ice?3.91:2.79
export const firstBlade=(g,p)=>g.rings.find(b=>b.id===p.id && b.owner===p.id && !b.gone)
// Ignore residual recoil at the edge. Movement itself is clamped to the exact radius.
const inRange=(b,p)=>dist2(b,p)<=MIND_RADIUS**2+1e-6
export const mindBlade=(g,p)=>p.power.mind && g.rings.find(b=>b.id===p.id && b.owner===p.id &&
  !b.gone && b.phase==='out' && b.power.mind && inRange(b,p))
export const canTeleport=(g,b)=>!!b && b.phase!=='fall' && Math.abs(b.x)<=W-R && Math.abs(b.z)<=D-R &&
  !inside(b.x,b.z,g.blocks,.51)
export const warpHits=(b,q)=>q.grace<=0 && q.dash<=0 && dist2(b,q)<(2*R)**2
export const canRecall=(g,p,b)=>!b.gone && b.id===p.id && b.owner===p.id && b.age>=.095 &&
  b.phase!=='fast' && !locked(g,b) && !b.power.blast && !(b.power.mind && p.guiding && b.phase==='out' && inRange(b,p))
export function headingTo(p,dx,dz) {
  const seconds=Math.min(RANGE_TIME,Math.hypot(dx,dz)/speed(p))
  return Math.atan2(dz,dx)-p.side*(Math.asin(seconds*TURN*.5)+TURN/240)
}

export function shoot(g,p) {
  if(!hands(p)) {
    let recalled=false
    for(const b of g.rings) {
      if(!canRecall(g,p,b)) continue
      b.phase='fast'
      b.guided=false
      recalled=true
    }
    if(recalled) {
      p.idle=0
      p.hidden=false
      g.emit('recall',p)
    }
    return
  }
  if(p.reload>0 || p.cut>0) return
  // A stolen blade spends one existing piece of the original volley, even after a split.
  const loan=p.borrowed,power=loan?{}:{...p.power},v=speed(p)
  const b={id:loan?loan.id:p.id,owner:p.id,borrower:loan?p:null,x:p.x,z:p.z,vx:p.ax*v,vz:p.az*v,
    age:0,launchAge:0,flight:0,spin:p.side,phase:'out',bounces:0,guided:false,
    radius:power.giant?.62:.34,volley:loan?loan.volley:{left:1},power,mark:0}
  if(loan) p.borrowed=null
  else p.thrown++
  p.throwing=.19
  p.reload=.149
  p.vx-=p.ax*2.6
  p.vz-=p.az*2.6
  g.rings.push(b)
  g.emit('throw',p)
}

function recover(g,b) {
  const home=g.players[b.id]
  b.gone=true
  if(--b.volley.left>0) return
  home.thrown--
  home.reload=Math.max(home.reload,b.exploded?.29:.078)
  if(home.alive && !b.exploded) g.emit('catch',home)
  if(home.borrowed) checkLoan(g,home)
}
export function checkLoan(g,p) {
  const b=p.borrowed
  if(!p.alive || !g.players[b.id].alive || loanLeft(g,p)<=0 || ownHands(p)===2) {
    p.borrowed=null
    cancelEmptySwing(p)
    recover(g,b)
  }
}
export function teleport(g,p) {
  const b=firstBlade(g,p)
  if(!canTeleport(g,b)) return false
  g.emit('warp',p)
  p.x=b.x; p.z=b.z
  const portal=g.arena.portals.find(entry=>dist2(b,entry)<=PORTAL_RADIUS**2)
  if(portal) p.tile=portal
  p.vx=p.vz=0
  p.grace=Math.max(p.grace,.168)
  if(p.guiding) p.portalTime=g.time
  recover(g,b)
  g.moveEffects.push(()=>{
    for(const q of g.actors) {
      if(q===p || q.source===p.id || !q.alive || !warpHits(b,q)) continue
      const d=dist(b,q)||1
      g.hit(q,p.id,(q.x-b.x)/d,(q.z-b.z)/d)
    }
  })
  g.emit('warp',p)
  return true
}
function split(g,b) {
  const offsets=b.power.blast || b.power.fire?[.5,-.5,1.5,-1.5]:[0,-1,1,-2,2]
  b.split=true
  b.volley.left=offsets.length
  const {vx,vz}=b
  for(let i=0;i<offsets.length;i++) {
    const angle=offsets[i]*.357,c=Math.cos(angle),s=Math.sin(angle)
    const part=i?{...b}:b
    part.vx=vx*c-vz*s
    part.vz=vx*s+vz*c
    if(b.power.mind) {part.fanX=c;part.fanZ=s}
    if(i) g.rings.push(part)
  }
  g.emit('split',b)
}
function explode(g,b,direct) {
  const radius=blastRadius(b)
  g.emit('boom',b,{radius})
  blastProps(g,b,radius,b.owner)
  for(const p of g.actors) {
    if(!p.alive || p.dash>0 || p.grace>0) continue
    const d=dist(p,b)
    if(d>radius) continue
    if(b.power.ice && p!==direct) g.freeze(p)
    else g.hit(p,b.owner,(p.x-b.x)/(d||1),(p.z-b.z)/(d||1))
  }
  b.exploded=true
  recover(g,b)
}
function guide(b,p,dt) {
  const v=p.steer
  const k=Math.min(1,18*dt)
  let x=v?v[0]:0,z=v?v[1]:0
  if(v && b.split) {
    x=v[0]*b.fanX-v[1]*b.fanZ
    z=v[0]*b.fanZ+v[1]*b.fanX
  }
  b.vx+=(x*15.5-b.vx)*k
  b.vz+=(z*15.5-b.vz)*k
}
function limitGuide(b,p) {
  const dx=b.x-p.x,dz=b.z-p.z,d2=dx*dx+dz*dz
  if(d2<=MIND_RADIUS**2) return
  const scale=MIND_RADIUS/Math.sqrt(d2)
  b.x=p.x+dx*scale
  b.z=p.z+dz*scale
  const outward=Math.max(0,(dx*b.vx+dz*b.vz)/d2)
  b.vx-=dx*outward
  b.vz-=dz*outward
}
function release(b) {
  b.guided=false
  b.phase=b.power.blast?'fuse':'fast'
}
function drop(g,b) {
  b.owner=b.id
  b.vx=b.vz=0
  b.phase=b.borrower?'fast':'ground'
  b.unlock=g.time+LOCK-1e-10
}
function nearestPicker(g,b,claims) {
  let closest,best=1.06**2
  for(const p of g.players) {
    if(!p.alive || p.air>0 || p.frozen>0 || !canTake(p,b)) continue
    if(p.id!==b.id && claims?.[p.id]) continue
    const d=dist2(p,b)
    if(d>=best || !clearPath(p,b.x,b.z,g.blocks,0)) continue
    best=d
    closest=p
  }
  return closest
}
function knock(b,vx,vz) {
  b.owner=b.id
  b.guided=false
  b.returnedViaPortal=false
  b.phase='fall'
  b.fall=FALL
  b.vx=vx
  b.vz=vz
  if(b.power.blast) b.power={...b.power,blast:false}
}
const active=(g,b)=>!b.gone && g.players[b.id].alive && (b.owner===b.id || g.players[b.owner].alive) &&
  (!b.borrower || b.borrower.alive)
export function flying(g,b) {
  return active(g,b) && !b.drilling && (b.phase==='out' || (!b.borrower && (b.phase==='back' || b.phase==='fast')))
}
function clashes(g,count) {
  for(let i=0;i<count-1;i++) {
    const a=g.rings[i]
    if(!flying(g,a)) continue
    for(let j=i+1;j<count;j++) {
      const b=g.rings[j]
      if(a.owner===b.owner || (a.volley===b.volley && !a.borrower && !b.borrower)) continue
      if(!flying(g,b) || dist2(a,b)>(a.radius+b.radius)**2) continue
      if(!clearPath(a,b.x,b.z,g.blocks,0)) continue
      let dx=a.x-b.x,dz=a.z-b.z
      if(!dx && !dz) {dx=b.vx-a.vx;dz=b.vz-a.vz}
      if(!dx && !dz) dx=1
      const k=5.5/Math.hypot(dx,dz)
      knock(a,dx*k,dz*k)
      knock(b,-dx*k,-dz*k)
      const point={x:(a.x+b.x)/2,z:(a.z+b.z)/2,time:g.time}
      g.recentClashes=g.recentClashes.filter(c=>g.time-c.time<.06)
      if(!g.recentClashes.some(c=>dist2(c,point)<1)) {
        g.recentClashes.push(point)
        g.emit('clash',point)
      }
      break
    }
  }
}
function bounce(g,b) {
  g.emit('bounce',b)
  if(++b.bounces>=3 && !b.guided) {
    if(b.power.blast) b.phase='fuse'
    else drop(g,b)
  }
}
function flight(g,b,p,dt) {
  const shooter=b.borrower || p
  // Continuous movement shifts the guide circle before the blade gets its turn.
  const control=p.guiding && b.phase==='out' && b.power.mind && b.owner===b.id &&
    ((b.guided && p.portalTime!==g.time) || inRange(b,p))
  if(b.guided && !control) release(b)
  if(control && b.age>.109) b.guided=true
  if(b.power.split && !b.split && b.phase==='out' && b.age>.205) split(g,b)
  if(b.phase==='out' && !b.guided && b.flight>RANGE_TIME) b.phase=b.power.blast?'fuse':'back'
  if(b.phase==='out') {
    if(b.guided) guide(b,p,dt)
    else {
      let turn=b.spin*TURN
      if(shooter.steer && b.owner===shooter.id && b.flight>.04 && !b.power.mind) {
        const [x,z]=shooter.steer
        turn=clamp(5.2*(b.vx*z-b.vz*x)/(Math.hypot(b.vx,b.vz)||1),-3.6,3.6)
      }
      if(g.arena.kind==='orbit') for(const [x,z] of g.arena.pads) {
        const dx=x-b.x,dz=z-b.z,weight=1-(dx*dx+dz*dz)/(GRAVITY*GRAVITY)
        if(weight>0) turn+=clamp((b.vx*dz-b.vz*dx)*.11,-4,4)*weight
      }
      const a=turn*dt, c=Math.cos(a),s=Math.sin(a)
      const vx=b.vx
      b.vx=vx*c-b.vz*s
      b.vz=vx*s+b.vz*c
    }
  } else if(b.phase==='fuse') {
    b.vx=b.vz=0
    return
  } else {
    const d=dist(p,b)||.001, v=b.phase==='fast'?27:20
    const t=b.phase==='fast'?1:Math.min(1,dt*13)
    b.vx+=((p.x-b.x)/d*v-b.vx)*t
    b.vz+=((p.z-b.z)/d*v-b.vz)*t
  }
  const r=b.radius
  const x=b.x,z=b.z
  travel(g.arena,b,dt*(b.drilling?.48:1),b.phase==='out')
  if(b.guided) limitGuide(b,p)
  if(b.phase==='out' && g.arena.kind==='grid') {
    const fence=crossesGrid(g,x,z,b.x,b.z)
    if(fence!==undefined) {
      b.x=2*fence-b.x
      b.vx*=-1
      if(!b.guided || fence!==b.lastFence) bounce(g,b)
      if(b.guided) b.lastFence=fence
    } else if(b.lastFence!==undefined && crossesGrid(g,b.x-r,b.z,b.x+r,b.z)!==b.lastFence) b.lastFence=undefined
  }
  const entryX=b.x,entryZ=b.z
  let inWall=b.power.drill && inside(b.x,b.z,g.blocks,r*.51)
  if(!inWall) pads(g,b,true)
  const warped=b.x!==entryX || b.z!==entryZ
  if(b.power.drill) {
    // A portal can deposit the blade inside a moving barrel.
    if(warped) inWall=inside(b.x,b.z,g.blocks,r*.51)
    if(inWall!==b.drilling) {
      b.drilling=inWall
      if(inWall) g.emit('drill',b)
    }
  }
  if(b.phase==='out') {
    if(b.power.drill) {
      if(Math.abs(b.x)>W-r || Math.abs(b.z)>D-r) release(b)
    } else {
      let hitWall=false,prop,otherProps
      collide(b,r,g.blocks,block=>{
        if(b.guided && (block?.type===BELL || block?.type===PEPPER)) {
          if(prop) (otherProps??=[]).push(block)
          else prop=block
        }
        if(!b.guided || (block!==b.touchingProp && !b.otherProps?.includes(block))) strikeOnContact(g,block,b.owner)
        if(!b.guided || (!hitWall && !b.touchingWall)) bounce(g,b)
        hitWall=true
      })
      if(b.guided || b.touchingWall) b.touchingWall=hitWall
      if(prop || b.touchingProp) b.touchingProp=prop
      if(otherProps || b.otherProps) b.otherProps=otherProps
    }
    if(control && b.phase==='out' && !inRange(b,p)) {
      // Keep the rebound velocity, but never pull a blade back through a portal.
      if(b.guided && !warped && inRange({x,z},p)) {
        b.x=x; b.z=z
      } else release(b)
    }
  }
  // Both trails follow the actual step, excluding the jump between portals.
  const dx=(warped?entryX:b.x)-x,dz=(warped?entryZ:b.z)-z
  b.motionX=dx/dt
  b.motionZ=dz/dt
  if((b.power.fire || b.power.ice) && !b.power.blast && flying(g,b) && dist2(b,shooter)>1.36**2) {
    b.mark-=Math.hypot(dx,dz)
    if(b.mark<=0) {
      g.patch(b.x,b.z,b.power.fire?'fire':'ice',b.owner)
      b.mark=.47
    }
  }
}
function fly(g,b,dt) {
  const home=g.players[b.id]
  b.age+=dt
  if(b.phase==='ground') return
  if(b.phase==='fall') {
    b.x+=b.vx*dt
    b.z+=b.vz*dt
    collide(b,b.radius,g.blocks)
    if(g.arena.portals.includes(b.tile) && dist2(b,b.tile)>PORTAL_RADIUS**2) b.tile=null
    b.fall-=dt
    if(b.fall<=0) drop(g,b)
    return
  }
  b.flight+=dt
  if(b.power.blast && b.age>=.917) return explode(g,b)
  flight(g,b,home,dt)
  if(b.borrower && b.phase!=='out') b.owner=b.id
}
function resolveContact(g,b,p,guard,parry) {
  if(parry) {
    b.owner=p.id
    b.phase='out'
    b.launchAge=b.age
    b.flight=b.bounces=0
    b.returnedViaPortal=false
    if(guard) {
      p.guard=0
      const speed=Math.hypot(b.vx,b.vz)
      b.vx=(speed?-b.vx/speed:p.ax)*21
      b.vz=(speed?-b.vz/speed:p.az)*21
    } else {
      p.hitSet.add(b)
      b.vx=p.ax*21
      b.vz=p.az*21
    }
    b.guided=false
    b.spin*=-1
    return g.emit('parry',b)
  }
  if(b.power.blast) return explode(g,b,p)
  const len=Math.hypot(b.vx,b.vz)||1
  g.hit(p,b.owner,b.vx/len,b.vz/len)
  b.phase='back'
  b.guided=false
  if(p.id===b.id) return recover(g,b)
  if(b.borrower) b.owner=b.id
}
function contact(g,b) {
  const home=g.players[b.id]
  if(b.phase==='ground' || b.phase==='fall') return
  const catchAge=b.phase==='out'?b.age-b.launchAge:b.age
  if(!b.power.blast && catchAge>.12 && b.owner===b.id && !b.guided && dist2(home,b)<.82**2) return recover(g,b)
  if(!flying(g,b)) return
  const parry2=(b.radius+1.23)**2,hit2=(b.radius+R)**2
  let contacts
  for(const p of g.actors) {
    if(!p.alive || b.owner===p.id || b.owner===p.source || p.grace>0 || p.dash>0) continue
    const dx=b.x-p.x,dz=b.z-p.z,d2=dx*dx+dz*dz
    if(d2>parry2 || (d2>=hit2 && p.cut<=0)) continue
    if(!contacts) contacts=[]
    contacts.push({p,d2,dx,dz})
  }
  if(contacts) {
    if(contacts.length>1) contacts.sort((a,b)=>a.d2-b.d2 || a.p.id-b.p.id)
    for(const {p,d2,dx,dz} of contacts) {
      // A nearer hit can eliminate the lender and cancel the borrower's swing.
      const guard=p.guard>0 && d2<hit2
      const parry=guard || (p.cut>0 && p.armed && dx*p.ax+dz*p.az>-.2 &&
        !p.hitSet.has(b) && clearPath(p,b.x,b.z,g.blocks,.03))
      if(!parry && d2>=hit2) continue
      resolveContact(g,b,p,guard,parry)
      if(parry || b.borrower || !active(g,b)) return
    }
  }
  if(b.phase!=='out' && b.owner!==b.id && b.flight>.8) b.owner=b.id
}
export function moveBlades(g,dt) {
  const count=g.rings.length
  // Resolve simultaneous throws at the same simulation time, before either can hit a fighter.
  for(let i=0;i<count;i++) {
    const b=g.rings[i]
    if(active(g,b)) fly(g,b,dt)
  }
  g.resolveMoveEffects()
  if(count>1) clashes(g,count)
  for(let i=0;i<count;i++) {
    const b=g.rings[i]
    if(active(g,b)) contact(g,b)
  }
  let live=0,firstDrop
  for(let i=0;i<g.rings.length;i++) {
    const b=g.rings[i]
    if(!active(g,b)) {
      if(!b.gone && g.players[b.id].alive) recover(g,b)
      continue
    }
    if(b.phase==='ground') firstDrop??=live
    if(live<i) g.rings[live]=b
    live++
  }
  if(firstDrop!==undefined) {
    const end=live
    // A personal pickup can fill a hand and invalidate an earlier steal, even via a returned loan.
    let claims
    do {
      if(claims) claims.length=0
      for(let i=firstDrop;i<end;i++) {
        const b=g.rings[i]
        if(b.gone || b.phase!=='ground') continue
        const p=nearestPicker(g,b,claims)
        if(!p) continue
        if(p.id===b.id) recover(g,b)
        else (claims??=[])[p.id]=b
      }
    } while(claims?.some((b,id)=>!canTake(g.players[id],b)))
    claims?.forEach((b,id)=>{
      b.gone=true
      b.until=g.time+LOAN
      g.players[id].borrowed=b
      g.emit('steal',g.players[id])
    })
    live=firstDrop
    for(let i=firstDrop;i<end;i++) {
      const b=g.rings[i]
      if(!b.gone) g.rings[live++]=b
    }
  }
  if(live<g.rings.length) g.rings.length=live
}
