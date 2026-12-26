// Print the reference from the same catalogs and descriptions as the game.
const fs = require('node:fs');
const path = require('node:path');
const load = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = load('index.html').split('<script>')[1].split('</script>')[0];
const catalog = new Function([
  load('attributes.js'), load('systems.js'),
  script.slice(script.indexOf('const FRAMES='), script.indexOf('const ULT_SHORT=')),
  'return {WEAPONS,SKILLS,ULTS,weaponInfo,activeCounter};'
].join('\n'));
const {WEAPONS,SKILLS,ULTS,weaponInfo,activeCounter}=catalog();
const write = line=>console.log(line);
const tags = d=>d.tags.join('・');
const names = defs=>defs.map(d=>d.name).join('、')||'—';
const all = [...Object.values(WEAPONS),...Object.values(SKILLS),...Object.values(ULTS)];
write('# NEON PHANTOM　属性と対策一覧\n');
write('装備だけで得られるダメージ耐性はありません。防御や解除には、対応するスキルを使います。格納庫の「スキル」で「相手の装備から対策を探す」を開くと、使える対策を絞り込めます。\n');
write('## 発動してダメージを軽減するスキル\n');
write('| 名前 | 消費BIT | 効果 |\n| --- | ---: | --- |');
for(const d of Object.values(SKILLS)){
  if(d.guard||['fort','reflect','anchor'].includes(d.status))write('| '+d.name+' | '+d.ap+' | '+d.desc+' |');
}
write('\n## 属性で選ぶ解除・無効化・回避\n');
write('発動のタイミングや範囲はスキルごとに異なります。無効化できるのは該当する効果です。たとえばANCHORはRODのスタンを防いでも、電撃のダメージは受けます。\n');
write('| スキル | 対象の属性 | 対象装備 |\n| --- | --- | --- |');
for(const d of Object.values(SKILLS)){
  const effects=d.clears||d.blocks||d.sidestep;
  if(!effects)continue;
  const targets=all.filter(target=>activeCounter(d,target));
  write('| '+d.name+' | '+effects.join('・')+' | '+names(targets)+' |');
}
write('\n## 武器\n');
write('HEAVYの武器威力は近接85%、遠隔70%です。近接・遠隔の区分は攻撃時の距離で変わりません。\n');
write('| 名前 | 属性 | 消費BIT | 基準威力 | HEAVY | 攻撃の特徴 |\n| --- | --- | ---: | ---: | ---: | --- |');
for(const w of Object.values(WEAPONS)){
  write('| '+w.name+' | '+tags(w)+' | '+w.ap+' | '+w.dmg+' | '+weaponInfo(w,'HEAVY').hit+' | '+weaponInfo(w,'ASSAULT').desc+' |');
}
write('\n## スキル\n');
write('| 名前 | 属性 | 消費BIT | CD | 発動時の効果 |\n| --- | --- | ---: | ---: | --- |');
for(const sk of Object.values(SKILLS)){
  write('| '+sk.name+' | '+tags(sk)+' | '+sk.ap+' | '+sk.cd+' | '+sk.desc+' |');
}
write('\n## 必殺技\n');
write('| 名前 | 機体 | 属性 | 効果 |\n| --- | --- | --- | --- |');
for(const ult of Object.values(ULTS)){
  write('| '+ult.name+' | '+ult.frame+' | '+tags(ult)+' | '+ult.desc+' |');
}
