'use strict';
// Only the local player's loadout is gated. A replay or remote pilot can own
// different gear. The armory ledger is written before the reveal animation.
const Supply=(()=>{
  const all=type=>Object.keys(type==='weapon'?WEAPONS:SKILLS);
  const typeOf=key=>Object.hasOwn(WEAPONS,key)?'weapon':'skill';
  const def=key=>typeOf(key)==='weapon'?WEAPONS[key]:SKILLS[key];
  const starters=()=>new Set([...STARTERS.flatMap(c=>[c.weapon,...c.skills]),'SHIELD']);
  const ticket='<svg viewBox="0 0 30 22" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M2 2h26v5a4 4 0 0 0 0 8v5H2v-5a4 4 0 0 0 0-8zM19 4v3h2V4zm0 5v4h2V9zm0 6v3h2v-3zM8 7l4-2 4 2v7l-4 2-4-2z"/></svg>';
  function ledger(){
    const save=store('armory'),initial=starters();
    const found=Array.isArray(save?.items)?save.items.filter(k=>typeof k==='string'&&!initial.has(k)&&
      (Object.hasOwn(WEAPONS,k)||Object.hasOwn(SKILLS,k))):[];
    return {tickets:Number.isSafeInteger(save?.tickets)&&save.tickets>=0?save.tickets:5,items:[...new Set(found)]};
  }
  function inventory(data=ledger()){return new Set([...starters(),...data.items]);}
  const permitted=(cfg,owned=inventory())=>owned.has(cfg.weapon)&&cfg.skills.every(k=>owned.has(k));
  function migrate(cfg){
    if(permitted(cfg))return cfg;
    const owned=inventory(),base=STARTERS.find(s=>s.frame===cfg.frame);
    const skills=[...new Set([...cfg.skills.filter(k=>owned.has(k)),...base.skills])].slice(0,cfg.skills.length);
    return {...cfg,weapon:owned.has(cfg.weapon)?cfg.weapon:base.weapon,skills};
  }
  function grant(amount){
    const data=ledger();data.tickets+=amount;store('armory',data);sync();return amount;
  }
  function randomPilot(){
    const owned=inventory();
    return randomCfg(all('weapon').filter(k=>owned.has(k)),all('skill').filter(k=>owned.has(k)));
  }
  let type='weapon',origin=null,revealed=[],poolOpen=false;
  function sync(){
    const data=ledger(),owned=inventory(data);
    for(const b of document.querySelectorAll('[data-supply]')){
      b.innerHTML=ticket+'<span>ガチャ</span><strong>'+data.tickets+'</strong>';
      b.setAttribute('aria-label','装備ガチャ　チケット'+data.tickets+'枚');
    }
    for(const id of ['cWeapons','cSkills']){
      for(const card of $(id).children){
        const locked=!owned.has(card.dataset.k);
        card.classList.toggle('unowned',locked);
        if(locked)card.setAttribute('aria-label',def(card.dataset.k).name+'　'+traitLine(def(card.dataset.k))+'　未入手　ガチャを開く');
        else card.removeAttribute('aria-label');
        card.title=locked?'装備ガチャで入手できます':'';
      }
      refreshStock(id);
    }
  }
  let opening=null;
  function finishOpening(){
    clearTimeout(opening);opening=null;
    $('machine').classList.remove('opening');
    $('machine').inert=false;
  }
  function close(){
    finishOpening();
    $('supply').classList.remove('show');
    if(UI.screen==='setup'){refreshSetup();renderPresets();}
    if(UI.screen==='missions')Arcade.refreshBrief();
    origin?.focus({preventScroll:true});
  }
  function open(kind='weapon'){
    type=kind;origin=document.activeElement;revealed=[];poolOpen=false;
    $('supply').classList.add('show');render();
    $('supplyBack').focus({preventScroll:true});
  }
  function draw(n){
    if(revealed.length)return;
    const data=ledger(),owned=inventory(data),pool=all(type).filter(k=>!owned.has(k));
    if(![1,5].includes(n)||data.tickets<n||pool.length<n){render();return;}
    for(let i=0;i<n;i++){
      const pick=pool.splice(Math.floor(Math.random()*pool.length),1)[0];
      data.items.push(pick);revealed.push(pick);
    }
    data.tickets-=n;store('armory',data);
    poolOpen=false;sync();sound('ult');
    if(Arcade.reduced){render();return;}
    $('ticketCount').innerHTML=ticket+data.tickets+' 枚';
    $('machine').inert=true;
    $('machine').classList.add('opening');
    $('supplyPanel').scrollTop=0;
    opening=setTimeout(()=>{finishOpening();render();},560);
  }
  function wear(k,slot){
    if(!inventory().has(k))return;
    if(typeOf(k)==='weapon')CFG.weapon=k;
    else{
      const at=CFG.skills.indexOf(k);
      if(at!==-1)CFG.skills[at]=CFG.skills[slot];
      CFG.skills[slot]=k;CFG.skills=CFG.skills.filter(Boolean);
    }
    PS_ON=-1;refreshSetup();sound('ok');
    for(const b of $('dropCards').querySelectorAll('[data-wear]')){
      const weapon=typeOf(b.dataset.wear)==='weapon',i=+b.dataset.index;
      b.disabled=(weapon?CFG.weapon:CFG.skills[i])===b.dataset.wear;
      b.textContent=b.disabled?'装備中':weapon?'装備する':'枠'+(i+1)+'に装備';
    }
  }
  const info=k=>typeOf(k)==='weapon'?weaponInfo(WEAPONS[k],CFG.frame).desc:SKILLS[k].desc;
  function rewardCard(k,i){
    const w=def(k),weapon=typeOf(k)==='weapon';
    const meta=weapon?w.cat+' ・ '+w.ap+' BIT ・ '+weaponInfo(w,CFG.frame).hit+' DMG':SKILL_CAT[k][0]+' ・ '+w.ap+' BIT ・ CD '+w.cd;
    const button=(slot,text,equipped)=>'<button data-wear="'+k+'" data-index="'+slot+'" '+(equipped?'disabled':'')+'>'+(equipped?'装備中':text)+'</button>';
    return '<article class="received" style="--delay:'+i*65+'ms;--beam:'+(w.color||'#6dffce')+'">'+
      '<canvas width="140" height="140" data-item="'+k+'"></canvas><div><small>NEW　/　'+meta+'</small><h3>'+w.name+'</h3><p>'+info(k)+'</p>'+traitBadges(w)+'</div>'+
      '<div class="install">'+(weapon?button(0,'装備する',CFG.weapon===k):button(0,'枠1に装備',CFG.skills[0]===k)+button(1,'枠2に装備',CFG.skills[1]===k))+'</div></article>';
  }
  function render(){
    const data=ledger(),owned=inventory(data),keys=all(type),pool=keys.filter(k=>!owned.has(k));
    $('supply').dataset.kind=type;
    $('ticketCount').innerHTML=ticket+data.tickets+' 枚';
    for(const b of document.querySelectorAll('[data-pool]')){
      const category=all(b.dataset.pool);
      b.setAttribute('aria-pressed',b.dataset.pool===type);
      b.querySelector('small').textContent=category.filter(k=>owned.has(k)).length+' / '+category.length;
    }
    const panel=$('supplyPanel');
    $('machine').hidden=!!revealed.length;
    $('rewards').hidden=!revealed.length;
    $('supplyBack').setAttribute('aria-label','ガチャを閉じる');
    if(revealed.length){
      $('saveState').textContent=Object.hasOwn(_mem,'npx_armory')?'保存できません。この画面を閉じるまで有効です':'保存済み';
      $('dropCards').innerHTML=revealed.map(rewardCard).join('');
      for(const cv of $('dropCards').querySelectorAll('canvas'))drawMini(cv,type==='weapon'?'atk':'sk',cv.dataset.item);
      $('againSupply').focus({preventScroll:true});
    }else{
      $('poolName').textContent=type==='weapon'?'武器ガチャ':'スキルガチャ';
      $('poolCount').textContent=pool.length?'未入手 '+pool.length+' 種　/　重複なし':'すべて入手しました';
      $('supplyOdds').textContent=pool.length?'各装備の確率は 1/'+pool.length+'。1回ごとに入手済みの装備を除きます。':'このガチャの装備はすべて獲得済みです。';
      for(const n of [1,5]){
        const b=$('draw'+n);
        b.disabled=pool.length<n||data.tickets<n;
        b.innerHTML=n+'回引く <small>'+ticket+n+'</small>';
      }
      $('supplyList').hidden=!poolOpen;
      $('showPool').textContent=poolOpen?'排出一覧を閉じる　−':'排出一覧を見る　＋';
      $('showPool').setAttribute('aria-expanded',poolOpen);
      $('supplyList').innerHTML=pool.map(k=>'<details><summary>'+def(k).name+(ECHO_WEAPONS[k]||ECHO_SKILLS[k]?'<small> 今回の追加</small>':'')+'</summary><p>'+info(k)+'</p>'+traitBadges(def(k))+'</details>').join('');
      $('supplyList').scrollTop=0;
    }
    panel.scrollTop=0;
  }
  function key(e,k){
    if(!$('supply').classList.contains('show'))return false;
    if(k==='escape'){e.preventDefault();close();}
    if(e.repeat&&(k==='enter'||k===' '))e.preventDefault();
    if(k==='tab'){
      const items=Array.from($('supply').querySelectorAll('button:enabled,summary')).filter(b=>b.offsetWidth);
      const first=items[0],last=items.at(-1);
      if(!items.includes(e.target)||e.shiftKey&&e.target===first||!e.shiftKey&&e.target===last){
        e.preventDefault();(e.shiftKey?last:first).focus();
      }
    }
    return true;
  }
  function boot(){
    for(const b of document.querySelectorAll('[data-supply]'))b.onclick=()=>open();
    for(const b of document.querySelectorAll('[data-pool]'))b.onclick=()=>{
      type=b.dataset.pool;poolOpen=false;revealed=[];sound('select');render();
    };
    $('supplyBack').onclick=close;
    $('supplyDone').onclick=close;
    $('showPool').onclick=()=>{poolOpen=!poolOpen;render();if(poolOpen)$('supplyList').scrollIntoView({block:'nearest'});};
    $('draw1').onclick=()=>draw(1);
    $('draw5').onclick=()=>draw(5);
    $('againSupply').onclick=()=>{revealed=[];render();$('showPool').focus({preventScroll:true});};
    $('dropCards').onclick=e=>{const b=e.target.closest('button[data-wear]');if(b)wear(b.dataset.wear,+b.dataset.index);};
    window.addEventListener('storage',e=>{if(e.key==='npx_armory'){sync();if(!opening&&$('supply').classList.contains('show'))render();}});
    sync();
  }
  return {boot,open,key,sync,grant,permitted,migrate,randomPilot,inventory};
})();
