import * as T from 'three'
import {pi,tau,put,group,mesh,orb,box,tube,torus,lathe,star,cutout,bake,cylinder} from './clay.js'

const ink=0x341d35, white=0xfffbeb, gold=0xffc51b
const flavors=[0xffefcf,0xa9e55b,0xffc143,0xc595ff,0xff94a8,0xff8b16]
const bands=[0xf32327,0x008873,0x3f9ae7,0x6635bc,0xe42a68,0xe54a17]
const models=new Map()
function model(key,build) {
  if(!models.has(key)) {
    const root=new T.Group()
    build(root)
    bake(root)
    models.set(key,root)
  }
  return models.get(key).clone()
}

export function blade(p,kind=0,small=false) {
  const color=bands[kind]
  const b=model('b'+kind+small,g=>{
    const shape=new T.Shape()
    shape.moveTo(-.7,-.2)
    shape.quadraticCurveTo(-.91,-.08,-.64,.075)
    shape.quadraticCurveTo(-.1,.46,.06,.36)
    shape.quadraticCurveTo(.25,.29,.708,-.07)
    shape.bezierCurveTo(.835,-.19,.735,-.345,.565,-.278)
    shape.lineTo(.045,-.065)
    shape.quadraticCurveTo(0,-.05,-.105,-.091)
    shape.lineTo(-.52,-.245)
    shape.quadraticCurveTo(-.625,-.29,-.7,-.2)
    shape.closePath()
    cutout(g,0xffad13,shape,.082,.044,small)
    for(const side of [-1,1]) {
      const m=group(g)
      if(side<0) m.rotation.y=pi
      const patch=new T.Shape()
      patch.moveTo(.366,.187)
      patch.quadraticCurveTo(.59,.04,.695,-.06)
      patch.bezierCurveTo(.84,-.19,.71,-.322,.59,-.277)
      patch.lineTo(.51,-.244)
      patch.closePath()
      cutout(m,color,patch,.176,small?0:.006,small)
      const stripe=new T.Shape()
      stripe.moveTo(.462,.126)
      stripe.lineTo(.537,.069)
      stripe.lineTo(.67,-.285)
      stripe.lineTo(.57,-.269)
      stripe.closePath()
      cutout(m,white,stripe,.19,small?0:.003)
    }
    if(small) return
    for(const f of [-1,1]) {
      tube(g,0xffe254,[[-.36,.148,f*.085],[-.18,.26,f*.085],[0,.31,f*.085],[.23,.21,f*.085],[.35,.15,f*.085]],.026)
      for(let k=-1;k<=1;k++) box(g,0xe7741c,k*.069,.082, f*.087,.026,.161,.025,.012,1).rotation.z=-.29
    }
  })
  return put(p,b)
}
function pastry(g,kind,small) {
  const c=flavors[kind]
  const geo=small?new T.SphereGeometry(1,36,20):new T.SphereGeometry(1,80,48)
  const a=geo.attributes.position
  for(let i=0;i<a.count;i++) {
    const y=a.getY(i), x=a.getX(i), z=a.getZ(i)
    let h=y*.655, f=1
    if(kind===0 || kind===3) {
      const t=Math.max(0,y-.39)/.61
      f=(1-.115*y)*(1-.1*Math.pow(t,1.1)*(1+Math.sin(11*Math.atan2(z,x)+3.5*t)))
      h+=.17*t**8
    }
    if(kind===4) {
      const t=Math.max(0,-y)
      f*=1+.065*Math.cos(7*Math.atan2(z,x))*(1-t*t)
      h+=.04*Math.sin(x*5)
    }
    if(kind===5) h*=.96
    if(y<-.7) h+=Math.pow(y+.7,2)*.97
    a.setXYZ(i,.73*x*f,h,.665*z*f)
  }
  geo.computeVertexNormals()
  mesh(g,geo,c)
  if(kind===0) {
    for(let i=0;i<10;i++) {
      const top=group(g,0,.63,0)
      top.rotation.y=i*tau/10
      const pinch=orb(top,c,0,.085,.074,.085,.133,.081)
      pinch.rotation.x=.31
      pinch.rotation.z=-.32
    }
    for(let i=0;i<5;i++) {
      const a=i*2.42
      orb(g,0xe8b063,Math.sin(a)*.25,.607,Math.cos(a)*.23,.022,.022,.058).rotation.y=a+.45
    }
  }
}
function leaf(p,x,y,z,size,angle,c=0x62c334) {
  const l=group(p,x,y,z)
  l.rotation.z=angle
  l.scale.setScalar(size)
  orb(l,c,0,.255,0,.146,.32,.075)
  tube(l,0x409c39,[[0,0,.025],[0,.2,.072],[0,.36,.068]],.013,5)
}
function topping(g,kind) {
  if(kind===1 || kind===5) {
    tube(g,0x694327,[[0,.58,0],[-.01,.79,0],[.045,.88,0]],.039)
    leaf(g,0,.715,0,.98,-1.05)
    leaf(g,0,.71,0,.73,1.19,0x9fd232)
    if(kind===5) for(let n=0;n<24;n++) {
      const a=n*2.4,y=Math.sin(n*1.3)*.46,r=Math.sqrt(1-(y/.63)**2)
      if(Math.cos(a)>.5) continue
      orb(g,0xe96817,Math.sin(a)*r*.728,y,Math.cos(a)*r*.663,.022,.018,.022,0)
    }
  } else if(kind===2) {
    lathe(g,0xffc13c,[[0,-.58],[.565,-.58],[.665,-.55],[.714,-.485],[.708,-.41],[.551,.405],[.51,.466],[0,.47]])
    lathe(g,0x9b3923,[[0,.34],[.539,.34],[.56,.38],[.556,.425],[.526,.48],[.452,.511],[0,.52]])
    for(let i=0;i<12;i++) {
      const a=tau*i/12
      orb(g,0x9b3923,Math.sin(a)*.532,.363,Math.cos(a)*.532,.065,i%3===1?.16:.08,.06)
    }
    for(let i=0;i<3;i++) orb(g,white,0,.535+i*.083,0,.29-i*.057,.112,.29-i*.057)
    orb(g,0xf82242,.075,.84,.035,.171)
    tube(g,0x57322b,[[.08,.97,.03],[.09,1.09,.02],[.2,1.19,0]],.024)
  } else if(kind===3) {
    for(let j=0;j<2;j++) {
      const ear=group(g,j?.27:-.27,.53,0)
      ear.rotation.z=j?-.23:.23
      orb(ear,flavors[kind],0,.13,0,.148,.31,.15)
      orb(ear,0xffacd0,0,.17,.101,.083,.182,.055)
    }
    star(g,gold,.32,.42,.405,.115).rotation.set(-.45,.3,.16)
  } else if(kind===4) {
    for(let i=0;i<5;i++) {
      const a=tau*i/5
      orb(g,0xffeff0,Math.sin(a)*.163,.651,Math.cos(a)*.163,.115,.065,.17).rotation.y=a
    }
    orb(g,0xffbf1d,0,.707,0,.112,.083,.112)
  }
}
function features(g,kind) {
  const z=kind===2?.669:.661
  for(const s of [-1,1]) {
    const cheek=group(g,s*.393,-.142,z-(kind===2?.113:.095))
    cheek.rotation.y=s*.46
    orb(cheek,kind===4?0xec5067:0xff8174,0,0,0,.109,.057,.032)
    for(let i=0;i<2;i++) {
      orb(cheek,0xffbead,(i-.5)*.046,.003,.031,.008,.026,.006).rotation.z=-.36
    }
    if([0,3,5].includes(kind)) {
      const brow=group(g,s*.238,.155,z-.055)
      brow.rotation.set(-.23,.37*s,.36*s)
      orb(brow,ink,0,0,0,.126,.033,.035)
    }
  }
  if(kind===0 || kind===2 || kind===5) {
    const face=group(g,0,-.149,z+.006)
    face.rotation.x=.111
    orb(face,ink,0,0,0,.115,.096,.023)
    orb(face,0xf14551,0,-.041,.014,.079,.045,.019)
    orb(face,white,-.032,.048,.016,.054,.023,.013)
  } else {
    tube(g,ink,[[-.093,-.112,z+.009],[-.04,-.161,z+.009],[.031,-.167,z+.009],[.096,-.108,z+.009]],.021)
  }
  if(kind===0) {
    lathe(g,bands[0],[[.637,.183],[.69,.192],[.676,.242],[.603,.375],[.58,.39],[.55,.38]],72).scale.z=.912
    const rosette=group(g,0,.29,.606)
    rosette.rotation.x=-.34
    cylinder(rosette,0xffb313,0,0,0,.12,.12,.036).rotation.x=pi/2
    star(rosette,white,0,.004,.028,.078)
    orb(g,bands[0],.561,.285,-.258,.14,.149,.15)
  }
}
function eyeGroup(g,kind) {
  for(const s of [-1,1]) {
    const eye=group(g,s*.244,0,kind===2?.581:.628)
    eye.rotation.y=s*.31
    orb(eye,ink,0,0,0,.082,.118,.049)
    orb(eye,0xfffefd,-.021,.052,.042,.026,.031,.014)
    orb(eye,0x9a6265,.017,-.064,.04,.02,.011,.009)
  }
}
function scarf(g,c,n) {
  const path=new T.CatmullRomCurve3(n?
    [new T.Vector3(.49,.3,-.25),new T.Vector3(.81,.23,-.33),new T.Vector3(1.05,.29,-.43),new T.Vector3(1.36,.17,-.49)]:
    [new T.Vector3(.54,.29,-.23),new T.Vector3(.92,.53,-.29),new T.Vector3(1.28,.56,-.47),new T.Vector3(1.69,.83,-.61)])
  const geo=new T.TubeGeometry(path,24,.105,10)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const pt=path.getPointAt(Math.floor(i/11)/24)
    pos.setZ(i,(pos.getZ(i)-pt.z)*.3+pt.z)
  }
  geo.computeVertexNormals()
  mesh(g,geo,c)
}
export function makeToy(parent,kind,small=false) {
  const root=group(parent), doll=group(root,0,.97,0)
  const head=put(doll,model('food'+kind+(small && kind!==2),g=>{
    if(kind!==2) pastry(g,kind,small)
    topping(g,kind)
    features(g,kind)
    if(![0,2].includes(kind)) torus(g,bands[kind],0,-.47,0,.52,.091).rotation.x=pi/2
  }))
  const eyes=put(doll,model('eyes'+(kind===2),g=>eyeGroup(g,kind)),0,-.017,0)
  const tails=[]
  if(!kind) for(let i=0;i<2;i++) tails.push(put(doll,model('scarf'+i,g=>scarf(g,bands[kind],i))))
  const arms=[],legs=[]
  for(const s of [-1,1]) {
    const leg=group(doll,s*.267,-.49,0)
    put(leg,model('boot'+kind,g=>{
      cylinder(g,ink,0,-.134,0,.076,.091,.255,12)
      orb(g,bands[kind],0,-.283,.066,.158,.136,.214)
      orb(g,0x532940,0,-.369,.066,.154,.072,.204)
      orb(g,white,0,-.217,.063,.128,.044,.124)
    }))
    legs.push(leg)
    const arm=group(doll,s*.541,-.192,.015)
    put(arm,model('arm'+s+kind,g=>{
      tube(g,ink,[[0,0,0],[s*.155,-.059,.075],[s*.242,-.097,.189]],.079)
      orb(g,bands[kind],s*.213,-.082,.154,.119,.117,.106)
      orb(g,white,s*.27,-.093,.216,.149,.15,.15)
      orb(g,white,s*.212,.001,.269,.079)
    }))
    arms.push(arm)
  }
  const hand=group(doll)
  const held=blade(hand,kind,small)
  held.scale.setScalar(.76)
  held.rotation.set(.28,-.1,-.79)
  held.position.set(.948,.035,.34)
  return {root,doll,eyes,arms,legs,held,hand,head,kind,tails}
}
export function wiggle(toy,t,phase=0) {
  const blink=(t+phase)%3.45
  toy.eyes.scale.y=blink<.125?.06+Math.abs(.0625-blink)*15:1
  toy.tails.forEach((s,i)=>s.rotation.z=Math.sin(t*5+i)*.077)
}
export function idle(toy,t) {
  wiggle(toy,t,toy.kind*.67)
  const a=t*3.1+toy.kind
  toy.doll.position.y=.99+Math.sin(a)*.043
  toy.doll.scale.y=1+Math.sin(a)*.026
  toy.doll.rotation.z=Math.sin(a*.52)*.043
  toy.arms[0].rotation.z=-.42+.18*Math.sin(a)
  toy.hand.rotation.z=toy.arms[1].rotation.z=.17*Math.sin(a)
}
