export const W=24, D=14.5, R=.52, PORTAL_RADIUS=1.45
export const corners=[[-18,10],[18,-10],[-18,-10],[18,10]]
export const triangle=[[-17.8,8.7],[17.8,8.7],[0,-11.9]]
export const pools=[[-20.8,-5.2],[20.8,5.2]]
export function wet(x,z) {
  const [u,v]=pools[x>0?1:0]
  return ((x-u)/1.55)**2+((z-v)/1.06)**2<=1
}
export const BOX=1, PEPPER=2, SODA=3, GATE=4, BELL=5, SLAB=6
export const isWall=b=>!b.type || b.type===GATE || b.type===SLAB
export const gateSpan=8.84
export const BELT=12, BEAM=4.9, GRAVITY=5.35
const box=(x,z)=>[x,z,1.36,1.36,BOX]
const barrel=(x,z,type=PEPPER)=>[x,z,1.38,1.38,type]
const pair=(x,z)=>[{x:-x,z:-z},{x,z}]
function mirror(...blocks) {
  return blocks.flatMap(([x,z,w,d,type=0])=>[[x,z,w,d,type],[-x,-z,w,d,type]])
}

export const islands=[
  {name:'椰风浅滩',kind:'surf',tip:'踏上浪板加速，飞镖擦过也能飞得更远',pads:[[-12,6,-.3],[12,-6,Math.PI-.3],[0,9,-Math.PI/2],[0,-9,Math.PI/2]],
   portals:pair(9.5,8),
   blocks:mirror([-9.8,-3.1,5.6,1.38],[-17.6,2.2,1.32,4.3],
    box(-4.1,7.8),box(2.5,-3.6),box(-13.6,-9.1),box(-12.7,1.6),
    barrel(14.9,-1.8),barrel(5.65,7.25,SODA),barrel(-4.5,-3.1))},
  {name:'蜜桃花园',kind:'bloom',tip:'踩花腾空越过花墙，落地震开对手',pads:[[-11.3,0],[11.3,0],[0,-4.3],[0,4.3]],
   portals:pair(14,7.5),
   blocks:mirror([7.9,0,1.38,6.1],[0,-7.1,6.45,1.36],[15.4,3.3,4.76,1.26],
    box(15.4,-3.85),box(-19.5,.45),box(4.1,-7.1),box(9.5,9.65),
    barrel(-7.9,-10.2,SODA),barrel(12.25,-8.1),barrel(4.95,2.5))},
  {name:'橘子栈桥',kind:'dock',tip:'击响金铃，所有木栅会降下 6 秒',pads:[],
   portals:pair(2.55,6.65),
   blocks:mirror([7.8,5.1,5.2,1.36],[7.8,-5.1,5.2,1.36],[7.8,0,1.24,gateSpan,GATE],
    [14.8,-4.1,1.46,1.46,BELL],box(16.8,-1.35),box(5.1,-9),box(5.1,-10.38),
    box(16.7,5.9),barrel(3.6,-2.25),barrel(12.6,.84),barrel(0,9.6,SODA))},
  {name:'星灯夜市',kind:'portal',tip:'穿过传送门立刻恢复冲刺，绕到对手身后',pads:[],
   portals:pair(14.5,-5.9),
   blocks:mirror([0,5.6,6.5,1.5],[10.8,-5.8,1.4,5.6],[17.9,1.4,3.8,1.5],
    box(5.3,1.7),box(6.7,1.7),box(-12.45,-3),box(-13,10.6),
    barrel(8.3,1.7),barrel(2.6,-9.55,SODA),barrel(14.6,7.6))},
  {name:'薄荷冰湾',kind:'rink',tip:'蓝冰上滑得快，冲刺可以立即换向',pads:[[-10,-3.1],[10,3.1],[0,-8.9],[0,8.9]],
   portals:pair(16.75,1.58),
   blocks:mirror([5.25,4.9,1.36,4.7],[15.82,-2.2,4.25,1.24],[-11.85,-7.5,5,1.4],
    box(-13.9,4.6),box(-6.5,-8.9),box(2.72,-2.84),box(15.6,7.1),
    barrel(-9.3,1.1),barrel(-6.65,1.1),barrel(-13.6,1.35,SODA))},
  {name:'焦糖火山',kind:'vent',tip:'火口亮起先躲开，喷发时穿过的飞镖会带火',pads:[[-10.6,1.35],[10.6,-1.35],[0,6.6],[0,-6.6]],
   portals:pair(10,6.4),
   blocks:mirror([6.2,0,1.46,5.6],[15.4,4.1,5.9,1.4],[7.9,-9.9,4.3,1.32],
    box(-14.5,1.3),box(-14.5,2.7),box(-5.2,6.9),box(-3.6,6.9),
    barrel(11.1,-5.15),barrel(14,-5.15),barrel(3.02,2.6,SODA),barrel(18.25,-5.85,SODA))},
  {name:'辣椒擂台',kind:'ring',tip:'用近战键拍红桶，拍回对手的桶会滑得更远',pads:[],
   portals:pair(11.2,-10),
   blocks:mirror([13.6,4.25,5.35,1.38],[7.3,-3.6,1.43,4.85],
    box(16.5,-3.25),box(16.5,-1.85),box(3.4,9),
    barrel(14.5,10),barrel(14.5,-11.4),barrel(12.5,0),barrel(4.3,-1.45),barrel(1.8,-7.7,SODA))},
  {name:'蜂蜜工坊',kind:'honey',tip:'蜜洼拖慢脚步和飞镖，冲刺能穿过去',
   pads:[[-11,0],[11,0],[0,-7.5],[0,7.5]],portals:pair(15.1,6.3),
   blocks:mirror([6.1,-3.65,1.45,5.9],[13.6,-5.8,5.5,1.45],
    box(6.1,2.8),box(7.49,2.8),box(18.9,.5),box(3.9,-10.8),
    barrel(10.1,6),barrel(3.9,-3,SODA),barrel(17.5,-5.8))},
  {name:'风车云岛',kind:'wind',tip:'两条风道方向相反，人和飞镖都会被吹偏',
   pads:[[0,-4,0],[0,4,Math.PI]],portals:pair(14,-7.7),
   blocks:mirror([14.6,0,1.35,4.5],[6.2,8.4,6,1.4],
    box(6.7,0),box(8.09,0),box(10.3,8.4),box(17.5,5.4),
    barrel(13.9,4.2),barrel(3.3,-9.8,SODA),barrel(10.6,0))},
  {name:'汽水弹珠台',kind:'pinball',tip:'彩色弹盘会弹开人和飞镖，试试反弹射击',
   pads:[[-8.1,0],[8.1,0],[0,-6.9],[0,6.9],[-15,6.3],[15,-6.3]],portals:pair(14.1,7.1),
   blocks:mirror([6.2,6,4.5,1.38],[13,0,1.38,4.6],
    box(6.5,-4.1),box(7.89,-4.1),box(17.4,1.4),box(3.7,10.2),
    barrel(9.8,6),barrel(3.5,-5.4,SODA))},
  {name:'月影竹庭',kind:'moon',tip:'月印护身两秒，自动弹回第一支来镖',
   pads:[[-12.8,-2],[12.8,2],[-3.8,7.7],[3.8,-7.7]],portals:pair(15,-6.2),
   blocks:mirror([7,0,1.38,5.3],[10.5,6.4,5.2,1.38],[0,9.8,3.6,1.34],
    box(7,-3.4),box(15.8,2),box(17.19,2),
    barrel(3.3,3.7),barrel(10.4,-4.3,SODA))},
  {name:'曲奇车站',kind:'train',tip:'铁轨亮红灯就让路，被列车撞到会掉一颗心',
   pads:[],portals:pair(16.6,5.5),
   blocks:mirror([7,4.3,6.6,1.32],[14.2,-7.1,1.41,6.25],
    box(11.03,4.3),box(11.2,-6),box(3,-6.6),box(3,-7.99),
    barrel(5.9,-6.6),barrel(10.7,8.1,SODA),barrel(18.3,-4.1))},
  {name:'珍珠珊瑚湾',kind:'pearl',tip:'两座贝壳各藏一颗珍珠，受伤后拾取补一颗心',
   pads:[[-12,0],[12,0]],portals:pair(9,9.6),
   blocks:mirror([8.35,0,1.38,4.9],[12.4,4.8,6.8,1.49],[3,-6,1.36,4.3],
    box(8.35,-3.18),box(16.8,-2.8),box(5.4,4.8),
    barrel(11.9,-5.8),barrel(18.1,1.8,SODA),barrel(3.6,9.5))},
  {name:'霓虹电厂',kind:'grid',tip:'通电时电网弹回去程镖，人可以自由穿过',
   pads:[[-6.35,0],[6.35,0]],portals:pair(14,-6.35),
   blocks:mirror([6.35,BEAM+.75,1.45,1.45],[6.35,-BEAM-.75,1.45,1.45],
    [13.8,2.6,5.6,1.4],[1.65,8.9,4.6,1.44],
    box(10.4,-2.8),box(13.51,7.1),box(14.9,7.1),
    barrel(10,2.6),barrel(2.8,-4,SODA),barrel(17.9,-1.3))},
  {name:'沙漏神殿',kind:'ruins',tip:'石墙每五秒换向，金光亮起时注意新路线',
   pads:[],portals:pair(14.1,-6.1),
   blocks:mirror([6.8,0,1.28,6.4,SLAB],[0,6.8,6.4,1.28,SLAB],
    [13.65,0,1.38,5.5],[10.6,7.5,4.75,1.5],
    box(6.8,4.02),box(16.6,5.7),box(4.5,-9.7),
    barrel(3.4,4.2),barrel(10.1,-3.5,SODA),barrel(18.6,-2.1))},
  {name:'星糖轨道',kind:'orbit',tip:'行星引力会拉弯飞镖，贴着星环绕开掩体',
   pads:[[-7.2,-1.45],[7.2,1.45]],portals:pair(12.1,8.4),
   blocks:mirror([7.7,-5.1,6.4,1.45],[15.8,2,1.45,5.6],[0,8.7,4,1.4],
    box(3.6,-5.1),box(14.3,-3.1),box(15.7,-3.1),
    barrel(12.8,1.4),barrel(4.3,7.2,SODA),barrel(18.2,5.4))}
]
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
export const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2
export const dist=(a,b)=>Math.sqrt(dist2(a,b))

// Index the object's whole contact area so a moving point queries just one cell.
const cell=(x)=>Math.floor(x/3)+10
const emptyCell=[]
export class Grid {
  constructor() { this.cells=new Array(21*21) }
  near(x,z) { return this.cells[cell(z)*21+cell(x)]??emptyCell }
  cover(item,hx,hz,remove=false) {
    const right=cell(item.x+hx),bottom=cell(item.z+hz)
    for(let j=cell(item.z-hz);j<=bottom;j++) {
      for(let i=cell(item.x-hx);i<=right;i++) {
        const list=this.cells[j*21+i]??=[]
        if(remove) list.splice(list.indexOf(item),1)
        else list.push(item)
      }
    }
  }
}
export class Walls extends Grid {
  constructor(defs) {
    super()
    this.all=defs.map(([x,z,w,d,type=0])=>({x,z,w,d,type,hw:w*.5,hd:d*.5,open:false}))
    this.barrels=this.all.filter(b=>b.type===PEPPER)
    for(const b of this.all) this.index(b)
  }
  index(b,remove=false) {
    this.cover(b,b.hw+.85,b.hd+.85,remove)
    if(!this.walkable) return
    // A sliding barrel only changes the few route cells under its footprint.
    const w=b.hw+clearance,d=b.hd+clearance
    for(let z=Math.max(1-half,Math.floor(b.z-d)+1);z<half && z<b.z+d;z++) {
      for(let x=Math.max(1-W,Math.floor(b.x-w)+1);x<W && x<b.x+w;x++) {
        this.walkable[(z+half)*stride+x+W]=remove && !inside(x,z,this,clearance)
      }
    }
  }
  setOpen(b,open=true) {
    b.open=open
    this.changed=true
    this.walkable=null
  }
}
export function inside(x,z,blocks,r) {
  for(const b of blocks.near(x,z)) {
    if(!b.open && Math.abs(x-b.x)<b.hw+r && Math.abs(z-b.z)<b.hd+r) return true
  }
  return false
}
export function landingDistance(p,dx,dz,blocks,range,step,r) {
  for(let d=range;d>0;d-=step) {
    const x=clamp(p.x+dx*d,R-W,W-R),z=clamp(p.z+dz*d,R-D,D-R)
    if(!inside(x,z,blocks,r)) return d
  }
  return 0
}
export function clearPath(p,x,z,blocks,r,ignore,solidOnly=false) {
  const dx=x-p.x,dz=z-p.z
  const left=Math.min(x,p.x)-r,right=Math.max(x,p.x)+r
  const top=Math.min(z,p.z)-r,bottom=Math.max(z,p.z)+r
  for(const b of blocks.all) {
    if(b.open || b===ignore || (solidOnly && !isWall(b))) continue
    if(b.x+b.hw<=left || b.x-b.hw>=right || b.z+b.hd<=top || b.z-b.hd>=bottom) continue
    const ux=b.hw+r, uz=b.hd+r
    const t1=dx?(b.x-ux-p.x)/dx:0,t2=dx?(b.x+ux-p.x)/dx:1
    const t3=dz?(b.z-uz-p.z)/dz:0,t4=dz?(b.z+uz-p.z)/dz:1
    if(Math.max(0,Math.min(t1,t2),Math.min(t3,t4))<Math.min(1,Math.max(t1,t2),Math.max(t3,t4))) return false
  }
  return true
}

// Only plan when blocked. Reuse the walkable cells until a gate or prop changes.
const stride=W*2+1, half=Math.floor(D), nodes=stride*(2*half+1), clearance=.58
const queue=new Int16Array(nodes), parent=new Int16Array(nodes)
const steps=[1,-1,stride,-stride]
export function detour(p,q,blocks) {
  if(!blocks.walkable) {
    const free=blocks.walkable=new Uint8Array(nodes)
    for(let z=1-half;z<half;z++) for(let x=1-W;x<W;x++) {
      free[(z+half)*stride+x+W]=+!inside(x,z,blocks,clearance)
    }
  }
  const start=(clamp(Math.round(p.z),1-half,half-1)+half)*stride+Math.round(p.x)+W
  parent.fill(0)
  parent[start]=-1
  queue[0]=start
  let tail=1
  for(let i=0;i<tail;i++) {
    let id=queue[i]
    let x=id%stride-W,z=Math.floor(id/stride)-half
    if((x-q.x)**2+(z-q.z)**2<2.6) {
      while(parent[id]>0 && parent[id]!==start && !clearPath(p,x,z,blocks,.5)) {
        id=parent[id]
        x=id%stride-W; z=Math.floor(id/stride)-half
      }
      return Math.atan2(z-p.z,x-p.x)
    }
    for(const step of steps) {
      const next=id+step
      if(parent[next] || !blocks.walkable[next]) continue
      parent[next]=id
      queue[tail++]=next
    }
  }
  return Math.atan2(q.z-p.z,q.x-p.x)
}
// Push a disc out along the contact normal, reflecting only incoming velocity.
function wall(p,nx,nz,overlap,bounce,block) {
  p.x += nx*overlap
  p.z += nz*overlap
  const inward = p.vx*nx+p.vz*nz
  if (inward >= 0) return
  p.vx -= (bounce?2:1)*inward*nx
  p.vz -= (bounce?2:1)*inward*nz
  if (bounce) bounce(block)
}
export function collide(p,r,blocks,bounce) {
  if (Math.abs(p.x)>W-r) wall(p,-Math.sign(p.x),0,Math.abs(p.x)-W+r,bounce)
  if (Math.abs(p.z)>D-r) wall(p,0,-Math.sign(p.z),Math.abs(p.z)-D+r,bounce)
  if(!blocks) return
  for(const b of blocks.near(p.x,p.z)) {
    if(b.open) continue
    const x=p.x-b.x,z=p.z-b.z
    if(Math.abs(x)>=b.hw+r || Math.abs(z)>=b.hd+r) continue
    const dx=x-clamp(x,-b.hw,b.hw),dz=z-clamp(z,-b.hd,b.hd)
    const d2=dx*dx+dz*dz
    if(d2===0) {
      // Inside a block, the closest point is the center of the disc itself.
      const gapX=b.hw-Math.abs(x),gapZ=b.hd-Math.abs(z)
      if(gapX<gapZ) wall(p,Math.sign(x)||1,0,r+gapX,bounce,b)
      else wall(p,0,Math.sign(z)||1,r+gapZ,bounce,b)
    } else if(d2<r*r) {
      const l=Math.sqrt(d2)
      wall(p,dx/l,dz/l,r-l,bounce,b)
    }
  }
}
