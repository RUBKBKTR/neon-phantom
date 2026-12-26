// Reproduce each stage with the four recommended builds. No player statistics.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const src = read('index.html').split('<script>')[1].split('</script>')[0];
const menu = read('arcade.js');
const part = (a,b) => src.slice(src.indexOf(a), src.indexOf(b,src.indexOf(a)));
const simulate = new Function('assert','samples', [
  fs.readFileSync(require('node:path').join(__dirname,'../attributes.js'),'utf8'),
  fs.readFileSync(require('node:path').join(__dirname,'../systems.js'),'utf8'),
  part("'use strict'", 'const V={'),
  part('const TONES=', 'function rgb2hsl'),
  part('function simPlan()', 'function threatNow'),
  part('const STARTERS=', 'function buildStarters()'),
  menu.slice(menu.indexOf('const missions='),menu.indexOf('let selected=')),
  run.toString(), 'run(assert,samples)'
].join('\n'));
const samples = Number(process.argv[2] || 25);
assert(Number.isSafeInteger(samples) && samples > 0);
simulate(assert,samples);

function run(assert,samples) {
  const original = Math.random;
  const results = [];
  try {
    for(const m of missions){
      assert(FRAMES[m.frame] && WEAPONS[m.weapon] && m.skills.every(k=>SKILLS[k]));
      assert.equal(ULTS[m.ult].frame,m.frame);
      const row={stage:m.zone,level:m.level};
      let wins=0,stars=0,total=0,turns=0;
      for(const pilot of STARTERS){
        let cleared=0;
        for(let i=0;i<samples;i++){
          Math.random=mulberry32(m.seed+i*12487);
          newMatch(m.seed,pilot,m,{zone:missions.indexOf(m)+1});
          while(!S.over && S.turn<=35){
            const plans=['NORMAL',m.level].map((level,s)=>sanitizePlan(s,aiPlan(s,{level})));
            for(const event of runTurn(plans)){}
          }
          total++;turns+=S.turn;
          const u=S.units[0];
          if(S.over && u.alive && !S.units[1].alive){
            wins++;cleared++;
            if(S.turn<=m.turns && u.hp*100>=u.maxHp*m.hp)stars++;
          }
        }
        row[pilot.frame]=Math.round(100*cleared/samples);
      }
      results.push({...row,'win%':Math.round(wins/total*100),'3★%':Math.round(stars/total*100),turns:(turns/total).toFixed(1)});
    }
  } finally {Math.random=original;}
  console.table(results);
}
