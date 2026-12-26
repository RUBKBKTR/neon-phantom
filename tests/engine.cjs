// Run the same inline rules and planning functions as the static browser build.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const script = html.split('<script>')[1].split('</script>')[0];
const part = (a, b) => script.slice(script.indexOf(a),script.indexOf(b,script.indexOf(a)));
const rules = new Function('assert', [
  fs.readFileSync(require('node:path').join(__dirname,'../systems.js'),'utf8'),
  part("'use strict'", 'const V={'),
  part('const TONES=', 'function rgb2hsl'),
  part('function simPlan()', 'function threatNow'),
  part('function moveCells(', 'function enterMode('),
  part('function randomCfg(', 'function cpuLevel()'),
  part('function encAct(', 'function recTurn('),
  edgeCases.toString(), balanceCases.toString(), expansionCases.toString(), testRules.toString(), 'edgeCases();balanceCases();expansionCases();testRules()'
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
  assert.equal(weaponInfo(weaponFor(heavy),heavy.frame).hit,26);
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
  assert.equal(Object.keys(WEAPONS).length,30);
  assert.equal(Object.keys(SKILLS).length,34);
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
  assert.deepEqual(sanitizePlan(0,[{type:'move',dx:0,dy:-1}]),[]);
  turn([]);
  assert.equal(sanitizePlan(0,[{type:'move',dx:0,dy:-1}]).length,1);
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
  console.log('All 30 weapons target and damage WALL GEN. New skills and six campaign fields passed');
}
