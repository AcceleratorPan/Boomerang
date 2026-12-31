import {islands,pools,W,D,GATE,SLAB,PORTAL_RADIUS,BELT,BEAM,GRAVITY} from './arena.js'
import {pi,tau,seed} from './clay.js'

export function floorImage(index) {
  const random=seed(312),w=2000,h=1200
  const canvas=new OffscreenCanvas(w,h)
  const c=canvas.getContext('2d')
  // ImageBitmap uploads skip WebGL's vertical flip.
  c.translate(0,h)
  c.scale(1,-1)
  c.beginPath()
  c.roundRect(0,0,w,h,53)
  c.clip()
  const tones=[['#91d746','#68ca49'],['#ffcb96','#fa9b7b'],['#fdbb64','#e99b52'],
    ['#473995','#302766'],['#bbf9eb','#75d5df'],['#914449','#602e3a'],['#34c9a9','#0c998f'],
    ['#ffe593','#ffa34c'],['#a1eddf','#6abbde'],['#504baf','#214095'],
    ['#4d9888','#216066'],['#f2b282','#bd684a'],['#60e5e4','#299acf'],
    ['#273962','#152345'],['#ffe0a1','#ec9b60'],['#49408b','#201c50']][index]
  const sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,tones[0]);sky.addColorStop(1,tones[1])
  c.fillStyle=sky
  c.fillRect(0,0,w,h)
  if(index===2) {
    for(let y=0;y<h;y+=86) {
      for(let x=-random()*420;x<w;x+=480){
        c.fillStyle='#99552e'
        c.fillRect(x,y,480,86)
        c.fillStyle=['#eea05b','#f1a758','#ffb767','#fdb460','#ffc577'][Math.floor(random()*5)]
        c.beginPath();c.roundRect(x+2,y+2,476,82,6);c.fill()
        for(const a of [13,467]) {
          c.fillStyle='#af6c49'
          c.beginPath();c.arc(x+a,y+43,4,0,tau);c.fill()
        }
        for(let k=0;k<2;k++) {
          c.fillStyle='#c3582327'
          c.beginPath();c.ellipse(x+140+random()*200,y+17+random()*55,60+random()*70,1.95,0,0,tau);c.fill()
        }
      }
    }
  } else if(index<2) {
    for(let i=0;i<540;i++) {
      const x=random()*w,y=random()*h,r=4+random()*8
      c.fillStyle=i%2?'#ffffb34d':index?'#db645324':'#36863633'
      c.beginPath()
      c.ellipse(x,y,r,r*.6,0,0,tau)
      c.fill()
      if(i%4===0) {
        c.beginPath()
        c.ellipse(x+17,y-5,r*.6,r*.4,0,0,tau)
        c.fill()
      }
    }
    for(let i=0;i<100;i++){
      c.fillStyle=i%3?'#ffffff12':'#ad732409'
      c.beginPath()
      c.ellipse(random()*w,random()*h,26+random()*68,23+random()*42,0,0,tau)
      c.fill()
    }
  }
  c.save()
  c.scale(w/(2*W),h/(2*D))
  c.translate(W,D)
  landscape(c,index,random)
  c.restore()
  c.strokeStyle=['#fffbc397','#fff6c6ab','#fff3c796','#eab5ff77','#ffffffbb','#ffb353ac','#fffaccba',
    '#fff8bec4','#fffdfbaf','#ff8edbcc','#f7e494ae','#ffdf9fbb','#cdffffa0','#5ef6f8a9','#a558266d','#c3b3ff97'][index]
  c.lineWidth=6
  c.beginPath();c.roundRect(41,41,w-82,h-82,69);c.stroke()
  c.lineWidth=3
  c.strokeStyle='#fffeaf7a'
  c.beginPath();c.roundRect(59,59,w-118,h-118,52);c.stroke()
  for(const [x,z] of pools) {
    c.save()
    c.translate(w*(.5+x/(2*W)),h*(.5+z/(2*D)))
    c.scale(w*1.55/(2*W),h*1.06/(2*D))
    c.beginPath();c.ellipse(0,0,1,1,0,0,tau)
    c.fillStyle='#22c6e0';c.fill()
    c.lineWidth=.085;c.strokeStyle='#fff9ca';c.stroke()
    c.lineCap='round';c.strokeStyle='#a1ffff';c.lineWidth=.06
    for(const y of [-.18,.125]) {
      c.beginPath()
      c.moveTo(-.5,y)
      for(let j=0;j<4;j++) c.quadraticCurveTo(-.375+j*.25,y+(j%2?-.14:.14),-.25+j*.25,y)
      c.stroke()
    }
    c.beginPath();c.ellipse(0,0,.86,.82,0,3.52,5.83);c.stroke()
    c.restore()
  }
  c.save()
  c.translate(w/2,h/2)
  c.scale(.65,.65)
  if(index>=7) c.globalAlpha=index===11?0:.58
  c.lineWidth=8
  c.strokeStyle=c.fillStyle=index===4?'#3270a352':'#fffccc69'
  c.beginPath();c.arc(0,0,219,0,tau);c.stroke()
  c.lineWidth=3
  c.beginPath();c.arc(0,0,196,0,tau);c.stroke()
  for(let i=0;i<2;i++) {
    c.beginPath()
    c.moveTo(-115,-64)
    c.quadraticCurveTo(0,-183,115,-64)
    c.bezierCurveTo(144,-32,121,-9,91,-22)
    c.quadraticCurveTo(0,-96,-91,-22)
    c.bezierCurveTo(-121,-9,-144,-32,-115,-64)
    c.fill()
    c.rotate(pi)
  }
  c.beginPath()
  for(let i=0;i<10;i++) {
    const a=i*pi/5, r=i%2?25:48
    c.lineTo(Math.sin(a)*r,-Math.cos(a)*r)
  }
  c.closePath();c.fill()
  for(const s of [-1,1]) {
    for(const a of [-.33,0,.33]) {
      c.beginPath();c.arc(173*s*Math.cos(a),173*Math.sin(a),6,0,tau);c.fill()
    }
  }
  c.restore()
  c.translate(w/2,h/2)
  c.scale(w/(2*W),h/(2*D))
  const {kind,pads,portals,blocks}=islands[index]
  for(const [i,[x,z,angle=0]] of pads.entries()) {
    c.save()
    c.translate(x,z)
    c.rotate(angle)
    pad(c,kind,i)
    c.restore()
  }
  for(const [x,z,bw,bd,type] of blocks) if(type===SLAB) {
    c.save()
    c.translate(x,z)
    if(bd>bw) c.rotate(pi/2)
    rect(c,'#9c542d',0,0,6.65,1.54,.25)
    rect(c,'#553744',0,0,6.39,1.27,.23)
    for(const s of [-1,1]) {
      c.scale(-1,1)
      line(c,'#ffc743',.13,'M1.5 -.35L1.9 0L1.5 .35M2.3 -.35L2.7 0L2.3 .35')
    }
    gleam(c,0,0,.39,'#ffe19d')
    c.restore()
  }
  for(const {x,z} of portals) {
    c.save()
    c.translate(x,z)
    c.scale(PORTAL_RADIUS,PORTAL_RADIUS)
    portalFrame(c,x<0)
    c.restore()
  }
  for(const [x,z,,bd,type] of blocks) if(type===GATE) {
    c.save()
    c.translate(x,z)
    c.lineCap=c.lineJoin='round'
    for(let j=-1;j<=1;j++) {
      c.save()
      c.translate(0,j*bd*.29)
      const arrows='M-.09 -.29L-.41 0L-.09 .29M.09 -.29L.41 0L.09 .29'
      line(c,'#008987',.28,arrows)
      line(c,'#bdfff3',.11,arrows)
      c.restore()
    }
    c.restore()
  }
  return canvas.transferToImageBitmap()
}
function oval(c,fill,x,z,w,d=w) {
  c.beginPath()
  c.ellipse(x,z,w,d,0,0,tau)
  c.fillStyle=fill
  c.fill()
}
function rect(c,fill,x,z,w,h,r=0) {
  c.fillStyle=fill
  c.beginPath();c.roundRect(x-w/2,z-h/2,w,h,r);c.fill()
}
function polygon(c,fill,x,z,r,n,angle=0) {
  c.beginPath()
  for(let j=0;j<n;j++) {
    const a=angle+j*tau/n
    c.lineTo(x+Math.cos(a)*r,z+Math.sin(a)*r)
  }
  c.closePath();c.fillStyle=fill;c.fill()
}
function line(c,color,width,path) {
  c.strokeStyle=color
  c.lineWidth=width
  c.stroke(new Path2D(path))
}
function gleam(c,x,z,r,fill) {
  c.beginPath()
  for(let k=0;k<8;k++) {
    const a=k*pi/4, l=r*(k%2?.27:1)
    c.lineTo(x+Math.cos(a)*l,z+Math.sin(a)*l*1.28)
  }
  c.fillStyle=fill
  c.fill()
}
function portalFrame(c,blue) {
  const ink='#281641',lit=blue?'#57ffff':'#ff91eb',rim=blue?'#0086eb':'#e52588'
  const glow=c.createRadialGradient(0,0,1.24,0,0,1.96)
  glow.addColorStop(0,lit);glow.addColorStop(1,lit+'00')
  oval(c,glow,0,0,1.96)
  oval(c,'#29134e56',.07,.18,1.36)
  oval(c,ink,0,.074,1.35)
  oval(c,ink,0,0,1.36)
  oval(c,rim,0,0,1.28)
  oval(c,lit,0,-.057,1.232)
  oval(c,'#fffdeb',0,-.018,1.151)
  oval(c,ink,0,0,1.049)
  c.lineCap=c.lineJoin='round'
  for(let j=0;j<4;j++) {
    const arrow='M-.21 -1.35L0 -1.18L.21 -1.35'
    line(c,ink,.26,arrow)
    line(c,'#ffcd22',.128,arrow)
    c.rotate(pi/2)
  }
}
function landscape(c,index,random) {
  c.lineCap='round'
  if(index>=7) return court(c,islands[index].kind,random)
  if(index<2) {
    const track=index?'M-26 -9 Q-16 3 -9 4 T9 -4 Q16 -3 26 9':'M-26 7 C-6 15 6 -15 26 -7'
    line(c,index?'#ffe7bc52':'#def67842',5.8,track)
    line(c,'#fff7ba33',4.8,track)
    if(index) {
      for(let i=0;i<162;i++) {
        const x=(random()-.5)*W*2,z=(random()-.5)*D*2
        c.save();c.translate(x,z);c.rotate(random()*tau)
        for(let j=0;j<(i%5?1:5);j++) {
          oval(c,i%2?'#fff3f5ac':'#fd608658',0,.151,.109,.186)
          c.rotate(tau/5)
        }
        if(i%5===0) oval(c,'#ffb125',0,0,.083)
        c.restore()
      }
    }
  } else if(index===2) {
    for(const s of [-1,1]) {
      c.save()
      c.translate(17.9*s,7.9*s)
      c.rotate(.42*s);c.lineJoin='round'
      const anchor='M0 -1.35V1.61 M-.82 -.74 H.82 M-1.67 .65 Q0 2.54 1.67 .65 M-1.64 1.23L-1.67 .65L-1.13 .71 M1.64 1.23L1.67 .65L1.13 .71'
      line(c,'#fff4c462',.225,anchor)
      c.beginPath();c.arc(0,-1.69,.36,0,tau);c.stroke()
      c.restore()
    }
  } else if(index===3) {
    for(let j=0;j<14;j++) for(let i=-1;i<23;i++) {
      c.fillStyle=random()>.51?'#c696ff12':'#20175924'
      c.beginPath();c.roundRect(i*2.2-W+j%2*1.1,j*2.12-D,2.15,2.07,.15);c.fill()
    }
    for(const s of [-1,1]) {
      line(c,'#9dc9ff40',.064,'M'+22*s+' 0 Q'+10*s+' -9 0 -9 Q'+(-11*s)+' -9 '+(-20*s)+' 11')
      for(let j=-3;j<=3;j++) {
        const x=j*6.1,z=(D-.55)*s
        const glow=c.createRadialGradient(x,z,0,x,z,4)
        glow.addColorStop(0,j%2?'#ff709b77':'#ffa55f7a')
        glow.addColorStop(1,'#de358300')
        oval(c,glow,x,z,4)
      }
    }
    for(let k=0;k<195;k++) gleam(c,(random()-.5)*2*W,(random()-.5)*2*D,random()*.13+.04,k%5?'#eedaff80':'#ffdc73')
  } else if(index===4) {
    for(let k=0;k<94;k++) {
      c.save()
      c.translate((random()-.5)*2*W,(random()-.5)*2*D)
      c.rotate(random()*tau)
      c.fillStyle=k%3?'#ffffff27':'#4e94cc18'
      c.fill(new Path2D('M0 0 L.95 1.44 L4.25 2.57Z'))
      line(c,'#fff8fd5c',.043,'M0 0 L.95 1.44 L4.25 2.57')
      if(k%8===0) {
        for(let j=0;j<6;j++) {
          line(c,'#ffffff8c',.075,'M0 0V.72 M-.167 .44L0 .6L.167 .44')
          c.rotate(pi/3)
        }
      }
      c.restore()
    }
  } else if(index===6) {
    for(let x=-W;x<W;x+=6) {
      c.fillStyle='#005e7a16'
      c.fillRect(x,-D,3,2*D)
    }
    const chalk='#fffec88c'
    line(c,chalk,.13,'M0 -13.5V-3.43 M0 3.43V13.5')
    for(const color of ['#2181dfb0','#ff5656c2']) {
      c.fillStyle=color
      c.beginPath();c.arc(-W,-D,6,0,pi/2);c.lineTo(-W,-D);c.fill()
      c.strokeStyle=chalk;c.lineWidth=.15
      c.beginPath();c.arc(-W,-D,6,0,pi/2);c.stroke()
      c.beginPath();c.arc(-W,0,7.8,-1.44,1.44);c.stroke()
      c.rotate(pi)
    }
    for(let i=0;i<126;i++) {
      const x=(random()-.5)*2*W,z=(random()-.5)*2*D
      if(Math.abs(x)<18 && Math.abs(z)<10) continue
      c.save()
      c.translate(x,z);c.rotate(random()*pi)
      c.fillStyle=['#fff179c2','#ff627ac4','#fff5d6bd'][i%3]
      c.fillRect(0,0,.13,.33)
      c.restore()
    }
  } else {
    for(let j=-6;j<=6;j++) for(let i=-8;i<=8;i++) {
      c.beginPath()
      for(let k=0;k<6;k++) {
        const a=(k+.5)*pi/3
        c.lineTo((i+j%2*.5)*3.1177+1.757*Math.cos(a),j*2.7+1.757*Math.sin(a))
      }
      c.closePath()
      c.fillStyle=['#ffc06722','#ff805024','#ffbd772a'][Math.floor(random()*3)]
      c.fill()
      c.lineWidth=.034;c.strokeStyle='#ffb2522e';c.stroke()
    }
    for(let s=0;s<2;s++) {
      c.save();c.rotate(pi*s)
      for(const x of [-17,2,18]) {
        c.save();c.translate(x,-D)
        const crack='M0 0L-.63 1.54L.7 2.8L-.37 4.7 M.7 2.8L1.7 2.48L2.76 3.31'
        line(c,'#ff570a3b',.68,crack)
        line(c,'#ff7827',.142,crack)
        line(c,'#ffda53',.048,crack)
        c.restore()
      }
      c.restore()
    }
  }
}

function court(c,kind,random) {
  c.lineCap=c.lineJoin='round'
  if(kind==='honey') {
    for(let j=-6;j<=6;j++) for(let i=-8;i<=8;i++) {
      const x=i*3.24,z=(j+i%2*.5)*3.74
      polygon(c,'#aa56111d',x,z,2.115,6)
      polygon(c,random()>.5?'#fff7ae68':'#fff1aa42',x,z-.084,2.011,6)
    }
    c.setLineDash([.14,.3])
    for(let j=0;j<2;j++) {
      line(c,'#a9512d7d',.082,'M-24 3C-19 3-15 1-15 6C-15 9-19 7-16 5Q-11 2-6 15')
      c.rotate(pi)
    }
  } else if(kind==='wind') {
    for(let i=0;i<32;i++) {
      const x=(random()-.5)*2*W,z=(random()-.5)*2*D,r=.7+random()*1.7
      c.beginPath()
      for(let k=-1;k<=1;k++) {
        c.moveTo(x+k*r,z)
        c.ellipse(x+k*r,z+Math.abs(k)*r*.27,r,.86*r-Math.abs(k)*.27*r,0,0,tau)
      }
      c.fillStyle='#f3ffff36';c.fill()
    }
    for(let i=0;i<2;i++) {
      line(c,'#ffffff83',.102,'M-24-7H-10a1.6 1.6 0 1 0-1.6-1.6M-22-6.3H-13M-4-11.6H7a1 1 0 1 1-1 1M10-11.6H17')
      c.rotate(pi)
    }
  } else if(kind==='pinball') {
    for(let i=0;i<2;i++) {
      for(const [j,color] of ['#fc62a6','#ffbd4b','#51efd9'].entries()) {
        line(c,color,.26,'M-24 1V-6Q-24-14-16-14H-12L-9-11H9L12-14H19')
        c.translate(.46,.46)
      }
      c.translate(-1.38,-1.38)
      for(let j=-7;j<=7;j++) oval(c,'#fff0a8',1.2*j,-11.63,.133)
      c.rotate(pi)
    }
    for(let j=-8;j<=8;j++) for(let i=-13;i<=13;i++) oval(c,'#fff4fd2b',i*1.95+j%2,j*1.95,.109)
  } else if(kind==='moon' || kind==='grid') {
    const garden=kind==='moon'
    for(let j=-6;j<=6;j++) for(let i=-9;i<=9;i++) {
      const x=i*3+j%2*(garden?1.5:0),z=j*2.75
      rect(c,garden?'#103e4630':'#40bdf72d',x,z,3,2.75)
      rect(c,garden?(random()>.5?'#98f4bf2a':'#85d6c32e'):'#101535b3',x,z,2.934,2.682,garden?.1:.22)
    }
    for(let i=0;i<2;i++) {
      if(garden) {
        for(let j=-3;j<=3;j++) {
          const light=c.createRadialGradient(j*6.83,-D,0,j*6.83,-D,3.64)
          light.addColorStop(0,'#ffdd6a97');light.addColorStop(1,'#ffda4900')
          oval(c,light,j*6.83,-D,3.64)
        }
        for(let j=0;j<6;j++) {
          c.strokeStyle='#c6fba54a';c.lineWidth=.06
          c.beginPath();c.ellipse(-18,6,1+j*.87,.7+j*.58,0,0,tau);c.stroke()
        }
        c.save()
        c.translate(-18,6);c.rotate(.53)
        c.globalAlpha=.58
        for(const color of ['#ff9632','#ffeec3']) {
          oval(c,color,-.56,-1.04,.93,.287)
          polygon(c,color,.46,-1.04,.323,3,pi)
          oval(c,'#e54b38',-.86,-1.04,.264,.281)
          oval(c,'#132e46',-1.23,-1.165,.064)
          c.rotate(pi)
        }
        c.restore()
        for(let j=0;j<78;j++) {
          c.save();c.translate(-random()*W,(random()-.5)*2*D);c.rotate(random()*tau)
          oval(c,j%3?'#f9d99f73':'#ffc3d7aa',0,0,.22,.079);c.restore()
        }
      } else {
        line(c,'#48efd789',.117,'M-24-8H-13L-10-11H5L7-9H11M-24-7H-12L-9-10H-6M-24 7H-18L-15 4H-10L-8 2V-4')
        for(const [x,z] of [[11,-9],[-6,-10],[-8,-4],[-18,7],[-13,-8]]) {
          oval(c,'#40ebd2b0',x,z,.27);oval(c,'#153869',x,z,.14)
        }
      }
      c.rotate(pi)
    }
  } else if(kind==='train') {
    for(let j=-5;j<=5;j++) for(let i=-3;i<=3;i++) {
      const x=i*9+j%2*4.5
      rect(c,'#72383438',x,j*3,8.94,2.94,.16)
      rect(c,'#ffe5ae4d',x,j*3-.076,8.8,2.76,.16)
      for(const s of [-1,1]) oval(c,'#7c40354d',x+s*4.13,j*3,.111)
    }
    rect(c,'#654050',0,0,48,2.82)
    for(let x=-24;x<=24;x++) {
      rect(c,'#a75c36',x,0,.62,2.59,.08)
      for(const s of [-1,1]) {
        oval(c,'#ffc488',x,1.08*s,.078)
        rect(c,'#ffed83',x,s*1.66,.64,.27)
      }
    }
    for(const z of [-.77,.77]) {
      rect(c,'#422537',0,z,48,.39)
      rect(c,'#b4abcd',0,z-.045,48,.243)
      rect(c,'#fff9e5',0,z-.124,48,.089)
    }
  } else if(kind==='pearl' || kind==='ruins') {
    const reef=kind==='pearl'
    for(let j=-5;j<=5;j++) {
      c.save();c.translate((j%2)*4,j*3.36)
      const path='M-30 0q4-3 10 0'+ 't10 0'.repeat(5)
      line(c,reef?'#007bd828':'#cf612725',1.32,path)
      c.translate(0,-.72)
      line(c,reef?'#defffb68':'#fff0b478',.099,path)
      c.restore()
    }
    for(let j=0;j<86;j++) {
      const x=(random()-.5)*2*W,z=(random()-.5)*2*D
      if(reef) {
        const r=.07+random()*.28
        oval(c,'#ffffff21',x,z,r)
        c.strokeStyle='#caffff76';c.lineWidth=.045;c.stroke()
        oval(c,'#ffffff8f',x-r*.33,z-r*.46,r*.21)
      } else {
        oval(c,'#c160264a',x,z,.17,.094)
        oval(c,'#b560263d',x+.34,z-.15,.08,.067)
      }
    }
    if(!reef) for(let j=0;j<4;j++) {
      line(c,'#8c482b68',.13,'M-4 0L0-4L4 0M-4 0L-5 0L0-5L5 0')
      polygon(c,'#ba581f87',0,-5.52,.43,3,-pi/2)
      c.rotate(pi/2)
    }
  } else if(kind==='orbit') {
    for(let j=0;j<5;j++) {
      c.beginPath();c.ellipse(0,0,12+j*4,7+j*2,-.48,0,tau)
      c.strokeStyle='#cfb5ff38';c.lineWidth=.06;c.stroke()
    }
    for(let i=0;i<490;i++) {
      const x=(random()-.5)*2*W,z=(random()-.5)*2*D
      if(i%10) oval(c,'#c4eaff95',x,z,.024+random()*.06)
      else gleam(c,x,z,.09+random()*.19,i%3?'#ffdc90':'#bcecff')
    }
  }
}

function pad(c,kind,i) {
  c.lineCap=c.lineJoin='round'
  if(kind==='honey') {
    c.scale(1,.646)
    for(const [r,color] of [[3.45,'#c07133'],[3.35,'#fff6b1'],[3.25,'#ffb111'],[2.95,'#ea700c']]) oval(c,color,0,0,r)
    oval(c,'#ff9613',0,-.18,2.84,2.5)
    line(c,'#ffdc49',.18,'M-2.15 .14C-2.5-2.36 2.4-2.52 2.1-.08S-.94 1.8-.88 .23Q-.79-.42 0-.08')
    line(c,'#fff8b6',.169,'M-2.49-1.17Q-2.28-1.86-1.34-2.33M1.27 2.24Q2.15 1.96 2.44 1.32')
    for(const [x,z,r] of [[-.44,1.72,.28],[.56,-.49,.37],[1.33,-.71,.14],[-1.6,-.48,.17]]) {
      oval(c,'#ffbd14',x,z,r);oval(c,'#fff9aa',x-.23*r,z-.34*r,r*.41,r*.25)
    }
  } else if(kind==='wind') {
    rect(c,'#196dae93',0,0,2*BELT,2.92,1.45)
    rect(c,'#7fefffad',0,0,2*BELT-.25,2.67,1.35)
    for(const z of [-1.13,1.13]) {
      for(let j=-10;j<11;j+=4) rect(c,'#e3ffff',j+.2,z,2.84,.09,.04)
    }
    for(let j=-10;j<=10;j+=4) {
      for(let k=0;k<2;k++) {
        c.save();c.translate(j-.39+.72*k,0)
        line(c,'#137bbb',.43,'M-.34-.61L.29 0L-.34 .61')
        line(c,'#fffbbf',.26,'M-.34-.61L.29 0L-.34 .61')
        c.restore()
      }
    }
  } else if(kind==='pinball') {
    const color=['#ff4c96','#ff4c96','#ffb216','#ffb216','#21e5ee','#21e5ee'][i]
    for(const [r,col] of [[1.73,'#211653'],[1.61,'#fffdeb'],[1.51,color],[1.23,'#472167'],[1.06,color]]) oval(c,col,0,0,r)
    for(let j=0;j<12;j++){oval(c,'#fffbc1',0,1.37,.074);c.rotate(pi/6)}
    oval(c,'#ffffff60',-.09,-.2,.91,.73)
    c.beginPath()
    for(let j=0;j<10;j++){const a=j*pi/5,r=j%2?.385:.764;c.lineTo(r*Math.sin(a),-r*Math.cos(a))}
    c.closePath();c.fillStyle='#fffce5';c.fill()
  } else if(kind==='moon') {
    for(const [r,col] of [[1.54,'#163d46'],[1.43,'#ffdf72'],[1.33,'#be7533'],[1.24,'#294563']]) oval(c,col,0,0,r)
    oval(c,'#fff0a5',0,0,.938)
    oval(c,'#294563',.32,-.277,.799)
    gleam(c,.36,-.3,.315,'#fff7b6')
    gleam(c,.82,.23,.125,'#fff')
  } else if(kind==='pearl') {
    oval(c,'#01699092',0,.31,2.05,1.64)
    for(let k=-3;k<=3;k++) {
      c.save();c.translate(0,1);c.rotate(k*.371)
      oval(c,'#a33c87',0,-1.4,.657,1.45)
      oval(c,k%2?'#ff91a9':'#ffc0c9',0,-1.41,.558,1.329)
      oval(c,'#fff7dd91',-.1,-2.27,.219,.334)
      c.restore()
    }
    oval(c,'#fff7e6',0,.01,1.23,1.09)
    oval(c,'#ec7da5',0,.01,1.08,.92)
    oval(c,'#ffdf78',0,1.1,.595,.261)
  } else if(kind==='grid') {
    rect(c,'#122140',0,0,.83,2*BEAM)
    for(const s of [-1,1]) {
      rect(c,'#6590b6',s*.33,0,.069,2*BEAM)
      for(let j=-4;j<=4;j++) rect(c,'#46ffcc',s*.234,j,.07,.35)
    }
  } else if(kind==='orbit') {
    const glow=c.createRadialGradient(0,0,0,0,0,GRAVITY)
    glow.addColorStop(0,'#bc64ff95');glow.addColorStop(1,'#ae74ff20')
    oval(c,glow,0,0,GRAVITY)
    c.setLineDash([.23,.22])
    c.strokeStyle='#f8ccffac';c.lineWidth=.086;c.stroke()
    c.setLineDash([])
    for(let j=0;j<3;j++){
      line(c,'#c992ff7a',.17,'M-4.47 1.26Q-3.63-2.35-.91-2.84')
      gleam(c,-.91,-2.84,.22,'#fff5c1')
      c.rotate(tau/3)
    }
    c.rotate(-.44)
    oval(c,'#ffb154',0,0,1.36)
    c.save();c.clip()
    line(c,'#ff7942',.36,'M-2-.67Q-.3-.25 2-.39M-2 .49Q-.3 1.24 2 .87')
    oval(c,'#fff2bd',-.48,-.93,.32,.115)
    c.restore()
    line(c,'#ffdf94',.23,'M-1.25-.52 C-4.61 .88 4.6 .88 1.25-.52')
  } else if(kind==='surf') {
    oval(c,'#207b78',0,.09,1.51,1.28)
    oval(c,'#fffacc',0,0,1.49,1.24)
    oval(c,'#0fc6b1',0,0,1.382,1.113)
    oval(c,'#078daf',0,0,1.27,.97)
    for(const x of [-.56,.17]) {
      c.save();c.translate(x,0)
      line(c,'#005c7d',.41,'M-.16 -.54L.36 0L-.16 .54')
      line(c,'#fff5aa',.285,'M-.16 -.56L.36 -.02L-.16 .52')
      c.restore()
    }
  } else if(kind==='bloom') {
    oval(c,'#9b4959',0,.094,1.425)
    oval(c,'#438741',0,0,1.4)
    for(const color of ['#b8326c','#ff579b','#ffb8ce']) {
      const r=color==='#b8326c'?.646:color==='#ff579b'?.563:.415
      for(let j=0;j<6;j++) {
        oval(c,color,0,.874,r*.89,r)
        c.rotate(pi/3)
      }
    }
    oval(c,'#ffffd1',0,0,.77)
    oval(c,'#f79321',0,0,.639)
    oval(c,'#ffce17',0,-.092,.577)
    line(c,'#fffbe3',.176,'M-.29 .06L0 -.24L.29 .06')
  } else if(kind==='rink') {
    oval(c,'#3199c8',0,0,3.99,2.384)
    oval(c,'#eeffff',0,0,3.906,2.31)
    oval(c,'#68ccff',0,0,3.75,2.15)
    c.clip()
    c.fillStyle='#edffff70'
    for(const x of [-3.55,-2.62,.36,2.731]) {
      c.save();c.translate(x,0)
      c.fill(new Path2D('M-1 2.4 L1 -2.4 L1.66 -2.4 L-.339 2.4Z'))
      c.restore()
    }
    for(let i=0;i<6;i++) {
      line(c,'#f1ffffcc',.1,'M0 0V1 M-.25 .55L0 .8L.25 .55')
      c.rotate(pi/3)
    }
  } else {
    oval(c,'#522539',0,0,1.58)
    for(let i=0;i<12;i++) {
      oval(c,i%2?'#d36636':'#b2452b',0,1.258,.29,.273)
      c.rotate(pi/6)
    }
    oval(c,'#fe7719',0,0,1.08)
    oval(c,'#4c1b31',0,0,.94)
    for(let i=0;i<7;i++) {
      oval(c,i%2?'#ffb632':'#e8441e',0,.59,.114,.153)
      c.rotate(tau/7)
    }
    oval(c,'#eb4413',0,0,.324)
  }
}
