import {W} from './arena.js'
import {seed,tau} from './clay.js'

// Short, non-looping impact sounds. Generate the samples once, outside the fight.
const sin=cycles=>Math.sin(tau*cycles)
const sounds={
  wood:[.21,(t,n,low)=>.66*n+.46*sin(167*t)+.27*sin(427*t)],
  blast:[.58,(t,n,low)=>2.3*low+.77*sin(109*t-85*t*t)+.22*n],
  fuse:[.32,(t,n)=>n*(.28+.22*sin(33*t))],
  splash:[.41,(t,n,low)=>.47*n+.49*low+.52*sin(162*t+1740*t*t)*sin(11*t)],
  bell:[.72,t=>.65*sin(832*t)+.35*sin(2152*t)+.15*sin(3505*t)],
  portal:[.36,t=>.63*sin(845*t-1860*t*t+2785*t*t*t)*sin(8*t)],
  jump:[.28,t=>.56*sin(183*t+1430*t*t+sin(19*t)*.38)],
  land:[.16,(t,n,low)=>.4*low+.7*sin(137*t-323*t*t)],
  throw:[.24,(t,n,low)=>low*(1+.7*sin(31*t))+.13*n],
  cut:[.137,(t,n,low)=>.37*n+.61*low+.17*sin(680*t-1920*t*t)],
  parry:[.31,t=>.42*sin(1651*t)+.29*sin(2810*t)+.22*sin(909*t)]
}
const same={close:'wood',surf:'throw',slide:'throw',warp:'portal',shield:'parry',bat:'parry',clash:'parry',steal:'bell',hurt:'land',boom:'blast',
  guard:'parry',signal:'bell',heal:'bell',bumper:'jump',stone:'land'}
const clips={}
let context,volume
export function enableCues(enabled) {
  if(!enabled) {
    if(volume) volume.gain.value=0
    return
  }
  if(!context) {
    context=new AudioContext()
    volume=context.createGain()
    volume.connect(context.destination)
    const random=seed(78),rate=22050
    for(const [name,[duration,sample]] of Object.entries(sounds)) {
      const buffer=context.createBuffer(1,Math.ceil(duration*rate),rate)
      const data=buffer.getChannelData(0)
      let low=0
      for(let i=0;i<data.length;i++) {
        const noise=random()*2-1
        low+=(noise-low)*.16
        const envelope=Math.min(1,i/32)*(1-i/data.length)**2
        data[i]=sample(i/rate,noise,low)*envelope
      }
      clips[name]={buffer,until:0}
    }
  }
  volume.gain.value=.165
  if(context.state==='suspended') context.resume()
}
export function cue(name,x) {
  const clip=clips[same[name]||name]
  if(!clip || !volume.gain.value || context.currentTime<clip.until) return
  // A volley can emit the same sound several times per tick.
  clip.until=context.currentTime+.063
  const source=context.createBufferSource()
  source.buffer=clip.buffer
  const side=context.createStereoPanner()
  side.pan.value=x/W*.76
  source.connect(side).connect(volume)
  source.start()
}
