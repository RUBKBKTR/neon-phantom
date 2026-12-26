'use strict';

// A tag describes what an effect IS. "resist" is the passive granted to the
// wearer, "clears" is what using the skill removes. One definition may have
// all three. Damage uses the strongest matching rate, never their sum.
const RESIST_RATE={
  近接:10,遠隔:10,斬撃:20,衝撃:20,弾丸:20,光線:20,波動:20,爆発:20,電撃:20,炎:20,罠:20
};
const traits=(tags,resist=null,extra={})=>({tags:tags.split(' '),resist,...extra});
// Every destructible tile (map value 2) is a wall, regardless of its creator.
const WALL_TAG='壁';
const WEAPON_TRAITS={
  NEON_BLADE:traits('近接 斬撃'),
  TWIN_TRIG:traits('遠隔 弾丸'),
  BOLT_RIFLE:traits('遠隔 光線 貫通'),
  VOID_SPIKE:traits('遠隔 罠 波動',null,{removable:true}),
  CLUSTER_B:traits('遠隔 爆発'),
  PILE_BNKR:traits('近接 衝撃 強制移動'),
  VORTEX_DASH:traits('近接 衝撃 強制移動'),
  BLOOD_SCY:traits('近接 斬撃 吸収'),
  RESONANCE:traits('遠隔 波動 貫通'),
  IMP_KNUCKLE:traits('近接 衝撃 強制移動'),
  SCATTER:traits('遠隔 弾丸'),
  INFERNO:traits('遠隔 炎',null,{removable:true}),
  SHOCK_ROD:traits('近接 電撃 スタン'),
  ARC_MORTAR:traits('遠隔 爆発'),
  HOWITZER:traits('遠隔 爆発'),
  LANCE:traits('近接 刺突 貫通',null,{versus:{壁:2}}),
  ROTOR:traits('近接 斬撃'),
  TALON:traits('近接 斬撃'),
  BREAKER:traits('近接 衝撃',null,{versus:{壁:'break'}}),
  MAGNET:traits('近接 電撃 強制移動'),
  RAIL:traits('遠隔 弾丸'),
  TRIDENT:traits('遠隔 弾丸'),
  LEECH:traits('遠隔 弾丸 吸収'),
  NEEDLE:traits('遠隔 弾丸 弱体',null,{removable:true}),
  PRISM:traits('遠隔 光線 貫通'),
  NOVA:traits('遠隔 爆発'),
  X_BOMB:traits('遠隔 爆発'),
  QUAKE:traits('遠隔 波動 衝撃'),
  COMET:traits('遠隔 爆発'),
  PULSE:traits('近接 波動')
};
const SKILL_TRAITS={
  BLINK:traits('移動 転移','光線'),
  REWIND:traits('移動 転移','爆発'),
  SHIELD:traits('防御 壁','遠隔',{status:'shield'}),
  REPAIR:traits('回復','炎'),
  JAMMER:traits('妨害 弱体','電撃',{removable:true}),
  HOOK:traits('遠隔 強制移動','弾丸'),
  CHARGE:traits('強化 充電','電撃'),
  X_RAY:traits('強化 貫通','光線',{status:'xray'}),
  WALL_GEN:traits('設置 壁','衝撃',{removable:true}),
  SWAP:traits('移動 強制移動','近接'),
  SILENCE:traits('妨害 弱体','電撃',{clears:['強化','防御'],debuff:'silencedTurn'}),
  MINE:traits('設置 罠 爆発','罠',{dealsDamage:true,removable:true}),
  REFLECT:traits('防御 反射','光線',{status:'reflect'}),
  ANCHOR:traits('防御 固定','衝撃',{status:'anchor',blocks:['強制移動','スタン']}),
  OVERCLOCK:traits('強化 出力','炎',{status:'overclock'}),
  BACKSTEP:traits('防御 移動','斬撃',{status:'backstep'}),
  PARRY:traits('防御 スタン','近接',{status:'parryUntil'}),
  FORTIFY:traits('防御 壁','爆発',{status:'fort'}),
  SMOKE:traits('設置 煙','弾丸',{removable:true}),
  BATTERY:traits('強化 充電','電撃'),
  DRAIN:traits('妨害 放電','光線'),
  PURGE:traits('解除 回復','電撃',{clears:['弱体']}),
  PATCH:traits('回復 充電','斬撃'),
  RESET:traits('強化 冷却','衝撃'),
  AEGIS:traits('防御 壁','波動',{status:'aegis'}),
  CAPACITOR:traits('強化 充電','波動',{status:'capacitor'}),
  THORNS:traits('防御 反射','近接',{status:'thorns'}),
  STASIS:traits('妨害 弱体','衝撃',{debuff:'stasisTurn'}),
  SHORT:traits('妨害 解除','遠隔',{clears:['防御']}),
  EMP:traits('近接 波動 電撃 弱体','電撃',{dealsDamage:true,removable:true}),
  REPULSE:traits('近接 波動 強制移動','近接',{dealsDamage:true}),
  SONAR:traits('探知 波動','波動',{clears:['罠','幻影']}),
  MELT:traits('解除 吸収','爆発',{clears:['壁']}),
  VENT:traits('解除 回復','炎',{clears:['炎','煙']})
};
const ULT_TRAITS={
  COUNTER_RUSH:traits('反撃'), OVERDRIVE:traits('強化 移動'),
  IRON_WALL:traits('防御 壁'), GIGA_CANNON:traits('遠隔 光線 貫通',null,{dealsDamage:true}),
  PHANTOM_MIRAGE:traits('幻影',null,{removable:true}), STATIC_HAUNT:traits('弱体 呪い',null,{debuff:'haunt'}),
  SYSTEM_HACK:traits('妨害 解析'), ORBITAL_STRIKE:traits('遠隔 爆発',null,{dealsDamage:true})
};

function applyTraits(defs,catalog){
  for(const [key,def] of Object.entries(defs)){
    if(catalog[key])Object.assign(def,catalog[key]);
    if(!def.tags?.length||def.tags.some(tag=>!tag)||
       (catalog===SKILL_TRAITS||def.resist)&&!Object.hasOwn(RESIST_RATE,def.resist))
      throw Error('Missing or invalid attributes for '+key);
  }
}
function matchesTrait(def,tags){
  return !!def?.tags?.some(tag=>tags.includes(tag));
}
function resistanceFor(skills,attack){
  let tag=null,rate=0;
  for(const skill of skills){
    const resist=SKILLS[skill.key||skill].resist;
    const pct=RESIST_RATE[resist];
    if(pct>rate&&attack.tags.includes(resist)){tag=resist;rate=pct;}
  }
  return tag?{tag,rate}:null;
}
function reducedDamage(amt,rate){
  return Math.max(1,Math.round(amt*(100-rate)/100));
}
function resistDamage(t,amt,source){
  if(!S.attributes||!source?.effect||source.side!==1-t.side||t.isDecoy)return amt;
  const match=resistanceFor(t.skills,source.effect);
  if(!match)return amt;
  const result=reducedDamage(amt,match.rate);
  if(result<amt)ev('resist',{side:t.side,tag:match.tag,amount:amt-result});
  return result;
}

// Status metadata stays on the source definitions, so a new shield or
// displacement immunity does not require editing every opposing skill.
function statusActive(u,key){
  return key==='parryUntil'?u[key]>=S.step:!!u[key];
}
function blocksEffect(u,tag){
  if(!S.attributes)return u.anchor;
  return BLOCKERS.some(d=>d.blocks.includes(tag)&&statusActive(u,d.status));
}
function activeStatuses(u,tags){
  return BUFFS.filter(d=>matchesTrait(d,tags)&&statusActive(u,d.status));
}
function dispel(u,def){
  const list=activeStatuses(u,def.clears);
  for(const d of list)u[d.status]=d.status==='parryUntil'?-1:false;
  if(list.length)ev('status',{side:u.side,text:def.clears.join('・')+' 解除',...tk(u)});
  return list.length;
}
function pendingDebuffs(u,def){
  return DEBUFFS.filter(d=>matchesTrait(d,def.clears)&&
    (d.debuff==='haunt'?u.haunt:u[d.debuff]>S.turn));
}
function cleanse(u,def){
  for(const d of pendingDebuffs(u,def))u[d.debuff]=d.debuff==='haunt'?null:0;
  // Restore only the penalties. CHARGE, PATCH and other positive BIT stay.
  if(def.clears.includes('弱体')&&u.bitPenalty){
    u.nextApMod+=u.bitPenalty;u.bitPenalty=0;
    u.apNotes=(u.apNotes||[]).filter(note=>!note.includes(' -'));
  }
}

// Persistent objects keep their origin key, not a definition with functions.
// This also keeps structuredClone (HARD AI) and mirrored battles deterministic.
const FIELD_TYPES={mines:'MINE',spikes:'VOID_SPIKE',burns:'INFERNO',smokes:'SMOKE'};
function effectOf(obj,fallback){
  const key=obj.source||fallback;
  return WEAPONS[key]||SKILLS[key]||ULTS[key];
}
function clearArea(u,def,radius){
  for(const [field,origin] of Object.entries(FIELD_TYPES)){
    S[field]=S[field].filter(obj=>cheb(u,obj)>radius||!matchesTrait(effectOf(obj,origin),def.clears));
  }
  const twin=S.decoys[1-u.side];
  if(twin&&cheb(u,twin)<=radius&&matchesTrait(effectOf(twin,'PHANTOM_MIRAGE'),def.clears))killDecoy(twin,def.name);
}
function wallPower(w,power){
  const mult=w.versus?.[WALL_TAG];
  return mult==='break'?WALL_HP:power*(mult||1);
}

// The hangar uses the same matching rules as damage and effect removal.
// Only offer an answer when it has an interaction with the selected target.
function activeCounter(skill,target){
  const out=[];
  if(skill.clears&&matchesTrait(target,skill.clears)&&(target.status||target.debuff||target.removable)){
    out.push(target.tags.filter(t=>skill.clears.includes(t)).join('・')+'解除');
  }
  if(skill.blocks&&matchesTrait(target,skill.blocks))out.push(target.tags.filter(t=>skill.blocks.includes(t)).join('・')+'無効');
  return out.join(' / ');
}
function equippedResists(skills){
  return [...new Set(skills.map(s=>SKILLS[s.key||s].resist))];
}
function counterFor(skill,target){
  const passive=(target.dmg||target.dealsDamage)&&target.tags.includes(skill.resist);
  return [passive&&resistLabel(skill.resist),activeCounter(skill,target)].filter(Boolean).join(' / ');
}
function resistLabel(tag){
  return tag+' −'+RESIST_RATE[tag]+'%';
}
function traitLine(def){
  return def.tags.join('・')+(def.resist?'　耐性 '+resistLabel(def.resist):'');
}
function traitBadges(def){
  const labels=def.tags.map(tag=>'<span class="affTag">'+tag+'</span>');
  if(def.resist)labels.push('<span class="resistTag">耐性 '+resistLabel(def.resist)+'</span>');
  return '<span class="affinities">'+labels.join('')+'</span>';
}
function buildCounterPicker(){
  const menu=$('counterTarget');
  for(const [name,defs] of [['武器',WEAPONS],['スキル',SKILLS],['必殺技',ULTS]]){
    const group=document.createElement('optgroup');
    group.label=name;
    for(const [key,def] of Object.entries(defs)){
      if(!Object.values(SKILLS).some(sk=>counterFor(sk,def)))continue;
      const op=document.createElement('option');
      op.value=key;op.textContent=def.name+'  ·  '+def.tags.join(' / ');
      group.appendChild(op);
    }
    menu.appendChild(group);
  }
  menu.onchange=refreshCounterPicker;
  $('clearCounter').onclick=()=>{menu.value='';refreshCounterPicker();menu.focus();};
}
function refreshCounterPicker(){
  const key=$('counterTarget').value;
  const def=WEAPONS[key]||SKILLS[key]||ULTS[key];
  const equipped=equippedResists(CFG.skills);
  $('equippedResists').textContent=equipped.map(resistLabel).join('　');
  $('clearCounter').hidden=!def;
  let count=0;
  for(const card of $('cSkills').children){
    const sk=SKILLS[card.dataset.k];
    const answer=def?counterFor(sk,def):'';
    card.hidden=!!def&&!answer;
    if(answer)count++;
    card.querySelector('.counterNote').textContent=answer?'対策　'+answer:'';
  }
  const best=def&&(def.dmg||def.dealsDamage)&&resistanceFor(CFG.skills,def);
  const example=best&&def.dmg?'（基準 '+def.dmg+' → '+reducedDamage(def.dmg,best.rate)+'）':'';
  $('counterInfo').textContent=def?
    def.name+' の対策 '+count+'種'+(best?'　現在の軽減 '+best.rate+'%'+example:''):
    '耐性は装備中ずっと有効。重なるときは最大値を適用。';
}
