import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export function seed(n) {
  return ()=>{ n=(Math.imul(n,1664525)+1013904223)>>>0; return n/4294967296 }
}
export const pi=Math.PI, tau=2*pi
export function put(parent,object,x=0,y=0,z=0) {
  parent.add(object)
  object.position.set(x,y,z)
  return object
}
// Three normally updates every descendant even when its parent is hidden.
class Group extends T.Group {
  updateMatrixWorld(force) {
    if(this.visible) super.updateMatrixWorld(force)
  }
}
export const group=(p,...pos)=>put(p,new Group(),...pos)
const paints=new Map()
function paint(col) {
  if (col.isMaterial) return col
  if(!paints.has(col)) paints.set(col,new T.MeshPhongMaterial({color:col,shininess:39,specular:0x26232c}))
  return paints.get(col)
}
export function mesh(p,geo,c,...pos) {
  const m=put(p,new T.Mesh(geo,paint(c)),...pos)
  m.castShadow=m.receiveShadow=!m.material.transparent
  return m
}
const ball=new T.SphereGeometry(1,16,12)
const detailBall=new T.SphereGeometry(1,48,32)
const pebble=new T.SphereGeometry(1,8,6)
export function orb(p,c,x,y,z,w,h=w,d=w,quality=Math.max(w,h,d)<=.22?0:1) {
  const m=mesh(p,[pebble,ball,detailBall][quality],c,x,y,z)
  m.scale.set(w,h,d)
  return m
}
export function box(p,c,x,y,z,w,h,d,r=.1,n=2) {
  return mesh(p,r?new RoundedBoxGeometry(w,h,d,n,r):new T.BoxGeometry(w,h,d),c,x,y,z)
}
export function tube(p,c,path,r,sides=8) {
  const curve=new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a)))
  return mesh(p,new T.TubeGeometry(curve,path.length*3,r,sides),c)
}
export function cylinder(p,c,x,y,z,top,bottom,h,segments=24) {
  return mesh(p,new T.CylinderGeometry(top,bottom,h,segments),c,x,y,z)
}
export function torus(p,c,x,y,z,r,t,segments=36) {
  return mesh(p,new T.TorusGeometry(r,t,10,segments),c,x,y,z)
}
export function lathe(p,c,profile,n=48) {
  return mesh(p,new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),n),c)
}
export function cutout(p,c,shape,depth,bevel=.025,small=false) {
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelThickness:bevel,bevelSize:bevel,bevelSegments:small?1:3,curveSegments:small?4:10})
  geo.translate(0,0,-depth/2)
  return mesh(p,geo,c)
}
export function star(p,c,x,y,z,r,thick=.07,points=5) {
  const shape=new T.Shape()
  for(let i=0;i<points*2;i++) {
    const a=i*pi/points, len=i%2?.47:1
    shape[i?'lineTo':'moveTo'](Math.sin(a)*len,Math.cos(a)*len)
  }
  shape.closePath()
  const m=cutout(p,c,shape,thick,.065)
  m.scale.setScalar(r)
  m.position.set(x,y,z)
  return m
}
export const clay=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x24232b})
// Bake the static pieces of a toy together to keep a single draw call.
export function bake(p) {
  const parts=[]
  let vertices=0,indices=0
  p.updateMatrixWorld(true)
  p.traverse(m=>{
    if(!m.isMesh) return
    const {attributes,index}=m.geometry
    vertices+=attributes.position.count
    indices+=index?.count??attributes.position.count
    parts.push(m)
  })
  // Transform directly into the merged buffers without cloning shared primitives.
  const geometry=new T.BufferGeometry()
  const index=vertices>=65535?new Uint32Array(indices):new Uint16Array(indices)
  geometry.setIndex(new T.BufferAttribute(index,1))
  for(const name of ['position','normal','color']) {
    geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(vertices*3),3))
  }
  const {position,normal,color}=geometry.attributes
  const inv=p.matrixWorld.clone().invert(),matrix=new T.Matrix4(),normals=new T.Matrix3()
  const v=new T.Vector3()
  let offset=0,k=0
  for(const m of parts) {
    const {attributes:a,index:src}=m.geometry
    matrix.multiplyMatrices(inv,m.matrixWorld)
    normals.getNormalMatrix(matrix)
    for(let i=0;i<a.position.count;i++) {
      const j=(offset+i)*3
      v.fromBufferAttribute(a.position,i).applyMatrix4(matrix).toArray(position.array,j)
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normals).toArray(normal.array,j)
      if(!a.color) m.material.color.toArray(color.array,j)
    }
    if(a.color) color.array.set(a.color.array,offset*3)
    if(src) for(const i of src.array) index[k++]=offset+i
    else for(let i=0;i<a.position.count;i++) index[k++]=offset+i
    offset+=a.position.count
  }
  p.clear()
  return mesh(p,geometry,clay)
}

export function texture(w,h,draw) {
  const canvas=document.createElement('canvas')
  canvas.width=w; canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
const plane=new T.PlaneGeometry(1,1)
export function ground(p,material,x,y,z,w,d) {
  const m=mesh(p,plane,material,x,y,z)
  m.rotation.x=-pi/2
  m.scale.set(w,d,1)
  m.castShadow=false
  return m
}
let shade
function drawShade(c) {
  const g=c.createRadialGradient(48,48,2,48,48,48)
  g.addColorStop(0,'#392353e0')
  g.addColorStop(.45,'#392353af')
  g.addColorStop(.72,'#3823434a')
  g.addColorStop(1,'#38234300')
  c.fillStyle=g; c.fillRect(0,0,96,96)
}
export function shadeMaterial(opacity) {
  shade??=texture(96,96,drawShade)
  return new T.MeshBasicMaterial({map:shade,transparent:true,opacity,depthWrite:false})
}
export function shadow(p,x,z,w,d,opacity=.45,y=.018) {
  return ground(p,shadeMaterial(opacity),x,y,z,w,d)
}
