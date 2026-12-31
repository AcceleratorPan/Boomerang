import {W,D} from './arena.js'
import {pi,group,orb,box,cylinder,tube,torus,star} from './clay.js'

const cream=0xfff4d1,ink=0x241d49,gold=0xffb216,red=0xf43a36,aqua=0x26ffee
const sides=[-1,1]

export function templeWall(g,w,d,moving=false) {
  box(g,0x934023,0,.49,0,w,.98,d,.12,1)
  box(g,moving?0xe7901d:0xffca70,0,.84,0,w,.71,d,.09,1)
  box(g,moving?0x593257:0xe48832,0,1.2,0,w-.32,.12,d-.28,.05,1)
  for(const s of sides) {
    box(g,gold,s*(w/2-.46),.8,0,.28,1,d+.05,.05,1)
    box(g,0x189ea8,s*(w/2-.46),1.31,0,.186,.08,d-.23,0)
  }
  for(const color of [gold,0x08c9b5]) {
    const r=color===gold?.91:.61
    box(g,color,0,color===gold?1.29:1.38,0,r,.11,r,.04,1).rotation.y=pi/4
  }
}

export function barrier(g,kind,w,d) {
  const edge=w/2-.37
  if(kind==='honey') {
    box(g,0xb96520,0,.51,0,w,1.02,d,.16,1)
    box(g,cream,0,.54,0,w+.05,.23,d+.05,.09,1)
    box(g,0xffa600,0,1.03,0,w,.46,d+.09,.19,1)
    const n=Math.round(w/1.05)
    for(let i=0;i<n;i++) {
      const x=w*((i+.5)/n-.5)
      cylinder(g,0xffcf41,x,1.268,0,.53,.53,.06,6)
      cylinder(g,0xff8c00,x,1.305,0,.367,.367,.045,6)
      orb(g,0xffaa00,x,.88,(i%2?1:-1)*d*.5,.19,i%3?.29:.51,.12,0)
    }
  } else if(kind==='wind') {
    box(g,0x2a86af,0,.428,0,w,.85,d,.2,1)
    box(g,cream,0,.825,0,w,.32,d,.15,1)
    for(let i=0;i<Math.round(w);i++) {
      const x=w*((i+.5)/Math.round(w)-.5)
      box(g,i%2?0x44bbb9:0x73dcce,x,1,0,.81,.19,d-.12,.09,1)
    }
    for(const s of sides) {
      cylinder(g,cream,s*edge,.863,0,.288,.34,1.25,8)
      cylinder(g,red,s*edge,1.58,0,.06,.416,.45,8)
    }
  } else if(kind==='pinball') {
    box(g,ink,0,.5,0,w,1,d,.39,2)
    box(g,0xff2881,0,.98,0,w-.15,.596,d-.11,.293,2)
    box(g,cream,0,1.272,0,w-1,.103,.21,.046,1)
    for(const s of sides) {
      cylinder(g,aqua,s*(edge-.28),1.3,0,.46,.46,.22,16)
      cylinder(g,ink,s*(edge-.28),1.427,0,.26,.26,.05,12)
      orb(g,gold,s*(edge-.28),1.47,0,.175)
    }
  } else if(kind==='moon') {
    box(g,0xffe4aa,0,.48,0,w,.96,d-.21,.06,1)
    for(const s of sides) box(g,0xc13329,s*edge,.55,0,.315,1.1,d-.1,.04,1)
    const n=Math.round(w/.54)
    for(let i=0;i<n;i++) {
      const x=w*((i+.5)/n-.5)
      box(g,i%2?0x284265:0x335278,x,1.11,0,w/n,.38,d+.15,.1,1)
    }
    box(g,0x172f4e,0,1.32,0,w,.22,.32,.105,1)
    for(const s of sides) orb(g,gold,s*(w/2-.13),1.368,0,.174)
  } else if(kind==='train') {
    box(g,0x803533,0,.58,0,w,1.15,d,.16,1)
    box(g,cream,0,.56,0,w+.05,.23,d+.08,.091,1)
    const n=Math.round(w/1.55)
    for(let i=0;i<n;i++) {
      const x=w*((i+.5)/n-.5)
      box(g,0xf39439,x,1.115,0,w/n-.033,.448,d,.201,2)
      for(const s of sides) for(const t of sides) orb(g,0x622634,x+s*.31,1.316,t*.262,.128,.091,.128)
      orb(g,0x622634,x,1.32,0,.124,.087,.124)
    }
  } else if(kind==='pearl') {
    box(g,0x2575a8,0,.52,0,w,1.04,d,.31,2)
    const n=Math.round(w/.66)
    for(let i=0;i<n;i++) {
      const x=w*((i+.5)/n-.5)
      orb(g,i%2?0xff836b:0xff4b69,x,.89,0,.51,.38+.129*(i%3),d*.51,0)
      if(i%2) orb(g,cream,x,1.44,.19,.22)
    }
  } else if(kind==='grid') {
    box(g,ink,0,.69,0,w,1.375,d,.22,1)
    box(g,aqua,0,.85,0,w+.05,.169,d+.05,.05,1)
    if(w<2) {
      cylinder(g,0x7665e5,0,1.47,0,.698,.698,.35,8)
      cylinder(g,0x16ffe8,0,1.724,0,.542,.542,.27,8)
      orb(g,cream,0,1.94,0,.32)
    } else {
      for(let x=-edge+.33;x<=edge;x+=.74) {
        box(g,0xebfb45,x,1.4,0,.429,.09,d-.46,0).rotation.y=-.5
      }
    }
  } else if(kind==='ruins') templeWall(g,w,d)
  else if(kind==='orbit') {
    box(g,0x453782,0,.52,0,w,1.04,d,.19,1)
    box(g,0xd0c7ff,0,1.02,0,w,.54,d+.05,.19,1)
    box(g,0x665ac9,0,1.3,0,w-1.13,.12,.62,.06,1)
    for(const s of sides) {
      box(g,0xff7a23,s*edge,.94,0,.378,.85,d+.111,.115,1)
      orb(g,aqua,s*(edge-.68),1.36,0,.154)
    }
    star(g,0xffcf19,0,1.42,0,.53).rotation.x=-pi/2
  }
}

function cloud(g,x,z,r) {
  orb(g,0xcdf5ff,x,-.33,z,1.49*r,.74*r,r,0)
  for(const i of [-1,0,1]) orb(g,0xffffff,x+i*.79*r,i?.12:.42,z,.871*r,.75*r,.86*r,0)
}
function windmill(g) {
  cylinder(g,cream,0,1.16,0,.62,1.01,2.92,12)
  cylinder(g,red,0,3.11,0,.06,.967,1.11,12)
  box(g,0x2396a3,0,.77,.886,.57,1.04,.13,.061,1)
}
function bee(g,x,z,s) {
  const b=group(g,x,1.02,z)
  b.rotation.y=s*.45
  orb(b,gold,0,0,0,.847,.563,.552)
  for(const x of [.24,.595]) {
    const r=x>.4?.427:.56
    cylinder(b,0x432039,x,0,0,r,r,.18,12).rotation.z=pi/2
  }
  for(const k of sides) {
    orb(b,0xfaffff,.1,.55,k*.36,.315,.498,.215).rotation.x=k*.62
    orb(b,ink,-.58,.084,k*.417,.093)
  }
}
function lantern(g,x,z) {
  cylinder(g,0x2e3d56,x,.045,z,.26,.5,1.1,6)
  cylinder(g,0xffda63,x,.856,z,.51,.557,.83,8)
  cylinder(g,0x273753,x,1.39,z,.126,.595,.368,6)
  orb(g,gold,x,1.664,z,.212)
}
function coral(g,x,z,color) {
  const b=group(g,x,-.37,z)
  b.rotation.x=-.5
  cylinder(b,color,0,.98,0,.154,.26,2.21,7)
  orb(b,color,0,2.1,0,.17)
  for(const s of sides) {
    const h=s>0?1.59:1.27
    tube(b,color,[[0,.41,0],[s*.67,.765,0],[s*.76,h,0]],.168,6)
    orb(b,color,s*.76,h,0,.172)
  }
}
function rocket(g) {
  g.rotation.z=-.48
  cylinder(g,cream,0,.984,0,.63,.812,2.01,16)
  cylinder(g,red,0,2.575,0,.06,.655,1.24,16)
  cylinder(g,ink,0,.064,0,.731,.601,.394,12)
  for(const s of sides) orb(g,red,s*.77,.252,0,.328,.78,.318).rotation.z=s*.29
  orb(g,gold,0,-.592,0,.43,.81,.41)
  orb(g,aqua,0,1.18,.671,.385,.385,.183)
  torus(g,ink,0,1.18,.671,.389,.087,14)
}
function planet(g,x,z,s,r) {
  const b=group(g,x,.36,z)
  b.rotation.set(-.983,0,s*.34)
  orb(b,s<0?0xff7541:0x74c6ff,0,0,0,r)
  torus(b,s<0?0xffd332:0xbc9eff,0,0,0,1.54*r,.126*r,26).rotation.x=1.218
  orb(b,cream,-.32*r,.66*r,.654*r,.23*r,.103*r,.164*r,0)
}

// Each side owns two corner landmarks and half of the long shoreline.
export function landmarks(g,kind,s,random) {
  const x=s*(W+.81),back=s*(D+.97)
  for(const t of sides) {
    const z=t*(D-.52),b=group(g,x,0,z)
    if(kind==='honey') {
      for(let i=0;i<5;i++) {
        const r=1.42-.055*i*i
        cylinder(b,i%2?0xffa400:0xffcc19,0,.17+i*.6,0,r*.92,r,.617,12)
      }
      orb(b,0x5b2722,0,1,1.18,.47,.56,.19)
      bee(g,x-s*.57,z-t*2.83,s)
    } else if(kind==='wind') {
      cloud(g,x,z,1.36)
      if(t===s) windmill(b)
      else {
        orb(b,t>0?red:gold,0,1.94,0,1.08,1.27,1.08)
        cylinder(b,cream,0,1.94,0,1.089,1.089,.285,16)
        box(b,0x9f582d,0,.386,0,.79,.62,.765)
      }
    } else if(kind==='pinball') {
      b.rotation.z=-.19*s*t
      const col=t===s?0xfa2967:0x08dcef
      cylinder(b,col,0,1.11,0,1,1,2.78,16)
      for(const y of [-.28,2.53]) cylinder(b,0xd5e3ed,0,y,0,1.026,1.026,.2,16)
      star(b,cream,0,1,1.01,.744)
      tube(b,0xff783d,[[0,2.56,0],[0,3.38,0],[-.689*s,3.67,0]],.16)
    } else if(kind==='moon') {
      for(let i=-1;i<=1;i++) {
        const stem=group(b,i*.63,-.61,0)
        stem.rotation.z=-i*.18
        const n=i===0?4:3
        for(let k=0;k<n;k++) {
          cylinder(stem,0x438c57,0,k+.5,0,.222,.235,1,8)
          cylinder(stem,0x91bd34,0,k+.91,0,.262,.259,.134,8)
        }
        for(const k of sides) orb(stem,0x70b82d,k*.49,n-.18,.1,.834,.139,.29,0).rotation.z=.55*k
      }
    } else if(kind==='train') {
      box(b,0x863427,0,.81,0,2.21,2.72,1.39)
      for(let i=-2;i<=2;i++) box(b,i%2?cream:red,i*.539,2.23,0,.545,.47,2.05,.11,1)
      const clock=group(b,0,1.68,1.08)
      clock.rotation.x=-.62
      cylinder(clock,cream,0,0,0,.883,.883,.23,18).rotation.x=pi/2
      torus(clock,gold,0,0,.158,.91,.128,18)
      box(clock,ink,0,.255,.173,.129,.63,.11,0)
      box(clock,ink,.25,-.12,.173,.63,.129,.11,0).rotation.z=-.45
    } else if(kind==='pearl') {
      coral(g,x-.46,z,0xff335f)
      coral(g,x+.675,z-1,0xff9945)
      for(let k=0;k<3;k++) {
        const r=.58-k*.136
        cylinder(b,0xbd4bce,-k*.65,.085,k*.49,r,r,1.34+k*.56,8)
        cylinder(b,0x8539ab,-k*.65,.768+k*.28,k*.49,r*.61,r*.61,.035,8)
      }
    } else if(kind==='grid') {
      cylinder(b,ink,0,.7,0,1.18,1.34,2.24,8)
      for(let i=0;i<4;i++) cylinder(b,i%2?ink:aqua,0,1.77+.34*i,0,1.096,1.096,.347,8)
      cylinder(b,0xd2ff0d,0,3.111,0,.65,.65,.211,8)
      orb(b,0xebffff,0,3.28,0,.33)
    } else if(kind==='ruins') {
      for(let i=0;i<5;i++) {
        const u=3.08-i*.527
        box(b,i%2?0xe07b20:0xffbc47,0,i*.658,0,u,.675,u,.075,1)
      }
      cylinder(b,0x18cfb3,0,3.26,0,0,.654,.771,4).rotation.y=pi/4
    } else if(kind==='orbit') {
      if(t===s) rocket(b)
      else planet(g,x,z,s,1.28)
    }
  }
  if(kind==='honey') {
    for(let i=-5;i<=5;i++) {
      const u=i*4
      if(i%3===0) bee(g,u,back,s)
      else {
        orb(g,0x65952a,u,-.18,back,1.62,.759,.981,0)
        for(let k=0;k<6;k++) orb(g,cream,u+.46*Math.cos(k*pi/3),.51,back+.46*Math.sin(k*pi/3),.341,.204,.325,0)
        orb(g,0xff8800,u,.67,back,.344,.16,.344,0)
      }
    }
    for(const t of sides) bee(g,x,t*4,t)
  } else if(kind==='wind') {
    for(let i=-5;i<=5;i++) cloud(g,i*4.34,back+s*random(),.94+random()*.93)
    for(const t of [-8,0,8]) cloud(g,x,t,1.22)
  } else if(kind==='pinball' || kind==='grid') {
    const arcade=kind==='pinball',col=arcade?0xff367e:aqua
    box(g,ink,0,.13,back,47,.76,1,.16,1)
    box(g,col,0,.548,back,47,.14,.568,0)
    box(g,ink,x,.13,0,1,.76,26,.16,1)
    box(g,col,x,.548,0,.57,.14,26,0)
    for(let j=-10;j<=10;j++) {
      const lit=j%2?cream:arcade?gold:0xbfff00
      orb(g,lit,j*2.12,.614,back,.25,.204,.25,0)
      if(j%2) orb(g,lit,x,.614,j*1.16,.25,.204,.25,0)
    }
    if(arcade) for(const t of [-1,0,1]) orb(g,0xccedff,x,1.246,t*7,.75)
  } else if(kind==='moon') {
    for(const j of [-3,-2,-1,1,2,3]) lantern(g,j*6.83,back)
    for(const j of [-1,0,1]) lantern(g,x,j*7.43)
    for(const t of sides) {
      cylinder(g,red,2.33*t,.68,back,.22,.294,2.69,10)
      cylinder(g,ink,2.33*t,.21,back,.348,.361,1.03,10)
    }
    box(g,red,0,1.58,back,6,.29,.46,.06,1)
    box(g,0xc22a20,0,2.22,back,6.53,.46,.68,.083,1)
    box(g,ink,0,2.53,back,7.12,.33,.96,.085,1)
    box(g,gold,0,1.925,back+.28,.71,.78,.232,.038,1)
  } else if(kind==='train') {
    for(const t of sides) {
      box(g,0x51303b,x,.64,2.55*t,.29,2.16,.29,0)
      for(const k of sides) box(g,k===1?cream:red,x,1.649,2.55*t+.15*k,.281,2.45,.201,.04,1).rotation.z=k*.92
      for(let i=0;i<3;i++) box(g,i?0x9d4233:0xeb8521,x,.432,(5.89+i*1.73)*t,1.69,1.49,1.65,.09,1)
    }
    for(let i=-10;i<=10;i++) box(g,i%2?cream:red,2.11*i,.087,back,2.11,.66,1.14,.12,1)
  } else if(kind==='pearl') {
    for(let i=-4;i<=4;i++) {
      const u=i*4.8
      if(i%3) coral(g,u,back,i%2?0xff454b:0xffab13)
      else {
        const fish=group(g,u,.522,back)
        fish.rotation.y=s*.43
        orb(fish,0xff6723,0,0,0,1.19,.717,.91)
        cylinder(fish,cream,0,0,0,.924,.924,.389,12).rotation.z=pi/2
        cylinder(fish,0xff9431,1.44,0,0,.75,.28,.791,6).rotation.z=-pi/2
        for(const t of sides) orb(fish,ink,-.795,.267,t*.607,.14)
      }
    }
    for(let i=-2;i<=2;i++) coral(g,x,i*4.3,i%2?0xad5fff:0xff9e0e)
  } else if(kind==='ruins') {
    for(let j=-4;j<=4;j++) {
      const h=j%2?1.27:1.96
      cylinder(g,0xe8a14a,j*5.16,h*.5-.38,back,.557,.859,h,8)
      cylinder(g,0x06b6a1,j*5.16,h-.29,back,.658,.658,.272,8)
      cylinder(g,gold,j*5.16,h-.053,back,.742,.742,.241,8)
    }
    for(const j of [-1,0,1]) {
      const z=j*8
      for(const t of sides) {
        cylinder(g,0xfdb529,x,.933+t*.551,z,t>0?.72:.1,t>0?.1:.72,1.12,10)
        cylinder(g,0x763024,x,.933+t*1.194,z,.849,.849,.269,10)
        cylinder(g,0x0ba19b,x+.756*t,.933,z,.095,.095,2.28,6)
      }
    }
  } else if(kind==='orbit') {
    planet(g,-9*s,back,s,1.06)
    planet(g,12*s,back,-s,.75)
    for(let i=-9;i<=9;i++) {
      const r=random()*.27+.13
      orb(g,i%2?0x9c85e2:0xffd245,2.48*i,.23,back+random()-.5,r,r,r,0)
      if(i%2) orb(g,i%3?0xe89aee:gold,x,.63,1.23*i,r,r,r,0)
    }
  }
}
