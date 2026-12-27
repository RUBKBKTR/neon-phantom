// Exercise the actual inline turn loop, inventory and CPU against all four slots.
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const read=name=>readFileSync(join(__dirname,'..',name),'utf8');
const src=read('index.html').split('<script>')[1].split('</script>')[0];
const part=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
new Function('assert',[
  read('attributes.js'),read('systems.js'),part("'use strict'",'const V={'),
  part('const TONES=','function rgb2hsl'),part('function simPlan()', 'function threatNow'),
  part('function randomCfg(','function cpuLevel()'),read('team.js'),check.toString(),'check()'
].join('\n'))(require('node:assert/strict'));

function check(){
  Math.random=mulberry32(786);
  const start=()=>{
    const cfg=()=>({frame:'ASSAULT',weapon:'BOLT_RIFLE',skills:['JAMMER','HOOK'],ult:'OVERDRIVE'});
    SquadRules.start(33,[cfg(),cfg(),cfg(),cfg()]);
    S.map.forEach(row=>row.fill(0));
    S.units.forEach((u,i)=>{u.x=i;u.y=2;});
    return S.units;
  };
  const atk=(rx=1)=>({type:'attack',rx,ry:0});
  const east={type:'move',dx:1,dy:0};
  const play=p=>Array.from(runTurn(p));
  let [a,b,c,d]=start();
  play([[atk()],[],[],[]]);
  assert.deepEqual(S.units.map(u=>u.hp),[160,120,160,120]);
  assert.equal(S.stats[0].dealt,80);
  doSkill(c,{type:'skill',slot:0,key:'JAMMER',target:3});
  assert.equal(b.nextApMod,0);
  assert.equal(d.nextApMod,-3);
  assert.equal(sanitizePlan(0,[{type:'skill',slot:0,key:'JAMMER',target:0}])[0].target,undefined);
  dealDamage(b,200,{side:2});
  assert(!matchOver());
  assert.equal(otherOf(a,1),d);
  play([[atk()],[],[],[]]);
  assert.equal(d.hp,80);
  dealDamage(d,200,{side:0});
  assert(matchOver());assert.equal(SquadRules.result(),0);

  [a,b,c,d]=start();
  a.alive=b.alive=false;c.hp=d.hp=1;
  play([[],[],[atk()],[atk(-1)]]);
  assert(S.over);assert.equal(SquadRules.result(),null);
  [a,b,c,d]=start();
  play([[east],[east],[east],[east]]);
  assert.deepEqual(S.units.map(u=>u.x),[1,2,3,4]);
  play([[],[],[east],[{...east,dx:-1}]]);
  assert.deepEqual(S.units.map(u=>u.hp),[160,160,150,150]);
  [a,b,c,d]=start();
  b.y=4;
  play([[east],[],[{...east,dx:-1}],[]]);
  assert.equal(a.hp+c.hp,320);
  assert.notEqual(a.x,c.x);
  [a,b,c,d]=start();
  a.x=5;c.x=0;b.y=4;d.x=2;
  a.y=4;
  S.mines=[{owner:0,x:1,y:2}];
  play([[],[],[east],[]]);
  assert.equal(c.hp,160);assert.equal(S.mines.length,1);
  play([[],[],[],[{...east,dx:-1}]]);
  assert.equal(d.hp,160);assert.equal(d.x,2);
  S.mortars=[{x:1,y:2,owner:0,dmg:36,ring:10}];
  endOfSteps();
  assert.equal(c.hp,160);assert.equal(d.hp,150);
  [a,b,c,d]=start();
  a.weapon='VORTEX_DASH';b.y=5;
  doAttack(a,{rx:3,ry:0});
  assert.equal(a.x,1);assert.equal(c.hp,160);
  a.x=0;c.x=1;d.x=3;
  doSkill(a,{type:'skill',slot:1,key:'HOOK',rx:1,ry:0});
  assert.equal(d.x,3);
  [a,b,c,d]=start();
  S.decoys[2]=makeDecoy(c);S.decoys[3]=makeDecoy(d);
  clearArea(a,SKILLS.SONAR,4);
  assert(S.decoys[2]);assert(!S.decoys[3]);
  dealDamage(c,200,{side:3});assert(!S.decoys[2]);
  console.log('Squad targeting, movement, assists, team damage, decoys and elimination passed');
  let turns=0,finished=0,solo=0;
  const wins=[0,0,0],seen=new Set();
  for(let seed=0;seed<300;seed++){
    const cfg=Array.from({length:4},()=>randomCfg());
    SquadRules.start(seed,cfg);
    const validate=()=>{
      const onBoard=S.units.filter(u=>u.alive);
      const tiles=onBoard.map(u=>u.x+N*u.y);
      assert.equal(new Set(tiles).size,tiles.length,'overlap seed '+seed+' turn '+S.turn);
      for(const u of onBoard)assert(isFloor(u.x,u.y));
      assert.equal(S.over,matchOver());
    };
    validate();
    while(!S.over&&S.turn<=35){
      const before=structuredClone(S);
      const plans=S.units.map(u=>SquadRules.auto(u.side));
      plans.forEach((p,i)=>{
        if(p.some(a=>a.type==='attack'))seen.add(S.units[i].weapon);
        assert.deepEqual(sanitizePlan(i,p),p);
        assert(budget(S.units[i],simPlanFor(i,p)).ap>=0);
      });
      play(plans);
      validate();
      if(S.units.filter(u=>u.alive).length===3)solo++;
      const expected=structuredClone(S);
      S=before;play(JSON.parse(JSON.stringify(plans)));
      assert.deepEqual(S,expected);
      turns++;
    }
    if(S.over){finished++;wins[SquadRules.result()??2]++;}
  }
  assert(solo>10);assert(finished>=280);assert.equal(seen.size,Object.keys(WEAPONS).length);
  console.log({turns,finished,wins,allWeapons:seen.size});
}
