import {Stage} from './stage.js'
import {Match,snacks,ROUNDS,HEALTH,MAX_PLAYERS} from './match.js'
import {islands} from './arena.js'
import {height as jumpHeight,gridOn} from './terrain.js'
import {powers,types} from './powers.js'
import {hands,firstBlade,mindBlade,canTeleport,canRecall,loanLeft,locked,LOCK,LOAN} from './projectiles.js'
import {controls,clearInput,clearTaps,sample,intent,TAPS,pollPads} from './input.js'
import {Rollback,STEP} from './netplay.js'
import {Pair} from './transport.js'
import {enableCues,cue} from './cues.js'

const $=id=>document.getElementById(id)
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>'
const stage=new Stage($('stage'))
const music=$('music'), modal=$('modal')
const hud=$('hud'), markers=$('markers'), how=$('how')
const config={humans:1,picks:[0,1],difficulty:0,island:-1,pool:types.slice()}
const botCounts={1:islands.map(()=>1),2:islands.map(()=>0)}
const levels=['轻松','标准','高手']
let screen='home', phase='', game, menu, muted=false, countdown=0, endTime=0
let last=0, clock=0, bank=0, banner='', roundLabel
let pair,sync,series=0,latestPads=[],drawnAt=0,earlyFrame=false,pendingDraw=0
music.volume=.31
function listen() {
  const enabled=!muted && !document.hidden
  enableCues(enabled)
  if(enabled && music.paused) music.play().catch(()=>{})
}
function tool(id,symbol,label) {
  const el=$(id)
  el.innerHTML=icon(symbol)
  el.title=label
  el.setAttribute('aria-label',label)
}
function sound() {
  muted=!muted
  tool('sound',muted?'muted':'audio',muted?'开启声音':'关闭声音')
  if(muted) music.pause()
  listen()
}
$('sound').onclick=sound
$('full').onclick=()=>{
  if(document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen()
}
document.addEventListener('fullscreenchange',()=>{
  const on=document.fullscreenElement
  if(menu==='pause') $('expand').innerHTML=icon(on?'small':'full')
  tool('full',on?'small':'full',on?'退出全屏':'全屏')
})
document.addEventListener('pointerdown',listen,{once:true})
document.addEventListener('keydown',listen,{once:true})
addEventListener('resize',()=>{
  stage.resize()
  if(screen==='play') {
    if(phase==='loading') return
    if(menu) stage.battle(game,clock,0)
    updateMarkers()
  } else {
    if(screen==='select') stage.lineup(config)
    if(menu) stage.menu(clock,screen==='select')
  }
})
function switchScreen(next) {
  if(modal.open) modal.close()
  clearInput()
  menu=null
  music.volume=.31
  screen=next
  for(const id of ['home','select','play']) $(id).hidden=id!==screen
  $('pause').hidden=screen!=='play'
  $('help').hidden=$('full').hidden=$('sound').hidden=screen==='play'
  document.body.dataset.screen=next
  document.activeElement.blur()
  listen()
}
function home() {
  pair?.close()
  pair=sync=null
  $('connection').hidden=true
  game=null
  switchScreen('home')
}
function choose(i,delta) {
  const options=config.picks
  let k=options[i]
  do k=(k+delta+snacks.length)%snacks.length
  while(config.humans===2 && options[1-i]===k)
  options[i]=k
  const item=$('selector'+i)
  item.querySelector('.choice').textContent=snacks[k].name
  item.style.setProperty('--color',snacks[k].color)
  if(delta) {
    stage.lineup(config)
    sendSettings()
  }
}
function pick(i,delta) {
  if(pair?.side===1) pair.send('pick',delta)
  else choose(i,delta)
}
function select(n) {
  config.humans=n
  if(n===2 && config.picks[1]===config.picks[0]) config.picks[1]=(config.picks[0]+1)%snacks.length
  switchScreen('select')
  if(config.island>=0) stage.scenery(config.island)
  $('selectors').innerHTML=''
  for(let i=0;i<n;i++) {
    const item=document.createElement('div')
    item.className='selector'
    item.id='selector'+i
    item.style.left=(n===1?50:i===0?30.1:69.9)+'%'
    const tag=(i+1)+'P'
    item.innerHTML='<span class="flag">'+tag+'</span><button class="prev round" aria-label="'+tag+' 上一个">'+icon('next')+
      '</button><button class="next round" aria-label="'+tag+' 下一个">'+icon('next')+
      '</button><div class="choice"></div><div class="keys">'+(i?'← → 切换角色':'A D 切换角色')+'</div>'
    $('selectors').append(item)
    if(pair && i!==pair.side) {
      for(const button of item.querySelectorAll('button')) button.hidden=true
      item.querySelector('.keys').textContent='好友选择'
    } else {
      if(pair) item.querySelector('.keys').textContent='你 · A D 切换角色'
      item.querySelector('.prev').onclick=()=>pick(i,-1)
      item.querySelector('.next').onclick=()=>pick(i,1)
    }
    choose(i,0)
  }
  const guest=pair?.side===1
  for(const button of document.querySelectorAll('.match-settings button')) button.disabled=guest
  $('launch').lastChild.textContent=guest?'等房主开始':'开始对战'
  stage.lineup(config)
  settings()
}
function computerCount(index) {
  const counts=botCounts[config.humans]
  if(index>=0) return counts[index]
  return counts.every(n=>n===counts[0])?counts[0]:null
}
function settings() {
  $('map').querySelector('b').textContent=islands[config.island]?.name||'随机'
  const ai=computerCount(config.island)
  $('bots').querySelector('b').textContent=ai===null?'按场地':ai+' 人'
  $('level').querySelector('b').textContent=levels[config.difficulty]
  const n=config.pool.length
  $('items').querySelector('b').textContent=n===types.length?'全部':n?n+' 种':'关闭'
  sendSettings()
}
$('solo').onclick=()=>select(1)
$('duo').onclick=()=>select(2)
$('map').onclick=()=>{
  const choices=islands.map(({name,tip},i)=>'<button data-island="'+i+'">'+
    '<img src="assets/arena-'+i+'.webp" alt=""><b>'+name+'</b><small>'+tip+'</small></button>').join('')
  const tip=i=>islands[i]?.tip||'从 '+islands.length+' 张地图中抽取 '+ROUNDS+' 张，每轮不重复'
  openMenu('maps','选择场地','<button class="shuffle" data-island="-1"><i>?</i>随机 '+ROUNDS+' 轮</button>'+
    '<p id="map-tip">'+tip(config.island)+'</p><div class="atlas">'+choices+'</div>')
  const hint=$('map-tip')
  for(const button of document.querySelectorAll('[data-island]')) {
    const i=Number(button.dataset.island)
    button.setAttribute('aria-pressed',i===config.island)
    button.onpointerenter=button.onfocus=()=>{hint.textContent=tip(i)}
    button.onpointerleave=()=>{hint.textContent=tip(config.island)}
    button.onclick=()=>{
      config.island=i
      settings()
      if(i>=0) stage.scenery(i)
      resume()
    }
  }
}
$('level').onclick=()=>{
  config.difficulty=(config.difficulty+1)%levels.length
  settings()
}
$('back').onclick=home
$('launch').onclick=start
$('items').onclick=()=>items(true)
$('bots').onclick=()=>{
  const {humans,island}=config, counts=botCounts[humans]
  const row=(name,index)=>{
    let choices=''
    for(let n=2-humans;n<=MAX_PLAYERS-humans;n++) {
      choices+='<button value="'+n+'" aria-label="'+name+'，电脑 '+n+' 人">'+n+' 人</button>'
    }
    return '<div class="count-row" data-map="'+index+'"><b>'+name+'</b>'+choices+'<small></small></div>'
  }
  const choices=island<0?row('统一设置',-1)+islands.map((m,i)=>row(m.name,i)).join(''):row(islands[island].name,island)
  openMenu('bots','电脑人数',
    '<p class="rule">真人 '+humans+' 人，和电脑合计最多 '+MAX_PLAYERS+' 人。</p>'+
    '<div class="counts">'+choices+'</div><button id="done" class="action primary">完成</button>')
  const rows=$('panel').querySelectorAll('.count-row')
  const refresh=el=>{
    const n=computerCount(Number(el.dataset.map))
    el.querySelector('small').textContent=n===null?'各关不同':'共 '+(n+humans)+' 人'
    for(const button of el.querySelectorAll('button')) button.setAttribute('aria-pressed',Number(button.value)===n)
  }
  rows.forEach(refresh)
  $('panel').querySelector('.counts').onclick=({target})=>{
    if(target.tagName!=='BUTTON') return
    const el=target.parentElement,i=Number(el.dataset.map),n=Number(target.value)
    if(i<0) {
      counts.fill(n)
      rows.forEach(refresh)
    } else {
      counts[i]=n
      refresh(el)
      if(island<0) refresh(rows[0])
    }
  }
  $('done').onclick=closeMenu
}

$('online').hidden=location.protocol==='file:'
$('online').onclick=()=>online()
function online(message='',code='') {
  openMenu('online','双人联机',
    '<p class="rule">创建房间邀请好友，或输入好友的房间码。</p>'+
    '<div class="stack"><button id="create" class="action primary">'+icon('net')+'创建房间</button></div>'+
    '<form id="join" class="options"><input id="room-code" aria-label="房间码" placeholder="6 位房间码" maxlength="6" autocomplete="off" spellcheck="false">'+
    '<button class="action" type="submit">加入</button></form><div id="join-error" role="status"></div>')
  $('room-code').value=code
  $('join-error').textContent=message
  $('create').onclick=()=>connect('')
  $('join').onsubmit=e=>{
    e.preventDefault()
    const id=$('room-code').value.trim().toUpperCase()
    if(!/^[A-HJ-NP-Z2-9]{6}$/.test(id)) {
      $('join-error').textContent='请输入 6 位房间码'
      return
    }
    connect(id)
  }
}
function connect(code) {
  openMenu('connecting','正在连接','<p class="rule">连接对战服务器…</p>')
  series=0
  pair=new Pair(code,{
    waiting(id) {
      openMenu('connecting','邀请好友',
        '<p class="rule">分享链接或房间码，等好友加入。</p><div id="invite"></div>'+
        '<button class="action primary" id="copy">复制邀请链接</button>')
      $('invite').textContent=id
      $('copy').onclick=async({currentTarget:button})=>{
        try {
          await navigator.clipboard.writeText(location.origin+location.pathname+'#room='+id)
          button.textContent='链接已复制'
        } catch {button.textContent='请分享上方房间码'}
      }
    },
    paired() {
      $('connection').hidden=false
      if(pair.side===0) select(2)
    },
    status(direct,ms) {
      const text=(pair.side+1)+'P · '+(direct?'直连':'中继')+(isFinite(ms)?' '+ms+' ms':'')
      if($('connection').textContent!==text) $('connection').textContent=text
    },
    control:roomCommand,
    input:receiveInput,
    ended(reason) {
      const finished=menu==='results'
      if(finished) {
        pair=sync=null
        $('connection').hidden=true
        $('again').hidden=true
        $('exit').focus()
        return
      }
      home()
      online(reason===4004?'房间不存在或已满':reason===4001?'好友已离开房间':
        reason===4008?'房间已过期':'连接已断开，请重试')
    }
  })
}
function sendSettings() {
  if(pair?.side===0) pair.send('setup',{...config,bots:botCounts[2]})
}
function validSettings({picks,island,difficulty,pool,bots}) {
  const index=(n,max)=>Number.isInteger(n) && n>=0 && n<max
  return Array.isArray(picks) && picks.length===2 && picks[0]!==picks[1] && picks.every(i=>index(i,snacks.length)) &&
    (island===-1 || index(island,islands.length)) && index(difficulty,levels.length) &&
    Array.isArray(pool) && pool.length<=types.length && new Set(pool).size===pool.length && pool.every(t=>types.includes(t)) &&
    Array.isArray(bots) && bots.length===islands.length && bots.every(n=>index(n,MAX_PLAYERS-1))
}
function roomCommand(command,value) {
  if(command==='setup' && pair.side===1 && screen!=='play') {
    if(!value || !validSettings(value)) return pair.close(1008)
    const {picks,island,difficulty,pool,bots}=value
    Object.assign(config,{picks,island,difficulty,pool})
    botCounts[2]=bots
    if(screen!=='select') select(2)
    else {
      choose(0,0)
      choose(1,0)
      stage.lineup(config)
      settings()
      if(island>=0) stage.scenery(island)
    }
  } else if(command==='pick' && !pair.side && screen==='select' && (value===1 || value===-1)) {
    choose(1,value)
  } else if(command==='start' && pair.side===1 && value===(value>>>0) &&
    (screen==='select' || (menu==='results' && pair.again===series))) begin(value)
  else if(command==='ready' && game && (value===epoch() || value===epoch()+1)) pair.ready=value
  else if(command==='pause' && screen==='play' && menu!=='results') {
    pair.paused=value===true
    if(pair.paused && !menu) waitForPeer()
    if(!pair.paused && menu==='waiting') resume()
  } else if(command==='again' && value===series && series>0) {
    pair.peerAgain=series
    if(!pair.side && menu==='results' && pair.again===series) start()
  }
}
function waitForPeer() {
  openMenu('waiting','好友已暂停','<button class="action" id="exit">返回主菜单</button>')
  $('close').hidden=true
  $('exit').onclick=home
}

function powerIcon(type) {
  const p=powers[type]
  return '<i class="token" style="--tone:'+p.color+'" title="'+p.name+'" aria-label="'+p.name+'"><svg viewBox="0 0 24 24"><path d="'+p.path+'"/></svg></i>'
}
function items(edit) {
  const cells=types.map(k=>
    '<button class="entry" value="'+k+'" aria-pressed="'+config.pool.includes(k)+'" '+(edit?'':'disabled')+'>'+
    powerIcon(k)+'<span><b>'+powers[k].name+'</b>'+powers[k].tip+'</span></button>').join('')
  const toggle=edit?'<button id="all" class="setting"></button>':''
  openMenu(edit?'items':'guide',edit?'选择场上道具':'道具图鉴',
    '<p class="rule">场上一次只出现一件道具，拾取或消失后间隔 12 秒。能力跨回合保留，最多三件，满时替换最早拾取的一件。冰火互相替换。</p>'+
    '<div class="catalog">'+cells+'</div><div class="options">'+toggle+'<button class="action primary" id="done">完成</button></div>')
  if(edit) {
    const entries=$('panel').querySelectorAll('.entry'),all=$('all')
    const refresh=()=>{all.textContent=config.pool.length===types.length?'全部关闭':'全部开启'}
    all.onclick=()=>{
      const enable=config.pool.length!==types.length
      config.pool=enable?types.slice():[]
      for(const el of entries) el.setAttribute('aria-pressed',enable)
      refresh()
    }
    for(const el of entries) el.onclick=()=>{
      const i=config.pool.indexOf(el.value)
      if(i<0) config.pool.push(el.value)
      else config.pool.splice(i,1)
      el.setAttribute('aria-pressed',i<0)
      refresh()
    }
    refresh()
  }
  $('done').onclick=closeMenu
}

function titleOf(id) {
  return id<game.humans?(id+1)+'P':snacks[game.roster[id].kind].name
}
function stars(n) {
  return '<div class="stars">'+icon('star')+'<b>'+n+'</b> 胜</div>'
}
function badge(p) {
  const s=snacks[p.kind]
  return '<div id="badge'+p.id+'" class="badge" style="--color:'+s.color+'"><span>'+
    (p.id<game.humans?'<strong>'+titleOf(p.id)+'</strong>':'')+s.name+'</span><div class="status">'+
    '<div class="hearts">'+icon('heart').repeat(HEALTH)+'</div>'+stars(game.score[p.id])+
    '</div><div class="inventory"></div></div>'
}
function scoreboard() {
  const players=game.players
  const mid=players.length===3?game.humans:players.length/2
  hud.innerHTML='<div class="side">'+players.slice(0,mid).map(badge).join('')+'</div>'+
    '<div class="round-no">第 '+game.round+' / '+ROUNDS+' 轮<small>'+game.arena.name+'</small></div>'+
    '<div class="side">'+players.slice(mid).map(badge).join('')+'</div>'
  roundLabel=hud.querySelector('.round-no small')
  markers.innerHTML=players.slice(0,game.humans).map(p=>
    '<div class="marker" style="--color:'+snacks[p.kind].color+'" id="mark'+p.id+'">'+
    titleOf(p.id)+'<i></i></div>').join('')
  for(const p of players) score(p,true)
}
function score(p,inventory=false) {
  const el=$('badge'+p.id)
  el.classList.toggle('dead',!p.alive)
  el.querySelectorAll('.hearts svg').forEach((s,i)=>s.classList.toggle('on',i<p.hp))
  if(inventory) el.querySelector('.inventory').innerHTML=Object.keys(p.power).map(powerIcon).join('')
}
function updateMarkers() {
  const height=innerHeight/(stage.ortho.top-stage.ortho.bottom)
  for(let i=0;i<game.humans;i++) {
    const p=game.players[i], el=markers.children[i]
    const hidden=!p.alive || p.hidden
    if(el.hidden!==hidden) el.hidden=hidden
    if(el.hidden) continue
    const [x,y]=stage.screen(p.x,1.05+jumpHeight(p),p.z)
    const below=y-1.037*height<innerHeight*.16
    el.classList.toggle('below',below)
    el.style.translate=x+'px '+(y+(below?1.57:-1.037)*height)+'px'
    const bar=el.firstElementChild.style
    if(p.dashCD>0) bar.transform='scaleX('+(1-p.dashCD/p.dashDuration)+')'
    else if(bar.transform) bar.transform=''
  }
}
function call(p,label,height=2.31) {
  const el=document.createElement('div')
  const [x,y]=stage.screen(p.x,height,p.z)
  el.className='call'
  el.textContent=label
  el.style.left=x+'px'
  el.style.top=y+'px'
  $('calls').append(el)
  el.onanimationend=()=>el.remove()
}
const calls={
  hurt:'-1',parry:'弹反！',clash:'拼刀！',steal:'抢到镖！',shield:'破盾！',shove:'推开！',
  thaw:'破冰！',bell:'开闸 6 秒！',heat:'镖上带火！',signal:'列车进站！'
}
function event(name,p,data) {
  cue(name,p.x)
  stage.fight.event(name,p,data)
  if(name==='shield' || name==='get') score(p,true)
  else if(name==='out' || name==='hurt' || name==='heal') score(p)
  if(name==='get') call(p,powers[data.type].name)
  else if(name==='bat' && data) call(p,'还给你！')
  else if(name==='heal') call(p,'+1 ♥',6.4)
  else if(name==='guard') call(p,'月印护身',6.4)
  else if(calls[name]) call(p,calls[name])
}
function throwHint(p,shot,blade,count) {
  if(p.borrowed) return shot+(count===2?' 双镖连投':' 投抢来的镖')+' · '+Math.ceil(loanLeft(game,p))+' 秒'
  if(count) return shot+' 投掷'
  if(blade) {
    if(game.rings.some(b=>canRecall(game,p,b))) return shot+' 召回'
    if(locked(game,blade)) return '冲过去抢镖！'
    if(blade.power.blast) return '爆破倒计时'
    return blade.phase==='fast'?'召回中':'投掷中'
  }
  const thief=game.players.find(q=>q.borrowed?.id===p.id)
  if(thief) return '镖被抢了 · '+Math.ceil(loanLeft(game,thief))+' 秒'
  return game.rings.some(b=>b.id===p.id && b.borrower)?'对手投出了你的镖':'飞镖被弹反'
}
function showControls() {
  if(game.time>=game.zone.start) {
    if(roundLabel.textContent!=='安全区收缩中') {
      roundLabel.parentElement.classList.add('danger')
      roundLabel.textContent='安全区收缩中'
    }
  } else if(game.arena.kind==='dock') {
    const text=game.gatesUntil?'开闸 '+Math.ceil(game.gatesUntil-game.time)+' 秒':game.arena.name
    if(roundLabel.textContent!==text) roundLabel.textContent=text
  } else if(game.time>0 && (game.train || game.slabs || game.arena.kind==='grid')) {
    const text=game.train?(game.train.warning?'列车进站！':game.arena.name):
      game.slabs?'石墙换向 '+Math.ceil(5-game.time%5)+' 秒':gridOn(game.time)?'电网通电中':'电网已断开'
    if(roundLabel.textContent!==text) roundLabel.textContent=text
  }
  const tips=[]
  for(let i=0;i<game.humans;i++){
    if(pair && pair.side!==i) continue
    const p=game.players[i]
    if(!p.alive) continue
    const count=hands(p),blade=firstBlade(game,p)
    const guide=mindBlade(game,p)
    const second=i && !pair, personal=game.humans===1 || pair
    const dash=second?'/':personal?'空格':'L'
    const shot=second?',':personal?'左键 / J':'J'
    const cut=second?'.':personal?'右键 / K':'K'
    const action=p.frozen>0?'连按 '+dash+' 破冰！':
      p.burned>0?'踩水、踩冰或再冲刺 '+(2-p.fireDashes)+' 次灭火！':
      p.reverse>0?'方向反转 '+Math.ceil(p.reverse)+' 秒':
      p.guiding && guide?.guided?(guide.power.blast?'圈内控镖，松开原地倒计时':'圈内控镖，松开召回'):
      p.hidden?'伪装中　移动或攻击现身':
      (game.time<5?(second?'方向键':'WASD')+' 移动　':'')+
      throwHint(p,shot,blade,count)+
      '　'+cut+(count?' 近砍 / 拍桶':' 推击 / 拍桶')+'　'+dash+
      (p.power.warp && canTeleport(game,blade)?' 瞬移':' 冲刺')+(guide || (p.power.mind && count && !p.borrowed)?'　长按投掷控镖':'')
    tips.push((i+1)+'P　'+action)
  }
  const text=!tips.length?'观战中':tips.join('　　　 ')
  if(how.textContent!==text) how.textContent=text
}
function showBanner(key,line='',small='') {
  if(banner===key) return
  banner=key
  $('banner').innerHTML=line?'<div class="big">'+line+'</div>'+(small?'<span class="keys">'+small+'</span>':''):''
}
function epoch() {
  return series*(ROUNDS+1)+game.round
}
function reset() {
  sync=null
  stage.scenery(game.map,game.nextMap)
  $('calls').replaceChildren()
  if(!stage.arenas[game.map]) {
    phase='loading'
    hud.replaceChildren()
    markers.replaceChildren()
    how.hidden=true
    showBanner('loading','场地准备中…')
    return
  }
  stage.fight.start()
  if(pair) {
    sync=new Rollback(game,pair.side,epoch(),pair.input.bind(pair))
    pair.send('ready',sync.epoch)
  }
  phase=pair?'sync':'ready'
  countdown=game.round===1?2.72:2.11
  bank=0
  drawnAt=0
  pendingDraw=0
  clearTaps()
  how.hidden=false
  if(pair) showBanner('sync','等待好友加载…')
  else showBanner('')
  scoreboard()
  updateMarkers()
  showControls()
  last=performance.now()
}
function start() {
  if(pair?.side===1) return
  const seed=pair?crypto.getRandomValues(new Uint32Array(1))[0]:undefined
  pair?.send('start',seed)
  begin(seed)
}
function begin(seed) {
  series++
  const picks=config.picks.slice(0,config.humans)
  switchScreen('play')
  game=new Match({...config,picks,bots:botCounts[config.humans],seed},event)
  reset()
}
function openMenu(name,title,body) {
  if(screen==='play' && name!=='results') clearTaps()
  else clearInput()
  menu=name
  $('close').hidden=name==='results'
  $('panel').innerHTML='<h2>'+title+'</h2>'+body
  if(!modal.open) modal.showModal()
  music.volume=.13
}
function resume() {
  if(menu==='pause' && pair) {
    pair.send('pause',false)
    if(pair.paused) return waitForPeer()
  }
  modal.close()
  document.activeElement.blur()
  menu=null
  if(screen==='play') clearTaps()
  else clearInput()
  last=performance.now()
  music.volume=.31
  listen()
}
function pause() {
  pair?.send('pause',true)
  openMenu('pause','暂停中',
    '<p class="rule">'+game.arena.name+'　'+game.arena.tip+'</p>'+
    '<div class="stack"><button id="resume" class="action primary">'+icon('play')+'继续对战</button>'+
    '<button id="rules" class="action">玩法说明</button><button class="action" id="exit">返回主菜单</button></div>'+
    '<div class="options"><button class="round" aria-label="声音" id="volume">'+icon(muted?'muted':'audio')+
    '</button><button class="round" aria-label="全屏" id="expand">'+icon(document.fullscreenElement?'small':'full')+'</button></div>')
  $('resume').onclick=resume
  $('rules').onclick=help
  $('exit').onclick=home
  $('volume').onclick=()=>{sound();$('volume').innerHTML=icon(muted?'muted':'audio')}
  $('expand').onclick=()=>{$('full').click()}
  $('resume').focus()
}
function help() {
  openMenu('help','玩法说明',
    '<p class="rule">打满 '+ROUNDS+' 轮。每轮三颗心，活到最后得一星。胜场多者获胜，同分看淘汰数，仍相同则并列。</p>'+
    '<table><thead><tr><th>操作</th><th>1P</th><th>2P</th><th>手柄</th></tr></thead>'+
    '<tbody><tr><th>移动</th><td>W A S D</td><td>方向键</td><td>左摇杆</td></tr>'+
    '<tr><th>投掷 / 召回</th><td>左键 / J</td><td>,</td><td>B</td></tr>'+
    '<tr><th>近砍 / 弹反</th><td>右键 / K</td><td>.</td><td>X</td></tr>'+
    '<tr><th>冲刺</th><td>空格 / L</td><td>/</td><td>A</td></tr></tbody></table>'+
    '<div class="tips"><p>联机双方都用 1P 键位，左下角显示你的席位和往返延迟。</p>'+
    '<p>受击掉一颗心，脚下光圈变大时短暂无敌。电脑举镖时可以侧移躲开。</p>'+
    '<p>鼠标或右摇杆瞄准。用键盘时，停下会自动瞄准最近的对手。</p>'+
    '<p>按住投掷键并改变方向能让飞镖转弯。空手时再按一次召回。</p>'+
    '<p>空中拼刀会让两支镖弹开落地。金圈亮起的 '+LOCK+' 秒内不能召回，冲过去就能抢！</p>'+
    '<p>最多手持两支镖。抢来的镖优先投出一次，投完或 '+LOAN+' 秒没用就归还原主。</p>'+
    '<p>持镖可以近砍或弹反，空手可以推开对手。</p>'+
    '<p>蓝、粉传送门双向互通。人和回旋镖都能穿过，走出光圈再进就能回来。</p>'+
    '<p>近砍或推击能拍飞红桶。你可以拍回去，但引信不会重置！</p>'+
    '<p>投镖能点燃红桶。木箱可以投镖、近砍或冲刺撞碎。</p>'+
    '<p>蓝桶炸开会把人冲走，还能灭火，浇熄红桶的引线。</p></div>'+
    '<div class="options"><button class="action" id="guide">道具图鉴</button><button class="action primary" id="got">知道了</button></div>')
  $('guide').onclick=()=>items(false)
  $('got').onclick=closeMenu
}
function results() {
  const list=game.standings(),w=list[0].id
  const title=list[1].first?'并列第一！':w===0 && game.humans===1?'你赢了！':titleOf(w)+' 获胜！'
  openMenu('results',title,
    '<div class="ranking">'+list.map(p=>'<div class="result'+(p.first?' first':'')+'" style="--color:'+snacks[p.kind].color+'"><i></i>'+
      '<b>'+(p.id<game.humans?titleOf(p.id)+'　':'')+snacks[p.kind].name+'</b>'+
      '<span>淘汰 '+p.kills+' 人</span>'+stars(p.wins)+'</div>').join('')+'</div>'+
    '<div class="options"><button id="exit" class="action">主菜单</button><button id="again" class="action primary">再来一局</button></div>')
  $('exit').onclick=home
  $('again').onclick=()=>{
    if(!pair) return start()
    pair.again=series
    pair.send('again',series)
    $('again').disabled=true
    $('again').textContent='等待好友'
    if(!pair.side && pair.peerAgain===series) start()
  }
  $('again').focus()
}
function closeMenu() {
  if(menu==='connecting') return home()
  if(menu==='waiting') return
  if(menu==='guide') return help()
  if(menu==='results') return home()
  if(menu==='help' && screen==='play') return pause()
  if(menu==='bots' || menu==='items') settings()
  resume()
}
$('help').onclick=help
$('pause').onclick=pause
$('close').onclick=closeMenu
modal.addEventListener('cancel',e=>{e.preventDefault(); closeMenu()})
function stop() {
  clearInput()
  if(screen==='play' && !menu && (!pair || document.hidden)) pause()
  if(document.hidden) {
    music.pause()
    enableCues(false)
  }
}
addEventListener('blur',stop)
document.addEventListener('visibilitychange',()=>document.hidden?stop():listen())
function command(key,pad=0) {
  const confirm=['Enter','NumpadEnter','PadStart','PadA'].includes(key)
  const back=key==='Escape' || key==='PadB'
  if(menu) {
    if(confirm && menu==='online') {
      if(key==='PadA' || key==='PadStart') $('create').click()
    } else if(confirm && menu==='results') {
      if(!$('again').hidden) $('again').click()
      else home()
    }
    else if(confirm || back) closeMenu()
    return
  }
  if(screen==='home') {
    if(confirm || key==='Digit1') select(1)
    if(key==='Digit2') select(2)
    if(key==='Digit3' && !$('online').hidden) online()
  } else if(screen==='select') {
    if(back) home()
    if(confirm) start()
    if(pair) {
      if(['KeyA','ArrowLeft','PadLeft'].includes(key)) pick(pair.side,-1)
      if(['KeyD','ArrowRight','PadRight'].includes(key)) pick(pair.side,1)
      return
    }
    if(key==='KeyA' || key==='KeyD') choose(0,key==='KeyA'?-1:1)
    if(key==='ArrowLeft' || key==='ArrowRight') choose(config.humans-1,key==='ArrowLeft'?-1:1)
    if(key==='PadLeft' || key==='PadRight') choose(Math.min(config.humans-1,pad),key==='PadLeft'?-1:1)
  } else if(key==='Escape'||key==='KeyP'||key==='PadStart') pause()
}
const readLocal=()=>sample(stage,latestPads,1)[0]
function drawInput() {
  drawnAt=-1
  if(earlyFrame) return
  earlyFrame=true
  // The input already ran its tick. Paint it now and credit elapsed time
  // to the regular step without sampling the devices or simulating twice.
  const dt=elapsed(performance.now())
  sync.bank+=dt
  drawBattle(dt)
  drawnAt=game.time
  updateMarkers()
  showControls()
}
function receiveInput(packet) {
  const active=phase==='fight' && !menu && !document.hidden
  if(sync?.receive(packet,active?readLocal:null,sinceLast(performance.now()))) drawInput()
}
controls($('stage'),command,modal,action=>{
  if(phase==='fight' && !menu && !document.hidden && sync?.press(readLocal,action)) drawInput()
})
if(!$('online').hidden && /^#room=[A-HJ-NP-Z2-9]{6}$/i.test(location.hash)) {
  const code=location.hash.slice(6).toUpperCase()
  history.replaceState(null,'',location.pathname+location.search)
  connect(code)
}

function localStep(dt,pads) {
  bank+=dt
  if(bank<STEP) return
  const raw=sample(stage,pads,game.humans)
  const inputs=[]
  while(bank>=STEP && game.winner===undefined) {
    for(let i=0;i<raw.length;i++) {
      inputs[i]=intent(game,i,raw[i])
      raw[i].flags&=~TAPS
    }
    game.step(STEP,inputs)
    bank-=STEP
  }
  return game.winner!==undefined
}

function play(dt,pads) {
  if(phase==='loading') {
    if(stage.arenas[game.map]) reset()
    return
  }
  let sim=dt
  if(phase==='sync' && pair.ready===sync.epoch) phase='ready'
  if(phase==='ready') {
    countdown-=dt
    if(countdown<=0) {
      phase='fight'
      clearTaps()
      showBanner('go','开战！')
    } else {
      const count=Math.ceil(countdown)
      showBanner('count'+count,String(count),game.arena.tip)
    }
  } else if (phase==='fight') {
    const ended=sync?sync.step(dt,readLocal):localStep(dt,pads)
    const stepped=drawnAt!==game.time || ended
    drawnAt=game.time
    if(stepped) updateMarkers()
    if(sync?.blocked && !ended) showBanner('stall','等待网络…')
    else if(game.time>.56 || banner==='stall') showBanner('')
    if(ended) {
      sync=null
      phase='finish'
      endTime=0
      how.hidden=true
      if(game.winner>=0) $('badge'+game.winner).querySelector('.stars b').textContent=game.score[game.winner]
      showBanner('')
    } else if(stepped) showControls()
    else if(earlyFrame) {
      pendingDraw=sim
      return
    }
  } else if(phase==='finish') {
    const winner=game.winner,final=game.round===ROUNDS
    endTime+=dt
    if(endTime<.55) sim*=.257
    else {
      showBanner('win',winner<0?'平局！':titleOf(winner)+' 拿下一星！',
        final?'比赛结束':'第 '+game.round+' / '+ROUNDS+' 轮结束')
    }
    if(endTime>2.39) {
      if(final) results()
      else {
        game.reset()
        reset()
        if(phase==='loading') return
      }
    }
  }
  drawBattle(sim)
}
function drawBattle(sim) {
  sim+=pendingDraw
  pendingDraw=0
  clock+=sim
  stage.battle(game,clock,sim)
}
function sinceLast(now) {
  return Math.max(0,Math.min((now-last)/1000,.084))
}
function elapsed(now) {
  const dt=sinceLast(now)
  last=Math.max(now,last)
  return dt
}
function frame(now) {
  const dt=elapsed(now)
  const pads=!document.hidden && pollPads(command,pair?1:config.humans,menu)
  if(pads && !menu) {
    latestPads=pads
    if(screen==='play') play(dt,pads)
    else {
      clock+=dt
      stage.menu(clock,screen==='select')
    }
  }
  earlyFrame=false
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
