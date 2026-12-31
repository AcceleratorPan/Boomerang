export const MIND_RADIUS=13
// The arena tokens and the loadout bar use the same line drawings.
export const powers={
  haste:{name:'疾风步',color:'#f89216',tip:'跑得更快，冲刺冷却更短。',path:'M14 2 4 14h7l-1 8 10-12h-7Z'},
  phase:{name:'穿墙步',color:'#7151d8',tip:'冲刺可以穿过掩体。',path:'M8 3v5m0 8v5m5-18v5m0 8v5M2 12h19m-4-4 4 4-4 4'},
  warp:{name:'飞镖换位',color:'#0085cc',tip:'冲刺瞬移到第一支镖，接住镖并击中落点的对手。',path:'M4 18a8 3 0 1 0 16 0 8 3 0 1 0-16 0M7 9l5-6 5 6m-5-5v12'},
  blast:{name:'爆破镖',color:'#ef454a',tip:'投出后延时爆炸，随后补镖。瞬移接镖或空中拼刀会解除引信。',path:'M3 15a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M12 9l2-3 3 3-2 2m4-9v2m3 3h-2M7 14l2-2'},
  split:{name:'散射镖',color:'#c33787',tip:'分成五支，集齐才能再投。配火焰或爆破时分成四支。',path:'M3 11V5h6m-6 0 6 7m6-7h6v6m0-6-6 7M9 17l3-3 3 3m-3-3v7'},
  fire:{name:'火焰镖',color:'#f45217',tip:'点燃沿途地面，配爆破时留下火圈。火会传染。踩水、踩冰或连续冲刺灭火。',path:'M12 22C1 20 4 11 8 8l1 4c4-3 3-7 2-10 6 3 7 7 7 10l2-2c3 7-2 12-8 12ZM9 20l3-5 3 5'},
  ice:{name:'寒冰镖',color:'#00a6d5',tip:'冰路使人减速直至冻住。配爆破时直击掉血，范围内其他人冻住。连按冲刺破冰。',path:'M12 2v20M3.5 7l17 10m0-10-17 10M9 4l3 2 3-2M9 20l3-2 3 2M4 10l3-1V6m10 12v-3l3-1M4 14l3 1v3M17 6v3l3 1'},
  hide:{name:'伪装术',color:'#289455',tip:'静止后变成场景物件，移动或攻击时现身。',path:'M2 7q5-3 10 0 5-3 10 0l-1 8q-3 6-9 0-6 6-9 0ZM6 11l3 1m6 0 3-1'},
  shield:{name:'泡泡盾',color:'#2f8eff',tip:'抵挡一次伤害，破盾后短暂无敌，占一格。',path:'M12 2 21 6q0 12-9 16Q3 18 3 6ZM8 12l3 3 5-6'},
  zone:{name:'围猎圈',color:'#df3743',tip:'安全区向拾取点收缩，圈外持续掉血，淘汰归拾取者。不占能力栏。',path:'M12 3a9 9 0 1 0 .01 0M2 12h6m8 0h6M12 2v6m0 8v6M11.8 12h.4'},
  mind:{name:'念力控镖',color:'#8249e8',tip:`按住投掷键停步，用方向或鼠标在半径 ${MIND_RADIUS} 内控镖。松开召回，爆破镖原地倒计时。`,path:'M20 18a10 10 0 1 0-8 4 8 8 0 1 0-7-8 6 6 0 1 0 6-6 4 4 0 1 0 4 4'},
  extra:{name:'双手镖',color:'#00a486',tip:'另一只手多拿一支镖，可连投两次或留一支近砍。',path:'M3 10Q12-2 21 10l-2 2-7-4-7 4ZM3 18q9-12 18 0l-2 2-7-4-7 4Z'},
  decoy:{name:'分身术',color:'#1b99bb',tip:'每回合首次冲刺留下一个会自主移动的诱饵。',path:'M8 4a4 4 0 1 0 .01 0M2 20q0-6 6-6t6 6M15 4a4 4 0 1 1 0 8m1 2q6 0 6 6'},
  drill:{name:'钻墙镖',color:'#af6627',tip:'穿透掩体时减速，不会因撞墙反弹或落地。',path:'M4 20 9 5l10 10ZM8 11l5 5m0-11 3-3 6 6-3 3'},
  reverse:{name:'颠倒咒',color:'#cc4586',tip:'拾取者的方向短暂反转，不占能力栏。',path:'M4 7h16l-4-4m4 4-4 4M20 17H4l4-4m-4 4 4 4'},
  giant:{name:'巨型镖',color:'#ee7434',tip:'小岛特有。增大镖身和手持挥砍范围。',path:'M3 14Q12 0 21 14l-2 4-7-6-7 6Z'}
}
export const types=Object.keys(powers)
