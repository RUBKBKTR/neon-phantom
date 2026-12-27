// Run the same inline rules and planning functions as the static browser build.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const script = html.split('<script>')[1].split('</script>')[0];
const part = (a, b) => script.slice(script.indexOf(a),script.indexOf(b,script.indexOf(a)));
const rules = new Function('assert', [
  fs.readFileSync(require('node:path').join(__dirname,'../attributes.js'),'utf8'),
  fs.readFileSync(require('node:path').join(__dirname,'../systems.js'),'utf8'),
  part("'use strict'", 'const V={'),
  part('const TONES=', 'function rgb2hsl'),
  part('function simPlan()', 'function threatNow'),
  part('function moveCells(', 'function enterMode('),
  part('function randomCfg(', 'function cpuLevel()'),
  part('function encAct(', 'function recTurn('),
  edgeCases.toString(), balanceCases.toString(), expansionCases.toString(), chapterTwoCases.toString(), attributeCases.toString(), testRules.toString(), 'edgeCases();balanceCases();expansionCases();chapterTwoCases();attributeCases();testRules()'
].join('\n'));
rules(assert);

function testRules() {
  const random = mulberry32(103);
  const mathRandom = Math.random;
  Math.random = random;
  let turns=0;
  const play = (match,plans) => {
    S=match;
    for(const step of runTurn(plans)){}
    for(const u of actors()) {
      assert.ok(isFloor(u.x,u.y),'unit ended on a wall');
      assert.ok(u.hp>0 && u.hp<=u.maxHp);
    }
    return stateHash();
  };
  try {
    for(let seed=1;seed<=1000;seed++){
      const a=randomCfg(),b=randomCfg();
      const host=newMatch(seed,a,b),guest=newMatch(seed,b,a,{mirror:true});
      const replay=newMatch(seed,a,b);
      for(let i=0;i<20 && !host.over;i++){
        S=host;
        const plans=[0,1].map(side=>sanitizePlan(side,aiPlan(side,{level:seed%10===0&&i<2?'HARD':'NORMAL'})));
        const decoded=plans.map((plan,s)=>plan.map(x=>decAct(encAct(x),[a,b][s])));
        const mirror=plans.map(mirrorPlan).reverse();
        const hash=play(host,plans);
        const label='seed '+seed+', turn '+(i+1);
        assert.equal(play(replay,decoded),hash,'replay '+label);
        assert.equal(play(guest,mirror),hash,'mirror '+label);
        assert.deepEqual(guest.stats.slice().reverse(),host.stats,label);
        assert.equal(host.rs,guest.rs,label);
        turns++;
      }
    }
    console.log('1000 matches, '+turns+' turns checked in both orientations and replay');
  }finally{Math.random=mathRandom;}
}

function edgeCases(){
  const self={frame:'GHOST',weapon:'SHOCK_ROD',skills:['BLINK','SHIELD'],ult:'PHANTOM_MIRAGE'};
  const rival={frame:'ASSAULT',weapon:'TWIN_TRIG',skills:['PARRY','BACKSTEP'],ult:'OVERDRIVE'};
  const atk={type:'attack',rx:1,ry:0};
  const move={type:'move',dx:1,dy:0};
  const mirror={type:'ult',key:self.ult,rx:0,ry:0};
  const blink={type:'skill',key:'BLINK',slot:0,rx:1,ry:0};
  const ready=()=>{
    newMatch(1,self,rival);
    S.map.forEach(row=>row.fill(0));
    S.units[0].gauge=100;
    Object.assign(S.units[1],{x:1,y:6,gauge:100});
  };
  ready();
  assert.deepEqual(sanitizePlan(0,[{...blink,rx:3}]),[],'BLINK cannot exceed its range');
  assert.deepEqual(sanitizePlan(0,[{...atk,rx:2}]),[],'adjacent attack range');
  S.units[0].skills[0].cd=2;
  assert.deepEqual(sanitizePlan(0,[blink]),[],'cooldown');
  ready();
  const tooLate=sanitizePlan(0,[atk,atk,move,mirror]);
  assert.equal(tooLate.length,3,'late MIRAGE must not drop an existing attack');
  const plan=[mirror,atk,atk,{...blink,d:1}];
  assert.deepEqual(sanitizePlan(0,plan),plan);
  assert.equal(budget(S.units[0],simPlanFor(0,plan)).ap,0);
  assert.equal(budget(S.units[0],simPlanFor(0,plan).D).ap,5);
  assert.equal(sanitizePlan(0,[...plan,blink]).length,4,'shared cooldown');
  const od={type:'ult',key:'OVERDRIVE',rx:0,ry:0};
  assert.equal(sanitizePlan(1,[od,...Array(6).fill(atk)]).length,7);
  assert.equal(sanitizePlan(1,[...Array(5).fill(atk),od]).length,4,'no early OVERDRIVE bonus');
  for(const key of ['BACKSTEP','PARRY']){
    ready();
    const defence={type:'skill',slot:rival.skills.indexOf(key),key,rx:0,ry:0};
    for(const step of runTurn([[atk],[defence,move]])){}
    assert.equal(S.units[1].hp,FRAMES.ASSAULT.hp);
    assert.equal(S.units[1].x,key==='BACKSTEP'?3:2,'evaded ROD should not stun');
  }
  ready();
  S.units[1].x=2;
  for(const step of runTurn([[move,atk],[{...move,dx:-1}]])){}
  assert.equal(S.stats[0].taken,10,'collision');
  assert.equal(S.stats[1].taken,10,'collision cancels remaining actions');
  ready();
  const route=(x,y,steps=5,walls=new Set())=>moveCells(0,6,steps,walls).find(c=>c.x===x&&c.y===y)?.path;
  assert.deepEqual(route(1,6,1),[[1,0]],'a rival is a legal destination');
  assert.equal(route(2,6,2),undefined,'do not use a rival as an automatic shortcut');
  assert.equal(route(2,6).length,4,'keep safe detours');
  assert.equal(route(1,6,0),undefined);
  assert.equal(route(0,5,1,new Set([5*N])),undefined,'planned wall');
  S.map[5][0]=2;
  assert.equal(route(0,5),undefined,'built wall');
  S.map[5][0]=0;
  S.decoys[1]=Object.assign(makeDecoy(S.units[1]),{x:0,y:5});
  assert.deepEqual(route(0,5),[[0,-1]],'MIRAGE has the same targeting rules');
  assert.equal(route(1,5),undefined,'choose the occupied step explicitly');
  assert.ok(moveCells(1,6,1,new Set()).some(c=>c.x===2&&c.y===6),'can queue a follow-up step');
  assert.ok(!targetOptions(0,6,'square',2,0).some(c=>c.x===1&&c.y===6),'placement still excludes occupants');
  for(const action of [move,blink]){
    for(const leaves of [true,false]){
      ready();
      const plans=[[action],leaves?[move]:[]];
      for(const step of runTurn(plans)){}
      assert.deepEqual(S.units.map(u=>u.x),leaves?[1,2]:[0,1]);
      assert.deepEqual(S.stats.map(s=>s.taken),[0,0]);
    }
  }
  ready();
  for(const step of runTurn([[move,atk],[{...move,dx:-1}]])){}
  assert.deepEqual(S.units.map(u=>u.x),[0,1]);
  assert.deepEqual(S.stats.map(s=>s.taken),[10,10],'crossing still causes a clash');
  // A mortar hits two smoke targets. Reversing their rolls may spare the wrong one.
  for(let seed=1;seed<=25;seed++){
    const simulate=mirror=>{
      newMatch(seed,mirror?rival:self,mirror?self:rival,{mirror});
      S.map.forEach(row=>row.fill(0));
      S.units.forEach((u,i)=>Object.assign(u,{x:i?4:2,y:3}));
      S.smokes=[{x:3,y:3,expire:2,owner:S.hostSide}];
      const target=1-S.hostSide;
      S.decoys[target]=Object.assign(makeDecoy(S.units[target]),{x:3,y:3});
      S.mortars=[{x:3,y:3,dmg:30,ring:10,owner:S.hostSide}];
      endOfSteps();
      return stateHash();
    };
    assert.equal(simulate(false),simulate(true));
  }
  console.log('Range, cooldown, MIRAGE, OVERDRIVE, evasion, collision and area checks passed');
}

function balanceCases(){
  const tank={frame:'HEAVY',weapon:'PILE_BNKR',skills:['HOOK','ANCHOR'],ult:'GIGA_CANNON'};
  const ghost={frame:'GHOST',weapon:'RESONANCE',skills:['BACKSTEP','REWIND'],ult:'PHANTOM_MIRAGE'};
  const eng={frame:'ENGINEER',weapon:'VOID_SPIKE',skills:['REPAIR','MINE'],ult:'ORBITAL_STRIKE'};
  const setup=(a=tank,b=ghost,replayVersion=9)=>{
    newMatch(44,a,b,{replayVersion});
    S.map.forEach(row=>row.fill(0));
    Object.assign(S.units[1],{x:2,y:6});
    return S.units;
  };
  const shot=()=>({side:0,atk:true});
  for(const hp of [19,20]){
    const [u]=setup();
    u.hp=hp;
    dealDamage(u,35,{side:1});
    assert.equal(u.hp,hp===20?1:0,'GUTS threshold');
    if(u.hp){
      healUnit(u,30);
      dealDamage(u,32,{side:1});
      assert.equal(u.hp,0,'GUTS is single use');
    }
  }
  const [heavy,runner]=setup();
  heavy.iron=true;
  dealDamage(heavy,35,{side:1,atk:true});
  assert.equal(heavy.hp,170);
  assert.equal(runner.hp,145-18);
  assert.equal(weaponInfo(weaponFor(heavy),heavy.frame,S.version).hit,26);
  runner.moveDist=1;
  assert.equal(dealDamage(runner,20,shot()),20);
  runner.moveDist=2;
  assert.equal(dealDamage(runner,10,{side:0}),10,'terrain bypasses guard');
  assert.equal(dealDamage(runner,20,shot()),8);
  assert.equal(dealDamage(runner,20,shot()),20);
  endTurn();startTurn();
  assert.ok(!runner.guardUsed&&runner.moveDist===0);
  const [engineer,target]=setup(eng,ghost);
  engineer.hp=80;
  doSkill(engineer,{slot:0,key:'REPAIR'});
  assert.equal(engineer.hp,110);
  doAttack(engineer,{rx:2,ry:0});
  endTurn();startTurn();
  assert.equal(engineer.skills[0].cd,5);
  assert.equal(target.hp,145-34);
  onEnter(target);
  assert.equal(target.hp,145-34-10);
  endTurn();startTurn();
  assert.equal(engineer.skills[0].cd,3);
  for(const version of [7,8]){
    const [u,v]=setup(eng,tank,version);
    assert.equal(weaponFor(u).ap,3);
    u.hp=80;doSkill(u,{slot:0,key:'REPAIR'});
    assert.equal(u.hp,115);
    doAttack(u,{rx:2,ry:0});
    endTurn();startTurn();
    assert.equal(u.skills[0].cd,6);
    assert.equal(v.hp,175-40);
    v.hp=1;dealDamage(v,20,shot());
    assert.ok(v.alive&&v.gutsUsed,'old GUTS rule');
  }
  // DASH ends on the defender. Both clients must move BACKSTEP along the dash.
  const dash={...eng,weapon:'VORTEX_DASH'};
  const plans=[[{type:'attack',rx:2,ry:0}],[{type:'skill',key:'BACKSTEP',slot:0}]];
  for(const mirror of [false,true]){
    newMatch(44,mirror?ghost:dash,mirror?dash:ghost,{mirror});
    S.map.forEach(row=>row.fill(0));
    const t=S.units[1-S.hostSide];
    Object.assign(t,{x:mirror?4:2,y:mirror?0:6});
    for(const _ of runTurn(mirror?plans.map(mirrorPlan).reverse():plans)){}
    assert.equal(t.hp,t.maxHp);
    assert.equal(t.x,3);
  }
  // A HOOK into an unobstructed lane should be followed by an attack.
  const orig=Math.random;
  try{
    Math.random=mulberry32(10);
    const [,enemy]=setup(tank,eng);
    enemy.x=4;
    const plan=aiPlan(0,{level:'NORMAL'});
    const pull=plan.findIndex(a=>a.key==='HOOK');
    assert.ok(pull>=0&&plan[pull+1]?.type==='attack');
    S.mines=[{owner:1,x:1,y:6}];
    const before=stateHash();
    assert.equal(aiScenario(0).board.mines.length,0);
    assert.equal(stateHash(),before);
  }finally{Math.random=orig;}
  console.log('Frame passives, SPIKE, v7/v8, DASH vs BACKSTEP and CPU checks passed');
}

function expansionCases(){
  const pilot={frame:'ASSAULT',weapon:'NEON_BLADE',skills:['WALL_GEN','SHIELD'],ult:'OVERDRIVE'};
  const turn=a=>{for(const _ of runTurn([a,[]])){}};
  const wall=rx=>doSkill(S.units[0],{slot:0,key:'WALL_GEN',rx,ry:0});
  const ready=(weapon=pilot.weapon,zone=0)=>{
    newMatch(1,{...pilot,weapon},pilot,{zone});
    S.map.forEach(r=>r.fill(0));
  };
  assert.equal(Object.keys(WEAPONS).length,42);
  assert.equal(Object.keys(SKILLS).length,46);
  for(const [key,w] of Object.entries(WEAPONS)){
    ready(key);
    const n=w.tgt==='lob3'?3:w.tgt==='lob'?2:1;
    const canAim=x=>targetOptions(0,6,w.tgt,w.range,0).some(c=>c.x===x&&c.y===6);
    if(w.tgt!=='ray'){
      S.map[6][n]=1;assert.ok(!canAim(n),key+' terrain');S.map[6][n]=0;
    }
    wall(n);
    assert.equal(S.wallHp[n+',6'],WALL_HP,key+' placement');
    assert.ok(canAim(n),key+' targeting');
    if(['line','lineS','dash'].includes(w.tgt))assert.ok(!canAim(n+1),key+' cover');
    const plan=[{type:'attack',rx:n,ry:0}];
    assert.deepEqual(sanitizePlan(0,plan),plan,key+' valid attack');
    turn(plan);
    assert.ok((S.wallHp[n+',6']||0)<WALL_HP,key+' damage');
  }
  for(const key of Object.keys(EXTRA_SKILLS)){
    newMatch(1,{...pilot,skills:[key,'BLINK']},pilot);
    const act={type:'skill',key,slot:0,rx:0,ry:0};
    assert.deepEqual(sanitizePlan(0,[act]),[act],key);
    turn([act]);
    assert.equal(S.units[0].skills[0].cd,SKILLS[key].cd,key);
  }
  for(const [key,power] of Object.entries({SHOCK_ROD:28,SCATTER:36,BLOOD_SCY:34,ARC_MORTAR:28})){
    newMatch(1,{...pilot,weapon:key},pilot,{replayVersion:9});
    assert.equal(weaponFor(S.units[0]).dmg,power,'v9 '+key);
  }
  // A new defensive skill must activate even on the second side of step 1.
  newMatch(1,pilot,{...pilot,skills:['AEGIS','STASIS']});
  S.map.forEach(r=>r.fill(0));
  Object.assign(S.units[1],{x:1,y:6});
  for(const _ of runTurn([[{type:'attack',rx:1,ry:0}],[{type:'skill',slot:0,key:'AEGIS'},{type:'skill',slot:1,key:'STASIS'}]])){}
  assert.equal(S.stats[1].taken,WEAPONS.NEON_BLADE.dmg-7);
  const moves=Array(2).fill({type:'move',dx:0,dy:-1});
  assert.equal(sanitizePlan(0,moves).length,1);
  turn([]);
  assert.equal(sanitizePlan(0,moves).length,2);
  newMatch(1,{...pilot,skills:['WALL_GEN','MELT']},pilot);
  S.map.forEach(r=>r.fill(0));S.units[0].hp=80;wall(1);
  turn([{type:'skill',slot:1,key:'MELT'}]);
  assert.equal(S.units[0].hp,88);
  assert.ok(isFloor(1,6));
  for(let zone=1;zone<=6;zone++){
    ready(undefined,zone);
    const [me,enemy]=S.units;
    me.hp=80;enemy.hp=Math.min(70,enemy.maxHp/2);
    S.turn=zone===2?3:2;
    fieldStart();
    assert.ok(S.tiles.length);
    Object.assign(me,S.tiles[0]);
    fieldEnd();
    if(zone===1){assert.equal(me.hp,94);assert.equal(enemy.shield,S.turn);}
    else if(zone===4){assert.equal(me.nextApMod,2);assert.equal(enemy.hp,70);}
    else assert.equal(me.hp,80-SECTORS[zone-1].power);
    if(zone===2)assert.ok(enemy.backstep);
    if(zone===3){S.map[0][5]=1;assert.equal(dealDamage(enemy,10,{side:0,atk:true}),4);}
    if(zone===5)assert.ok(S.decoys[1]);
    if(zone===6)assert.equal(dealDamage(enemy,10,{side:0,atk:true}),18);
  }
  console.log('All 42 weapons target and damage WALL GEN. New skills and six campaign fields passed');
}

function chapterTwoCases(){
  const pilot={frame:'ASSAULT',weapon:'GLINT',skills:['BOOST','RELAY'],ult:'OVERDRIVE'};
  const fresh=(skills=pilot.skills,weapon=pilot.weapon,zone=0)=>{
    newMatch(7,{...pilot,skills,weapon},pilot,{zone});
    S.map.forEach(r=>r.fill(0));
    Object.assign(S.units[0],{x:2,y:3,sx:2,sy:3});
    Object.assign(S.units[1],{x:4,y:3,sx:4,sy:3});
    return S.units;
  };
  const use=(u,i=0)=>doSkill(u,{key:u.skills[i].key,slot:i,rx:0,ry:0});
  const next=()=>{endTurn();startTurn();};
  const shot={side:1,atk:true,effect:WEAPONS.GLINT};
  const hit=(u,x,y=0)=>doAttack(u,{rx:x,ry:y});
  for(const [key,w,miss] of [['MESH','GLINT','RAPTOR'],['GROUND','CAGE','BATON'],['BRACE','BATON','TIDAL']]){
    const [a]=fresh([key,'BOOST']),src={...shot,effect:WEAPONS[w]};
    assert.equal(counterFor(SKILLS[key],WEAPONS[miss]),'');
    assert.equal(dealDamage(a,25,src),25);
    use(a);
    assert.equal(dealDamage(a,25,{...shot,effect:WEAPONS[miss]}),25);
    assert.equal(dealDamage(a,25,src),25-SKILLS[key].guard);
    assert.equal(dealDamage(a,25,src),25);
    const [c]=fresh([key,'BOOST']);use(c);next();
    assert.equal(dealDamage(c,25,src),25);
  }
  for(const [weapon,main,sub] of [['CLEAVER',5,0],['BATON',4,0],['FORK',5,0],['HALO',1,16],
    ['SNARE',5,0],['CAGE',9,0],['TIDAL',5,0]]){
    fresh();
    const g=previewGeom('atk',weapon,2,3,3,3,false);
    assert.equal(g.main.length,main,weapon);
    assert.equal(g.sub.length,sub,weapon);
  }
  for(const [key,power] of [['RAPTOR',32],['SEVER',50],['GLINT',39],['SNARE',27],['HALO',20],['DIODE',23],['DRIVER',20]]){
    const [a,b]=fresh(pilot.skills,key);
    a.moveDist=2;b.gauge=40;
    if(key==='RAPTOR'||key==='SEVER')b.x=3;
    if(key==='SEVER')b.mesh=true;
    if(key==='GLINT')S.map[3][3]=1;
    if(key==='HALO')b.x=5;
    hit(a,1);
    assert.equal(b.maxHp-b.hp,power,key);
    if(key==='DRIVER')assert.equal(b.x,5);
    if(key==='DIODE')assert.equal(b.gauge,40+Math.round(power*G_TAKEN)-8);
  }
  {
    const [a,b]=fresh(['BRAND','LOCKON']);
    use(a);use(a,1);cleanse(b,SKILLS.PURGE);endOfSteps();
    assert.equal(b.hp,b.maxHp);assert.ok(!b.lockedTurn);
  }
  for(const move of [false,true]){
    const [a,b]=fresh(['BRAND','LOCKON']);
    use(a);use(a,1);
    if(move)b.x++;
    endOfSteps();
    assert.equal(b.maxHp-b.hp,move?0:22);
    assert.equal(dealDamage(b,20,{...shot,side:0}),32);
    assert.equal(dealDamage(b,20,{...shot,side:0}),20);
  }
  {
    const [a]=fresh();S.map[3][3]=1;
    const initial=a.gauge;
    use(a);use(a,1);
    assert.equal(a.gauge,initial+12);assert.equal(a.skills[0].cd,2);
    next();assert.equal(a.mv,7);assert.equal(a.ap,9);
    next();assert.equal(a.mv,5);
  }
  for(const hurt of [false,true]){
    const [a]=fresh(['FEINT','BOOST']);use(a);
    if(hurt)dealDamage(a,1,shot);
    next();assert.equal(a.ap,hurt?8:11);
  }
  {
    const [a,b]=fresh(['DEGAUSS','BOOST']);b.feint=true;
    const g=a.gauge;use(a);assert.ok(!b.feint);assert.equal(a.gauge,g+18);
  }
  {
    const [a,b]=fresh(['CHIME','VORTEX']);use(a);use(a,1);
    assert.equal(b.x,3);assert.equal(b.maxHp-b.hp,28);
  }
  {
    const [a,b]=fresh(['FLARE','BOOST']);use(a);
    assert.equal(S.burns.length,8);b.x=3;
    endOfSteps();assert.equal(b.maxHp-b.hp,8);assert.equal(a.maxHp,a.hp);
    next();endOfSteps();assert.equal(b.maxHp-b.hp,16);
    next();assert.equal(S.burns.length,0);
  }
  for(let id=7;id<=12;id++){
    const [a,b]=fresh(pilot.skills,pilot.weapon,id);
    S.turn=id===11?2:3;b.hp=Math.floor(b.maxHp/2);
    const gauge=b.gauge;fieldStart();
    assert.ok(S.tiles.length&&S.awake);
    if(id===7)assert.ok(b.anchor);
    if(id===8)assert.equal(b.gauge,gauge+35);
    if(id===9)assert.ok(b.overclock);
    if(id===10)assert.ok(b.shield);
    if(id===11){assert.ok(b.brace);assert.ok(!onTile(S.tiles,a));}
    if(id===12){assert.equal(b.gauge,gauge+15);assert.ok(onTile(S.tiles,{x:2,y:3}));}
    Object.assign(a,S.tiles[0]);
    const old=a.gauge,y=a.y;
    assert.equal(!!fieldDanger(a),id!==8);
    fieldEnd();
    if(id===7)assert.equal(a.y,y+1);
    if(id===8)assert.equal(a.gauge,old+18);
    else if(id===9)assert.equal(a.nextApMod,-2);
    else assert.equal(a.maxHp-a.hp,SECTORS[id-1].power);
  }
  console.log('Chapter II geometry, delayed effects, active guards and six new field rules passed');
}

function attributeCases(){
  const pilot={frame:'ASSAULT',weapon:'QUAKE',skills:['SHIELD','SONAR'],ult:'OVERDRIVE'};
  function duel(a={},b={},opt={}){
    newMatch(1,{...pilot,...a},{...pilot,...b},opt);
    S.map.forEach(row=>row.fill(0));
    Object.assign(S.units[1],{x:3,y:6});
    return S.units;
  }
  const use=(u,slot=0)=>doSkill(u,{key:u.skills[slot].key,slot});
  for(const defs of [WEAPONS,SKILLS,ULTS])for(const [key,d] of Object.entries(defs)){
    assert.ok(d.tags.length && d.tags.every(Boolean),key);
    if(defs===SKILLS)assert.ok(!('resist' in d),key);
    if(defs===WEAPONS)assert.ok(Object.values(SKILLS).some(sk=>counterFor(sk,d)),key);
  }
  assert.throws(()=>applyTraits({UNCLASSIFIED:{}},{}),/UNCLASSIFIED/);
  assert.equal(counterFor(SKILLS.ANCHOR,WEAPONS.SHOCK_ROD),'スタン無効');
  assert.equal(counterFor(SKILLS.MELT,ULTS.IRON_WALL),'');
  assert.equal(counterFor(SKILLS.MELT,SKILLS.FORTIFY),'壁解除');
  assert.equal(counterFor(SKILLS.PURGE,ULTS.STATIC_HAUNT),'弱体解除');
  for(const [skills,expected,version] of [
    [['SHIELD','SONAR'],31,12], [['AEGIS','SONAR'],31,12],
    [['SHIELD','SONAR'],24,11], [['SONAR','SHIELD'],24,11],
    [['AEGIS','SONAR'],24,11], [['SHIELD','SHORT'],27,11],
    [['MELT','VENT'],30,11], [['SHIELD','SONAR'],30,10]
  ]){
    const [a,b]=duel({},{skills},{replayVersion:version});
    b.skills[0].cd=3;b.silencedTurn=S.turn;
    doAttack(a,{rx:3,ry:0});
    assert.equal(b.maxHp-b.hp,expected,'QUAKE vs '+skills+' v'+version);
  }
  // A new weapon and trap should work without adding them to any counter list.
  {
    const [a,b]=duel({skills:['SONAR','VENT']},{skills:['AEGIS','SONAR']});
    WEAPONS.FUTURE={...traits('遠隔 波動 罠',{removable:true}),dmg:30};
    try{
      const src={side:a.side,effect:WEAPONS.FUTURE};
      assert.equal(counterFor(SKILLS.SONAR,src.effect),'罠解除');
      assert.equal(counterFor(SKILLS.AEGIS,src.effect),'このターン毎回 −10');
      assert.equal(dealDamage(b,30,src),30,'equipping alone has no effect');
      use(b);
      assert.equal(dealDamage(b,30,src),20,'AEGIS vs wave');
      assert.equal(dealDamage(b,30,{side:0,effect:WEAPONS.NEON_BLADE}),23);
      endTurn();startTurn();
      assert.equal(dealDamage(b,30,src),30,'AEGIS expires');
      S.spikes.push({x:1,y:6,source:'FUTURE'});
      S.mines.push({x:2,y:6,source:'MINE'},{x:3,y:6,source:'MINE'});
      S.burns.push({x:1,y:6,source:'INFERNO'});
      S.smokes.push({x:1,y:5,source:'SMOKE'},{x:2,y:6,source:'SMOKE'});
      S.decoys[1]=Object.assign(makeDecoy(b),{x:2});
      use(a);
      assert.equal(S.spikes.length,0);
      assert.equal(S.mines.length,1);
      assert.equal(S.decoys[1],null);
      assert.equal(S.burns.length,1);
      use(a,1);
      assert.equal(S.burns.length,0);
      assert.equal(S.smokes.length,1);
    }finally{delete WEAPONS.FUTURE;}
  }
  {
    const [a,b]=duel({weapon:'HOWITZER'},{skills:['MELT','REWIND']});
    doAttack(a,{rx:3,ry:0});
    const shell=structuredClone(S.shells[0]);
    assert.equal(shell.source,'HOWITZER');
    shellExplode(shell);
    assert.equal(b.maxHp-b.hp,30);
    b.y=5;
    shellExplode(shell);
    assert.equal(b.maxHp-b.hp,30+27,'HOWITZER outer cell');
  }
  for(const [frame,ult] of [['HEAVY','GIGA_CANNON'],['ENGINEER','ORBITAL_STRIKE']]){
    const [a,b]=duel({frame,ult},{skills:['BLINK','MELT']});
    doUlt(a,{key:ult,rx:3,ry:0});
    if(ult==='ORBITAL_STRIKE'){
      assert.equal(b.hp,b.maxHp);
      S.turn++;ultEndOfSteps();
    }
    assert.equal(b.maxHp-b.hp,60,ult);
  }
  {
    const [a,b]=duel({skills:['EMP','REPULSE']},{skills:['SONAR','MINE']});
    b.x=1; use(a);
    assert.equal(b.maxHp-b.hp,14);
    assert.equal(b.nextApMod,-1);
    S.mines.push({x:b.x,y:b.y,owner:0,source:'MINE'});
    onEnter(b);
    assert.equal(b.maxHp-b.hp,14+16);
    b.anchor=true; use(a,1);
    assert.equal(b.x,1);
    stunUnit(b);assert.equal(b.stunned,false);
  }
  {
    const [a,b]=duel({skills:['SHORT','SILENCE']});
    Object.assign(b,{shield:2,fort:true,reflect:true,aegis:true,parryUntil:1,overclock:true,iron:true});
    use(a);
    assert.ok(!b.shield&&!b.fort&&!b.reflect&&!b.aegis&&b.parryUntil===-1);
    assert.ok(b.overclock&&b.iron);
    use(a,1);
    assert.ok(!b.overclock&&b.iron);
  }
  {
    const [a,b]=duel({skills:['MELT','SHORT']});
    a.hp=80;b.x=2;b.aegis=true;b.thorns=true;
    S.map[6][1]=2;S.wallHp['1,6']=WALL_HP;S.map[5][1]=1;
    use(a);
    assert.ok(isFloor(1,6)&&!b.aegis&&b.thorns);
    assert.equal(S.map[5][1],1);
    assert.equal(a.hp,96);
  }
  {
    const [a,b]=duel({skills:['CHARGE','PURGE']},{skills:['JAMMER','STASIS']});
    use(a);use(b);use(b,1);
    a.haunt={owner:1}; a.silencedTurn=2;
    assert.equal(a.nextApMod,1);
    use(a,1);
    assert.equal(a.nextApMod,4);
    assert.deepEqual(a.apNotes,['CHARGE +4']);
    assert.ok(!a.haunt&&!a.stasisTurn&&!a.silencedTurn);
  }
  {
    const [a,b]=duel({skills:['SONAR','SHORT']},{},{replayVersion:10});
    b.reflect=true;b.shield=2;S.spikes.push({x:1,y:6,source:'VOID_SPIKE'});
    use(a);use(a,1);
    assert.ok(b.reflect&&!b.shield&&S.spikes.length===1,'v10 counter rules');
  }
  // Every previously resistant skill must now let unguarded damage through.
  for(const key of Object.keys(SKILLS)){
    const [a,b]=duel({},{skills:[key]});
    const effect=traits('近接 遠隔 斬撃 衝撃 弾丸 光線 波動 爆発 電撃 炎 罠');
    assert.equal(dealDamage(b,50,{side:0,effect}),50,key);
  }
  for(const weapon of ['NEON_BLADE','BOLT_RIFLE']){
    const [a,b]=duel({frame:'HEAVY',weapon});
    b.x=1;
    const w=WEAPONS[weapon],expected=Math.round(w.dmg*(weapon==='NEON_BLADE' ? .85 : .7));
    assert.equal(weaponInfo(w,'HEAVY').hit,expected);
    doAttack(a,{rx:1,ry:0});
    assert.equal(b.maxHp-b.hp,expected);
  }
  for(const version of [11,12]){
    const [a,b]=duel({weapon:'PILE_BNKR'},{skills:['BACKSTEP','BLINK']},{replayVersion:version});
    b.x=1;S.map[6][2]=1;
    use(b);
    doAttack(a,{rx:1,ry:0});
    assert.equal(b.y,version===12?5:6);
    assert.equal(b.hp===b.maxHp,version===12,'dodge an impact next to a wall');
  }
  for(const hp of [24,25]){
    const [a,b]=duel({frame:'HEAVY'});
    a.hp=hp;dealDamage(a,30,{side:1});
    assert.equal(a.hp,hp===25?1:0);
  }
  for(const version of [11,12]){
    const [a,b]=duel({frame:'ENGINEER',skills:['REPAIR','SHIELD']},{},{replayVersion:version});
    a.hp=70;
    use(a);use(a,1);
    assert.equal(a.hp,version===12?90:100);
    assert.equal(dealDamage(a,40,{side:1}),version===12?16:5);
    assert.equal(skillFor('REPAIR').ap,version===12?2:1);
    endTurn();startTurn();
    assert.equal(a.ap,version===12?9:8,'QUICK LOAD once per turn');
    assert.equal(a.skills[0].cd,5);
    use(a); // cooldown prevents a second bonus
    endTurn();startTurn();
    assert.equal(a.ap,8);
    assert.equal(a.skills[0].cd,3);
  }
  {
    const [a,b]=duel({skills:['DRAIN','RESET']});
    b.gauge=18;
    use(a);
    assert.equal(b.gauge,0);
    assert.equal(a.gauge,28);
    use(a,1);
    assert.equal(a.skills[0].cd,1);
    endTurn();startTurn();
    assert.equal(a.ap,10);
  }
  console.log('Active defenses, frame traits, skill costs and v10/v11 replay compatibility passed');
}
