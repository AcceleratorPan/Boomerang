import {headingTo,mindBlade} from './projectiles.js'
const down=new Set(), tapped=new Set(), pointers=new Map()
let mouse=null, hover=null
const previousPads=[]
export function clearTaps() {
  tapped.clear()
}
export function clearInput() {
  mouse=hover=null
  down.clear()
  pointers.clear()
  clearTaps()
}
export function controls(canvas,command,modal) {
  addEventListener('keydown',e=>{
    if(e.metaKey || e.ctrlKey || e.altKey || e.key==='Tab') return
    const activate=e.code==='Enter' || e.code==='NumpadEnter' || e.code==='Space'
    if(e.code==='Escape' || (activate && e.repeat)) e.preventDefault()
    if(e.repeat || (activate && e.target.closest('button'))) return
    if(e.code==='Space' || e.code.startsWith('Arrow')) e.preventDefault()
    if(!modal.open) {
      if(e.code==='KeyJ') mouse=hover=null
      if(e.code==='KeyK') mouse=null
    }
    down.add(e.code)
    tapped.add(e.code)
    command(e.code)
  })
  addEventListener('keyup',e=>down.delete(e.code))
  const secondaryTouch=e=>e.pointerType==='touch' && !e.isPrimary
  const pointerKey=e=>e.pointerType==='mouse'?'mouse':e.pointerId
  const point=(e,id,hold=false)=>{
    if(!hold && pointers.size && !pointers.has(id)) return
    mouse=[e.clientX,e.clientY]
    if(hold || pointers.size) pointers.set(id,mouse)
    hover=id==='mouse' && !pointers.size?mouse:null
  }
  const release=id=>{
    const aiming=pointers.get(id)===mouse
    if(pointers.delete(id) && aiming && pointers.size) mouse=pointers.values().next().value
  }
  canvas.addEventListener('pointermove',e=>{
    if(!secondaryTouch(e)) point(e,pointerKey(e))
  })
  const press=(e,id)=>{
    point(e,id,e.button===0)
    if(e.button===0 || e.button===2) tapped.add(e.button===0?'KeyJ':'KeyK')
  }
  // Mouse events report each button separately even while another button is held.
  canvas.addEventListener('mousedown',e=>{
    if(!e.sourceCapabilities?.firesTouchEvents) press(e,'mouse')
  })
  addEventListener('mouseup',e=>{
    if(e.button===0 && !e.sourceCapabilities?.firesTouchEvents) release('mouse')
  })
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType==='mouse' || secondaryTouch(e)) return
    e.preventDefault()
    press(e,e.pointerId)
  })
  addEventListener('pointerup',e=>{if(e.pointerType!=='mouse') release(e.pointerId)})
  canvas.addEventListener('pointercancel',e=>release(pointerKey(e)))
  canvas.addEventListener('contextmenu',e=>e.preventDefault())
}
const actions=[['KeyA','KeyD','KeyW','KeyS','KeyJ','KeyK','KeyL'],
               ['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Comma','Period','Slash']]
export function pollPads(command,humans,inMenu) {
  const slots=navigator.getGamepads?.()||[]
  const pads=[]
  previousPads.length=slots.length
  let menu,directions
  for(let slot=0;slot<slots.length;slot++) {
    const pad=slots[slot]
    if(pad?.mapping!=='standard') {
      previousPads[slot]=null
      continue
    }
    const {buttons}=pad, last=previousPads[slot]??=[]
    const newPress=j=>buttons[j]?.pressed && !last[j]
    // A B press that closes a menu belongs to that menu until released.
    const back=newPress(1)
    if(back) last.menuB=!!inMenu
    const hold=buttons[7]?.pressed || (buttons[1]?.pressed && !last.menuB)
    // A single controller in a two-player match belongs to player two.
    const solo=humans===2 && !pads.length && !slots.some((p,i)=>i>slot && p?.mapping==='standard')
    const player=solo?1:pads.length
    // Queue taps before menu commands so resume can consume its own button.
    if(player<humans) {
      const keys=actions[player]
      const action=(a,b)=>(buttons[a]?.pressed || buttons[b]?.pressed) && !last[a] && !last[b]
      const throwTap=hold && !last.hold, cut=action(2,5)
      if(!inMenu && (throwTap || (cut && !hold)) &&
        !player && !pointers.size && !down.has(keys[4])) mouse=hover=null
      if(throwTap) tapped.add(keys[4])
      if(cut) tapped.add(keys[5])
      if(action(0,4)) tapped.add(keys[6])
    }
    if(newPress(9)) menu=['PadStart',player]
    else if(!menu && newPress(0)) menu=['PadA',player]
    else if(!menu && back) menu=['PadB',player]
    if(newPress(14)) (directions??=[]).push(['PadLeft',player])
    if(newPress(15)) (directions??=[]).push(['PadRight',player])
    for(let j=0;j<buttons.length;j++) last[j]=buttons[j].pressed
    last.hold=hold
    last.axes=pad.axes
    pads[player]=last
  }
  if(directions) for(const direction of directions) command(...direction)
  if(menu) command(...menu)
  return pads
}
function direction(x,z) {
  const d=Math.hypot(x,z)
  return d>.07?[x/d,z/d]:null
}
function aimAt(p,x,z) {
  const angle=headingTo(p,x,z)
  return [Math.cos(angle),Math.sin(angle)]
}
function assisted(p,players,face) {
  let target,best=Infinity
  for(const q of players) {
    if(q===p || !q.alive || q.hidden || q.source===p.id) continue
    const dx=q.x-p.x,dz=q.z-p.z,d2=dx*dx+dz*dz
    if(d2>=best || (face && dx*face[0]+dz*face[1]<=.891*Math.sqrt(d2))) continue
    target=q
    best=d2
  }
  return target?aimAt(p,target.x-p.x,target.z-p.z):face
}
export function input(match,stage,pads) {
  const result=[]
  for(let i=0;i<match.humans;i++) {
    const p=match.players[i]
    if(!p.alive) continue
    const [left,right,up,bottom,attack,cut,dash]=actions[i]
    const pad=pads[i]
    const keyHold=down.has(attack)
    const hold=keyHold || (!i && pointers.size>0) || !!pad?.hold
    let x=+down.has(right)-down.has(left), z=+down.has(bottom)-down.has(up)
    let aim=null, steer=null
    const cursor=!i && (mouse || (hold && !x && !z &&
      (pointers.size?pointers.get('mouse') || pointers.values().next().value:hover)))
    let movingStick=false
    if(pad) {
      const [lx,lz,rx,rz]=pad.axes
      movingStick=lx*lx+lz*lz>.23**2
      if(rx*rx+rz*rz>.25**2) {
        aim=direction(rx,rz)
        if(hold) steer=aim
      }
      if(movingStick) {x=lx;z=lz}
    }
    if(cursor && !aim) {
      const [mx,mz]=stage.target(cursor)
      aim=aimAt(p,mx-p.x,mz-p.z)
      if(hold && !movingStick && (pointers.size || (!x && !z && (keyHold || cursor===hover)))) {
        const blade=mindBlade(match,p) || match.rings.find(b=>b.phase==='out' && b.owner===p.id && (b.id===p.id || b.borrower===p))
        if(blade) steer=direction(mx-blade.x,mz-blade.z)
      }
    }
    if(hold && !steer) steer=direction(x,z)
    if(!aim) aim=assisted(p,match.actors,hold?steer:direction(x,z))
    result[i]={x,z,aim,steer,hold,
      throw:tapped.has(attack),cut:tapped.has(cut),dash:tapped.has(dash)||(!i && tapped.has('Space'))}
  }
  clearTaps()
  return result
}
