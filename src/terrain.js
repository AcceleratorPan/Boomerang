import {W,D,R,BOX,PEPPER,SODA,GATE,BELL,SLAB,BELT,BEAM,PORTAL_RADIUS,dist,dist2,inside,landingDistance,clearPath} from './arena.js'

export const BLAST=3.65, SPLASH=4.55, JUMP=.52
export const height=p=>p.air>0?10.4*p.air*(JUMP-p.air)/(JUMP*JUMP):0
export const ventPhase=(time,i)=>(time+(i%2)*3.9)%7.8-6.8
export const gridOn=time=>time%5<3
export const slabOpen=(b,time)=>(b.w>b.d)===(time%10<5)

// Only walking and outbound throws are affected. Dashes and recalls keep their normal range.
export function travel(arena,p,dt,affected) {
  if(affected && arena.kind==='honey') {
    for(const [x,z] of arena.pads) if(((p.x-x)/3.25)**2+((p.z-z)/2.1)**2<=1) {
      dt*=.46
      break
    }
  } else if(affected && arena.kind==='wind' && Math.abs(p.x)<BELT) {
    for(const [,z,angle] of arena.pads) if(Math.abs(p.z-z)<1.45) {
      p.x+=(angle?-1:1)*(p.phase?9:3.55)*dt
      break
    }
  }
  p.x+=p.vx*dt
  p.z+=p.vz*dt
}

export function crossesGrid(g,x,z,endX,endZ) {
  if(g.arena.kind!=='grid' || !gridOn(g.time) || endX===x) return
  for(const [u,v] of g.arena.pads) {
    if((x-u)*(endX-u)>0 || x===u) continue
    if(Math.abs(z+(endZ-z)*(u-x)/(endX-x)-v)<BEAM) return u
  }
}

function push(g,x,z,radius,force,source) {
  for(const p of g.actors) {
    if(!p.alive || p===source || p.dash>0 || p.frozen>0) continue
    const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
    if(!d || d>radius) continue
    const k=force*(1-.6*d/radius)/d
    p.vx=dx*k; p.vz=dz*k
    p.stun=.14
    p.windup=null
  }
}

export function douse(g,b) {
  g.emit('splash',b)
  for(const p of g.actors) if(dist2(p,b)<SPLASH**2) {
    p.burned=0
    p.dousedAt=g.time
  }
  for(const f of g.patches) if(f.type==='fire' && dist2(f,b)<SPLASH**2) g.removePatch(f)
  for(const barrel of g.blocks.barrels) if(barrel.fuse && dist2(barrel,b)<SPLASH**2) {
    barrel.fuse=barrel.vx=barrel.vz=0
  }
}
export function strike(g,b,owner,chain=false) {
  if(!b || b.open || !b.type || b.type===GATE || b.type===SLAB) return
  if(b.type===BELL) {
    if(g.gatesUntil>g.time) return
    g.gatesUntil=g.time+6
    for(const gate of g.blocks.all) if(gate.type===GATE) g.blocks.setOpen(gate)
    g.emit('bell',b)
  } else if(b.type===PEPPER) {
    const fuse=g.time+(chain?.29:1.05)
    if(!b.fuse || fuse<b.fuse) {
      b.fuse=fuse
      b.owner=owner
      g.emit('fuse',b)
    }
  } else {
    g.blocks.setOpen(b)
    if(b.type===BOX) return g.emit('wood',b)
    if(g.deferDousing) g.splashes.push(b)
    else douse(g,b)
    push(g,b.x,b.z,SPLASH,22)
  }
}
export function strikeOnContact(g,b,owner) {
  if(b?.type===SODA) g.moveEffects.push(()=>strike(g,b,owner))
  else strike(g,b,owner)
}
export function blastProps(g,source,radius,owner) {
  const reach2=(radius+.45)**2
  let sodas
  for(const b of g.blocks.all) {
    if(!b.type || b.open || dist2(b,source)>=reach2) continue
    if(b.type===SODA) (sodas??=[]).push(b)
    else strike(g,b,owner,true)
  }
  // Create the fire ring after breaking cover but before the same blast douses it.
  if(source.power?.fire) for(let i=0;i<22;i++) {
    const a=i*Math.PI/11
    g.patch(source.x+Math.cos(a)*radius,source.z+Math.sin(a)*radius,'fire',owner)
  }
  if(sodas) for(const b of sodas) strike(g,b,owner,true)
}
function slide(g,b,dt) {
  const {blocks}=g,x=b.x,z=b.z
  blocks.index(b,true)
  b.x+=b.vx*dt
  b.z+=b.vz*dt
  if(Math.abs(b.x)>W-b.hw || Math.abs(b.z)>D-b.hd || inside(b.x,b.z,blocks,b.hw) ||
    g.actors.some(p=>p.alive && p.air<=0 && (p.x-x)*b.vx+(p.z-z)*b.vz>0 &&
      Math.abs(p.x-b.x)<b.hw+R && Math.abs(p.z-b.z)<b.hd+R)) {
    b.x=x; b.z=z
    b.vx=b.vz=0
  } else {
    pads(g,b)
    b.moved=true
    const drag=1-1.35*dt
    b.vx*=drag; b.vz*=drag
  }
  blocks.index(b)
}
function occupied(g,b) {
  const touches=p=>Math.abs(p.x-b.x)<b.hw+.7 && Math.abs(p.z-b.z)<b.hd+.7
  return g.actors.some(p=>p.alive && touches(p)) || g.rings.some(touches) ||
    g.blocks.barrels.some(p=>!p.open && touches(p))
}
export function stepProps(g,dt) {
  if(g.train) {
    const t=g.time%8,train=g.train
    train.dir=Math.floor(g.time/8)%2?-1:1
    train.x=(t-5.7)*20*train.dir
    const warning=t>=2.65 && t<4.35
    if(warning && !train.warning) g.emit('signal',{x:0,z:0})
    train.warning=warning
  }
  if(g.slabs) for(const b of g.slabs) {
    const open=slabOpen(b,g.time)
    if(b.open===open || (!open && occupied(g,b))) continue
    g.blocks.setOpen(b,open)
    b.switched=g.time
    if(!open) g.emit('stone',b)
  }
  if(g.gatesUntil && g.time>=g.gatesUntil) {
    const gates=g.blocks.all.filter(b=>b.type===GATE)
    // Leave room for fighters, blades and barrels until they clear the gate.
    if(gates.some(b=>occupied(g,b))) g.gatesUntil=g.time+.25
    else {
      for(const b of gates) g.blocks.setOpen(b,false)
      g.gatesUntil=0
      g.emit('close',gates[0])
    }
  }
  for(const b of g.blocks.barrels) {
    if(!b.fuse) continue
    if(b.vx || b.vz) slide(g,b,dt)
    if(g.time<b.fuse) continue
    g.blocks.setOpen(b)
    b.fuse=0
    g.emit('blast',b)
    g.moveEffects.push(()=>{
      for(const p of g.actors) {
        const d=dist(p,b)
        if(d<BLAST && clearPath(b,p.x,p.z,g.blocks,0,null,true)) {
          g.hit(p,b.owner,(p.x-b.x)/(d||1),(p.z-b.z)/(d||1))
        }
      }
      blastProps(g,b,BLAST,b.owner)
    })
  }
}
export function cutProps(g,p,reach) {
  const dash=p.dash>0
  for(const b of dash || p.armed?g.blocks.all:g.blocks.barrels) {
    if(!b.type || b.open || b.type===GATE || b.type===SLAB) continue
    const dx=b.x-p.x,dz=b.z-p.z
    if(dash) {
      if(b.type===BOX && Math.abs(dx)<b.hw+.53 && Math.abs(dz)<b.hd+.53) strike(g,b,p.id)
    } else if(dx*dx+dz*dz<(b.type===PEPPER?reach+.4:reach)**2 && dx*p.ax+dz*p.az>0 && !p.hitSet.has(b) &&
      clearPath(p,b.x,b.z,g.blocks,.02,b)) {
      p.hitSet.add(b)
      if(b.type===PEPPER) {
        const counter=!!b.fuse && b.owner!==p.id
        if(!b.fuse) strike(g,b,p.id)
        b.owner=p.id
        const speed=counter && g.arena.kind==='ring'?18.5:12.8
        b.vx=p.ax*speed; b.vz=p.az*speed
        g.emit('bat',b,counter)
      } else strikeOnContact(g,b,p.id)
    }
  }
}
function launch(g,p) {
  const speed=Math.hypot(p.vx,p.vz)
  const dx=speed>.15?p.vx/speed:p.ax,dz=speed>.15?p.vz/speed:p.az
  const d=landingDistance(p,dx,dz,g.blocks,6.5,.2,.54)
  p.dash=p.air=JUMP
  p.vx=dx*d/JUMP
  p.vz=dz*d/JUMP
  p.cut=0
  p.windup=null
  g.emit('jump',p)
}
export function land(g,p) {
  p.vx*=.42
  p.vz*=.42
  const {x,z}=p
  g.moveEffects.push(()=>push(g,x,z,3.1,18,p))
  g.emit('land',p)
}

export function pads(g,p,blade=false) {
  const {kind,pads,portals}=g.arena
  const returning=blade && p.phase!=='out'
  for(let i=0;i<portals.length;i++) {
    const entry=portals[i]
    if(dist2(p,entry)>PORTAL_RADIUS**2) continue
    // A straight recall through both mouths must not loop forever.
    if(returning && p.returnedViaPortal) return
    if(p.sliding) p.sliding=false
    if(p.tile===entry || (returning && dist2(g.players[p.id],entry)<=PORTAL_RADIUS**2)) return
    const exit=portals[1-i]
    if(p.type===PEPPER && inside(exit.x,exit.z,g.blocks,p.hw)) return
    p.x=exit.x; p.z=exit.z
    p.tile=exit
    if(p.guiding) p.portalTime=g.time
    if(blade) {
      p.crossed=true
      if(returning) p.returnedViaPortal=true
      else p.flight=0
    } else if(kind==='portal' && p.type!==PEPPER) p.dashCD=0
    g.emit('portal',entry,exit)
    return
  }
  const shared=kind==='surf' || kind==='vent' || kind==='pinball'
  const foot=!blade && (kind==='bloom' || kind==='rink' || (kind==='moon' && !p.fake))
  if(p.type===PEPPER || returning || !(shared || foot)) {
    p.tile=null
    return
  }
  const rink=kind==='rink'
  for(let i=0;i<pads.length;i++) {
    const tile=pads[i],dx=p.x-tile[0],dz=p.z-tile[1]
    if(rink) {
      if(dx*dx/15.21+dz*dz/5.29>1) continue
      p.sliding=true
      if(p.tile!==tile) g.emit('slide',p)
    } else if(dx*dx+dz*dz>(kind==='pinball'?2.25:kind==='vent'?2.1:1.63)) continue
    if(kind==='vent') {
      if(ventPhase(g.time,i)>0) {
        if(!blade) return true // Resolve vent heat with the ice under this fighter.
        if(!p.power.ice && !p.power.fire) {
          p.power={...p.power,fire:true}
          g.emit('heat',p)
        }
      }
      return
    }
    if(p.tile===tile) return
    p.tile=tile
    if(kind==='surf') {
      if(blade) {
        if(p.boost) return
        p.vx*=1.42; p.vz*=1.42
        p.flight-=.21
        p.boost=true
      } else p.boost=1.25
      g.emit('surf',p)
    } else if(kind==='bloom') launch(g,p)
    else if(kind==='moon') {
      p.guard=2
      g.emit('guard',p)
    } else if(kind==='pinball') {
      const d=Math.hypot(dx,dz)
      const nx=d?dx/d:1,nz=d?dz/d:0
      if(blade) {
        const dot=p.vx*nx+p.vz*nz
        if(dot<0) {p.vx-=2*dot*nx;p.vz-=2*dot*nz}
      } else {
        p.dash=p.cut=0
        p.windup=null
        p.stun=.14
        p.vx=nx*22; p.vz=nz*22
      }
      g.emit('bumper',p)
    }
    return
  }
  p.tile=null
  p.sliding=false
}
