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
  edgeCases.toString(), testRules.toString(), 'edgeCases();testRules()'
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
