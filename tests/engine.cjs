// Run the same inline rules and planning functions as the static browser build.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const html = fs.readFileSync(require('node:path').join(__dirname, '../index.html'), 'utf8');
const script = html.split('<script>')[1].split('</script>')[0];
const part = (a, b) => script.slice(script.indexOf(a),script.indexOf(b,script.indexOf(a)));
const rules = new Function('assert', [
  part("'use strict'", 'const V={'),
  part('const TONES=', 'function rollTone'),
  part('function simPlan()', 'function threatNow'),
  part('function randomCfg()', 'function cpuLevel()'),
  part('function encAct(', 'function recTurn('),
  edgeCases.toString(), balanceCases.toString(), testRules.toString(), 'edgeCases();balanceCases();testRules()'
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
    for(let seed=1;seed<=120;seed++){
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
    console.log('120 matches, '+turns+' turns checked in both orientations and replay');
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
