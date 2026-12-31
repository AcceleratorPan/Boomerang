import {BEAM,W,D} from './arena.js'
import {gridOn,slabOpen} from './terrain.js'
import {box,orb,cylinder,group,ground,pi,bake,shadow,tube,star} from './clay.js'
import {flat} from './fx.js'
import {templeWall} from './landmarks.js'

function windmills(root) {
  const hub=group(root,W+.81,2.46,D-.52+.89)
  hub.rotation.x=-.73
  for(let i=0;i<4;i++) {
    const blade=group(hub)
    blade.rotation.z=i*pi/2
    box(blade,0x994126,0,1,0,.2,2.16,.153,0)
    box(blade,0xf83f30,.167,1.397,.066,.63,1.518,.093,.043,1)
    box(blade,0xfff7cc,.167,1.615,.12,.63,.36,.071,0)
  }
  orb(hub,0xffb620,0,0,.17,.421)
  bake(hub)
  const other=hub.clone()
  root.add(other)
  other.position.set(-W-.81,2.46,.89-D+.52)
  return g=>{hub.rotation.z=other.rotation.z=.63+g.time*2.36}
}
function station(root) {
  const train=group(root),red=0xdf2137,cream=0xffebba,coal=0x302239,gold=0xffac14
  box(train,red,0,.58,0,4.65,.46,1.89)
  box(train,0x137480,-1.21,1.357,0,1.69,1.87,1.835)
  box(train,red,-1.21,2.36,0,2.041,.39,2.214,.18)
  for(const s of [-1,1]) {
    box(train,cream,-1.21,1.613,.938*s,1.025,.88,.072,.03)
    box(train,coal,-1.21,1.613,.994*s,.764,.652,.084,.035)
    for(const x of [-1.544,-.25,1.327]) {
      cylinder(train,coal,x,.478,1.025*s,.477,.477,.32,14).rotation.x=pi/2
      cylinder(train,gold,x,.478,1.21*s,.305,.305,.089,12).rotation.x=pi/2
    }
  }
  cylinder(train,red,.79,1.34,0,.82,.82,2.48,20).rotation.z=pi/2
  for(const x of [-.17,.464,1.907]) cylinder(train,gold,x,1.34,0,.84,.84,.141,20).rotation.z=pi/2
  cylinder(train,coal,2.062,1.34,0,.702,.702,.138,20).rotation.z=pi/2
  orb(train,cream,2.226,1.351,0,.212,.43,.43)
  cylinder(train,coal,1.236,2.295,0,.48,.288,.891,14)
  cylinder(train,gold,1.236,2.77,0,.521,.521,.225,14)
  cylinder(train,coal,1.236,2.903,0,.36,.36,.06,14)
  star(train,cream,-1.21,2.61,0,.71).rotation.x=-pi/2
  bake(train)
  shadow(train,0,0,6.8,4.47,.81)
  const smoke=Array.from({length:3},()=>orb(train,0xfffcf3,0,0,0,1,1,1,0))
  const warning=group(root)
  const light=ground(warning,flat(0xff1b29),0,.05,0,2*W,2.83)
  const arrows=group(warning)
  for(let x=-21;x<=21;x+=6) for(const s of [-1,1]) {
    box(arrows,cream,x,.092,.37*s,.238,.06,1.059,0).rotation.y=-s*.75
  }
  bake(arrows)
  return g=>{
    const {x,dir}=g.train
    warning.visible=g.train.warning
    if(warning.visible) {
      light.material.opacity=.56+.26*Math.sin(g.time*15)
      arrows.position.x=((g.time*6)%3-1.5)*dir
      arrows.rotation.y=dir<0?pi:0
    }
    train.visible=Math.abs(x)<W+7
    if(!train.visible) return
    train.position.x=x
    train.rotation.y=dir<0?pi:0
    for(let i=0;i<smoke.length;i++) {
      const k=(g.time*2+i/3)%1
      smoke[i].position.set(1.237-2.69*k,3.12+1.084*k,0)
      smoke[i].scale.setScalar(.551*Math.sin(k*pi))
    }
  }
}
function reef(root,pads) {
  const pearls=pads.map(([x,z])=>{
    const p=group(root,x,0,z)
    orb(p,0xddfdff,0,0,0,.79)
    orb(p,0xffffff,-.236,.667,.268,.236)
    star(p,0xffdc48,.753,.426,0,.382,.04,4).rotation.x=-.85
    bake(p)
    return p
  })
  return g=>{
    for(let i=0;i<pearls.length;i++) {
      const p=pearls[i],q=g.pearls[i]
      p.visible=!!q
      if(q) p.position.set(q.x,.778+.141*Math.sin(g.time*4+q.x),q.z)
    }
  }
}
function wires(root,pads) {
  const rail=group(root),flash=group(root)
  for(const [x,z] of pads) {
    box(rail,0xffffff,x,.076,z,.459,.062,2*BEAM,0)
    const path=Array.from({length:17},(_,i)=>[x+(i%2?.137:-.137),.69,z+(i/8-1)*BEAM])
    tube(flash,0xffffff,path,.104,5)
  }
  const strip=bake(rail)
  strip.material=flat(0x3effe3,.68)
  bake(flash)
  return g=>{
    const active=gridOn(g.time)
    flash.visible=active
    if(active) flash.position.x=Math.sin(g.time*29)*.127
    strip.visible=active || (g.time%5>4.3 && Math.sin(g.time*23)>0)
    strip.material.color.setHex(active?0x22ffd6:0xffda21)
  }
}
function temple(root,slabs) {
  const prototype=group(root)
  const {w,d}=slabs[0]
  templeWall(prototype,Math.max(w,d),Math.min(w,d),true)
  bake(prototype)
  shadow(prototype,0,0,7.6,2.63,.62)
  const lit=flat(0xffc90d)
  const walls=slabs.map(({x,z,w,d},i)=>{
    const body=i?prototype.clone():prototype
    if(i) root.add(body)
    body.position.set(x,0,z)
    body.rotation.y=w>d?0:pi/2
    const glow=ground(root,lit,x,.04,z,w+.254,d+.254)
    return {body,glow}
  })
  return g=>{
    lit.opacity=.54+.291*Math.sin(g.time*18)
    for(let i=0;i<walls.length;i++) {
      const b=g.slabs[i],{body,glow}=walls[i]
      const progress=b.switched?Math.min(1,(g.time-b.switched)*7):1
      body.visible=!b.open || progress<1
      body.scale.y=Math.max(.01,b.open?1-progress:progress)
      glow.visible=b.open && (g.time%5>=4 || !slabOpen(b,g.time))
    }
  }
}

const build={wind:windmills,train:station,pearl:reef,grid:wires,ruins:temple}
export function mechanisms(root) {
  const models={}
  let last,shown
  return g=>{
    const {kind,pads}=g.arena
    if(last!==kind) {
      if(shown) shown.body.visible=false
      last=kind
      shown=models[kind]
      if(!shown && build[kind]) {
        const body=group(root)
        shown=models[kind]={body,draw:build[kind](body,g.slabs||pads)}
      }
      if(shown) shown.body.visible=true
    }
    shown?.draw(g)
  }
}
