'use strict';
const Cockpit=(()=>{
// Use the same marks in prompts, plans, action choices and battle history.
const marks={
 move:'M4 12h16M12 4v16M9 6l3-3 3 3M6 9l-3 3 3 3m12 0 3-3-3-3M9 18l3 3 3-3',
 sword:'M8 14 17 4l4-1-1 5-10 9M5 12l7 7M8 16l-5 5M3 19l2 2',
 shield:'M12 2.5 4 6v6q0 5 8 9 8-4 8-9V6ZM8.5 11.5 11 14l4.5-5',
 blink:'M6 5l7 7-7 7M13 5l7 7-7 7M2 9h3m-4 6h4',
 backstep:'M4 5v14M14 5l-7 7 7 7M21 5l-7 7 7 7',
 swap:'M3 8h17l-5-5m6 13H4l5 5',
 hook:'M6 3h9v11a5 5 0 0 1-10 0v-4l4 4M15 6l5-3',
 mine:'M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3M6 12a6 6 0 1 1 12 0 6 6 0 1 1-12 0M11 12h2',
 counter:'M9 5l-6 6 6 6M4 11h9a7 7 0 0 1 7 7v2M18 2v6m-3-3h6',
 shot:'M12 2v5m0 10v5M2 12h5m10 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M11.8 12h.4',
 play:'M6 4 20 12 6 20Z',
 undo:'M9 5l-6 6 6 6M3 11h12a5 5 0 0 1 0 10h-3',
 wait:'M5 3h14M5 21h14M7 3v4l5 5-5 5v4M17 3v4l-5 5 5 5v4M9 18h6',
 log:'M5 3h14q1 0 1 1v16q0 1-1 1H5q-1 0-1-1V4q0-1 1-1ZM8 8h.2m3.3 0H16M8 12h.2m3.3 0H16M8 16h.2m3.3 0H15',
 menu:'M4 6h16M4 12h16M4 18h16',close:'m6 6 12 12m0-12L6 18',
 back:'M19 12H5m6-6-6 6 6 6',next:'M5 12h14m-6-6 6 6-6 6',sep:'M9 6l6 6-6 6',
 tools:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM17.5 14v7M14 17.5h7',
 zap:'M13 2 4 14h7l-1 8 10-13h-8z',
 help:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M9.4 9a2.7 2.7 0 1 1 4.3 2.2C12.5 12 12 12.4 12 14m0 3h.01',
 list:'m3 6 1.7 1.5L8 4m3 2h10M3 12l1.7 1.5L8 10m3 2h10M3 18l1.7 1.5L8 16m3 2h10',
 gear:'M3 7l6-4q3 5 6 0l6 4-2 5-2-1v10H7V11l-2 1ZM10 12h4',
 lesson:'M5 21V3q4-2 8 0t7 0v10q-3 2-7 0t-8 0',
 duel:'M2 3l4 1 12 12-2 2L3 6ZM14 19l5-5m-2 3 4 4M15 9l5-5h2l-1 4-4 4M9 15l-6 6m2-7 5 5',
 reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
};
function icon(id,w=19){
 return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(id==='play'?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" width="'+w+'" height="'+w+'"><path d="'+marks[id]+'"/></svg>';
}
marks.heal='M9 3h6v6h6v6h-6v6H9v-6H3V9h6z';
marks.wall='M2 5h20v14H2zM2 12h20M8 5v7m8-7v7m-4 0v7';
marks.star='M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z';
marks.eye='M2 12q10-16 20 0-10 16-20 0zM9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0';
marks.remove='M4 6h16M9 3h6M6 6l1 15h10l1-15M10 10v7m4-7v7';
marks.pulse='M2 12h4l4-9 4 18 4-9h4';
function skillMark(key){
  if(/SHIELD|ANCHOR|BRACE|GROUND|AEGIS|FORTIFY|MESH/.test(key))return 'shield';
  if(['SWAP','HOOK','MINE','BACKSTEP'].includes(key))return key.toLowerCase();
  if(/BLINK|BOOST|FEINT/.test(key))return 'blink';
  if(/REPAIR|PATCH|DRAIN/.test(key))return 'heal';
  if(/WALL/.test(key))return 'wall';
  if(/X_RAY|SONAR|SMOKE/.test(key))return 'eye';
  if(/PARRY|REFLECT|THORNS|REPULSE/.test(key))return 'counter';
  if(/REWIND|RESET/.test(key))return 'reset';
  if(/LOCKON|BRAND|FLARE/.test(key))return 'shot';
  return SKILLS[key]?.tgt==='none'?'zap':'pulse';
}
const weaponMark=u=>weaponFor(u).cat==='近接'?'sword':'shot';
const symbol=a=>icon(a.type==='skill'?skillMark(a.key):a.type==='attack'?weaponMark(S.units[0]):a.type==='ult'?'star':a.type==='move'?'move':'shield',15);
const expanded=()=>!$('actionKeys').hidden;
function expand(on){
  $('dock').classList.toggle('expanded',on);
  $('moreActions').setAttribute('aria-expanded',String(on));
  $('actionKeys').hidden=!on;
  if(on)$('actionKeys').querySelector('button:not(:disabled):not(#closeActions)')?.focus({preventScroll:true});
}
function label(id,key,text,small=''){
  const button=$(id);
  let slot=button.querySelector('.cmdLabel');
  if(!slot){
    slot=document.createElement('span');
    slot.className='cmdLabel';
    button.append(slot);
  }
  const html=icon(key,20)+'<span>'+(small?'<b>'+esc(text)+'</b>':esc(text))+(small?'<small>'+esc(small)+'</small>':'')+'</span>';
  if(slot.innerHTML!==html)slot.innerHTML=html;
  button.classList.toggle('long',text.length>=7);
  button.setAttribute('aria-label',text+(small?' '+small:''));
}
function refresh(planning,u,sim,skills,ult){
  const training=Arcade.training(),lesson=training&&planning?Arcade.lessonStep():null;
  const step=lesson?.[0]||'',guide=$('targetGuide');
  const w=weaponFor(u);
  expand(false);
  $('dock').hidden=!!UI.replay;
  $('lessonTitle').textContent=training?'訓練　'+S.turn+' / 2　　'+(S.turn===1?'移動と攻撃':'防御と連続攻撃'):'';
  $('dock').dataset.step=step;
  $('dock').classList.toggle('locked',!planning);
  $('dock').classList.toggle('empty',!UI.plan.length);
  $('dock').classList.toggle('choosing',!!UI.mode);
  $('dock').classList.toggle('first',training&&S.turn===1);
  const active=step==='move'||step==='atk';
  guide.hidden=!active;
  if(active){
    const move=step==='move';
    guide.style.setProperty('--cell',lesson[1]);
    guide.classList.toggle('enemy',!move);
    const msg=move?'ここをタップして移動を予約':S.turn===1?'敵をタップして攻撃を予約':UI.plan.length===1?'敵をタップして攻撃（3 BIT）':'もう一度タップして連続攻撃';
    $('touchGuide').innerHTML=icon(move?'move':'sword')+msg;
  }
  // The shield is the only skill offered by the second lesson.
  const sk=$('bSk0');
  if(step==='sk0')$('ctrl').append(sk);
  else if(sk.parentElement!==$('actionKeys'))$('actionKeys').prepend(sk);
  const us=$('bUlt');
  const swap=planning&&ult.decoy,twin=UI.actor==='d';
  const ultReady=planning&&!us.disabled;
  label('bUlt',swap?'reset':'star',swap?(twin?'本体へ':'分身へ'):KANA[ULT_SHORT[u.ult]]||ULT_SHORT[u.ult],
    swap?(twin?'分身を操作中':'本体を操作中'):u.ultUsed?'使用済み':ultReady?'発動可能':u.gauge>=GAUGE_MAX?ult.why:u.gauge+'%');
  label('bMove','move',sim.fort?'固定解除':'移動',sim.fort?'1 BIT':'1 BIT / マス');
  label('bAtk',weaponMark(u),'攻撃',w.ap+' BIT');
  for(const [i,k] of u.skills.entries()){
    const d=skillFor(k.key),st=skills[i];
    label('bSk'+i,skillMark(k.key),step==='sk0'?'シールドを予約':KANA[d.name]||d.name,
      step==='sk0'?'':st.ok?d.ap+' BIT':k.cd?'あと'+k.cd+'ターン':st.why==='SILENCED'?'封印中':st.why);
  }
  label('moreActions',UI.mode?'back':ultReady?'star':'tools',UI.mode?'選択をやめる':swap?(twin?'分身・ほか':'本体・ほか'):ultReady?'必殺技・ほか':'ほかの行動');
  $('moreActions').disabled=!planning;
  if(planning&&UI.mode){
    const aim=UI.mode==='move'?'移動先':UI.mode==='atk'?'攻撃先':'対象';
    label('bExec',UI.mode==='move'?'move':'shot',aim+'を選択');
  }else label('bExec',!planning||!UI.plan.length?'wait':'play',step==='exec'?(S.turn===1?'両者の予約を同時に実行':'防御と連続攻撃を実行'):
    !planning?(S.over?'対戦終了':S.phase==='wait'?'相手の入力待ち':'同時実行中'):UI.plan.length?'予約を実行':'このターンは待機');
  $('bExec').disabled=!planning||!!UI.mode||training&&step!=='exec';
  $('bExec').classList.toggle('waiting',!UI.plan.length);
  $('journalStatus').textContent=NET.on?'オンライン戦の制限時間は進みます。':UI.replay?'リプレイ':S.phase==='exec'?'閉じると対戦を再開します。':pauseMessage();
  status();
}
function status(){
  const executing=S.phase==='exec'&&UI.execPlan?.length;
  const hint=UI.mode||!UI.plan.length||(S.zone&&S.phase==='plan'&&fieldDanger(simAct()));
  $('dock').classList.toggle('showHint',!!hint&&!executing);
}
function quickHint(){return icon('move',16)+' 空きマスで移動　'+icon(weaponMark(S.units[0]),16)+' 敵で攻撃';}
let lastMoves=null;
function destinations(g,p){
  if(Arcade.training()||UI.hack||UI.replay||UI.busy||UI.actor==='d'||p.fort)return;
  const mv=budget(S.units[0],p).mv;
  if(!mv)return;
  const key=[S.turn,UI.plan.length,p.x,p.y,mv,...p.walls].join('.');
  if(lastMoves?.match!==S||lastMoves.key!==key)lastMoves={match:S,key,cells:moveCells(p.x,p.y,mv,p.walls)};
  g.save();g.fillStyle='#95f9ff91';
  for(const c of lastMoves.cells){
    if(seenAt(c.x,c.y,0)||S.map[c.y][c.x]===2)continue;
    g.beginPath();g.arc(cxOf(c.x),cxOf(c.y),C*.042,0,Math.PI*2);g.fill();
  }
  g.restore();
}
function layout(){
  const w=innerWidth,h=innerHeight,side=w>=535&&h<555;
  const stage=$('stage');
  stage.classList.toggle('wideDock',side);
  const width=Math.floor(side?Math.min((h-18)*14/15,w-304):Math.min(580,w-20,(h-(UI.replay?180:270))*14/15));
  stage.style.setProperty('--arena',Math.max(195,width)+'px');
}
function closeLog(){
  const el=$('journal');
  if(el.open)el.close();
  el.classList.remove('show');
  syncPause();
}
const resume=()=>new Promise(resolve=>$('journal').addEventListener('close',resolve,{once:true}));
function reset(){lastMoves=null;expand(false);closeLog();}
function wire(){
  const bar=$('flightBar');
  bar.insertBefore($('bThreat'),$('journalBtn'));
  bar.append($('bHelp2'),$('bQuit'));
  $('bThreat').innerHTML=icon('eye');$('bThreat').setAttribute('aria-label','相手の射程');
  $('bHelp2').innerHTML=icon('help');$('bHelp2').setAttribute('aria-label','遊び方');
  $('bQuit').innerHTML=icon('menu');
  $('journalBtn').innerHTML=icon('log',17)+'ログ';
  $('logClose').innerHTML=icon('close',16)+'閉じる';
  $('journalHeading').innerHTML=icon('log',20)+'バトルログ';
  $('journalBtn').onclick=()=>{
    const j=$('journal');j.classList.add('show');j.showModal();
    $('log').scrollTop=$('log').scrollHeight;
    syncPause();
  };
  $('logClose').onclick=closeLog;
  $('journal').oncancel=e=>{e.preventDefault();closeLog()};
  $('journal').onclick=e=>{
    if(e.target!==$('journal'))return;
    const b=e.target.getBoundingClientRect();
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeLog();
  };
  document.querySelectorAll('#hud .hp').forEach((el,i)=>{
    el.querySelector('.who').textContent=i?'相手':'自分';
    el.querySelector('.inspect').textContent='';
  });
  label('bUndo','undo','戻す');label('bReset','remove','全消去');label('closeActions','close','閉じる');
  $('moreActions').onclick=()=>{if(UI.mode)exitMode();else expand(true);sound('select');};
  $('closeActions').onclick=()=>{expand(false);$('moreActions').focus({preventScroll:true});sound('select')};
  $('touchGuide').onclick=()=>{
    if(!Arcade.training()||S.phase!=='plan')return;
    const [,x,y]=Arcade.lessonStep();
    if(x!==null)onBoardTap({x,y},true);
  };
  $('board').addEventListener('pointerdown',()=>expand(false),true);
}
return {wire,layout,refresh,status,expand,expanded,quickHint,symbol,reset,closeLog,resume,icon,destinations};
})();
