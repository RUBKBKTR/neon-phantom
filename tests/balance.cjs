// Play the shipped CPU against itself. Each pair reuses the same board and
// per-pilot random streams in opposite seats. Run from any working directory.
const fs = require('node:fs');
const path = require('node:path');
const script = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8').split('<script>')[1].split('</script>')[0];
const part = (a,b) => script.slice(script.indexOf(a), script.indexOf(b,script.indexOf(a)));
const rules = new Function('options', [
  fs.readFileSync(require('node:path').join(__dirname,'../attributes.js'),'utf8'),
  fs.readFileSync(require('node:path').join(__dirname,'../systems.js'),'utf8'),
  part("'use strict'", 'const V={'),
  part('const TONES=', 'function rgb2hsl'),
  part('function simPlan()', 'function threatNow'),
  part('const STARTERS=', 'function buildStarters()'),
  playSeries.toString(), 'playSeries(options)'
].join('\n'));
const [level='NORMAL',mode='mix',count=mode==='mix'?'100':'200',start='0'] = process.argv.slice(2);
if(!['NORMAL','HARD','EASY'].includes(level)||!['mix','starter'].includes(mode)||
    !Number.isSafeInteger(+count)||!Number.isSafeInteger(+start)||+count<1||+start<0){
  throw Error('node tests/balance.cjs [NORMAL|HARD|EASY] [mix|starter] [batches] [first batch]');
}
rules({level,mode,count:+count,start:+start});

function playSeries({level,mode,count,start}){
  const frames=Object.keys(FRAMES),weapons=Object.keys(WEAPONS),skills=Object.keys(SKILLS);
  const configs=frames.flatMap(frame=>weapons.map(weapon=>({frame,weapon})));
  const pairs=STARTERS.flatMap((a,i)=>STARTERS.slice(i+1).map(b=>[a,b]));
  const pick=(a,rng)=>a[Math.floor(rng()*a.length)];
  const u32=r=>Math.floor(r()*2**32);
  const shuffle=(a,r)=>{
    for(let n=a.length-1;n>0;n--){
      const j=Math.floor(r()*(n+1));
      [a[n],a[j]]=[a[j],a[n]];
    }
    return a;
  };
  const randomLoadout=(base,r)=>({...base,skills:shuffle([...skills],r).slice(0,2),ult:pick(ULT_OF(base.frame),r)});
  const results=new Map();
  function record(key,value,turns){
    if(!results.has(key))results.set(key,{games:0,wins:0,losses:0,ties:0,turns:0});
    const row=results.get(key);
    row.games++;row.turns+=turns;
    row[value===1?'wins':value===0?'losses':'ties']++;
  }
  let limited=0,short=0;
  function match(seed,cfg0,cfg1,aiSeeds){
    newMatch(seed,cfg0,cfg1);
    const ai=aiSeeds.map(mulberry32);
    function decide(s){
      Math.random=ai[s];
      return sanitizePlan(s,aiPlan(s,{level}));
    }
    let turns=0;
    while(!S.over&&turns<30){
      turns++;
      const plans=[decide(0),decide(1)];
      if(isHack(plans[0])!==isHack(plans[1])){
        const s=isHack(plans[0])?0:1;
        const op=plans[1-s],end=simPlanFor(1-s,op);
        Math.random=ai[s];
        const replan=aiPlan(s,{opPos:{x:end.x,y:end.y},noUlt:true,knownOp:op,level});
        plans[s]=sanitizePlan(s,[HACK_MARK(),...replan]);
      }
      for(const _ of runTurn(plans)){}
    }
    if(!S.over)limited++;
    if(turns<=3)short++;
    const score=(!S.over||S.units[0].alive===S.units[1].alive) ? .5 : Number(S.units[0].alive);
    record('HOST',score,turns);
    for(const [cfg,value] of [[cfg0,score],[cfg1,1-score]]){
      record(cfg.frame,value,turns);
      if(mode==='mix'){
        record(WEAPONS[cfg.weapon].name,value,turns);
        record('ULT '+ULTS[cfg.ult].name,value,turns);
        for(const sk of cfg.skills)record('SKILL '+sk,value,turns);
      }
    }
    if(mode==='starter'){
      const first=frames.indexOf(cfg0.frame)<frames.indexOf(cfg1.frame);
      record(first?cfg0.frame+' vs '+cfg1.frame:cfg1.frame+' vs '+cfg0.frame,first?score:1-score,turns);
    }
  }
  const original=Math.random;
  try{
    for(let batch=start;batch<start+count;batch++){
      const r=mulberry32((batch*257197+419392)>>>0);
      const other=shuffle([...configs],r);
      const pool=mode==='starter'?pairs:configs.map((base,i)=>[randomLoadout(base,r),randomLoadout(other[i],r)]);
      for(const [a,b] of pool){
        const seed=u32(r),ai=[u32(r),u32(r)];
        match(seed,a,b,ai);
        match(seed,b,a,ai.reverse());
      }
    }
  }finally{Math.random=original;}
  console.log(level,mode,{start,count,limited,short});
  for(const [key,row] of results){
    const {games,wins,losses,ties,turns}=row;
    console.log(key.padEnd(23),games,wins,losses,ties,((wins+ties/2)*100/games).toFixed(2)+'%',(turns/games).toFixed(2)+' turns');
  }
}
