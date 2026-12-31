import * as T from 'three'
import {islands, W, D} from './arena.js'
import {landmarks,barrier} from './landmarks.js'
import {pi,tau,seed,mesh,group,orb,box,cylinder,tube,torus,bake,ground,texture,shadow,clay} from './clay.js'

const sky=0x87d8ff, milk=0xfff8d9, wood=0xab522c
export function sun(scene,shadowSize) {
  const hemi=new T.HemisphereLight(0xfffaff,0xffd7d3,1.88)
  const key=new T.DirectionalLight(0xfff4d5,2.28)
  key.position.set(-12,22,10)
  if(shadowSize) {
    key.castShadow=true
    key.shadow.mapSize.set(shadowSize,shadowSize)
    Object.assign(key.shadow.camera,{left:-25,right:25,top:23,bottom:-23,near:.2,far:60})
    key.shadow.normalBias=.023
    key.shadow.bias=-.00028
    key.shadow.radius=2
  }
  const rim=new T.DirectionalLight(0xb2eaff,1.48)
  rim.position.set(3,6,-9)
  scene.add(hemi,key,rim)
  scene.background=new T.Color(sky)
  return key
}
// A seamless foam field shared by the menus and arenas. Only the UVs move.
function foamMap() {
  const size=192, pixels=new Uint8Array(size*size),random=seed(57)
  const offsets=Array.from({length:64},()=>[.12+random()*.76,.12+random()*.76])
  for(let i=0;i<pixels.length;i++) {
    const x=i%size/24,y=Math.floor(i/size)/24
    let a=4,b=4
    for(let u=Math.floor(x)-1;u<=Math.floor(x)+1;u++) {
      for(let v=Math.floor(y)-1;v<=Math.floor(y)+1;v++) {
        const o=offsets[(v&7)*8+(u&7)]
        const d=(x-u-o[0])**2+(y-v-o[1])**2
        if(d<a) {b=a;a=d}
        else if(d<b) b=d
      }
    }
    pixels[i]=255*Math.max(0,1-(b-a)*10)
  }
  const tex=new T.DataTexture(pixels,size,size,T.RedFormat)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.needsUpdate=true
  return tex
}
let foam
const coast=[0x13d8d2,0x0286df,0x4ff7e2,0xeefffc]
const waters=[coast,[0x80cdb3,0x5188cf,0xa6ffc7,0xfffce6],coast,
  [0x30257d,0x100f41,0x6542af,0xdf88ff],[0x4bbcf4,0x3055ba,0xbfefff,0xffffff],
  [0xf16014,0x962441,0xff9632,0xffed6a],[0x3851b9,0x271859,0x7896f4,0xafffff],
  [0x8cc643,0x398c52,0xfab539,0xffeb9b],[0x87e6ff,0x4d6cea,0xc4efff,0xffffff],
  [0x840f7b,0x280459,0xf43390,0xff8bbb],[0x153d57,0x151840,0x419090,0xb1ffcf],
  [0x883346,0x4d2842,0xc26643,0xffca71],[0x017bad,0x013778,0x18daf2,0x84ffea],
  [0x0c4058,0x081227,0x0fdabb,0x56ffbc],[0x953e35,0x581345,0xe9742f,0xffd077],
  [0x2c0d5d,0x050829,0x6a37b2,0xb896ff]]
export function sea(p,menu=false) {
  const time={value:0}
  const palette=coast.map(()=>new T.Color())
  function tint(index) {
    waters[index].forEach((c,i)=>palette[i].setHex(c,T.LinearSRGBColorSpace))
  }
  tint(0)
  const mat=new T.ShaderMaterial({
    uniforms:{time,menu:{value:menu},extent:{value:new T.Vector2(W-.88,D-.88)},
      foam:{value:foam??=foamMap()},water:{value:palette}},
    vertexShader:`
      varying vec3 wp;
      void main() {
        wp=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader:`
      varying vec3 wp;
      uniform float time;
      uniform bool menu;
      uniform vec2 extent;
      uniform sampler2D foam;
      uniform vec3 water[4];
      void main() {
        vec2 p=wp.xz;
        vec2 q=abs(p)-extent;
        float shore=menu?length((p-vec2(3.,1.))*vec2(.8,1.))-4.:
                         length(max(q,0.))+min(0.,max(q.x,q.y))-.97;
        float t=time*.88;
        vec2 uv=p*vec2(.57,.77);
        uv+=vec2(sin(uv.y*2.+t),cos(uv.x*2.2+t*1.2))*.112;
        float r=texture2D(foam,uv*.125+vec2(t*.012,-t*.008)).r;
        float o=sin(p.x*1.5+t+cos(p.y*1.7+t))*.5+sin(p.y*2.86+t*1.7)*.5;
        float deep=menu?clamp(-p.y*.05,0.,1.):smoothstep(0.,5.,shore+o*.36);
        vec3 col=mix(water[0],water[1],deep);
        col+=vec3(.25,.12,.06)*r*(1.-deep*.55)+.02*o;
        if(!menu){
          col=mix(col,water[2],.59*(1.-smoothstep(0.,1.8,shore+o*.32)));
          float edge=abs(shore-.40-.132*o);
          col=mix(col,water[3],.8*(1.-smoothstep(.05,.11,edge)));
        }
        float glitter=smoothstep(.75,.965,sin(uv.x*7.+t*3.)*sin(uv.y*32.+t*2.+o*3.));
        col+=glitter*vec3(1.,.51,.32)*smoothstep(.08,.53,o);
        if(menu) col=mix(col,vec3(.47,.91,1.),smoothstep(21.,82.,-p.y));
        gl_FragColor=vec4(col,1.);
      }`
  })
  ground(p,mat,0,menu?-.32:-.85,0,menu?400:90,menu?400:90).renderOrder=1
  return {time,tint}
}
function frond(p,rise,len,width,col,angle) {
  const g=group(p)
  g.rotation.y=angle
  const pos=[], idx=[]
  for(let j=0;j<=12;j++) {
    const t=j/12, h=rise*Math.sin(t*pi*.87)-len*.29*t*t, w=width*Math.sin(pi*t)**.66
    for(const s of [-1,0,1]) {
      const cut=(s && j%4===2 && j>=5)?.53:1
      pos.push(t*len-(s===0?0:.09*w),h-Math.abs(s)*w*.44*cut,s*w*cut)
    }
    if(!j) continue
    for(let i=0;i<2;i++) {
      const k=(j-1)*3+i
      idx.push(k,k+1,k+3,k+1,k+4,k+3)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  mesh(g,geo,col)
  const underside=geo.clone()
  underside.setIndex(idx.reverse())
  underside.computeVertexNormals()
  mesh(g,underside,0x219555)
}
function palm(p,x,y,z,s,rot=0) {
  const tree=group(p,x,y,z)
  tree.scale.setScalar(s)
  tree.rotation.y=rot
  for(let j=0;j<9;j++) {
    const k=j/8
    const trunk=cylinder(tree,[0xaf5531,0xc06d37,0xd88746][j%3],k*k*.47,.2+j*.358,0,.173-.068*k,.25-.088*k,.44,9)
    trunk.rotation.z=-.35*k
  }
  const top=group(tree,.52,3.25,0)
  for(let j=0;j<10;j++) {
    const upper=j>5
    frond(top,upper?1.19:.63,upper?1.76:2.34,upper?.46:.59,
      [0x51b82b,0x14ad57,0x83d231,0x26a839,0x6dca2e][j%5],j*2.41)
  }
  for(const s of [-1,0,1]) orb(top,s?0x924626:0xba5d29,s*.24,-.105,s?.13:.33,.225,.275,.217,0)
}
function flower(p,x,y,z,c=0xfffaf1,r=.18,tilt=-1.08) {
  const f=group(p,x,y,z)
  f.rotation.x=tilt
  f.scale.setScalar(r)
  for(let k=0;k<5;k++){
    const a=k*tau/5
    orb(f,c,.52*Math.sin(a),.52*Math.cos(a),0,.36,.54,.2,0).rotation.z=-a
  }
  orb(f,0xffb110,0,0,.18,.316,.316,.205,0)
}
function tuft(p,x,y,z,s,autumn=false) {
  const bush=group(p,x,y,z)
  bush.scale.setScalar(s)
  for(let k=0;k<7;k++){
    const a=k*2.39,b=group(bush)
    b.rotation.y=a
    const col=autumn?[0xf18529,0xfb5043,0xffc42e]:[0x199852,0x39b63c,0x8fd424]
    orb(b,col[k%3],.19,.28,.06,.186,.46-.036*(k%4),.118,0).rotation.z=-.45-.2*(k%4)
  }
}
function rock(p,x,z,s) {
  const m=mesh(p,new T.DodecahedronGeometry(s,0),0x748897,x,-.57,z)
  m.rotation.set(x*7,z,1)
  m.scale.z=1.17
}
function tree(p,x,y,z,s) {
  const g=group(p,x,y,z)
  g.scale.setScalar(s)
  cylinder(g,wood,0,.85,0,.18,.28,2,8)
  for(let i=0;i<8;i++) {
    const a=i*2.4
    orb(g,[0xff779c,0xff91b7,0xffb4c3][i%3],.744*Math.cos(a),1.84+i*.105,.64*Math.sin(a),.91,.885,.881)
  }
  orb(g,0xffa0b8,0,2.81,0,1,1,1)
  for(let i=0;i<14;i++) {
    const a=i*2.43
    flower(g,1.32*Math.cos(a),2.39+.42*Math.sin(i*7),1.33*Math.sin(a),0xffefed,.173)
  }
}
function ringBuoy(p,x,y,z,s) {
  const g=group(p,x,y,z)
  g.scale.setScalar(s)
  g.rotation.x=-1.56
  torus(g,0xf94a2e,0,0,0,.57,.185)
  for(let j=0;j<4;j++) {
    const m=mesh(g,new T.TorusGeometry(.571,.198,10,8,.46),milk)
    m.rotation.z=j*pi/2-.43
  }
}
function umbrella(p,x,y,z,s) {
  const g=group(p,x,y,z)
  g.scale.setScalar(s)
  g.rotation.z=.216
  cylinder(g,milk,0,1,0,.048,.054,2.3,8)
  for(let i=0;i<10;i++) {
    const a=i*tau/10
    const c=i%2?0xff543b:milk
    mesh(g,new T.SphereGeometry(1.24,5,5,a,tau/10,0,pi/2),c,0,1.85,0).scale.y=.52
    orb(g,c,-1.143*Math.cos(a+.314),1.846,1.143*Math.sin(a+.314),.385,.147,.129).rotation.y=a+.314+pi/2
  }
  orb(g,wood,0,2.51,0,.104)
}
function obstacle(g,index,[x,z,w,d],random) {
  const b=group(g,x,0,z)
  if(d>w) {
    b.rotation.y=pi/2
    ;[w,d]=[d,w]
  }
  if(index>=7) return barrier(b,islands[index].kind,w,d)
  if(index===3) {
    box(b,0x522752,0,.395,0,w,.79,d,.096,1)
    box(b,0xfda847,0,.621,0,w+.05,.111,d+.08,.04,1)
    const count=Math.round(w/.55)
    for(let i=0;i<count;i++) {
      const c=i%2?0xffe3a1:x+z>0?0xf02d75:0x00c3ba
      const u=w*((i+.5)/count-.5)
      box(b,c,u,.965,0,w/count,.394,d+.108,.091,1)
      orb(b,c,u,.834,d*.5,w/count*.48,.215,.147,0)
    }
    for(const side of [-1,1]) lantern(b,side*(w*.5-.29),1.28,0,.61,side===1)
  } else if(index===4) {
    box(b,0x2e76ac,0,.421,0,w,.85,d,.12,1)
    box(b,0x6cdaef,0,.684,0,w+.061,.531,d+.064,.119,1)
    box(b,0xe8ffff,0,1.011,0,w+.042,.287,d+.064,.132,2)
    for(let j=0;j<6;j++) {
      const x=(random()-.5)*(w-.44)
      orb(b,0xf4fffe,x,.975,d*.48,.18,.15+random()*.19,.125,0)
    }
    for(let j=-1;j<=1;j++) {
      const shard=mesh(b,new T.OctahedronGeometry(.28),j?0x59ace3:0x99eafd,-w*.28+j*.28,1.236,0)
      shard.scale.y=j?1.36:2.36
      shard.rotation.z=-j*.39
    }
  } else if(index===5) {
    box(b,0x3c2030,0,.437,0,w,.894,d,.14,1)
    box(b,0xf69a39,0,.507,0,w+.021,.126,d+.018,.053,1)
    const count=Math.round(w/1.13)
    for(let j=0;j<count;j++) {
      const u=w*((j+.5)/count-.5)
      box(b,0x8b3c21,u,.935,0,w/count-.024,.424,d,.128,1)
      box(b,0xc96b2d,u,1.146,0,w/count-.21,.084,d-.264,.04,1)
      box(b,0x8c402a,u,1.194,0,w/count-.33,.048,d-.4,.02,1)
      if(j%3===1) orb(b,0xffb218,u,1.242,0,.271,.111,.175,0)
    }
  } else if(index===6) {
    box(b,0x302457,0,.44,0,w,.88,d,.18)
    box(b,0xff8721,0,.73,0,w+.04,.47,d+.04,.16)
    box(b,0xffd22b,0,.97,0,w,.37,d,.15)
    for(const s of [-1,1]) {
      box(b,0xfff4c4,s*(w*.5-.65),.86,0,.29,.68,d+.06,.1)
      orb(b,0x773636,s*(w*.5-.25),1.14,0,.092)
    }
  } else {
    box(b,0xbc6438,0,.28,0,w,.55,d,.12,1)
    box(b,0xfca355,0,.437,0,w+.08,.19,d+.08,.06,1)
    const colors=[[0x37b63d,0x86da39,0x42c73e],[0xf76089,0xff91c8,0xffb6be],[0x348339,0x50bf45,0x9dda24]][index]
    box(b,colors[0],0,.771,0,w+.05,.68,d+.05,.23)
    for(let i=0;i<22;i++){
      const u=(random()-.5)*(w-.41),v=(random()-.5)*(d-.35)
      orb(b,colors[i%3],u,1.066,v,.24,.073+random()*.1,.224,0)
      if(i%6===0) {
        if(index===2) orb(b,0xff8308,u,1.219,v,.212)
        else flower(b,u,1.24,v,i%2?milk:0xffcd2d,index?.223:.156)
      }
    }
  }
}
function lantern(g,x,y,z,s,pink) {
  const p=group(g,x,y,z)
  p.scale.setScalar(s)
  orb(p,pink?0xfa2969:0xff7627,0,0,0,.388,.434,.388,0)
  cylinder(p,pink?0xff8983:0xffdb6a,0,.009,0,.374,.374,.204,8)
  for(const sign of [-1,1]) cylinder(p,0x47244d,0,.413*sign,0,.23,.23,.127,8)
  cylinder(p,0xffc118,0,-.568,0,.059,.065,.243,6)
}
function pine(g,x,z,s) {
  const p=group(g,x,-.43,z)
  p.scale.setScalar(s)
  cylinder(p,0x5ec8df,0,-.107,0,1.41,1.53,.49,9)
  cylinder(p,0xe1fcff,0,.209,0,1.411,1.48,.169,9)
  cylinder(p,wood,0,.62,0,.19,.261,.74,8)
  for(let j=0;j<3;j++) {
    const r=1.14-j*.225
    cylinder(p,j%2?0x009891:0x117983,0,1.47+.667*j,0,.025,r,1.47,9)
    cylinder(p,0xe7feff,0,1.671+.667*j,0,.012,r*.91,1.342,9)
  }
}
function volcano(g,x,z,s) {
  const p=group(g,x,-.721,z)
  p.scale.setScalar(s)
  cylinder(p,0x46202f,0,.617,0,1.058,1.619,1.24,9)
  cylinder(p,0x914436,0,1.49,0,.74,1.177,.968,9)
  cylinder(p,0xff7217,0,2.024,0,.734,.843,.208,9)
  cylinder(p,0xffdb16,0,2.14,0,.512,.51,.068,9)
  for(let i=0;i<7;i++) {
    const drips=group(p)
    drips.rotation.y=tau*i/7
    orb(drips,i%2?0xff6b08:0xfe9821,0,1.764,.813,.149,i%2?.31:.458,.118,0).rotation.x=-.453
    orb(drips,i%2?0xffac17:0xff6f16,.11,2.38+.741*Math.sin(i*8)**2,.259,.084,.129,.084,0)
  }
}
function ringside(g,s) {
  const blue=0x197eff,red=0xf33e53,gold=0xffb817
  const colors=[0xfe824e,0x72cf49,0xffca27,0xff79c7,0x5bd9ef,0xb48aff]
  for(const side of [0,1]) {
    const edge=group(g,side?s*(W+.46):0,0,side?0:s*(D+.46))
    if(side) edge.rotation.y=pi/2
    const half=side?D+.46:W+.46
    box(edge,0x3c327b,0,-.44,0,half*2,.65,1.16,.18,1)
    for(let j=0;j<3;j++) {
      const rope=cylinder(edge,[blue,milk,red][j],0,.038+j*.32,0,.085,.085,half*2,8)
      rope.rotation.z=pi/2
    }
    const n=side?3:5
    for(let j=-n;j<=n;j++) {
      const x=j*(half-1.8)/n
      cylinder(edge,0x2d295e,x,.15,0,.16,.18,1.45,8)
      cylinder(edge,gold,x,.89,0,.21,.21,.16,8)
      if(j===n) continue
      const u=(j+.5)*(half-1.8)/n
      const fan=group(g,side?s*(W+1.48):u,.09,side?u:s*(D+1.48))
      fan.rotation.set(-.87,0,.26*Math.sin(j*7+s))
      const col=colors[(j+8+side+s)%colors.length]
      orb(fan,col,0,0,0,.69,.68,.58)
      tube(fan,0x351c46,[[-.087,-.074,.58],[0,-.138,.568],[.087,-.074,.58]],.026,5)
      for(const hand of [-1,1]) {
        orb(fan,0x351c46,hand*.19,.04,.559,.068,.126,.059,0)
        orb(fan,milk,hand*.72,.225*hand*s,.17,.154,.186,.147,0)
      }
    }
  }
  for(const t of [-1,1]) {
    const post=group(g,s*(W+.46),0,t*(D+.46))
    cylinder(post,s<0?blue:red,0,.36,0,.49,.53,2.44,12)
    for(const y of [.12,1.31]) cylinder(post,milk,0,y,0,.535,.535,.19,12)
    orb(post,gold,0,1.59,0,.55,.35,.55)
  }
}
function themedEdges(g,index,s,random) {
  if(index>=7) return landmarks(g,islands[index].kind,s,random)
  if(index===6) return ringside(g,s)
  if(index===3) {
    for(let i=-3;i<=3;i++) {
      const x=i*7.53,z=(D+1.486)*s
      cylinder(g,0x3a1c4c,x,.63,z,.132,.178,2.777,8)
      cylinder(g,0xff9f19,x,2.026,z,.232,.232,.221,8)
      if(i===3) continue
      tube(g,0x361535,[[x,1.89,z],[x+3.765,1.33,z],[x+7.53,1.89,z]],.042,5)
      for(let j=0;j<5;j++) lantern(g,x+1.244*(j+1),.968+.058*(j-2)**2,z,.877,j%2)
    }
    for(let i=-3;i<=3;i++) {
      cylinder(g,0x4d254c,(W+.61)*s,.013,i*4.49,.163,.174,1.58,8)
      lantern(g,(W+.61)*s,1.15,i*4.49,1.21,i%2)
    }
    return
  }
  const peak=index===4?pine:volcano
  for(const t of [-1,1]) {
    peak(g,(W+.94)*s,(D-.52)*t,.96)
    peak(g,(W+1.23)*s,(D-3.11)*t,.659)
    peak(g,14.14*s,(D+1.72)*t,1.164)
    peak(g,16.692*s,(D+1.93)*t,.681)
  }
  for(let i=0;i<31;i++) {
    const x=i<20?(random()-.5)*W*2:(W+.49)*s
    const z=i<20?(D+.38)*s:(random()-.5)*D*2
    const col=index===4?i%2?0x9ddef8:0xe2fffa:i%2?0x6e3331:0x4c2434
    const a=mesh(g,new T.DodecahedronGeometry(.341+random()*.483),col,x,-.364,z)
    a.scale.y=.79
    a.rotation.y=i
    if(index===5 && i%4===0) orb(g,0xffb414,x,.08,z,.212,.133,.216,0)
  }
}
function jetty(g,x,z,angle) {
  const j=group(g,x,-.33,z)
  j.rotation.y=angle
  for(let i=0;i<7;i++){
    box(j,i%2?0xc96c36:0xf59346,0,0,-i*.49,2.31,.28,.455,.056,1)
  }
  for(const s of [-1,1]) for(const u of [0,-2.92]) {
    cylinder(j,wood,s*1.06,-.042,u,.177,.186,1.3,12)
    cylinder(j,0xffb661,s*1.06,.625,u,.18,.18,.063,12)
    torus(j,milk,s*1.06,.357,u,.186,.037,12).rotation.x=pi/2
  }
}
export function islandGeometry(index) {
  const g=new T.Group(), random=seed(84+index)
  box(g,index<3?0xea994e:0x592f58,0,-.765,0,2*W+.71,1.4,2*D+.71,.64,4)
  box(g,[0x68b734,0xef916a,0xc66c37,0x732f87,0x46aad7,0x451529,0x156f86,
    0xce5c14,0x3884be,0xff358c,0x315457,0x853b31,0x008bce,0x03b598,0xb3511c,0x7143cb][index],
    0,-.301,0,2*W+.16,.588,2*D+.16,.28,3)
  for(const b of islands[index].blocks) if(!b[4]) obstacle(g,index,b,random)
  for(const s of [-1,1]) {
    if(index>=3) {
      themedEdges(g,index,s,random)
      continue
    }
    for(const t of [-1,1]) {
      const x=(W+.75)*s,z=(D-.28)*t
      rock(g,x,z,1.04)
      rock(g,x+1.12*s,z-t*.623,.802)
      orb(g,0xffdf95,x,-.497,z,1.197,.69,1.51)
      if(index===1) tree(g,x,.1,z,.968)
      else palm(g,x,.112,z,t>0?.82:1.023,s===1?0:pi)
      for(let k=0;k<4;k++) tuft(g,x-.47*s+.91*random(),.014,z+random()-.42,1.17)
      flower(g,x-.43*s,.44,z+.38*t,0xff3929,.277)
    }
    if(index!==2) jetty(g,0,(D+.42)*s,s>0?pi:0)
    else jetty(g,(W+.42)*s,0,s*pi/2+pi)
    for(let j=0;j<5;j++) {
      rock(g,(W+1.64+random()*.591)*s,(random()-.5)*11,.249+random()*.479)
      rock(g,(random()-.5)*23,(D+2.12+random()*.632)*s,.362+random()*.774)
    }
    ringBuoy(g,(W+1.41)*s,-.728,-2.66*s,.884)
    ringBuoy(g,6.13*s,-.708,(D+1.24)*s,.804)
    for(let i=0;i<16;i++) {
      const x=(random()-.5)*(W*2-1.84), z=(D-.13-random()*.094)*s
      tuft(g,x,-.085,z,.267+random()*.294,index===1)
      if(i%3===0) flower(g,x+.21,.074,z, i%2?0xfffcfa:0xffc031,.131)
    }
    for(let j=0;j<13;j++) {
      const x=s*(W-.15-random()*.128),z=(random()-.5)*(D*2-1.2)
      tuft(g,x,-.052,z,.298+random()*.423)
      if(j%3===0) flower(g,x,.179,z+.07,0xffeb57,.144)
    }
    for(let k=0;k<5;k++) {
      const x=s*(11.38+random()*3.41), z=-D-1.68
      rock(g,x,z,.773)
      tuft(g,x,-.36,z,.721+random()*.73)
    }
    if(index!==1) umbrella(g,13.18*s,-.322,-D-1.92,1.35)
    else tree(g,13.17*s,-.63,-D-2.17,1.14)
  }
  return bake(g).geometry
}
export function buildIsland(index,arrays,bitmap,boundingSphere) {
  const scene=new T.Scene()
  const key=sun(scene,1536)
  key.shadow.autoUpdate=false
  key.shadow.needsUpdate=true
  const geometry=new T.BufferGeometry()
  geometry.setIndex(new T.BufferAttribute(arrays.index,1))
  for(const name of ['position','color','normal']) geometry.setAttribute(name,new T.BufferAttribute(arrays[name],3))
  geometry.boundingSphere=new T.Sphere().copy(boundingSphere)
  mesh(scene,geometry,clay)
  const map=new T.CanvasTexture(bitmap)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  ground(scene,new T.MeshPhongMaterial({map,specular:0x0c0b09,alphaTest:.5}),0,0,0,2*W,2*D)
  for(const [x,z,w,d,type] of islands[index].blocks) if(!type) shadow(scene,x+.1,z-.127,w+1.28,d+1.46,.57)
  return {scene,dispose(){
    key.shadow.dispose()
    geometry.dispose()
    map.dispose()
    bitmap.close()
    for(const m of scene.children) if(m.isMesh && m.material!==clay) m.material.dispose()
  }}
}
function distantIsle(p,x,z,s,trees) {
  const island=group(p,x,-.37,z)
  island.scale.setScalar(s)
  orb(island,0xffdf9b,0,0,0,3.3,.65,2.075)
  orb(island,0x7fd336,0,.263,0,2.787,.524,1.881)
  for(let k=0;k<13;k++) {
    const a=k*2.43
    orb(island,k%2?0x2cab58:0x6fcf38,2.041*Math.cos(a),.634,.993*Math.sin(a),.678,.412+.407*Math.sin(k*3.86),.663,0)
  }
  if(trees){
    palm(island,.986,.523,0,1)
    palm(island,-1.1,.544,0,.76,pi)
  } else {
    for(let j=-1;j<=1;j++) {
      orb(island,j?0x33c493:0x1bbbb0,j*1.113,.21,j*.47,1.276,j?2.411:3.742,1.021)
    }
  }
}
function skyGradient() {
  return texture(1024,1024,(c,w,h)=>{
    const sky=c.createLinearGradient(0,0,0,h)
    sky.addColorStop(0,'#21abf8');sky.addColorStop(.355,'#5ddaff')
    sky.addColorStop(.596,'#b4f3ff');sky.addColorStop(1,'#e8ffff')
    c.fillStyle=sky;c.fillRect(0,0,w,h)
    const glow=c.createRadialGradient(370,268,0,370,268,645)
    glow.addColorStop(0,'#ffffff45');glow.addColorStop(1,'#fffffe00')
    c.fillStyle=glow;c.fillRect(0,0,w,h)
  })
}
export function postcard() {
  const scene=new T.Scene()
  const key=sun(scene,1024)
  key.position.set(-3.6,8,5)
  scene.background=skyGradient()
  scene.fog=new T.Fog(0xc3f6ff,13,55)
  const {time}=sea(scene,true)
  const g=group(scene), clouds=group(scene)
  const rng=seed(34)
  for(let i=-4;i<=4;i++){
    const c=group(clouds,i*7.57,1.2+rng()*3.88,-21-rng()*9)
    c.scale.setScalar(1.34+rng()*.718)
    orb(c,0xfbfaff,0,0,0,3,.57,1)
    for(let j=0;j<8;j++) {
      const x=(rng()-.5)*4.4, r=1.33-rng()*.32-Math.abs(x)*.263
      orb(c,0xfffeff,x,rng()*.57,.46*rng(),r,r*(.859+rng()*.391),r)
    }
  }
  
  bake(clouds).castShadow=false
  for(let j=-2;j<=2;j++) distantIsle(g,j*17+5,-25-rng()*12,2.31,false)
  distantIsle(g,-7.37,-8,1.08,true)
  distantIsle(g,5.74,-16,.747,true)
  distantIsle(g,11.43,-5,1.29,true)
  distantIsle(g,-1.1,-13,.62,true)
  orb(g,0xffdc89,2.9,-.757,1.26,5.63,1.034,3.54,2)
  orb(g,0x78cc31,3.2,-.66,1.313,5.14,1.128,3.193,2)
  for(let j=0;j<38;j++) {
    const x=-1.14+rng()*7.683, z=-.52+rng()*3.131
    const y=-.66+1.128*Math.sqrt(Math.max(0,1-((x-3.2)/5.14)**2-((z-1.313)/3.193)**2))
    if(y<.084) continue
    if(j%4===0) tuft(g,x,y-.097,z,.42+rng()*.436)
    if(j%2===0) flower(g,x,y+.062,z,rng()>.56?0xfff2cf:0xffca21,.105+rng()*.095,-.583)
    else orb(g,0x97dd3d,x,y,z,.134,.023,.142,0)
  }
  palm(g,5.816,0,-1.511,1.626,pi+.22)
  for(let i=0;i<6;i++) tuft(g,4.579+rng()*.784,.274,rng()*.85,1.57)
  umbrella(g,5.1,-.197,-1.516,.88)
  ringBuoy(g,-2.4,-.198,1.5,.452)
  orb(g,0x65bc34,-3.541,-.521,2.32,2.739,.91,1.24)
  for(let i=0;i<13;i++) {
    const x=-5.324+rng()*3.025,z=2.156+rng()*.339
    tuft(g,x,.041,z,.746+rng()*.41)
    flower(g,x,.378,z+.246,i%2?0xff5c29:0xffdf2f,.177,-.37)
  }
  bake(g)
  const edges=group(scene)
  for(let j=0;j<5;j++) {
    const a=group(edges,-3.55,3.822,3.1)
    a.rotation.z=-.26-.402*j
    frond(a,.283,1.787+j*.258,.311+j*.054,[0x63cc36,0x1fb85c,0x99dd33][j%3],.11)
  }
  bake(edges)
  return {scene,time,clouds,edges}
}
