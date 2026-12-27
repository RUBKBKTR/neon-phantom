'use strict';

// Shared properties of attacks, statuses and active counters.
const traits=(tags,extra={})=>({tags:tags.split(' '),...extra});
// Every destructible tile (map value 2) is a wall, regardless of its creator.
const WALL_TAG='壁';
const WEAPON_TRAITS={
  CLEAVER:traits('近接 斬撃'), BATON:traits('近接 衝撃'), RAPTOR:traits('近接 斬撃'),
  SEVER:traits('近接 斬撃',{versus:{壁:2}}), FORK:traits('遠隔 弾丸'),
  DRIVER:traits('遠隔 弾丸 強制移動'), GLINT:traits('遠隔 光線 貫通'), DIODE:traits('遠隔 弾丸 電撃 放電'),
  HALO:traits('遠隔 光線'), TIDAL:traits('遠隔 波動'), CAGE:traits('遠隔 電撃'), SNARE:traits('遠隔 爆発'),
  NEON_BLADE:traits('近接 斬撃'),
  TWIN_TRIG:traits('遠隔 弾丸'),
  BOLT_RIFLE:traits('遠隔 光線 貫通'),
  VOID_SPIKE:traits('遠隔 罠 波動',{removable:true}),
  CLUSTER_B:traits('遠隔 爆発'),
  PILE_BNKR:traits('近接 衝撃 強制移動'),
  VORTEX_DASH:traits('近接 衝撃 強制移動'),
  BLOOD_SCY:traits('近接 斬撃 吸収'),
  RESONANCE:traits('遠隔 波動 貫通'),
  IMP_KNUCKLE:traits('近接 衝撃 強制移動'),
  SCATTER:traits('遠隔 弾丸'),
  INFERNO:traits('遠隔 炎',{removable:true}),
  SHOCK_ROD:traits('近接 電撃 スタン'),
  ARC_MORTAR:traits('遠隔 爆発'),
  HOWITZER:traits('遠隔 爆発'),
  LANCE:traits('近接 刺突 貫通',{versus:{壁:2}}),
  ROTOR:traits('近接 斬撃'),
  TALON:traits('近接 斬撃'),
  BREAKER:traits('近接 衝撃',{versus:{壁:'break'}}),
  MAGNET:traits('近接 電撃 強制移動'),
  RAIL:traits('遠隔 弾丸'),
  TRIDENT:traits('遠隔 弾丸'),
  LEECH:traits('遠隔 弾丸 吸収'),
  NEEDLE:traits('遠隔 弾丸 弱体',{removable:true}),
  PRISM:traits('遠隔 光線 貫通'),
  NOVA:traits('遠隔 爆発'),
  X_BOMB:traits('遠隔 爆発'),
  QUAKE:traits('遠隔 波動 衝撃'),
  COMET:traits('遠隔 爆発'),
  PULSE:traits('近接 波動')
};
const SKILL_TRAITS={
  MESH:traits('防御 壁',{status:'mesh',guard:18,filters:['弾丸','光線']}),
  BRACE:traits('防御 固定',{status:'brace',guard:20,filters:['近接']}),
  GROUND:traits('防御 壁',{status:'ground',guard:18,filters:['波動','電撃','爆発']}),
  BOOST:traits('強化 移動 充電'), FEINT:traits('強化 充電',{status:'feint'}), RELAY:traits('強化 充電 冷却'),
  DEGAUSS:traits('妨害 解除',{clears:['強化']}), LOCKON:traits('妨害 弱体',{debuff:'lockedTurn'}),
  BRAND:traits('妨害 弱体 爆発',{debuff:'brand',dealsDamage:true}),
  FLARE:traits('設置 炎',{dealsDamage:true,removable:true}),
  VORTEX:traits('近接 波動 強制移動',{dealsDamage:true}), CHIME:traits('近接 波動 貫通',{dealsDamage:true}),
  BLINK:traits('移動 転移'),
  REWIND:traits('移動 転移'),
  SHIELD:traits('防御 壁',{status:'shield',guard:24}),
  REPAIR:traits('回復'),
  JAMMER:traits('妨害 弱体',{removable:true}),
  HOOK:traits('遠隔 強制移動'),
  CHARGE:traits('強化 充電'),
  X_RAY:traits('強化 貫通',{status:'xray'}),
  WALL_GEN:traits('設置 壁',{removable:true}),
  SWAP:traits('移動 強制移動'),
  SILENCE:traits('妨害 弱体',{clears:['強化','防御'],debuff:'silencedTurn'}),
  MINE:traits('設置 罠 爆発',{dealsDamage:true,removable:true}),
  REFLECT:traits('防御 反射',{status:'reflect'}),
  ANCHOR:traits('防御 固定',{status:'anchor',blocks:['強制移動','スタン']}),
  OVERCLOCK:traits('強化 出力',{status:'overclock'}),
  BACKSTEP:traits('防御 移動',{status:'backstep',sidestep:['強制移動']}),
  PARRY:traits('防御 スタン',{status:'parryUntil'}),
  FORTIFY:traits('防御 壁',{status:'fort'}),
  SMOKE:traits('設置 煙',{removable:true}),
  BATTERY:traits('強化 充電'),
  DRAIN:traits('妨害 放電'),
  PURGE:traits('解除 回復',{clears:['弱体']}),
  PATCH:traits('回復 充電'),
  RESET:traits('強化 冷却'),
  AEGIS:traits('防御 壁',{status:'aegis',guard:7,versus:{波動:10}}),
  CAPACITOR:traits('強化 充電',{status:'capacitor'}),
  THORNS:traits('防御 反射',{status:'thorns'}),
  STASIS:traits('妨害 弱体',{debuff:'stasisTurn'}),
  SHORT:traits('妨害 解除',{clears:['防御']}),
  EMP:traits('近接 波動 電撃 弱体',{dealsDamage:true,removable:true}),
  REPULSE:traits('近接 波動 強制移動',{dealsDamage:true}),
  SONAR:traits('探知 波動',{clears:['罠','幻影']}),
  MELT:traits('解除 吸収',{clears:['壁']}),
  VENT:traits('解除 回復',{clears:['炎','煙']})
};
const ULT_TRAITS={
  COUNTER_RUSH:traits('反撃'), OVERDRIVE:traits('強化 移動'),
  IRON_WALL:traits('防御 壁'), GIGA_CANNON:traits('遠隔 光線 貫通',{dealsDamage:true}),
  PHANTOM_MIRAGE:traits('幻影',{removable:true}), STATIC_HAUNT:traits('弱体 呪い',{debuff:'haunt'}),
  SYSTEM_HACK:traits('妨害 解析'), ORBITAL_STRIKE:traits('遠隔 爆発',{dealsDamage:true})
};

function applyTraits(defs,catalog){
  for(const [key,def] of Object.entries(defs)){
    if(catalog[key])Object.assign(def,catalog[key]);
    if(!def.tags?.length||def.tags.some(tag=>!tag))
      throw Error('Missing or invalid attributes for '+key);
  }
}
function matchesTrait(def,tags){
  return !!def?.tags?.some(tag=>tags.includes(tag));
}
// Only a v11 recording had passive resistance. Keep the old mapping out
// of new equipment, combat, counter search and loadout descriptions.
const V11_RESIST={
  BLINK:'光線',REWIND:'爆発',SHIELD:'遠隔',REPAIR:'炎',JAMMER:'電撃',
  HOOK:'弾丸',CHARGE:'電撃',X_RAY:'光線',WALL_GEN:'衝撃',SWAP:'近接',
  SILENCE:'電撃',MINE:'罠',REFLECT:'光線',ANCHOR:'衝撃',OVERCLOCK:'炎',
  BACKSTEP:'斬撃',PARRY:'近接',FORTIFY:'爆発',SMOKE:'弾丸',BATTERY:'電撃',
  DRAIN:'光線',PURGE:'電撃',PATCH:'斬撃',RESET:'衝撃',AEGIS:'波動',
  CAPACITOR:'波動',THORNS:'近接',STASIS:'衝撃',SHORT:'遠隔',EMP:'電撃',
  REPULSE:'近接',SONAR:'波動',MELT:'爆発',VENT:'炎',
};
function replayV11Damage(t,amt,source){
  if(!source?.effect||source.side!==1-t.side||t.isDecoy)return amt;
  let tag,rate=0;
  for(const sk of t.skills){
    const key=V11_RESIST[sk.key];
    if(!source.effect.tags.includes(key))continue;
    const pct=key==='近接'||key==='遠隔'?10:20;
    if(pct>rate){tag=key;rate=pct;}
  }
  if(!rate)return amt;
  const result=Math.max(1,Math.round(amt*(100-rate)/100));
  if(result<amt)ev('resist',{side:t.side,tag,amount:amt-result});
  return result;
}

// Only called when a defensive skill is active. Never inspect the loadout.
function guardAmount(skill,attack){
  let amount=skill.guard;
  if(skill.versus&&attack)for(const tag of attack.tags){
    amount=Math.max(amount,skill.versus[tag]||0);
  }
  return amount;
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
  return DEBUFFS.filter(d=>{
    if(!matchesTrait(d,def.clears))return false;
    if(d.debuff==='haunt'||d.debuff==='brand')return !!u[d.debuff];
    if(d.debuff==='lockedTurn')return u.lockedTurn===S.turn;
    return u[d.debuff]>S.turn;
  });
}
function cleanse(u,def){
  for(const d of pendingDebuffs(u,def))u[d.debuff]=['haunt','brand'].includes(d.debuff)?null:0;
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
  for(const twin of S.decoys)if(twin&&hostile(twin.side,u.side)&&cheb(u,twin)<=radius&&matchesTrait(effectOf(twin,'PHANTOM_MIRAGE'),def.clears))killDecoy(twin,def.name);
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
  if(skill.sidestep&&(target.dmg||target.dealsDamage)&&matchesTrait(target,skill.sidestep))out.push('後退できない時は横回避');
  if(skill.blocks&&matchesTrait(target,skill.blocks))out.push(target.tags.filter(t=>skill.blocks.includes(t)).join('・')+'無効');
  return out.join(' / ');
}
function counterFor(skill,target){
  const effect=activeCounter(skill,target);
  if(!skill.guard||!(target.dmg||target.dealsDamage))return effect;
  if(skill.filters)return matchesTrait(target,skill.filters)?'このターン1回 −'+skill.guard:effect;
  const amount=guardAmount(skill,target);
  return (skill.status==='shield'?'次の1回':'このターン毎回')+' −'+amount;
}
function traitLine(def){
  return def.tags.join('・');
}
function traitBadges(def){
  return '<span class="affinities">'+def.tags.map(tag=>'<span class="affTag">'+tag+'</span>').join('')+'</span>';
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
  $('clearCounter').hidden=!def;
  let count=0;
  const ready=[];
  for(const card of $('cSkills').children){
    const sk=SKILLS[card.dataset.k];
    const answer=def?counterFor(sk,def):'';
    if(def&&!answer)card.dataset.noCounter='1';
    else delete card.dataset.noCounter;
    if(answer){count++;if(CFG.skills.includes(card.dataset.k))ready.push(sk.name);}
    card.querySelector('.counterNote').textContent=answer?'対策　'+answer:'';
  }
  refreshStock('cSkills');
  $('counterInfo').textContent=def?
    def.name+' の対策 '+count+'種　'+(ready.length?'装備中 '+ready.join(' / '):'未装備'):
    '相手の装備を選ぶと、発動して防げる効果や解除できる属性を表示します。';
}
