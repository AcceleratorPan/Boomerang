import * as T from 'three'
import {clamp,BOX,PEPPER} from './arena.js'
import {snacks,CUT,reach} from './match.js'
import {hands,blastRadius,FALL} from './projectiles.js'
import {powers,types,MIND_RADIUS} from './powers.js'
import {pi,tau,put,mesh,group,orb,shadow,texture,ground,bake} from './clay.js'
import {BLAST,SPLASH,height,JUMP} from './terrain.js'
import {Props} from './props.js'
import {mechanisms} from './mechanisms.js'
import {makeToy,blade,wiggle} from './toys.js'
import {Effects,flat,token} from './fx.js'

const ringGeo=new T.RingGeometry(.862,1,40)
const warningGeo=new T.RingGeometry(.944,1,52)
const mindGeo=new T.RingGeometry(.992,1,128)
const circleGeo=new T.CircleGeometry(1,40)
const pointerGeo=new T.ConeGeometry(.154,.317,3,3)
const swingGeo=new T.RingGeometry(.67,1,40,1,0,pi*.94)
const iceGeo=new T.IcosahedronGeometry(1.12)
const iceShell=new T.MeshPhongMaterial({color:0x76e1ff,transparent:true,opacity:.67,flatShading:true,depthWrite:false})
const bubble=new T.ShaderMaterial({
  vertexShader:`varying vec3 n;
    void main(){n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 n;
    void main(){
      float r=1.-abs(normalize(n).z);
      float shine=smoothstep(.945,.976,dot(n,normalize(vec3(-.5,.67,.44))));
      gl_FragColor=vec4(mix(vec3(.24,.84,1.),vec3(1.),max(shine,smoothstep(.46,.93,r))),.084+r*r+shine*.7);
    }`,
  transparent:true,depthWrite:false
})
function disc(parent,material,y,scale,geometry=ringGeo) {
  const r=mesh(parent,geometry,material,0,y,0)
  r.rotation.x=-pi/2
  r.scale.setScalar(scale)
  return r
}
function projectile(parent) {
  const body=group(parent)
  const model=blade(body,0,true)
  const shade=shadow(body,0,0,1.56,.827,.54)
  const warning=disc(body,flat(0xff673f),.103,1,warningGeo)
  const glow=disc(body,flat(0x65edff,.77),.084,1.03)
  const geo=new T.BufferGeometry()
  const positions=new T.BufferAttribute(new Float32Array(16*6),3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',positions)
  const idx=[]
  for(let i=0;i<30;i+=2) idx.push(i,i+1,i+2,i+2,i+1,i+3)
  geo.setIndex(idx)
  const material=flat(0xffffff,.82)
  const trail=mesh(parent,geo,material)
  trail.frustumCulled=false
  const path=Array.from({length:16},()=>({t:-9}))
  let n=0,first=0,key,crossed
  function draw(b,t,color,geometry,time) {
    if(!b) {
      body.visible=trail.visible=false
      key=null
      return
    }
    const ground=b.phase==='ground',fall=b.phase==='fall'?b.fall/FALL:0
    const y=ground?.163:fall?.163+fall*(.72+3.5*(1-fall)):
      b.phase==='back'||b.phase==='fast'?1.49:.88+.062*Math.sin(b.age*14)
    body.visible=true
    body.position.set(b.x,0,b.z)
    model.position.y=y
    model.children[0].geometry=geometry
    model.scale.setScalar((b.power.giant?1.52:1.002)*(b.split?.84:1))
    model.rotation.set(ground?-1.5:-1.19,0,ground?.36:b.age*28*b.spin)
    shade.visible=!ground
    glow.visible=ground || !!b.guided || !!b.drilling
    if(glow.visible) {
      glow.material.color.set(b.guided?powers.mind.color:color)
      glow.position.y=b.drilling?1.583:.082
    }
    warning.visible=!!b.power.blast || (ground && b.unlock>time)
    if(ground && warning.visible) {
      warning.scale.setScalar(1.25+.1*Math.sin(t*15))
      warning.material.color.set(0xffdf30)
      warning.material.opacity=.89
    } else if(warning.visible) {
      warning.scale.setScalar(blastRadius(b))
      warning.material.color.set(b.power.ice?0x20cfff:0xff5b12)
      warning.material.opacity=.4+.54*Math.abs(Math.sin(12*b.age+b.age*b.age*11))
    }
    const vx=fall?b.vx:b.motionX,vz=fall?b.vz:b.motionZ
    const speed=ground || b.phase==='fuse'?0:Math.hypot(vx,vz)
    trail.visible=speed>.19
    if(!trail.visible) {key=null;return}
    if(key!==b.trail || crossed!==b.crossed) {key=b.trail;n=0;crossed=b.crossed}
    material.color.set(b.power.fire?'#ff8014':b.power.ice?'#81f4ff':b.power.drill?'#fff0a7':b.guided?'#b281ff':b.boost?'#49fffc':color)
    first=(first+path.length-1)%path.length
    const head=path[first]
    head.x=b.x;head.z=b.z;head.y=y-.069;head.t=t
    head.nx=vz/speed;head.nz=-vx/speed
    if(n<path.length) n++
    while(n>1 && t-path[(first+n-1)%path.length].t>.182) n--
    if(n===1) {trail.visible=false;return}
    const width=b.power.giant?.388:.236
    for(let i=0;i<n;i++) {
      const pt=path[(first+i)%path.length],w=width*(1-i/n)
      positions.setXYZ(2*i,pt.x+pt.nx*w,pt.y,pt.z+pt.nz*w)
      positions.setXYZ(2*i+1,pt.x-pt.nx*w,pt.y,pt.z-pt.nz*w)
    }
    geo.setDrawRange(0,6*(n-1))
    positions.needsUpdate=true
  }
  return draw
}
function fighter(parent,kind) {
  const color=snacks[kind].color
  const body=group(parent)
  const toy=makeToy(body,kind,true)
  toy.held.position.set(.997,-.183,.279)
  toy.held.rotation.set(.157,.113,-1.243)
  const left=put(toy.doll,toy.held.clone(),-.985,-.19,.279)
  left.rotation.set(.157,-.113,1.243)
  const feet=group(body)
  shadow(feet,.21,-.115,2.625,1.827,.58)
  disc(feet,flat(0xffffff,.86),.034,.951)
  const rim=disc(feet,flat(color),.041,.914)
  const moon=disc(body,flat(0xffdb41),.527,1.32,warningGeo)
  const aim=group(feet)
  mesh(aim,pointerGeo,flat(color),0,.093,1.278).rotation.x=pi/2
  const dots=group(aim)
  for(let j=0;j<4;j++) orb(dots,0xffffff,0,.163,1.75+j*.442,.081-j*.008,.067,.073,0)
  bake(dots).material=flat(0xffffff,.875)
  const cut=group(body,0,.859,0)
  const sweep=mesh(cut,swingGeo.clone(),flat(0xffffd4,.94))
  sweep.rotation.set(pi/2,0,.087)
  const splash=mesh(cut,sweep.geometry,flat(color,.773))
  splash.rotation.copy(sweep.rotation)
  splash.position.y=-.071
  splash.scale.setScalar(.896)
  const grip=group(cut)
  const steel=blade(grip,kind,true)
  steel.position.set(0,.062,.639)
  steel.rotation.set(-1.22,0,pi/2)
  steel.scale.setScalar(.432)
  orb(grip,0xffedc7,0,.029,.433,.099,.101,.117)
  const shell=orb(body,bubble,0,.899,0,1.19)
  const frozen=mesh(body,iceGeo,iceShell,0,.981,0)
  return {body,toy,left,rim,moon,aim,dots,cut,sweep,splash,grip,steel,shell,frozen,bladeGeo:toy.held.children[0].geometry}
}
const spot=texture(128,128,(c)=>{
  c.fillStyle='white'
  for(let k=0;k<17;k++) {
    const a=k*2.4, r=k%3?33:53
    c.beginPath();c.arc(64+r*Math.sin(a),64+r*Math.cos(a),k%3?10+Math.cos(k)*6:4,0,tau);c.fill()
  }
  c.beginPath();c.arc(64,64,34,0,tau);c.fill()
})
function halves(p,kind,toy) {
  const result=[]
  for (const sign of [-1,1]) {
    const bit=group(p)
    const head=put(bit,toy.head.clone())
    const part=head.children[0]
    const plane=new T.Plane()
    part.material=part.material.clone()
    part.material.clippingPlanes=[plane]
    const cut=mesh(bit,circleGeo,0xffe5ab)
    cut.rotation.y=-sign*pi/2
    cut.scale.set(.651,.593,1)
    const filling=mesh(bit,circleGeo,snacks[kind].crumb,sign*-.009,0,0)
    filling.rotation.y=cut.rotation.y
    filling.scale.set(.517,.46,1)
    result.push({bit,plane,sign})
  }
  return result
}
function split(food,p,dir) {
  food.spill.visible=true
  food.spill.position.set(p.x,.025,p.z)
  food.spill.rotation.z=Math.atan2(dir.dz,dir.dx)
  const angle=Math.atan2(-dir.dz,dir.dx)+.521
  for(const h of food.halves) {
    h.bit.visible=true
    h.bit.rotation.set(-.601,angle,.163)
    h.bit.scale.setScalar(1)
    h.bit.position.set(p.x,.997,p.z)
    h.vx=dir.dx*2.373+h.sign*4.48*Math.cos(angle)
    h.vz=dir.dz*2.373-h.sign*4.48*Math.sin(angle)
    h.vy=4.21+Math.random()*1.545
    h.age=0
  }
}
function pieces(food,dt) {
  for(const h of food.halves) {
    if(!h.bit.visible) continue
    h.age+=dt
    const b=h.bit
    h.vy-=21*dt
    b.position.x+=h.vx*dt
    b.position.y+=h.vy*dt
    b.position.z+=h.vz*dt
    if(b.position.y<.28) {
      b.position.y=.28
      h.vy=Math.max(-h.vy*.224,0)
      h.vx*=.736; h.vz*=.736
    }
    b.rotation.z-=h.sign*dt*6.081*(h.age<.527?1:.08)
    b.rotation.x+=dt*4.58
    b.scale.setScalar(clamp(1.76-h.age*1.38,0,1))
    if(h.age>1.266) b.visible=false
    h.plane.setFromNormalAndCoplanarPoint(h.plane.normal.set(h.sign,0,0).applyQuaternion(b.quaternion),b.position)
  }
}
function animate(f,p,t,human,winner,borrowed) {
  const {toy,body,left,rim,aim,dots,cut,grip,steel,sweep,splash,shell,frozen}=f
  const {arms,legs,doll,hand,held}=toy
  body.position.set(p.x,0,p.z)
  const phase=t*16+p.id
  const speed=Math.min(1,Math.hypot(p.vx,p.vz)/5.5)
  const stride=speed*Math.sin(phase),hop=Math.abs(stride)*.152
  const angle=Math.atan2(p.ax,p.az)
  const swipe=p.cut>0?1-p.cut/CUT:0,swing=swipe && Math.sin(pi*swipe)
  const dash=p.dash>0 && p.air<=0
  toy.root.position.y=height(p)
  const spin=p.air>0?tau*(1-p.air/JUMP)*Math.sign(p.vx||1):0
  shell.position.y=.899+toy.root.position.y
  f.moon.visible=p.guard>0
  if(f.moon.visible) {
    f.moon.position.y=.484+.195*Math.sin(t*6)
    f.moon.material.opacity=Math.min(1,p.guard*3)
  }
  const flick=p.throwing/.19
  const bob=winner?.394*Math.abs(Math.sin(t*8)):.025*Math.sin(t*4.6)+hop
  doll.position.y=.917+bob
  doll.rotation.set(-.654+p.vz*.011,-.06+p.ax*.567+Math.sin(swipe*tau)*.39,spin-p.vx*.024+stride*.081)
  doll.scale.set(1+Number(dash)*.16,.983+hop*.49-Number(dash)*.257,1)
  wiggle(toy,t,p.id*.96)
  for(let i=0;i<2;i++) {
    const s=i?1:-1
    legs[i].rotation.x=stride*s*.925
    legs[i].rotation.z=s*(.13+speed*.212)
    arms[i].rotation.z=s*(winner?1.36:.101+speed*.42+Math.cos(phase)*.236*speed*s)
  }
  if(p.windup) arms[1].rotation.z=1.14
  arms[1].rotation.x=p.windup?.61:-flick*1.93-swing*1.49
  hand.rotation.z=arms[1].rotation.z
  const count=hands(p)
  left.visible=count===2
  held.visible=count>0 && p.cut<=0
  held.children[0].geometry=borrowed || f.bladeGeo
  left.scale.setScalar(p.power.giant?.94:.691)
  held.scale.copy(left.scale)
  aim.rotation.y=angle
  dots.visible=p.dash<=0 && (human && count>0 || !!p.windup)
  dots.scale.setScalar(p.windup==='throw'?1.55:1)
  rim.material.opacity=p.grace>0?.66+.33*Math.sin(t*11):p.dashCD>0?.35:.993
  rim.scale.setScalar(p.grace>0?1.16:.883+(p.dashCD>0?0:.038*Math.cos(t*5.8)))
  cut.visible=p.cut>0
  if(cut.visible) {
    const progress=swipe*swipe*(3-2*swipe)
    const head=Math.min(40,Math.ceil(progress*44)+2)
    const tail=Math.max(0,head-25)
    cut.rotation.y=angle
    cut.scale.setScalar(reach(p))
    sweep.geometry.setDrawRange(tail*6,(head-tail)*6)
    sweep.material.opacity=swing*(p.armed?.94:.39)
    splash.material.opacity=swing*(p.armed?.82:.28)
    grip.rotation.y=1.477-progress*2.954
    steel.visible=p.armed
  }
  shell.visible=!!p.power.shield
  const showRange=human && p.guiding
  if(showRange) f.range??=disc(body,flat(powers.mind.color,.68),.073,MIND_RADIUS,mindGeo)
  if(f.range) f.range.visible=showRange
  frozen.visible=p.frozen>0
  if(frozen.visible) frozen.rotation.y=t*.42
}

export class Fight {
  constructor(){
    this.root=new T.Group()
    this.fx=new Effects(this.root)
    this.food=snacks.map((s,kind)=>{
      const f=fighter(this.root,kind)
      f.halves=halves(this.root,kind,f.toy)
      const mat=flat(s.crumb,.837)
      mat.map=spot
      f.spill=ground(this.root,mat,0,.025,0,3.069,2.591)
      return f
    })
    this.props=new Props(this.root)
    this.mechanisms=mechanisms(this.root)
    this.disguises=this.food.map((_,i)=>{
      const mask=group(this.root)
      const model=this.props.models[i%2?PEPPER:BOX]
      mesh(mask,model.geometry,model.material)
      shadow(mask,.16,-.103,2.12,1.959,.614)
      return mask
    })
    this.fakes=[]
    this.shots=Array.from({length:4},()=>projectile(this.root))
    this.shown=this.shots.length
    this.tokens=Object.fromEntries(types.map(type=>[type,token(type)]))
    this.drop=group(this.root)
    this.item=mesh(this.drop,new T.PlaneGeometry(1.92,1.92),this.tokens.haste)
    shadow(this.drop,0,0,2.19,1.5,.511)
    this.halo=disc(this.drop,flat(0xffffff,.76),.076,.79)
    this.safety=disc(this.root,flat(0xff5042,.885),.097,1,new T.RingGeometry(.98,1,120))
    this.wall=mesh(this.root,new T.CylinderGeometry(1,1,.74,120,1,true),flat(0xff3a18,.253),0,.355,0)
  }
  start() {
    this.fx.clear()
    for(const f of this.food) {
      f.spill.visible=f.body.visible=false
      for(const h of f.halves) h.bit.visible=false
    }
    for(const mask of this.disguises) mask.visible=false
  }
  event(name,p,data) {
    const fx=this.fx
    if(name==='out') {
      split(this.food[p.kind],p,data)
      fx.pop(p,[snacks[p.kind].crumb,snacks[p.kind].color,0xffdd19,0xffffff],27,1.28)
    } else if(name==='hurt') {
      fx.wave(p,0xfff4a8,1.65)
      fx.pop(p,[0xff5364,0xffeb90,0xffffff],8,.77)
    } else if(name==='clash') {
      fx.pop(p,[0xff811d,0xffdb26,0xffffec],20,1.25)
      fx.wave(p,0xffffec,1.72)
    } else if(name==='steal') {
      fx.pop(p,[0xffea36,0xffffff,snacks[p.kind].color],13)
      fx.wave(p,0xffea36,1.5,true)
    } else if(name==='get') fx.pop(p,[powers[data.type].color,0xffffff,0xffd840],19)
    else if(name==='dash' || name==='shove') fx.pop(p,[0xffffff,0xfffdde,snacks[p.kind].color],9,.533,.133)
    else if(name==='bat') {
      fx.pop(p,[0xff7621,0xffdb33,0xfffabe],12,.86,.46)
      fx.wave(p,data?0x7cffff:0xffdb33,1.43)
    } else if(name==='bounce' || name==='parry' || name==='shield' || name==='split') {
      fx.pop(p,[name==='shield'?0x2eccff:0xffcd06,0xffffc5,0xffffff],name==='bounce'?6:18)
    } else if(name==='catch') fx.pop(p,[0xffffff,0xffeb4b],4,.517)
    else if(name==='boom' || name==='blast' || name==='splash') {
      const radius=name==='blast'?BLAST:name==='splash'?SPLASH:data.radius
      const colors=name==='splash' || p.power?.ice?[0x26b3ee,0x91f5ff,0xffffff]:[0xff4c1c,0xffcc2b,0xffffdc]
      fx.wave(p,colors[0],radius)
      fx.wave(p,colors[1],radius*.77)
      fx.pop(p,colors,36,1.53)
    } else if(name==='wood') fx.pop(p,[0x8c3921,0xe67b32,0xffda78],18,1.18)
    else if(name==='heal') {
      fx.wave(p,0x89ffed,1.99,true)
      fx.pop(p,[0xff8094,0xffffff,0x74ffdb],15)
    } else if(name==='bell' || name==='close' || name==='guard' || name==='stone') {
      fx.wave(p,0xffdf40,2.8)
      fx.pop(p,[0xffde15,0xfffde5],14)
    } else if(name==='jump' || name==='land' || name==='bumper') {
      fx.wave(p,0xff9ecd,name==='land'?3.1:1.6)
      fx.pop(p,[0xff95ce,0xffffff,0xffdf46],17,1,.24)
    } else if(name==='drill' || name==='fuse' || name==='heat') fx.pop(p,[0xeb8e48,0xffdd6f,0xfff4d6],8,.6,1.42)
    else if(name==='portal') {
      const blue=0x6dffff,pink=0xff81e6
      fx.wave(p,p.x<0?blue:pink,2.59,true)
      fx.wave(data,data.x<0?blue:pink,2.94)
      fx.pop(p,[blue,pink,0xffffff],8,.62,.31)
      fx.pop(data,[blue,pink,0xffe666,0xffffff],16,1.04)
    } else if(['thaw','frost','warp','poof','surf','slide'].includes(name)) {
      fx.wave(p,0x60e2ff,1.89)
      fx.pop(p,[0x5dcffa,0xaffdff,0xffffff],16)
    }
    if(['parry','out','shield','get'].includes(name)) fx.wave(p,0xffffdf,1.748)
  }
  draw(match,t,dt) {
    this.props.draw(match)
    this.mechanisms(match)
    const zone=match.zone
    this.safety.visible=this.wall.visible=match.time>=zone.start
    if(this.safety.visible) {
      this.safety.position.set(zone.x,.097,zone.z)
      this.wall.position.set(zone.x,.355,zone.z)
      this.safety.scale.setScalar(match.safe)
      this.wall.scale.set(match.safe,1,match.safe)
    }
    const drop=match.drop
    this.drop.visible=!!drop
    if(drop) {
      this.drop.position.set(drop.x,0,drop.z)
      this.item.material=this.tokens[drop.type]
      this.item.position.y=.84+Math.sin(t*2.5)*.102
      this.item.rotation.set(-.96,.156*Math.sin(t*2.3),.076*Math.cos(t*1.87))
      this.halo.material.color.set(powers[drop.type].color)
      this.halo.scale.setScalar(.8+.098*Math.sin(t*2.6))
    }
    if(this.actors!==match.actors) {
      this.actors=match.actors
      for(const fake of this.fakes) if(fake) fake.body.visible=false
    }
    for(const p of match.actors) {
      const f=p.fake?(this.fakes[p.kind]??=fighter(this.root,p.kind)):this.food[p.kind]
      f.body.visible=p.alive && !p.hidden
      if(!p.fake) {
        const disguise=this.disguises[p.kind]
        disguise.visible=p.alive && p.hidden
        if(disguise.visible) disguise.position.set(p.x,0,p.z)
        if(!p.alive && f.halves[0].bit.visible) pieces(f,dt)
      }
      if(!f.body.visible) continue
      const borrowed=p.borrowed && this.food[match.players[p.borrowed.id].kind].bladeGeo
      animate(f,p,t,p.id<match.humans,match.winner===p.id,borrowed)
      if((p.dash>0 || ((p.power.haste || p.boost>0 || p.sliding) && Math.abs(p.vx)+Math.abs(p.vz)>1)) && dt>0) {
        this.fx.pop(p,[p.dash>0?0xffffff:p.sliding || p.boost>0?0x79feff:0xffdb17],1,.225,.191+f.toy.root.position.y)
      }
    }
    while(this.shown>match.rings.length) this.shots[--this.shown]()
    this.shown=match.rings.length
    for(let i=0;i<this.shown;i++) {
      const b=match.rings[i]
      const kind=match.players[b.owner].kind
      const draw=this.shots[i]??=projectile(this.root)
      draw(b,t,snacks[kind].color,this.food[kind].bladeGeo,match.time)
    }
    this.fx.draw(match,t,dt)
  }
}
