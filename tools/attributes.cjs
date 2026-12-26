// Print the reference from the same catalogs and descriptions as the game.
const fs = require('node:fs');
const path = require('node:path');
const load = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const script = load('index.html').split('<script>')[1].split('</script>')[0];
const catalog = new Function([
  load('attributes.js'), load('systems.js'),
  script.slice(script.indexOf('const FRAMES='), script.indexOf('const ULT_SHORT=')),
  'return {WEAPONS,SKILLS,ULTS,weaponInfo,resistLabel,RESIST_RATE,activeCounter};'
].join('\n'));
const {WEAPONS,SKILLS,ULTS,weaponInfo,resistLabel,RESIST_RATE,activeCounter}=catalog();
const write = line=>console.log(line);
const tags = d=>d.tags.join('・');
const names = defs=>defs.map(d=>d.name).join('、')||'—';
const all = [...Object.values(WEAPONS),...Object.values(SKILLS),...Object.values(ULTS)];
write('# NEON PHANTOM　属性とレジスト一覧\n');
write('スキルを装備すると、再使用を待っている間も対応する属性のダメージを軽減します。複数の耐性が当てはまるときは最大のものを1つだけ使います。属性は攻撃を放った距離で変わりません。\n');
write('格納庫の「スキル」で「相手の装備から対策を探す」を開くと、その相手に有効なカードを絞り込めます。\n');
write('## 軽減したい属性から選ぶ\n');
write('| 耐性 | 装備するスキル | 対象の攻撃 |\n| --- | --- | --- |');
for(const tag of Object.keys(RESIST_RATE)){
  const skills=Object.values(SKILLS).filter(d=>d.resist===tag);
  const targets=all.filter(d=>(d.dmg||d.dealsDamage)&&d.tags.includes(tag));
  write('| '+resistLabel(tag)+' | '+names(skills)+' | '+names(targets)+' |');
}
write('\n## 発動して解除・無効化できる効果\n');
write('発動のタイミングや範囲はスキルごとに異なります。無効化できるのは該当する効果です。たとえばANCHORはRODのスタンを防いでも、電撃のダメージは受けます。\n');
write('| スキル | 対象の属性 | 対象装備 |\n| --- | --- | --- |');
for(const d of Object.values(SKILLS)){
  const effects=d.clears||d.blocks;
  if(!effects)continue;
  const targets=all.filter(target=>activeCounter(d,target));
  write('| '+d.name+' | '+effects.join('・')+' | '+names(targets)+' |');
}
write('\n## 武器\n');
write('威力は機体・スキル・地形による補正前の基準値です。\n');
write('| 名前 | 属性 | 威力 | 攻撃の特徴 |\n| --- | --- | ---: | --- |');
for(const w of Object.values(WEAPONS)){
  write('| '+w.name+' | '+tags(w)+' | '+w.dmg+' | '+weaponInfo(w,'ASSAULT').desc+' |');
}
write('\n## スキル\n');
write('| 名前 | 属性 | 常時耐性 | 発動時の効果 |\n| --- | --- | --- | --- |');
for(const sk of Object.values(SKILLS)){
  write('| '+sk.name+' | '+tags(sk)+' | '+resistLabel(sk.resist)+' | '+sk.desc+' |');
}
write('\n## 必殺技\n');
write('| 名前 | 機体 | 属性 | 効果 |\n| --- | --- | --- | --- |');
for(const ult of Object.values(ULTS)){
  write('| '+ult.name+' | '+ult.frame+' | '+tags(ult)+' | '+ult.desc+' |');
}
