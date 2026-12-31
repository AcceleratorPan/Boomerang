import * as T from 'three'
import {group,star,pi,cylinder,shadow,mesh,bake} from './clay.js'
import {Fight} from './fight.js'
import {W,D} from './arena.js'
import {postcard,buildIsland,sea,sun} from './island.js'
import {makeToy, wiggle, blade, idle} from './toys.js'

const poses=[[0,1.967,.61,1.524],[-1.566,.82,.214,.771],[1.857,.959,.292,.797]]
const point=new T.Vector3()

function swoosh(p,from,to,width,color) {
  const vertices=[],indices=[]
  for(let i=0;i<=50;i++){
    const t=i/50,a=from+(to-from)*t, thick=width*Math.sin(Math.pow(t,.61)*pi)
    for(const h of [-1,1]) vertices.push(Math.cos(a)*(2.44+thick*h),Math.sin(a)*(1.51+thick*h),-.214*t)
    const k=i*2
    if(i) indices.push(k-2,k-1,k,k,k-1,k+1)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  mesh(p,geo,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
}

function cast(parent) {
  const toys=[]
  const arc=group(parent,0,2.151,-.57)
  swoosh(arc,2.84,.36,.059,0xffffff)
  swoosh(arc,2.746,1.47,.122,0xffec6b)
  const line=group(arc,0,.228,0)
  line.scale.x=.987
  swoosh(line,2.948,1.167,.018,0xffffff)
  for(const kind of [0,1,2]) {
    const toy=makeToy(parent,kind)
    toys.push(toy)
    const [x,y,z,s]=poses[kind]
    toy.root.position.set(x,y,z)
    toy.root.scale.setScalar(s)
    const {doll,arms,legs,held}=toy
    legs[0].rotation.x=-.916
    legs[1].rotation.set(.417,0,.52)
    if(!kind) {
      held.visible=false
      doll.rotation.set(-.072,-.32,.17)
      arms[0].rotation.set(.34,-.295,-.86)
      arms[1].rotation.z=.637
    } else {
      arms[0].rotation.z=-.464
      arms[1].rotation.z=.48
      doll.rotation.y=kind===1?.47:-.477
      doll.rotation.z=kind===1?-.28:.32
      toy.hand.rotation.z=.14
      held.scale.setScalar(.564)
      held.position.set(.815,-.154,.26)
      held.rotation.set(.28,-.1,-1.344)
    }
  }
  const b=blade(parent)
  b.rotation.set(-.211,.075,0)
  b.scale.setScalar(1.37)
  const glints=group(parent)
  for(const [x,y,r,a] of [[-2.161,-.473,.174,.38],[1.86,1.114,.196,-.31],[1.21,-1.291,.134,.19],[-1.58,1.52,.139,-.413]]) {
    const s=star(glints,0xffca10,x,y,.51,r,.134)
    s.rotation.set(.13,.273,a)
  }
  bake(glints)
  return {toys,b,arc,glints}
}
export class Stage {
  constructor(canvas) {
    this.arenas=[]
    this.pending=new Set()
    const url=URL.createObjectURL(new Blob([ISLAND_WORKER],{type:'text/javascript'}))
    this.worker=new Worker(url)
    URL.revokeObjectURL(url)
    this.worker.onmessage=({data:{i,arrays,floor,boundingSphere}})=>{
      this.pending.delete(i)
      if(i!==this.current && i!==this.upcoming) return floor.close()
      this.arenas[i]=buildIsland(i,arrays,floor,boundingSphere)
      if(i===this.current) this.scenery(i,this.upcoming)
    }
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
    this.renderer.localClippingEnabled=true
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=T.PCFSoftShadowMap
    this.camera=new T.PerspectiveCamera(33,1,.12,150)
    this.camera.position.set(0,1.42,10)
    this.camera.lookAt(0,1.94,0)
    this.cover=postcard()
    this.hero=group(this.cover.scene)
    this.cast=cast(this.hero)
    this.booth=group(this.cover.scene)
    this.stands=[0,1].map((_,i)=>{
      const base=group(this.booth)
      cylinder(base,0x314076,0,-.168,0,1.28,1.21,.28,48)
      cylinder(base,i?0x3dddc3:0xff5d40,0,-.105,0,1.29,1.31,.154,48)
      cylinder(base,0xfff0c5,0,-.039,0,1.211,1.281,.109,48)
      shadow(base,0,0,2.211,1.633,.72,.028)
      return base
    })
    this.candidates=[]
    this.booth.visible=false
    this.ortho=new T.OrthographicCamera(-12,12,8,-8,.1,80)
    this.ortho.position.set(0,24,16)
    this.ortho.lookAt(0,0,0)
    this.resize()
    this.prepare()
    this.renderer.compileAsync(this.world,this.ortho)
  }
  resize() {
    const w=innerWidth,h=innerHeight,r=w/h
    this.renderer.setDrawingBufferSize(w,h,Math.min(devicePixelRatio,1.5,1920/w,1320/h))
    this.camera.aspect=r
    this.camera.updateProjectionMatrix()
    const height=Math.max(D*2.25,(2*W+2.12)/r)
    this.ortho.left=-height*r/2
    this.ortho.right=height*r/2
    this.ortho.top=height/2+1
    this.ortho.bottom=-height/2+1
    this.ortho.updateProjectionMatrix()
    this.cached=null
    this.cursor=null
    const portrait=r<.9
    const scale=portrait?.935*r:Math.min(1.072,r/1.66)
    this.hero.position.set(portrait?0:r*1.095,portrait?1.7-scale*1.796:.12,0)
    this.hero.scale.setScalar(scale)
    this.cover.edges.position.x=3.55-2.14*r
  }
  title(t) {
    const {toys,b,arc,glints}=this.cast
    for(let i=0;i<3;i++){
      const a=t*2.66+i*1.47,toy=toys[i],s=Math.sin(a)
      toy.root.position.y=poses[i][1]+.069*s
      toy.root.rotation.z=.046*Math.cos(a*.96)
      toy.legs[0].rotation.z=-.87+s*.165
      wiggle(toy,t,i)
    }
    const swing=Math.sin(t*2.4)
    b.position.set(-2.233,2.677+.101*swing,1.487)
    b.rotation.z=1.156+swing*.217
    arc.rotation.z=.125+Math.cos(t*2.34)*.028
    glints.position.y=1.978+.144*Math.sin(1.979*t)
  }
  lineup({picks,humans}) {
    const r=this.camera.aspect
    const scale=Math.min(.963,r*(humans===2?.586:.893))
    for(let i=0;i<2;i++) {
      const base=this.stands[i]
      base.visible=humans>i
      if(base.toy && (!base.visible || base.toy.kind!==picks[i])) {
        base.remove(base.toy.root)
        base.toy=null
      }
      if(!base.visible) continue
      const x=humans===1?0:(i?1:-1)*1.034*r
      base.position.set(x,1.099,1.223)
      base.scale.setScalar(scale)
      if(base.toy) continue
      const kind=picks[i]
      let toy=this.candidates[kind]
      if(toy) base.add(toy.root)
      else {
        toy=makeToy(base,kind)
        toy.root.scale.setScalar(1.007)
        toy.held.scale.setScalar(.535)
        toy.held.position.set(.895,-.108,.326)
        toy.held.rotation.set(.28,-.1,-1.24)
        this.candidates[kind]=toy
      }
      base.toy=toy
    }
  }
  menu(t,selecting) {
    this.hero.visible=!selecting
    this.booth.visible=selecting
    const {scene,time,clouds}=this.cover
    time.value=t
    clouds.position.x=1.213*Math.sin(t*.15)
    if(selecting) {
      const turn=Math.sin(t*1.94)*.16
      for(let i=0;i<this.stands.length;i++) {
        const base=this.stands[i]
        if(!base.visible) continue
        base.position.y=1.099+.036*Math.sin(t*3.22+i)
        base.toy.root.rotation.y=(i?-.2:.2)+turn
        idle(base.toy,t)
      }
    } else {
      this.title(t)
    }
    this.renderer.render(scene,this.camera)
  }
  prepare() {
    this.world=new T.Scene()
    sun(this.world)
    this.water=sea(this.world)
    this.fight=new Fight()
    this.world.add(this.fight.root)
    // Retain depth so fighters and throws still pass behind the cached scenery.
    this.backdrop=new T.WebGLRenderTarget(1,1,{samples:2,depthTexture:new T.DepthTexture(1,1)})
    this.backdrop.texture.colorSpace=T.SRGBColorSpace
    const backdrop=mesh(this.world,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{image:{value:this.backdrop.texture},depthMap:{value:this.backdrop.depthTexture}},
      vertexShader:`
        varying vec2 vUv;
        void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader:`
        varying vec2 vUv;
        uniform sampler2D image,depthMap;
        void main(){
          float depth=texture2D(depthMap,vUv).r;
          if(depth==1.0) discard;
          gl_FragDepth=depth;
          gl_FragColor=texture2D(image,vUv);
          #include <colorspace_fragment>
        }`
    }))
    backdrop.renderOrder=-1
    backdrop.frustumCulled=false
  }
  scenery(index,next=index) {
    if(index!==this.current || next!==this.upcoming) {
      this.current=index
      this.upcoming=next
      this.arenas.forEach((map,i)=>{
        if(i===index || i===next) return
        map.dispose()
        delete this.arenas[i]
      })
      for(const i of [index,next]) if(!this.pending.has(i) && !this.arenas[i]) {
        this.pending.add(i)
        this.worker.postMessage(i)
      }
      this.water.tint(index)
    }
    const map=this.arenas[index]
    if(!map || this.cached===index) return
    const renderer=this.renderer
    const {width,height}=renderer.domElement
    this.backdrop.setSize(width,height)
    renderer.setRenderTarget(this.backdrop)
    renderer.render(map.scene,this.ortho)
    renderer.setRenderTarget(null)
    this.cached=index
    if(!this.primed) {
      // A real draw warms clipping for the first knockout and the GPU's particle pipelines.
      for(const m of Object.values(this.fight.tokens)) renderer.initTexture(m.map)
      renderer.setScissor(0,0,1,1)
      renderer.setScissorTest(true)
      renderer.render(this.world,this.ortho)
      renderer.setScissorTest(false)
      renderer.render(this.cover.scene,this.camera)
      this.primed=true
    }
  }
  battle(m,t,dt) {
    if(this.cached!==m.map) this.scenery(m.map,m.nextMap)
    this.water.time.value=t
    this.fight.draw(m,t,dt)
    this.renderer.render(this.world,this.ortho)
  }
  screen(x,y,z) {
    point.set(x,y,z).project(this.ortho)
    return [(point.x+1)*innerWidth*.5,(1-point.y)*innerHeight*.5]
  }
  target(cursor) {
    if(this.cursor===cursor) return this.aimPoint
    this.cursor=cursor
    const [x,y]=cursor
    point.set(2*x/innerWidth-1,1-2*y/innerHeight,0).unproject(this.ortho)
    this.aimPoint=[point.x,point.z+(.855-point.y)*2/3]
    return this.aimPoint
  }
}
