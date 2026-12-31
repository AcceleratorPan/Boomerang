import * as T from 'three'
import {BOX,PEPPER,SODA,GATE,BELL,SLAB,islands,gateSpan} from './arena.js'
import {box,cylinder,orb,pi,bake,clay,shadeMaterial} from './clay.js'
import {batch,place} from './fx.js'

const cream=0xfff4c1, ink=0x45223a

function propModel(type) {
  const g=new T.Group()
  const plank=(...args)=>box(g,...args,0)
  const band=(color,y,r,h)=>cylinder(g,color,0,y,0,r,r,h,12)
  if(type===BOX) {
    plank(0x9b4228,0,.56,0,1.32,1.12,1.32)
    for(let j=-1;j<=1;j++) plank(0xd97933,0,1.12,j*.364,1.03,.045,.33)
    for(const s of [-1,1]) {
      plank(0xfca94b,.588*s,.61,0,.156,1.22,1.36)
      plank(0xffb964,0,1.142,s*.595,1.18,.154,.16)
      plank(0xffcb73,0,1.227,0,1.5,.072,.166).rotation.y=s*pi/4
      plank(0xf7a450,0,.543,s*.671,1.34,.167,.049).rotation.z=s*.63
    }
  } else if(type===GATE) {
    for(const s of [-1,1]) {
      plank(0x7d3522,s*.44,.5,0,.24,.93,gateSpan)
      plank(0xf58122,s*.44,1.081,0,.28,.23,gateSpan)
    }
    for(let i=-6;i<=6;i++) {
      const z=i*gateSpan/13
      plank(i%2?0xa93a20:0xcd5220,0,.72,z,.75,1.41,.591)
      plank(i%2?0xffae0c:cream,0,1.45,z,1.22,.118,.495)
    }
  } else if(type===BELL) {
    band(ink,.14,.73,.28)
    band(0xe33732,.34,.655,.22)
    cylinder(g,0xffaa07,0,.795,0,.36,.62,.69,12)
    band(0xffe745,.51,.72,.163)
    orb(g,0xffcc13,0,1.055,0,.386,.293,.386,0)
    band(ink,1.34,.11,.2)
    band(0xff4d24,1.483,.275,.162)
    plank(cream,-.212,.882,.426,.11,.264,.083).rotation.y=-.43
  } else {
    const hot=type===PEPPER
    const color=hot?0xf92a19:0x069ee4
    band(color,.614,.682,1.206)
    for(const h of [.124,.907,1.194]) band(hot?ink:0x04489a,h,.708,.133)
    band(hot?0xff5422:0x36ddf6,1.264,.585,.043)
    if(hot) {
      for(const s of [-1,1]) plank(cream,0,1.308,0,.932,.052,.155).rotation.y=s*pi/4
      plank(ink,.05,1.433,0,.092,.34,.097).rotation.z=-.48
      orb(g,0xffc118,.15,1.594,0,.132)
      plank(cream,0,.635,.687,.14,.311,.036)
      plank(cream,0,.34,.687,.14,.107,.036)
    } else {
      cylinder(g,cream,0,1.438,0,.018,.265,.38,8)
      orb(g,cream,0,1.358,0,.246,.181,.246,0)
      for(let i=0;i<3;i++) orb(g,cream,.213*(i-1),i===1?.674:.449,.65,i===1?.142:.093)
    }
  }
  return bake(g).geometry
}

// Sliding only changes the translation column of the existing instance.
function move(m,i,x,z) {
  const matrix=m.instanceMatrix
  matrix.setComponent(i,12,x)
  matrix.setComponent(i,14,z)
  matrix.addUpdateRange(i*16+12,3)
  matrix.needsUpdate=true
}

// A single instanced draw for each material shape, shared with disguises.
export class Props {
  constructor(root) {
    this.models=[]
    const maxCount=matches=>Math.max(...islands.map(a=>a.blocks.filter(matches).length))
    for(const type of [BOX,PEPPER,SODA,GATE,BELL]) {
      this.models[type]=batch(root,propModel(type),clay,maxCount(b=>b[4]===type))
    }
    this.shades=batch(root,new T.PlaneGeometry(1,1),shadeMaterial(.65),maxCount(b=>b[4]))
    this.batches=[...this.models.slice(1),this.shades]
  }
  draw(match) {
    if(this.last===match.blocks && !match.blocks.changed) {
      for(const b of match.blocks.barrels) if(b.moved && !b.open) {
        move(this.models[PEPPER],b.instance,b.x,b.z)
        move(this.shades,b.shade,b.x+.126,b.z-.162)
        b.moved=false
      }
      return
    }
    this.last=match.blocks
    match.blocks.changed=false
    for(const m of this.batches) m.count=0
    for(const b of match.blocks.all) {
      if(!b.type || b.type===SLAB || b.open) continue
      if(b.type===PEPPER) {
        b.instance=this.models[PEPPER].count
        b.shade=this.shades.count
        b.moved=false
      }
      place(this.models[b.type],b.x,0,b.z,1,1,0)
      place(this.shades,b.x+.126,.029,b.z-.162,b.w+1.28,b.d+1.53,-pi/2)
    }
    for(const m of this.batches) {
      m.visible=m.count>0
      if(m.visible) m.instanceMatrix.needsUpdate=true
    }
  }
}
