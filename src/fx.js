import * as T from 'three'
import {PORTAL_RADIUS} from './arena.js'
import {mesh,texture,pi,tau} from './clay.js'
import {powers} from './powers.js'
import {BLAST,ventPhase,height} from './terrain.js'

export const flat=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,forceSinglePass:true})
const plane=new T.PlaneGeometry(1,1)

// Both mouths share one draw. Only the tunnel and the orbiting glints move.
const vortex=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{time:{value:0}},
  vertexShader:`
    varying vec2 p;
    varying float side;
    void main(){
      side=sign(instanceMatrix[3].x);
      p=position.xy*vec2(side,1.);
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    uniform float time;
    varying vec2 p;
    varying float side;
    float glint(vec2 v){
      vec2 q=sqrt(abs(v)*vec2(1.3,.84));
      return 1.-smoothstep(.85,1.14,q.x+q.y);
    }
    void main(){
      float r=length(p);
      vec3 light=side<0.?vec3(.22,1.,1.):vec3(1.,.48,.86);
      if(r>1.){
        float a=time*.86;
        vec2 s=vec2(cos(a),sin(a))*1.55;
        float spark=glint((abs(p)-abs(s))*(4.7+sin(time*4.)));
        gl_FragColor=vec4(1.,1.,.88,spark);
        return;
      }
      vec3 deep=side<0.?vec3(.10,.24,.77):vec3(.63,.08,.67);
      float a=atan(p.y,p.x)*3.+8.*r+time*3.6;
      float wave=sin(a+.27*sin(time*2.3+r*5.));
      float arm=smoothstep(-.35,.65,wave);
      vec3 color=mix(vec3(.09,.035,.22),deep,smoothstep(.15,.93,r));
      color=mix(color,light,arm*smoothstep(.14,.96,r));
      color+=.42*smoothstep(.82,.99,wave)*smoothstep(.35,.85,r);
      color=mix(color,light,smoothstep(.85,1.,r));
      color=mix(color,vec3(1.,.99,.78),glint(p*(3.1+.35*sin(time*3.))));
      gl_FragColor=vec4(color,1.);
    }`
})

function decal(draw) {
  const mat=flat(0xffffff)
  mat.map=texture(128,128,draw)
  mat.side=T.FrontSide
  return mat
}
export function token(type) {
  const {color,path}=powers[type]
  return decal(c=>{
    c.translate(64,61)
    c.rotate(pi/4)
    for(const [y,size,fill] of [[5,86,'#3c264c'],[0,83,'#fffee0'],[0,70,color]]) {
      c.beginPath()
      c.roundRect(y-size/2,y-size/2,size,size,15)
      c.fillStyle=fill
      c.fill()
    }
    c.rotate(-pi/4)
    c.scale(2.65,2.65)
    c.translate(-12,-12)
    c.lineJoin=c.lineCap='round'
    c.lineWidth=2.72
    c.strokeStyle='#fff'
    c.shadowColor='#4a154588'
    c.shadowOffsetY=2
    c.stroke(new Path2D(path))
  })
}
const fire=decal(c=>{
  c.fillStyle='#fa3f13'
  c.beginPath()
  c.moveTo(61,124)
  c.bezierCurveTo(4,117,6,73,26,40)
  c.lineTo(33,72)
  c.quadraticCurveTo(66,50,53,2)
  c.quadraticCurveTo(95,23,93,62)
  c.lineTo(109,39)
  c.bezierCurveTo(121,78,122,114,61,124)
  c.fill()
  c.fillStyle='#ffb10d'
  c.beginPath()
  c.moveTo(62,120)
  c.quadraticCurveTo(19,112,53,67)
  c.lineTo(54,88)
  c.quadraticCurveTo(73,73,70,39)
  c.quadraticCurveTo(115,103,62,120)
  c.fill()
  c.fillStyle='#fff8a2'
  c.beginPath();c.ellipse(64,104,15,19,.174,0,tau);c.fill()
})
const ice=decal(c=>{
  c.lineJoin='round'
  c.lineWidth=6
  c.beginPath()
  for(let i=0;i<6;i++) c.lineTo(64+Math.cos(i*pi/3)*57,64+Math.sin(i*pi/3)*57)
  c.closePath()
  c.strokeStyle='#bff9ff'
  c.fillStyle='#5dd9fd'
  c.fill();c.stroke()
  c.translate(64,64)
  c.strokeStyle='white'
  c.lineWidth=5
  for(let i=0;i<6;i++) {
    c.beginPath();c.moveTo(0,0);c.lineTo(36,0);c.stroke()
    c.rotate(pi/3)
  }
})
const glow=decal(c=>{
  const g=c.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'#ffe584')
  g.addColorStop(.47,'#ff7509ec')
  g.addColorStop(1,'#f51d1000')
  c.fillStyle=g
  c.fillRect(0,0,128,128)
})
export function batch(p,geo,material,n) {
  const m=new T.InstancedMesh(geo,material,n)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.count=0
  m.frustumCulled=false
  p.add(m)
  return m
}
const point=new T.Object3D()
export function place(m,x,y,z,w,h,rx,rz=0) {
  if(m.count===m.instanceMatrix.count) {
    // Split throws can leave thousands of live patches. Keep earlier placements on growth.
    const old=m.instanceMatrix.array, data=new Float32Array(old.length*2)
    data.set(old)
    m.dispose()
    m.instanceMatrix=new T.InstancedBufferAttribute(data,16).setUsage(T.DynamicDrawUsage)
  }
  point.position.set(x,y,z)
  point.scale.set(w,h,1)
  point.rotation.set(rx,0,rz)
  point.updateMatrix()
  m.setMatrixAt(m.count++,point.matrix)
}
const tint=new T.Color()
export class Effects {
  constructor(root) {
    this.portals=batch(root,new T.PlaneGeometry(3.8,3.8),vortex,2)
    this.portals.renderOrder=-1
    this.fire=batch(root,plane,fire,256)
    this.ice=batch(root,plane,ice,256)
    this.glow=batch(root,plane,glow,256)
    this.warnings=batch(root,new T.RingGeometry(.945,1,48),flat(0xffffff,.88),16)
    this.fire.renderOrder=3
    this.ice.renderOrder=1
    this.glow.renderOrder=2
    this.shards=batch(root,new T.BoxGeometry(.102,.2,.049),new T.MeshBasicMaterial(),124)
    this.dots=batch(root,new T.SphereGeometry(.097,6,5),new T.MeshBasicMaterial(),124)
    for(const m of [this.shards,this.dots,this.warnings]) m.setColorAt(0,m.material.color)
    this.batches=[this.fire,this.ice,this.glow,this.shards,this.dots,this.warnings]
    this.pool=Array.from({length:124},(_,i)=>({batch:i%2?this.shards:this.dots,color:new T.Color()}))
    this.active=0
    this.index=0
    const wave=new T.RingGeometry(.86,1,40)
    this.rings=Array.from({length:10},()=>{
      const rim=mesh(root,wave,flat(0xfffdea))
      rim.rotation.x=-pi/2
      rim.visible=false
      return rim
    })
    this.next=0
  }
  clear(){
    this.active=0
    for(const r of this.rings) r.visible=false
  }
  wave(p,color,radius,inward=false) {
    const r=this.rings[this.next++%this.rings.length]
    r.position.set(p.x,.25,p.z)
    r.material.color.set(color)
    r.material.opacity=1
    r.radius=radius
    r.inward=inward
    r.visible=true
  }
  pop(p,colors,n,v=1,y=.862) {
    for(let i=0;i<n;i++) {
      const m=this.pool[this.active<this.pool.length?this.active++:this.index++%this.pool.length]
      const a=Math.random()*tau
      const speed=(1.42+Math.random()*3.15)*v
      m.vx=Math.sin(a)*speed
      m.vy=(1+Math.random()*5)*v
      m.vz=Math.cos(a)*speed
      m.x=p.x; m.y=y; m.z=p.z
      m.color.set(colors[i%colors.length])
      m.angle=a
      m.scale=.83+Math.random()*.75
      m.life=.267+Math.random()*.38
    }
  }
  warning(x,z,r,color) {
    this.warnings.setColorAt(this.warnings.count,tint.set(color))
    place(this.warnings,x,.088,z,r,r,-pi/2)
  }
  hazards(match,t) {
    for(const b of match.blocks.barrels) if(b.fuse) {
      this.warning(b.x,b.z,BLAST,Math.sin(t*24)>0?0xff3611:0xffdf52)
      place(this.glow,b.x,1.689,b.z,2.1,2.1,-.96)
      place(this.fire,b.x,1.948,b.z,.872,1.18,-.96)
    }
    const {kind,pads}=match.arena
    if(kind!=='vent') return
    for(let i=0;i<pads.length;i++) {
      const [x,z]=pads[i]
      const phase=ventPhase(match.time,i)
      if(phase< -1.35) continue
      this.warning(x,z,1.47,Math.sin(t*17)>0?0xff5932:0xffef82)
      const size=Math.min(1,1+phase/1.35)*3.4
      place(this.glow,x,.074,z,size,size,-pi/2)
      if(phase>0) {
        for(let j=-1;j<=1;j++) place(this.fire,x+.72*j,.62,z,.99,1.76-.45*Math.abs(j)+.31*Math.sin(18*t+j),-.94)
      }
    }
  }
  draw(match,t,dt) {
    if(this.pair!==match.arena.portals) {
      this.pair=match.arena.portals
      this.portals.count=0
      for(const {x,z} of this.pair) place(this.portals,x,.012,z,PORTAL_RADIUS,PORTAL_RADIUS,-pi/2)
      this.portals.instanceMatrix.needsUpdate=true
    }
    vortex.uniforms.time.value=t
    for(const m of this.batches) m.count=0
    this.hazards(match,t)
    for(const f of match.patches) {
      const size=Math.min(1,(f.until-match.time)*3.75)
      if(f.type==='ice') place(this.ice,f.x,.071,f.z,1.21*size,1.21*size,-pi/2,f.x*3)
      else {
        const h=size*(.83+.182*Math.sin(t*11+f.z*3.28+f.x*.82))
        place(this.glow,f.x,.063,f.z,1.53*size,1.53*size,-pi/2)
        place(this.fire,f.x,.34,f.z,.86*size,h,-.927,.147*Math.cos(t*7+f.x))
      }
    }
    for(const p of match.actors) if(p.alive && p.burned>0) {
      for(let i=0;i<3;i++) place(this.fire,p.x+(i-1)*.497,height(p)+1.56,p.z-.16,.76,1+.14*Math.sin(t*17+i),-.96)
    }
    for(const r of this.rings) if(r.visible) {
      r.material.opacity-=dt*3.63
      const f=r.material.opacity**2
      r.scale.setScalar(r.radius*(.23+.77*(r.inward?f:1-f)))
      r.visible=r.material.opacity>0
    }
    for(let i=this.active-1;i>=0;i--) {
      const f=this.pool[i]
      f.life-=dt
      f.x+=f.vx*dt;f.y+=f.vy*dt;f.z+=f.vz*dt
      f.vy-=18*dt
      if(f.y<0 || f.life<=0) {
        this.pool[i]=this.pool[--this.active]
        this.pool[this.active]=f
        continue
      }
      const m=f.batch
      point.position.set(f.x,f.y,f.z)
      point.rotation.set(f.angle+f.life*7,f.angle,f.life*6)
      point.scale.setScalar(f.scale*Math.min(1,f.life*6))
      point.updateMatrix()
      m.setMatrixAt(m.count,point.matrix)
      m.setColorAt(m.count++,f.color)
    }
    for(const m of this.batches) {
      m.visible=m.count>0
      if(!m.visible) continue
      m.instanceMatrix.addUpdateRange(0,m.count*16)
      m.instanceMatrix.needsUpdate=true
      if(m.instanceColor) {
        m.instanceColor.addUpdateRange(0,m.count*3)
        m.instanceColor.needsUpdate=true
      }
    }
  }
}
