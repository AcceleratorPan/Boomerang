import {W,D,R,PORTAL_RADIUS,Grid,Walls,BELL,SLAB,dist,dist2,clamp,inside,landingDistance,collide,clearPath,detour,wet,pools,islands,corners,triangle} from './arena.js'
import {pads,travel,land,cutProps,stepProps,douse,ventPhase,BLAST,crossesGrid,slabOpen} from './terrain.js'
import {blastRadius,headingTo,hands,cancelEmptySwing,shoot,teleport,moveBlades,firstBlade,mindBlade,canTeleport,warpHits,canTake,locked,checkLoan,flying} from './projectiles.js'
import {types} from './powers.js'
import {random} from './random.js'

export const ROUNDS=7, HEALTH=3, LIMIT=60, CUT=.24, MAX_PLAYERS=4
const WORLD=Math.hypot(W,D)
export const reach=p=>p.armed?(p.power.giant?3.01:2.38):1.39
const empty={x:0,z:0}
const dropSites=[[0,0],[-8,7.5],[8,-7.5],[11.75,11.5],[-11.75,-11.5]]
const botSpeed=[.62,.76,.92]
const timers=['think','fire','dash','dashCD','cut','cutCD','stun','reload','grace','throwing','reverse','air','boost','guard']
function actor(entry,x,z) {
  return {...entry,x,z,vx:0,vz:0,ax:-Math.sign(x),az:x?0:1,alive:true,hp:HEALTH,
    dash:0,dashCD:0,air:0,boost:0,guard:0,cut:0,cutCD:0,grace:0,reload:0,stun:0,throwing:0,thrown:0,
    burned:0,cold:0,frozen:0,reverse:0,idle:0,hidden:false,guiding:false,usedDecoy:false,hitSet:new Set(),
    think:0,fire:0,side:entry.id%2?-1:1,walk:empty}
}
function shuffle(state,items) {
  for(let i=items.length-1;i>0;i--) {
    const j=Math.floor(random(state)*(i+1))
    ;[items[i],items[j]]=[items[j],items[i]]
  }
  return items
}
export const snacks = [
  { name: '小笼包', color: '#ff4b3b', crumb: '#ffe9bd' },
  { name: '抹茶团', color: '#00c993', crumb: '#a9e964' },
  { name: '焦糖冻', color: '#ffab16', crumb: '#ffc34b' },
  { name: '芋泥包', color: '#a166f8', crumb: '#cda2ff' },
  { name: '桃花酥', color: '#ff599b', crumb: '#ffa9bf' },
  { name: '小橘饼', color: '#ff7623', crumb: '#ff943c' }
]

export class Match {
  constructor({humans=1,picks=[0,1,2,3],difficulty=0,island=-1,pool=types,seed,
    bots=islands.map(()=>picks.length-humans)}={},emit=()=>{}) {
    this.seed=seed
    this.humans=humans
    this.counts=bots.map(n=>clamp(humans+n,2,MAX_PLAYERS))
    const count=island<0?Math.max(...this.counts):this.counts[island]
    const available=snacks.map((_,i)=>i).filter(i=>!picks.includes(i))
    this.roster=picks.concat(available).slice(0,count).map((kind,id)=>({kind,id,power:{}}))
    this.difficulty=difficulty
    this.maps=island<0?shuffle(this,[...islands.keys()]).slice(0,ROUNDS):Array(ROUNDS).fill(island)
    this.participants=0
    this.pool=pool
    this.bag=[]
    this.emit=emit
    this.nextStart=[]
    this.round=0
    this.score=this.roster.map(()=>0)
    this.kills=this.roster.map(()=>0)
    this.reset()
  }
  standings() {
    const list=this.roster.slice(0,this.participants).map(({id,kind})=>({
      id,kind,wins:this.score[id],kills:this.kills[id]
    }))
    const compare=(a,b)=>b.wins-a.wins || b.kills-a.kills
    list.sort(compare)
    for(const p of list) p.first=compare(p,list[0])===0
    return list
  }
  reset() {
    this.map=this.maps[this.round++]
    this.nextMap=this.maps[this.round]
    this.arena=islands[this.map]
    this.blocks=new Walls(this.arena.blocks)
    const {kind,pads}=this.arena
    this.pearls=kind==='pearl'?pads.map(([x,z])=>({x,z})):null
    this.train=kind==='train'?{x:-100,z:0,dir:1,warning:false}:null
    this.slabs=kind==='ruins'?this.blocks.all.filter(b=>b.type===SLAB):null
    if(this.slabs) for(const b of this.slabs) if(slabOpen(b,0)) this.blocks.setOpen(b)
    this.gatesUntil=0
    this.time=0
    this.winner=undefined
    this.rings=[]
    this.trailId=0
    this.moveEffects=[]
    this.splashes=[]
    this.fireContacts=[]
    this.recentClashes=[]
    const count=this.counts[this.map], spawns=count===3?triangle:corners
    // Each map can have a different bot count, so rotate starts separately by player count.
    const offset=count>2?(this.nextStart[count]??Math.floor(random(this)*count)):0
    if(count>2) this.nextStart[count]=(offset+1)%count
    this.participants=Math.max(count,this.participants)
    // Rotate update order with the starts. Controls and scoring still use player IDs.
    this.actors=[]
    this.players=this.roster.slice(0,count).map(entry=>{
      const slot=(entry.id+offset)%count
      const p=actor(entry,...spawns[slot])
      this.actors[slot]=p
      if(p.id>=this.humans) {
        p.think=.7+random(this)*.45
        p.fire=3.7-this.difficulty*.6+random(this)*.8
      }
      return p
    })
    this.drop=null
    this.patches=new Set()
    this.field=new Grid()
    this.safe=WORLD
    this.zone={x:0,z:0,start:LIMIT,owner:-1,radius:WORLD}
    this.nextDrop=7
    this.site=0
  }
  spawn() {
    if(!this.bag.length) this.bag=shuffle(this,this.pool.slice())
    const index=this.site===0?this.bag.findLastIndex(t=>t!=='reverse' && t!=='zone'):-1
    const [type]=this.bag.splice(index,1)
    const [x,z]=dropSites[this.site++%dropSites.length]
    const until=this.time+14
    this.drop={x,z,type,until:type==='zone'?Math.min(until,this.zone.start):until}
  }
  clearDrop() {
    this.drop=null
    this.nextDrop=this.time+12
  }
  collect(p,type) {
    const power=p.power
    if(type==='zone') {
      if(this.zone.owner>=0) return false
      const start=Math.min(this.time+.48,this.zone.start)
      this.zone={x:p.x,z:p.z,start,owner:p.id,radius:Math.hypot(W+Math.abs(p.x),D+Math.abs(p.z))}
      this.safe=this.zone.radius
    } else if(type==='reverse') p.reverse=4.65
    else {
      if(power[type]) return false
      if(type==='fire') delete power.ice
      if(type==='ice') delete power.fire
      const slots=Object.keys(power)
      if(slots.length===3) {
        const oldest=slots[0]
        delete power[oldest]
        if(oldest==='extra') cancelEmptySwing(p)
        if(oldest==='mind') p.guiding=false
        if(oldest==='hide') {p.hidden=false;p.wait=0}
        if(oldest==='decoy') {
          const fake=this.actors.find(q=>q.source===p.id && q.alive)
          if(fake) {
            fake.alive=false
            this.emit('poof',fake)
          }
        }
      }
      power[type]=true
      if(type==='extra' && p.borrowed) checkLoan(this,p)
    }
    this.emit('get',p,{type})
    return true
  }
  removePatch(f) {
    this.field.cover(f,.76,.76,true)
    this.patches.delete(f)
  }
  patch(x,z,type,owner) {
    if(Math.abs(x)>W || Math.abs(z)>D || inside(x,z,this.blocks,.08) || (type==='fire' && wet(x,z))) return
    const until=this.time+3.32
    for(const f of this.field.near(x,z)) {
      const d2=(x-f.x)**2+(z-f.z)**2
      if(f.type!==type && d2<.28) {
        this.removePatch(f)
        return
      }
      if(d2<.09) {
        // Refresh at the tail to keep expiration in time order.
        this.patches.delete(f)
        f.until=until
        f.owner=owner
        this.patches.add(f)
        return
      }
    }
    const f={x,z,type,owner,until}
    this.field.cover(f,.76,.76)
    this.patches.add(f)
  }
  freeze(p) {
    if(p.frozen>0 || p.grace>0 || p.dash>0) return
    p.frozen=3.14
    p.windup=null
    p.steer=null
    p.guiding=false
    p.burned=p.cut=p.cold=0
    p.vx=p.vz=0
    p.hidden=false
    this.emit('frost',p)
  }
  ignite(p,owner) {
    if(p.burned>0 || p.frozen>0 || p.dash>0 || p.grace>0 || wet(p.x,p.z)) return
    p.burned=2.67
    p.fireDashes=0
    p.burnFrom=owner
    p.hidden=false
    this.emit('burn',p)
  }
  terrain(p,dt,vent) {
    p.onIce=!!p.sliding
    if(!vent && !this.patches.size && p.burned<=0 && p.cold<=0) return
    let ice=false
    if(p.air<=0) {
      let flame
      for(const f of this.field.near(p.x,p.z)) {
        if(dist2(p,f)>.56) continue
        if(f.type==='ice') {ice=p.onIce=true;break}
        flame=f
      }
      if(p.onIce || (p.burned>0 && wet(p.x,p.z))) p.burned=0
      else if(vent || flame) this.ignite(p,vent?-1:flame.owner)
    }
    if(p.burned>0) {
      p.burned=Math.max(0,p.burned-dt)
      if(p.burned<=0) this.hit(p,p.burnFrom,0,-1)
    }
    if(ice && p.dash<=0 && p.frozen<=0 && p.grace<=0) {
      p.cold+=dt
      if(p.cold>.41) this.freeze(p)
    } else p.cold=Math.max(0,p.cold-dt*2)
  }
  hitFrom(p,source,d=dist(p,source)) {
    const length=d || 1
    this.hit(p,source.owner,(p.x-source.x)/length,(p.z-source.z)/length)
  }
  hit(p,killer,dx,dz) {
    if(!p.alive || p.grace>0 || p.dash>0) return
    if(p.fake) {
      p.alive=false
      return this.emit('poof',p)
    }
    const shield=p.power.shield
    if(shield) delete p.power.shield
    else p.hp--
    if(p.hp>0) {
      p.grace=shield?.65:1.6
      p.stun=.14
      p.burned=p.frozen=p.cold=p.cut=p.idle=0
      p.hidden=false
      p.windup=null
      p.vx=dx*10
      p.vz=dz*10
      return this.emit(shield?'shield':'hurt',p)
    }
    p.alive=false
    for(const q of this.players) if(q.borrowed && (q===p || q.borrowed.id===p.id)) checkLoan(this,q)
    if(killer>=0 && killer!==p.id) this.kills[killer]++
    this.emit('out',p,{dx,dz})
  }
  dash(p,dx,dz) {
    p.dashCD=p.dashDuration=p.power.haste?.59:1.02
    if(p.burned>0 && ++p.fireDashes===2) p.burned=0
    p.cold=p.cut=p.idle=0
    if(p.power.decoy && !p.usedDecoy) {
      p.usedDecoy=true
      const fake=actor({id:p.id+MAX_PLAYERS,kind:p.kind,source:p.id,fake:true,power:{haste:p.power.haste}},p.x,p.z)
      fake.side=-p.side
      this.actors.push(fake)
      this.emit('poof',p)
    }
    if(p.power.warp && teleport(this,p)) return
    p.dash=.15
    const run=p.power.phase?landingDistance(p,dx,dz,this.blocks,4.71,.1,R):3.12
    p.vx=dx*run/p.dash
    p.vz=dz*run/p.dash
    this.emit('dash',p)
  }
  move(p,input,dt) {
    const {x,z}=p
    const sign=p.reverse>0?-1:1
    const mag=Math.sqrt(input.x*input.x+input.z*input.z)
    const ux=mag?sign*input.x/mag:0,uz=mag?sign*input.z/mag:0
    const steer=p.frozen>0?null:input.steer
    p.steer=steer && sign<0?[-steer[0],-steer[1]]:steer
    p.guiding=!!(input.hold && p.frozen<=0 && (mindBlade(this,p) ||
      (input.throw && p.power.mind && !p.borrowed && hands(p) && p.reload<=0 && p.cut<=0)))
    if(p.frozen>0) {
      p.frozen-=dt+(input.dash?1.09:0)
      if(p.frozen<=0) {
        p.grace=.46
        this.emit('thaw',p)
      }
    } else if(p.stun<=0 && p.dash<=0) {
      if(p.cut<=0) {
        if(input.aim) {p.ax=input.aim[0]*sign;p.az=input.aim[1]*sign}
        else if(mag>.05) {p.ax=ux;p.az=uz}
      }
      if(input.dash && p.dashCD<=0) this.dash(p,mag?ux:p.ax,mag?uz:p.az)
      else {
        const k=1-Math.exp(-dt*(p.sliding?3.2:22))
        const pace=p.id<this.humans?1:botSpeed[this.difficulty]
        const speed=p.guiding?0:(p.power.haste?8.49:5.96)*pace*(p.cold>0?.42:1)*
          (p.boost>0?1.55:p.sliding?1.3:1)*Math.min(1,mag)
        p.vx+=(ux*speed-p.vx)*k
        p.vz+=(uz*speed-p.vz)*k
        if(input.cut && p.cutCD<=0) {
          p.cut=CUT
          p.cutCD=.434
          p.armed=hands(p)>0
          p.hitSet.clear()
          p.vx+=p.ax*6
          p.vz+=p.az*6
          this.emit(p.armed?'cut':'push',p)
        } else if(input.throw) shoot(this,p)
      }
    }
    travel(this.arena,p,dt,p.dash<=0)
    const through=p.air>0 || (p.dash>0 && p.power.phase)
    if(!through && (p.dash>0 || p.cut>0)) cutProps(this,p,reach(p))
    collide(p,R,through?null:this.blocks)
    const vent=p.air<=0 && p.frozen<=0 && pads(this,p)
    if(this.train && Math.abs(p.z)<1.34 && Math.abs(this.train.x-p.x)<2.65) this.hit(p,-1,this.train.dir,0)
    if(!p.fake && p.alive) {
      const moving=mag>.06 || (p.x-x)**2+(p.z-z)**2>(.06*dt)**2
      if(moving || p.dash>0 || p.cut>0 || p.throwing>0 || p.frozen>0 || p.burned>0 || p.stun>0 || p.guiding || p.windup) p.idle=0
      else p.idle+=dt
      p.hidden=!!p.power.hide && p.idle>.8
      const d=this.drop
      if(d && p.air<=0 && dist2(p,d)<1.06**2 && this.collect(p,d.type)) this.clearDrop()
      if(this.pearls && p.hp<HEALTH && p.air<=0) {
        const i=this.pearls.findIndex(q=>dist2(p,q)<1.18**2)
        if(i>=0) {
          this.pearls.splice(i,1)
          p.hp++
          this.emit('heal',p)
        }
      }
    }
    this.terrain(p,dt,vent)
  }
  closeCombat(p) {
    const range=p.cut>0?reach(p):p.burned>0?1.16:2*R
    for(const q of this.actors) {
      if(!q.alive || q.air>0 || q===p || q.source===p.id || p.source===q.id) continue
      const dx=q.x-p.x,dz=q.z-p.z,d2=dx*dx+dz*dz
      if(d2>=range*range) continue
      const d=Math.sqrt(d2)
      const nx=d?dx/d:p.id<q.id?1:-1,nz=d?dz/d:0
      if(d<1.16 && p.burned>0 && !q.burned && !q.onIce) this.fireContacts.push(p,q)
      if(p.cut>0 && (p.armed || q.frozen<=0) && nx*p.ax+nz*p.az>.015 && q.dash<=0 && q.grace<=0 &&
        !p.hitSet.has(q.id) && clearPath(p,q.x,q.z,this.blocks,.03)) {
        p.hitSet.add(q.id)
        if(p.armed && q.cut>0 && q.armed && nx*q.ax+nz*q.az<0 && d<reach(q)) {
          p.cut=q.cut=0
          p.vx=-nx*12; p.vz=-nz*12; q.vx=-p.vx; q.vz=-p.vz
          p.stun=q.stun=.12
          this.emit('parry',p)
        } else if(p.armed) this.hit(q,p.id,nx,nz)
        else {
          q.vx=nx*13; q.vz=nz*13
          q.stun=.145
          q.windup=null
          q.hidden=false
          this.emit('shove',q)
        }
      } else if(d<2*R && p.dash<=0 && q.dash<=0) {
        // A stunned target gives way to the fighter landing on it.
        if(q.stun>0 && p.stun<=0) continue
        const push=(2*R-d)*(q.frozen>0 || (p.stun>0 && q.stun<=0)?1:.5)
        const {x,z}=p
        p.x-=nx*push
        p.z-=nz*push
        collide(p,R,this.blocks)
        if((p.x-x)**2+(p.z-z)**2>1e-10) {
          p.idle=0
          p.hidden=false
        }
      }
    }
  }
  bot(p) {
    const level=this.difficulty
    p.think=.32-.085*level+random(this)*.076
    if(p.frozen>0) return {x:0,z:0,dash:true}
    if(p.windup) {
      const action=p.windup
      p.windup=null
      p.fire=2.4-.54*level+random(this)*.94
      return {x:0,z:0,[action]:true}
    }
    const count=hands(p)
    const danger=this.blocks.barrels.find(b=>b.fuse && dist2(p,b)<(BLAST+.5)**2)
    if(level && !p.fake && danger && danger.owner!==p.id && p.cutCD<=0 && p.stun<=0 && p.dash<=0 &&
      dist2(p,danger)<(count?2.7:1.75)**2 && clearPath(p,danger.x,danger.z,this.blocks,.02,danger)) {
      const aim=Math.atan2(danger.z-p.z,danger.x-p.x)
      p.walk=empty
      return {...empty,cut:true,aim:[Math.cos(aim),Math.sin(aim)]}
    }
    const drill=!p.borrowed && p.power.drill
    let target,best=Infinity,ties=0
    for(const q of this.actors) {
      if(!q.alive || q===p || q.hidden || p.id===q.source || p.source===q.id) continue
      const distance=dist(p,q)
      if(distance>best) continue
      const cost=distance+(drill || clearPath(p,q.x,q.z,this.blocks,.31)?0:5)
      if(cost<best) {
        best=cost
        target=q
        ties=1
      } else if(cost===best) {
        ties++
        if(random(this)<1/ties) target=q
      }
    }
    if(target && this.arena.kind==='dock' && !this.gatesUntil && p.x*target.x<0 &&
       !p.fake && count && !drill && p.fire<=0 && Math.abs(p.x)>9) {
      const bell=this.blocks.all.find(b=>b.type===BELL && b.x*p.x>0)
      if(dist2(p,bell)<9**2 && clearPath(p,bell.x,bell.z,this.blocks,.3,bell)) target=bell
    }
    const q=target||this.zone, d=dist(p,q)
    const lead=d/18*(.1+.27*level)
    const dx=q.x-p.x+(q.vx||0)*lead,dz=q.z-p.z+(q.vz||0)*lead
    if(random(this)<.085) p.side*=-1
    const face=headingTo(p,dx,dz)+(q.type===BELL?0:(.28-.087*level)*(random(this)*2-1))
    const input={aim:[Math.cos(face),Math.sin(face)]}
    let goal=q
    if(!p.fake) {
      const drop=this.drop
      if(drop && d>2.6 && !p.power[drop.type] && drop.type!=='reverse' && dist2(drop,p)<(5.5+level)**2) goal=drop
      let nearest=(5+level)**2
      for(const b of this.rings) {
        if(b.gone || b.phase!=='ground' || !canTake(p,b) || (b.id===p.id && !locked(this,b) && !count)) continue
        const d2=dist2(p,b)
        if(d2<nearest) {nearest=d2;goal=b}
      }
      if(this.pearls?.length && p.hp<HEALTH) {
        goal=this.pearls.reduce((a,b)=>dist2(p,a)<dist2(p,b)?a:b)
      }
    }
    if(p.power.hide && !p.hidden && d>5 && d<7 && random(this)<.051) p.wait=this.time+1.47
    if(p.burned>0) {
      const [x,z]=pools[p.x>0?1:0]
      goal={x,z}
      input.dash=true
    }
    const escape=dist(p,this.zone)>this.safe-2
    if(escape) goal=this.zone
    const train=this.train
    const sidestep=train && Math.abs(p.z)<2.6 && (train.warning ||
      (Math.abs(train.x)<28 && (p.x-train.x)*train.dir>0 && Math.abs(p.x-train.x)<17))
    if(sidestep) {
      goal={x:p.x,z:(p.z<0?-1:1)*3}
      if(!train.warning && !p.power.warp) input.dash=true
    }
    let angle
    for(const b of this.rings) {
      if(!flying(this,b) || b.owner===p.id || dist2(p,b)>3.5**2 || (p.x-b.x)*b.vx+(p.z-b.z)*b.vz<=0) continue
      if(random(this)<.12+level*.17) {
        const a=Math.atan2(b.z-p.z,b.x-p.x)
        if(!p.fake && count && p.cutCD<=0 && random(this)<.35+level*.19) {
          input.cut=true
          input.aim=[Math.cos(a),Math.sin(a)]
        } else {
          angle=a+p.side*Math.PI/2
          input.dash=true
        }
        break
      }
    }
    if(!p.fake && !sidestep && !input.cut && !input.dash) {
      const b=firstBlade(this,p)
      const guide=target && mindBlade(this,p)
      if(b && b.phase==='ground' && !locked(this,b) && !count) input.throw=true
      else if(p.power.warp && canTeleport(this,b) && b.age>.23 && warpHits(b,q)) input.dash=true
      else if(guide && guide.age<1.57) {
        const a=Math.atan2(q.z-guide.z,q.x-guide.x)
        input.hold=true
        input.steer=[Math.cos(a),Math.sin(a)]
      } else if(p.power.decoy && !p.usedDecoy && d<8) input.dash=true
      else if(p.power.phase && d<6 && !clearPath(p,q.x,q.z,this.blocks,.25)) input.dash=true
      else if(target && p.fire<=0 && p.stun<=0 && p.dash<=0 && p.cutCD<=0 && d<12+level &&
        (drill || clearPath(p,q.x,q.z,this.blocks,.23,null,true))) {
        if(d<2.2) p.windup='cut'
        else if(count && (!p.power.blast || p.borrowed || d>blastRadius(p)+1) &&
          !crossesGrid(this,p.x,p.z,q.x,q.z)) p.windup='throw'
        if(p.windup) {
          p.think=(p.windup==='cut'?.32:.49)-.1*level
          p.walk=empty
          return {...empty,aim:input.aim}
        }
      }
    }
    if(p.wait>this.time && !escape && !sidestep && d>3 && !p.burned) {
      p.walk=empty
      return empty
    }
    if(danger) angle=Math.atan2(p.z-danger.z,p.x-danger.x)
    else if(angle===undefined) {
      if(!p.power.phase && !clearPath(p,goal.x,goal.z,this.blocks,R)) angle=detour(p,goal,this.blocks)
      else {
        angle=Math.atan2(goal.z-p.z,goal.x-p.x)
        if(goal===q) angle+=p.side*(d<3?2.1:d<7?1.17:.38)
      }
    }
    for(const offset of [0,.63,-.63,1.25,-1.25,1.8,-1.8,Math.PI]) {
      const a=angle+offset*p.side,ux=Math.cos(a),uz=Math.sin(a)
      const x=p.x+ux*1.29,z=p.z+uz*1.29
      if(Math.abs(x)>=W-R || Math.abs(z)>=D-R) continue
      if(!(input.dash && p.power.phase) && inside(x,z,this.blocks,R)) continue
      if(this.arena.portals.some((entry,i,pair)=>entry!==p.tile &&
        (x-entry.x)**2+(z-entry.z)**2<(PORTAL_RADIUS+.3)**2 && dist2(goal,pair[1-i])>dist2(p,goal))) continue
      if(!escape && this.field.near(x,z).some(f=>Math.abs(x-f.x)<.76 && Math.abs(z-f.z)<.76)) continue
      if(!escape && this.arena.kind==='vent' && this.arena.pads.some(([u,v],i)=>
        (x-u)**2+(z-v)**2<3 && ventPhase(this.time,i)>-1)) continue
      p.walk={x:ux,z:uz}
      break
    }
    if(input.hold) p.walk={...p.walk,hold:true,steer:input.steer}
    return {...p.walk,...input}
  }
  resolveMoveEffects() {
    if(!this.moveEffects.length) return
    for(const effect of this.moveEffects) effect()
    this.moveEffects.length=0
  }
  step(dt,inputs=[]) {
    if(this.winner!==undefined) return
    this.time+=dt
    const zone=this.zone
    const shrinking=this.time>=zone.start
    if(shrinking) this.safe=zone.radius*Math.max(0,1-(this.time-zone.start)/22)
    if(this.drop && this.time>=this.drop.until) this.clearDrop()
    if(!this.drop && this.time>=this.nextDrop && this.time<zone.start && this.pool.length) this.spawn()
    for(const f of this.patches) {
      if(f.until>this.time) break
      this.removePatch(f)
    }
    this.deferDousing=true
    stepProps(this,dt)
    for(const p of this.players) if(p.borrowed) checkLoan(this,p)
    // A timer expiring on this tick can retain a tiny positive rounding error.
    const expires=dt+1e-10
    for(const p of this.actors) {
      if(!p.alive) continue
      if(p.air>0 && p.air<=expires) land(this,p)
      for(const key of timers) {
        const left=p[key]
        if(left>0) p[key]=left<=expires?0:left-dt
      }
      const input=p.id<this.humans?inputs[p.id]||empty:p.think<=0?this.bot(p):p.walk
      this.move(p,input,dt)
      if(shrinking && dist2(p,this.zone)>=this.safe**2) this.hit(p,this.zone.owner,0,1)
    }
    // All dashes and barrel hits must take effect before strikes and splashes resolve.
    this.resolveMoveEffects()
    for(const p of this.actors) if(p.alive && p.frozen<=0 && p.air<=0) this.closeCombat(p)
    if(this.rings.length) moveBlades(this,dt)
    // A splash also extinguishes fires and fuses started by later hits on this tick.
    this.deferDousing=false
    if(this.splashes.length) {
      for(const b of this.splashes) douse(this,b)
      this.splashes.length=0
    }
    // Resolve contacts once after all splashes so a new fire cannot spread again this tick.
    const contacts=this.fireContacts
    for(let i=0;i<contacts.length;i+=2) {
      const p=contacts[i],q=contacts[i+1]
      if(p.alive && p.burned>0 && q.alive && q.dousedAt!==this.time) this.ignite(q,p.burnFrom)
    }
    contacts.length=0
    let left=0, last=-1
    for(const p of this.players) {
      if(p.guiding && !mindBlade(this,p)) p.guiding=false
      if(p.alive) {left++;last=p.id}
    }
    if(left<=1) {
      this.winner=last
      if(last>=0) this.score[last]++
    }
  }
}
