'use strict';
// Canonical board coordinates for all four seats. The same rules, equipment,
// AP validator and turn generator are used by the duel and team presenters.
const SquadRules=(()=>{
  const labels=['A1','B1','A2','B2'];
  const modes={
    solo:{name:'CPU戦',desc:'1人で2機を指揮',seats:[[0,2]]},
    duel:{name:'2人対戦',desc:'1人2機ずつ対決',seats:[[0,2],[1,3]]},
    coop:{name:'2人協力',desc:'2人でCPUに挑む',seats:[[0],[2]]},
    four:{name:'4人対戦',desc:'1人1機を操作',seats:[[0],[2],[1],[3]]}
  };
  function enemy(u){
    // Prefer a wounded rival when the extra travel is small.
    const score=t=>cheb(u,t)*2+t.hp/t.maxHp*4;
    return S.units.filter(t=>t.alive&&hostile(t.side,u.side)).sort((a,b)=>score(a)-score(b))[0];
  }
  function aimed(key){
    const d=SKILLS[key];
    return ['SWAP','JAMMER','SILENCE','STATIC_HAUNT','COUNTER_RUSH','SYSTEM_HACK'].includes(key)||d?.cat==='妨害'&&!d.local;
  }
  function auto(side){
    const u=S.units[side],target=enemy(u)?.side;
    if(!u.alive||target==null)return [];
    // Auto pilots cannot use a human's post-lock replanning window.
    const plan=aiPlanCore(side,{level:'NORMAL',target,noUlt:u.ult==='SYSTEM_HACK'});
    return sanitizePlan(side,plan.map(a=>aimed(a.key)?{...a,target}:a));
  }
  function start(seed,cfg){
    return newMatch(seed,cfg[0],cfg[1],{squad:cfg});
  }
  function result(){
    const a=S.units.some(u=>u.alive&&u.side%2===0);
    const b=S.units.some(u=>u.alive&&u.side%2===1);
    return a===b?null:a?0:1;
  }
  return {labels,modes,auto,start,result,aimed};
})();

const Team=(()=>{
  const {labels,modes}=SquadRules;
  const VERSION=1,colors=['#46efff','#ff528a','#5cffa9','#ffad50'];
  const root=()=>$('teams');
  const tag=i=>'<b class="sqTag" style="--id:'+colors[i]+'">'+labels[i]+'</b>';
  const btn=(cmd,name,cls='',disabled=false)=>'<button type="button" data-cmd="'+cmd+'" class="'+cls+'"'+(disabled?' disabled':'')+'>'+name+'</button>';
  const top=(exit,heading,sub,actions='')=>'<header class="sqTop">'+btn(exit,'‹','sqBack')+
    '<h2>'+heading+' <small>'+sub+'</small></h2>'+actions+btn('rules','遊び方','sqSoft')+'</header>';
  const panel=html=>'<div class="sqPage">'+html+'</div><dialog id="sqDialog"></dialog>';
  const copies=()=>labels.map(()=>[]);
  const cfgOf=c=>({frame:c.frame,weapon:c.weapon,skills:c.skills.slice(),ult:c.ult||ULT_OF(c.frame)[0],parts:validParts(c.parts),tone:validTone(c.tone)});
  const preset=i=>cfgOf({...STARTERS[i],parts:Parts.saved(STARTERS[i].frame),tone:toneOfFrame(STARTERS[i].frame)});
  let home,gear,mode,room,local,code,seat,members,ready,game,prior;
  const slots=()=>modes[mode].seats[seat];
  const myTeam=()=>slots()[0]%2;
  const ours=i=>i%2===myTeam();
  const sideName=i=>i%2?'BRAVO':'ALPHA';
  const seatFor=i=>modes[mode].seats.findIndex(ss=>ss.includes(i));
  const inGame=()=>!!game&&UI.screen==='teams';
  function open(back){
    home=back;
    const saved=store('squad');
    const first=myCfg();
    gear=[first,preset(first.frame==='GHOST'?3:2)].map((c,i)=>
      validCfg(saved?.[i])&&Supply.permitted(saved[i])?cfgOf({...saved[i],parts:Parts.saved(saved[i].frame)}):cfgOf(c));
    mode='solo';local=false;code='';
    prior={ev,C,BW,SPEED};
    root().onclick=e=>{
      const b=e.target.closest('button[data-cmd]');
      if(!b||b.disabled)return;
      sound('select');click(b.dataset.cmd);
    };
    lobby();
  }
  function stop(){
    if(game){
      clearInterval(game.timer);
      cancelAnimationFrame(game.raf);
      game=null;
      ev=prior.ev;C=prior.C;BW=prior.BW;SPEED=prior.SPEED;
      V.fx=[];V.parts=[];bgKey='';S=null;CUR=null;
    }
    room?.close();room=null;seat=0;members=[];ready=false;
    $('sqDialog')?.close();
  }
  function leave(){
    stop();root().replaceChildren();root().onclick=null;home();
  }
  function popup(title,content){
    const d=$('sqDialog');
    d.innerHTML='<div class="sqPopTitle"><h3>'+title+'</h3>'+btn('close','閉じる','sqSoft')+'</div>'+content;
    if(!d.open)d.showModal();
    d.scrollTop=0;
    paintCards(d);
  }
  function portrait(c,i){
    return '<canvas class="sqArt" width="224" height="224" data-frame="'+c.frame+'" data-team="'+(i%2)+'" data-parts="'+validParts(c.parts)+'" data-tone="'+(c.tone||'')+'" aria-hidden="true"></canvas>';
  }
  function paintCards(el){
    for(const cv of el.querySelectorAll('.sqArt')){
      const {frame,team,tone}=cv.dataset;
      const g=cv.getContext('2d');
      g.clearRect(0,0,224,224);
      drawMechFit(g,frame,null,PAL[team][frame],0,2,224,220,team==='0'?-1:1,0,{tone,noGlow:true,parts:+cv.dataset.parts});
    }
  }
  function info(c,skills=c.skills,ult=c.ult){
    const f=FRAMES[c.frame],w=WEAPONS[c.weapon],data=weaponInfo(w,c.frame);
    const item=(k,desc,meta,traits='')=>'<article><strong>'+k+'</strong> <em>'+meta+'</em><p>'+desc+'</p><small>'+traits+'</small></article>';
    return '<div class="sqSpecs">'+item(c.frame,f.pdesc,'HP '+f.hp+'　移動 '+f.mv,f.passive)+
      item(w.name,data.desc,w.ap+' BIT　威力 '+data.hit+'　'+w.rtag,w.tags.join(' ・ '))+
      skills.map(k=>{const d=SKILLS[k];return item(d.name,d.desc,d.ap+' BIT　CD '+d.cd,d.tags.join(' ・ '));}).join('')+
      (ult?item(ULTS[ult].name,ULTS[ult].desc,'必殺技'):'')+'</div>';
  }
  function edit(n){
    const c=gear[n],owned=Supply.inventory();
    function pick(label,key,keys,selected,defs){
      return '<label>'+label+'<select data-pick="'+key+'">'+keys.map(k=>'<option value="'+k+'"'+(k===selected?' selected':'')+'>'+defs[k].name+'</option>').join('')+'</select></label>';
    }
    const choices=d=>Object.keys(d).filter(k=>owned.has(k));
    const skills=choices(SKILLS);
    popup('機体 '+(n+1)+'　装備変更','<div class="sqEdit"><div>'+portrait(c,0)+btn('import:'+n,'格納庫から読込','sqSoft')+'</div><div>'+
      pick('機体','frame',Object.keys(FRAMES),c.frame,FRAMES)+pick('武器','weapon',choices(WEAPONS),c.weapon,WEAPONS)+
      [0,1].map(j=>pick('スキル '+(j+1),j,skills.filter(k=>k!==c.skills[1-j]),c.skills[j],SKILLS)).join('')+
      pick('必殺技','ult',ULT_OF(c.frame),c.ult,ULTS)+'</div></div><p>所持装備から選択 ・ 変更はチーム戦用に自動保存</p>'+info(c));
    for(const sel of $('sqDialog').querySelectorAll('select'))sel.onchange=()=>{
      const key=sel.dataset.pick;
      if(key==='frame')gear[n]=preset(STARTERS.findIndex(s=>s.frame===sel.value));
      else if(key==='0'||key==='1')c.skills[+key]=sel.value;
      else c[key]=sel.value;
      store('squad',gear);refreshKits();edit(n);
      $('sqDialog').querySelector('[data-pick="'+key+'"]').focus();
    };
  }
  function refreshKits(){
    const single=modes[mode].seats[0].length===1;
    $('sqKits').innerHTML=gear.map((c,i)=>'<article style="--id:'+colors[i*2]+'">'+portrait(c,0)+
      '<div><small>UNIT　0'+(i+1)+(i&&single?'　/　控え':'')+'</small><h3>'+c.frame+'</h3><strong>'+WEAPONS[c.weapon].name+
      '</strong><p>'+c.skills.map(k=>SKILLS[k].name).join(' / ')+'</p><em>ULT　'+ULTS[c.ult].name+'</em></div>'+
      btn('edit:'+i,'装備変更','sqSoft')+'</article>').join('');
    paintCards($('sqKits'));
  }
  function lobby(msg=''){
    stop();
    root().innerHTML=panel(top('home','TEAM BATTLE','チーム戦')+
      '<div class="sqHero"><div><small>TACTICAL　/　SQUAD MATCH</small><h1>2 <i>vs</i> 2</h1></div><p>4機が同時に行動。<br>相手の2機を撃破せよ。</p></div>'+
      '<nav class="sqModes">'+Object.entries(modes).map(([k,m])=>btn('mode:'+k,m.name+'<small>'+m.desc+'</small>',mode===k?'on':'')).join('')+'</nav>'+
      '<h4>出撃機体　<span>'+(modes[mode].seats[0].length===2?'2機の行動をそれぞれ予約':mode==='coop'?'各自の1機目で協力して出撃':'1機目で出撃。2人目は味方、3・4人目は相手')+'</span></h4>'+
      '<div id="sqKits"></div><div class="sqLaunch">'+btn('go',mode==='solo'?'CPU戦を開始　»':'ルームを作成　»','sqPrimary')+'</div>'+
      '<div class="sqJoin"><label>招待コード<input id="sqCode" placeholder="5文字" maxlength="5" value="'+esc(code)+'" autocapitalize="characters" autocomplete="off"></label>'+btn('join','参加する','sqSoft')+
      '<label><input id="sqLocal" type="checkbox" '+(local?'checked':'')+'> 同じブラウザの別タブで遊ぶ</label></div><p class="sqNote" role="status" id="sqNotice"></p>');
    refreshKits();$('sqNotice').textContent=msg;
    $('sqCode').oninput=e=>code=e.target.value.toUpperCase();
    $('sqLocal').onchange=e=>local=e.target.checked;
    root().scrollTop=0;
    if(document.readyState!=='complete')window.addEventListener('load',()=>paintCards(root()),{once:true});
  }
  function connect(host){
    if(!host&&!/^[A-Z0-9]{5}$/.test(code)){$('sqNotice').textContent='招待コードを5文字で入力してください。';return;}
    ready=false;seat=host?0:-1;
    members=host?[{id:'host',gear}]:[];
    room=new TeamRoom(host?roomCode():code,host,{
      error:lobby,drop:disconnected,data:receive,
      open(){if(host)roster();else room.send('host',{type:'join',version:VERSION,gear});}
    });
    root().innerHTML=panel(top('leave','TEAM BATTLE','通信中')+'<p class="sqNote">ルームに接続中…</p>');
    room.connect(local);
  }
  function broadcast(packet){
    if(room?.hosting)members.forEach((m,i)=>{if(i&&m)room.send(m.id,packet);});
  }
  function roster(){
    if(room.hosting)members.forEach((m,i)=>{
      if(i&&m)room.send(m.id,{type:'roster',mode,seat:i,pilots:members.map(p=>p?.gear.map(c=>c.frame)||null)});
    });
    const list=modes[mode].seats;
    const full=list.every((_,i)=>members[i]);
    ready=true;
    root().innerHTML=panel(top('leave','TEAM BATTLE',modes[mode].name)+
      '<div class="sqRoom"><small>'+(local?'別タブ専用':'オンライン')+'　/　招待コード</small><h1 id="sqRoomCode">'+room.code+'</h1>'+
      btn('copy','コードをコピー','sqSoft')+'<p>チーム戦の「参加する」から、このコードで合流できます。</p></div>'+
      '<div class="sqPlaces">'+list.map((ss,i)=>'<div class="'+(i===seat?'on':'')+'">'+ss.map(tag).join(' ')+' <b>'+(seat===i?'あなた':i?'PILOT '+(i+1):'ホスト')+'</b><span>'+
      (members[i]?(members[i].frames||members[i].gear.map(c=>c.frame)).slice(0,ss.length).join(' / '):'参加待ち…')+'</span></div>').join('')+'</div>'+
      '<div class="sqLaunch">'+(room.hosting?btn('start','対戦を開始　»','sqPrimary',!full):'<p>ホストの開始を待っています</p>')+'</div><p id="sqNotice" class="sqNote"></p>');
  }
  function disconnected(id){
    if(!room.hosting){lobby('ホストとの通信が切れました。');return;}
    const n=members.findIndex(m=>m?.id===id);
    if(n<1)return;
    members[n]=null;
    if(!game){roster();return;}
    broadcast({type:'drop',seat:n});
    lost(n);
  }
  function lost(n){
    game.cpu.add(n);
    game.message=modes[mode].seats[n].map(s=>labels[s]).join('・')+' が切断。CPUが引き継ぎます。';
    if(game.phase==='plan')checkLocks();
    if(game.phase==='hack')checkHacks();
    render();
  }
  function receive(id,p){
    if(room.hosting){
      const n=members.findIndex(m=>m?.id===id);
      if(p.type==='join'&&n<0){
        const free=modes[mode].seats.findIndex((ss,i)=>!members[i]);
        if(game||free<1||p.version!==VERSION||!Array.isArray(p.gear)||p.gear.length!==2||!p.gear.every(validCfg)){
          room.send(id,{type:'reject'});return;
        }
        members[free]={id,gear:p.gear.map(cfgOf)};
        roster();
      }else if(n>0&&game&&p.match===game.match)submit(n,p);
      return;
    }
    if(p.type==='reject')return lobby('満室、対戦中、またはバージョンが異なります。');
    if(p.type==='roster'&&!game&&Object.hasOwn(modes,p.mode)&&modes[p.mode].seats[p.seat]){
      seat=p.seat;mode=p.mode;
      if(!Array.isArray(p.pilots)||!p.pilots.every(v=>!v||Array.isArray(v)&&v.every(f=>typeof f==='string'&&Object.hasOwn(FRAMES,f))))return lobby('編成を読み込めません。');
      members=p.pilots.map(frames=>frames?{frames}:null);
      roster();return;
    }
    if(p.type==='start'&&ready&&!game&&Array.isArray(p.cfg)&&p.cfg.length===4&&p.cfg.every(validCfg)){
      begin(p.match,p.seed,p.cfg.map(cfgOf));return;
    }
    if(!game)return;
    if(p.type==='drop'&&modes[mode].seats[p.seat]){lost(p.seat);return;}
    if(p.match!==game.match)return;
    if(game.phase==='exec'&&p.turn>game.resolving){
      if(game.inbox.length<48)game.inbox.push(p);
      return;
    }
    if(p.turn!==S.turn)return;
    if(p.type==='mate'&&ours(p.side)&&S.units[p.side]){
      game.plans[p.side]=sanitizePlan(p.side,p.plan);render();
    }
    if(p.type==='hack'&&game.phase==='plan')replan(p.views);
    if(p.type==='next'&&Array.isArray(p.plans)&&p.plans.length===4)execute(p.plans);
  }
  function launch(){
    if(mode==='solo')members=[{id:'host',gear}];
    const cfg=labels.map((_,i)=>{
      const n=seatFor(i);
      if(n!==-1)return cfgOf(members[n].gear[modes[mode].seats[n].indexOf(i)]);
      // An advance guard and a ranged partner, varied each sortie.
      const f=i===1?'ASSAULT':'GHOST';
      const c=randomCfg(i===1?['NEON_BLADE','ROTOR','PILE_BNKR','VORTEX_DASH']:['RESONANCE','TWIN_TRIG','TRIDENT','HOWITZER']);
      return {...c,frame:f,ult:ULT_OF(f)[Math.floor(Math.random()*2)]};
    });
    const match=roomCode(),seed=(Math.random()*4294967296)>>>0;
    broadcast({type:'start',match,seed,cfg});
    begin(match,seed,cfg);
  }
  function begin(match,seed,cfg){
    if(room)room.playing=true;
    game={match,cpu:new Set([-1]),phase:'plan',plans:copies(),orders:[],queued:[],inbox:[],locked:false,
      views:[],answered:new Set(),active:slots()[0],floats:[],motion:{},log:[],message:'',focus:null,step:0};
    ev=event;
    C=96;BW=C*N;SPEED=store('fast')?2:1;
    V.fx=[];V.parts=[];bgKey='';
    SquadRules.start(seed,cfg);
    root().innerHTML=panel(top('quit','2 vs 2',modes[mode].name,btn('speed',SPEED+'×','sqSoft')+btn('log','履歴','sqSoft'))+
      '<div class="sqArena"><aside id="sqRoster"></aside><div class="sqField"><div id="sqBand"></div>'+
      '<canvas id="sqBoard" tabindex="0" aria-label="戦場 7×7" width="'+BW+'" height="'+BW+'"></canvas><p role="status" id="sqHint"></p></div>'+
      '<section id="sqControl"></section></div>');
    root().scrollTop=0;
    const canvas=$('sqBoard');
    canvas.onpointermove=e=>{if(e.pointerType!=='touch')game.hover=point(e);};
    canvas.onpointerleave=()=>game.hover=null;
    canvas.onclick=e=>chooseCell(point(e));
    canvas.oncontextmenu=e=>{e.preventDefault();cancel();};
    buildBackground(BW);
    game.raf=requestAnimationFrame(draw);
    planning();
  }
  function ownersAlive(){return slots().filter(i=>S.units[i].alive);}
  function controllable(){
    return ownersAlive().filter(i=>game.phase!=='hack'||game.views.some(v=>v.side===i));
  }
  function canAct(){
    return !game.locked&&['plan','hack'].includes(game.phase)&&controllable().includes(game.active);
  }
  function planning(){
    const g=game;
    clearInterval(g.timer);g.views=[];g.answered.clear();
    g.phase='plan';g.locked=false;g.plans=copies();g.orders=[];g.step=0;g.message='';
    select(ownersAlive()[0]??slots()[0]);
    while(g.inbox.length&&g.phase==='plan')receive('host',g.inbox.shift());
    if(seat===0){
      // A faster guest can finish the previous animation first.
      const queued=g.queued.splice(0);
      for(const {n,p} of queued)submit(n,p);
      checkLocks();
    }
  }
  function packet(type,data){return {type,turn:S.turn,match:game.match,...data};}
  function confirm(){
    if(!canAct())return;
    const g=game;
    g.locked=true;g.focus=null;g.message='';
    if(seat!==0)clearInterval(g.timer);
    const p=packet(g.phase==='hack'?'revised':'orders',{plans:g.plans.map((a,i)=>slots().includes(i)?a:[])});
    render();
    if(seat===0)submit(0,p);
    else room.send('host',p);
  }
  function submit(n,p){
    const g=game;
    if(!Array.isArray(p.plans)||p.plans.length!==4||!['revised','orders'].includes(p.type))return;
    if(g.phase==='exec'){
      if(p.turn===g.resolving+1&&!g.queued.some(e=>e.n===n))g.queued.push({n,p});
      return;
    }
    if(p.turn!==S.turn||g.cpu.has(n))return;
    const owned=modes[mode].seats[n].filter(i=>S.units[i].alive);
    if(p.type==='revised'&&g.phase==='hack'&&!g.answered.has(n)){
      for(const i of owned.filter(i=>isHack(g.orders[i]))){
        const mark=g.orders[i].find(a=>a.key==='SYSTEM_HACK');
        const other=sanitizePlan(i,p.plans[i]).filter(a=>a.type!=='ult');
        g.orders[i]=sanitizePlan(i,[mark,...other]);
      }
      g.answered.add(n);checkHacks();return;
    }
    if(g.phase!=='plan'||p.type!=='orders')return;
    for(const i of owned){
      if(g.orders[i])continue;
      const plan=g.orders[i]=sanitizePlan(i,p.plans[i]);
      const partner=seatFor(i^2);
      if(partner===n||!members[partner])continue;
      if(!partner){g.plans[i]=plan;render();}
      else room.send(members[partner].id,packet('mate',{side:i,plan}));
    }
    checkLocks();
  }
  function checkLocks(){
    const g=game;
    if(seat!==0||g.phase!=='plan')return;
    if(S.units.some(u=>u.alive&&!g.cpu.has(seatFor(u.side))&&!g.orders[u.side]))return;
    for(const u of S.units)if(!g.orders[u.side])g.orders[u.side]=SquadRules.auto(u.side);
    const views=[];
    g.orders.forEach((plan,i)=>{
      if(!isHack(plan)||g.cpu.has(seatFor(i)))return;
      const target=otherOf(S.units[i],plan.find(a=>a.key==='SYSTEM_HACK').target).side;
      views.push({side:i,target,plan:g.orders[target]});
    });
    if(!views.length){resolve();return;}
    g.hackers=views.map(v=>seatFor(v.side));
    const mine=n=>views.filter(v=>seatFor(v.side)===n);
    members.forEach((m,n)=>{if(m&&n&&mine(n).length)room.send(m.id,packet('hack',{views:mine(n)}));});
    replan(mine(0));
  }
  function replan(views){
    const g=game;
    g.phase='hack';g.views=views;g.locked=!views.length;g.expires=Date.now()+15000;
    if(views.length){
      for(const v of views)g.plans[v.side]=[...g.plans[v.side].filter(a=>a.key==='SYSTEM_HACK'),...g.plans[v.side].filter(a=>a.type!=='ult')];
      select(views[0].side);
    }
    render();
    g.timer=setInterval(()=>{
      if(!inGame()||game!==g||g.phase!=='hack')return;
      if(Date.now()>=g.expires){
        if(canAct())confirm();
        if(seat===0&&g.phase==='hack'&&Date.now()>=g.expires+1500)resolve();
      }else if($('sqSeconds'))$('sqSeconds').textContent=Math.ceil((g.expires-Date.now())/1000)+'s';
    },250);
  }
  function checkHacks(){
    if(!seat&&game.hackers.every(n=>game.cpu.has(n)||game.answered.has(n)))resolve();
  }
  function resolve(){
    broadcast(packet('next',{plans:game.orders}));
    execute(game.orders);
  }
  async function execute(plans){
    const g=game;
    if(!g||g.phase==='exec'||S.over)return;
    clearInterval(g.timer);
    g.resolving=S.turn;g.phase='exec';g.views=[];g.locked=true;g.focus=null;g.decoy=false;
    g.plans=S.units.map(u=>u.alive?sanitizePlan(u.side,plans[u.side]):[]);
    g.message='全機、行動開始';sound('exec');
    $('sqDialog').close();
    for(const y of runTurn(g.plans)){
      if(y.k==='step')g.step=y.i+1;
      if(y.k==='settle'||y.k==='turnStart'||y.k==='pause'){
        render();
        await sleep(y.k==='pause'?90:y.k==='turnStart'?(y.det?650:130):Math.min(620,y.ms));
        if(game!==g)return;
      }
    }
    if(!S.over){planning();return;}
    await sleep(360);
    if(game!==g)return;
    g.phase='over';g.message='作戦終了';
    const winner=SquadRules.result();
    // Local tabs share one career. Only the room owner should pay it out.
    if(!room?.channel||seat===0)g.reward=Arcade.record(winner===null?'draw':winner===myTeam()?'win':'lose',slots());
    render();results();
  }
  function results(){
    const winner=SquadRules.result();
    const prize=game.reward;
    const title=winner===null?'DRAW':winner===myTeam()?'VICTORY':'DEFEAT';
    sound(title==='VICTORY'?'win':'lose');
    popup('対戦結果','<div class="sqSummary"><h1>'+title+'</h1><p>'+S.turn+' ターン　/　'+(winner===null?'両チーム全滅':sideName(winner)+' の勝利')+'</p>'+
      (prize?'<p>+'+prize.xp+' XP　ガチャ券 +'+prize.tickets+(prize.loot?'　'+S.units[slots()[0]].frame+' 色追加「'+TONES[prize.loot].kana+'」':'')+'</p>':'<p>別タブ対戦の戦績と報酬はホスト側で記録します。</p>')+
      S.units.map((u,i)=>'<div>'+tag(i)+' '+u.frame+'<span>HP '+u.hp+'　与ダメージ '+S.stats[i].dealt+'</span></div>').join('')+
      '<div>'+btn('home','タイトル','sqSoft')+btn('leave','編成へ','sqSoft')+(room?'':btn('retry','再戦','sqPrimary'))+'</div></div>');
  }
  function select(i){
    game.active=i;game.decoy=false;game.message='';game.focus=null;game.hover=null;
    render();
  }
  function cancel(message=''){
    game.message=message;game.focus=null;game.hover=null;render();
  }
  function simulation(){
    const {active:i,plans,decoy}=game,u=S.units[i],body=simPlanFor(i,plans[i]);
    const sim=decoy&&body.D||body;
    return {u,body,sim,...budget(u,sim)};
  }
  function enqueue(...actions){
    const g=game,i=g.active,p=g.plans[i];
    const next=sanitizePlan(i,p.concat(actions.map(a=>g.decoy?{...a,d:1}:a)));
    if(next.length!==p.length+actions.length)return cancel('この行動は予約できません。BITと移動上限を確認してください。');
    g.plans[i]=next;
    if(!S.decoys[i]&&next.at(-1)?.key==='PHANTOM_MIRAGE')g.decoy=true;
    cancel();
    sound('ok');
  }
  function options(cmd){
    const {u,sim:s,mv}=simulation(),i=u.side;
    if(cmd==='move'){
      const bf=bfsFrom(s,(x,y)=>s.walls.has(y*N+x),mv,(x,y)=>seenAt(x,y,i));
      return {cmd,label:'移動先を選択',color:colors[i],cells:bf.order.slice(1).map(c=>({...c,path:pathDirs(bf.par,c)}))};
    }
    if(cmd==='unfort')return {action:{type:'unfort'}};
    const kind=cmd==='attack'?'atk':cmd==='ult'?'ult':'sk';
    const slot=+cmd,key=kind==='atk'?u.weapon:kind==='ult'?u.ult:u.skills[slot].key;
    const d=kind==='atk'?WEAPONS[key]:kind==='ult'?ULTS[key]:SKILLS[key];
    const action=kind==='atk'?{type:'attack'}:kind==='ult'?{type:'ult',key}:{type:'skill',key,slot};
    const target=SquadRules.aimed(key);
    const tgt=kind==='atk'?weaponTgt(u,s.xray):d.tgt;
    const color=kind==='atk'?'#ffb458':kind==='ult'?ULT_COLOR:'#6affbc';
    let cells=[];
    if(target)cells=actors().filter(t=>!ours(t.side)).map(t=>({x:t.x,y:t.y,target:t.side}));
    else if(tgt==='none')return {action};
    else if(tgt==='dir4'||tgt==='any'){
      for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(validOffset(d,x-s.x,y-s.y))cells.push({x,y});
    }else cells=targetOptions(s.x,s.y,tgt,d.range,i,key==='BLINK'||key==='SMOKE');
    return {cmd,label:d.name+'　'+(target?'対象の敵機を選択':'狙うマスを選択'),color,cells,action,kind,key,s};
  }
  function pickAction(cmd){
    if(!canAct()||root().querySelector('[data-cmd="act:'+cmd+'"]')?.disabled)return;
    if(game.focus?.cmd===cmd){cancel();return;}
    const f=options(cmd);
    if(!f.cells)return enqueue(f.action);
    if(!f.cells.length)return cancel('範囲内に選べるマスがありません。');
    game.focus=f;game.hover=null;render();
  }
  function point(e){
    const r=$('sqBoard').getBoundingClientRect();
    return {x:Math.floor((e.clientX-r.left)*N/r.width),y:Math.floor((e.clientY-r.top)*N/r.height)};
  }
  const same=(a,b)=>a&&b&&a.x===b.x&&a.y===b.y;
  function chooseCell(point){
    const f=game.focus;
    if(!f){
      const u=unitAt(point.x,point.y,-1);
      if(!u)return;
      if(canAct()&&controllable().includes(u.side)){
        select(u.side);game.decoy=!!u.isDecoy;render();
      }else inspect(u.side);
      return;
    }
    const c=f.cells.find(t=>same(t,point));
    if(!c){cancel('選択を解除しました。');return;}
    if(c.path){enqueue(...c.path.map(([dx,dy])=>({type:'move',dx,dy})));return;}
    if(c.target!=null){enqueue({...f.action,target:c.target});return;}
    enqueue({...f.action,rx:c.x-f.s.x,ry:c.y-f.s.y});
  }
  function inspect(i){
    const u=S.units[i],friend=ours(i);
    const skills=u.skills.map(s=>s.key).filter(k=>friend||u.revealed.includes(k));
    popup(tag(i)+' '+u.frame,'<p>HP '+u.hp+' / '+u.maxHp+'　'+u.ap+' BIT　'+(u.ultUsed?'ULT 使用済':'ULT '+u.gauge+'%')+'　'+
      (friend?'装備一覧':'敵のスキルと必殺技は使用後に公開')+'</p>'+
      info(u,skills,friend||u.ultUsed?u.ult:null));
  }
  function card(i){
    const u=S.units[i],active=i===game.active&&u.alive&&game.phase!=='exec';
    const status=[u.shield?'盾':'',u.fort?'砦':'',u.haunt?'HUNT':'',u.stunned?'スタン':'',u.silencedTurn===S.turn?'封印':''].filter(Boolean).join(' ');
    return '<div class="sqPilot '+(active?'on':'')+(u.alive?'':' down')+'" style="--id:'+colors[i]+'">'+
      btn('pilot:'+i,portrait(u,i)+'<span>'+tag(i)+' '+u.frame+'<small>'+WEAPONS[u.weapon].name+'</small>'+
      '<em>'+(u.alive?'HP '+u.hp+'<span class="sqMax"> / '+u.maxHp+'</span>':'撃破')+' <b>'+status+'</b></em><i><u style="width:'+100*u.hp/u.maxHp+'%"></u></i>'+
      '<small>'+(u.ultUsed?'ULT USED':'ULT '+u.gauge+'%')+'　'+(game.cpu.has(seatFor(i))?'CPU':slots().includes(i)?'自機':ours(i)?'味方':'敵機')+'</small></span>')+
      btn('info:'+i,'ⓘ','sqInfo')+'</div>';
  }
  function actLabel(a,i){
    const dir=a.type==='move'?ARROW8[dirIndex(a.dx,a.dy)]:a.rx||a.ry?ARROW8[dirIndex(a.rx,a.ry)]:'';
    const n=a.type==='move'?'':a.type==='attack'?WEAPONS[S.units[i].weapon].name:a.type==='skill'?SKILLS[a.key].name:a.type==='ult'?ULTS[a.key].name:'解除';
    return (a.d?'◇':'')+n+dir+(a.target!=null&&a.type!=='move'&&a.type!=='attack'?' '+labels[a.target]:'');
  }
  function strip(i,plan){
    return '<div class="sqStrip">'+tag(i)+'<div>'+(plan.length?plan.map((a,j)=>'<b class="'+(game.phase==='exec'&&game.step===j+1?'on':'')+'">'+actLabel(a,i)+'</b>').join(''):
      !S.units[i].alive?'撃破':slots().includes(i)?'未予約':'味方の確定待ち')+'</div></div>';
  }
  // Compare only the two known orders. An occupied enemy tile is still a
  // legitimate prediction, so this advisory never prevents confirmation.
  function overlap(){
    const i=myTeam(),j=i+2;
    if(!S.units[i].alive||!S.units[j].alive)return '';
    const paths=[i,j].map(s=>simPlanFor(s,game.plans[s]).steps);
    const pos=[S.units[i],S.units[j]];
    for(let k=0;k<Math.max(...paths.map(p=>p.length));k++){
      const [a,b]=paths.map((path,n)=>path[k]?.to||pos[n]);
      if(same(a,b)||same(a,pos[1])&&same(b,pos[0]))return (k+1)+'手目に味方と移動先が重なります。';
      pos[0]=a;pos[1]=b;
    }
    return '';
  }
  function render(){
    if(!game)return;
    const g=game,i=g.active,u=S.units[i],p=g.plans[i],team=myTeam();
    const acting=canAct(),exec=g.phase==='exec',hack=g.phase==='hack';
    const group=j=>'<div><h4>'+sideName(j)+' <span>'+(ours(j)?'味方':'相手')+'</span></h4>'+card(j)+card(j+2)+'</div>';
    $('sqRoster').innerHTML=group(team)+group(1-team);
    paintCards($('sqRoster'));
    $('sqBand').innerHTML='<strong>TURN　'+pad2(S.turn)+'</strong><b>'+(S.over?'FINISH':exec?'STEP　'+pad2(g.step):hack?'HACK　<span id="sqSeconds">'+Math.max(0,Math.ceil((g.expires-Date.now())/1000))+'s</span>':g.locked?'WAITING':'PLANNING')+'</b><span>'+sideName(team)+'</span>';
    const conflict=acting&&overlap();
    const hint=g.focus?g.focus.label+'　/　再選択で解除':g.message||conflict||(exec?'行動を実行中':g.locked?'他のプレイヤーの確定を待っています。':!u.alive?'味方の戦いを観戦中':slots().length===2?'機体を切り替えて行動を予約。両機の確定で同時に実行。':'行動を予約し、確定すると味方にも共有されます。');
    $('sqHint').textContent=hint;
    $('sqHint').classList.toggle('sqWarning',!!conflict&&!g.focus&&!g.message);
    let html='';
    if(acting){
      const {body,sim,ap,mv}=simulation(),w=WEAPONS[u.weapon];
      const act=(cmd,name,meta,off=false)=>btn('act:'+cmd,name+'<small>'+meta+'</small>','sqAct '+(String(cmd)===g.focus?.cmd?'on':''),off);
      html+='<div class="sqSwitch">'+slots().map(s=>btn('pilot:'+s,tag(s)+' '+S.units[s].frame,i===s?'on':'',!controllable().includes(s))).join('')+
        (body.D?btn('twin',g.decoy?'本体へ':'分身へ','sqSoft'):'')+'</div>'+
        '<div class="sqBudget">'+tag(i)+' <b>'+(g.decoy?'分身　':'')+ap+' BIT</b><span>移動 残り '+(sim.fort?0:mv)+'</span></div>'+
        '<div class="sqCommands">'+(sim.fort?act('unfort','固定解除','1 BIT',!ap):act('move','移動','1 BIT / マス',!mv))+
        act('attack',w.name,w.ap+' BIT ・ 威力 '+weaponInfo(w,u.frame).hit,ap<w.ap||sim.fort&&w.kind==='dash')+
        u.skills.map((sk,j)=>{
          const d=SKILLS[sk.key],why=u.silencedTurn===S.turn?'封印':sk.cd?'CD '+sk.cd:sim.used.has(sk.key)?'予約済':sim.fort&&['BLINK','REWIND','SWAP'].includes(sk.key)?'固定中':'';
          return act(j,d.name,why||d.ap+' BIT',!!why||ap<d.ap);
        }).join('')+
        act('ult','ULT　'+ULTS[u.ult].name,u.ultUsed?'使用済':body.ult?'予約済':u.gauge+'%',u.ultUsed||body.ult||u.gauge<100||g.decoy||u.ult==='GIGA_CANNON'&&sim.mv>0)+'</div>';
    }else{
      html+='<div class="sqWait"><strong>'+(S.over?'FINISH':exec?'EXECUTE':!u.alive?'WATCH':'STANDBY')+'</strong><p>'+esc(hint)+'</p></div>';
    }
    html+='<div class="sqQueue">'+strip(team,g.plans[team])+strip(team+2,g.plans[team+2])+'</div>';
    if(hack)for(const v of g.views)html+='<p>傍受した予約</p>'+strip(v.target,v.plan);
    if(acting){
      const empty=p.length<=(hack?1:0);
      html+='<div class="sqTools">'+btn('undo','↶ 1手戻す','sqSoft',empty)+btn('clear','消去','sqSoft',empty)+btn('auto','おまかせ','sqSoft',hack)+'</div>'+
        btn('confirm',hack?'再確定　»':controllable().length===2?'2機の行動を確定　»':'行動を確定　»','sqPrimary');
    }else if(g.phase==='over')html+=btn('result','結果を見る','sqPrimary');
    html+='<div class="sqLast">'+(g.log.length?esc(g.log.at(-1)):'ⓘ で各機体の装備と効果を確認')+'</div>';
    $('sqControl').innerHTML=html;
  }
  function event(type,d={}){
    if(!game)return;
    const g=game,i=d.side,t=now(),u=S.units[i],dk=d.dk||CUR?.isDecoy&&CUR.side===i;
    const actor=dk?S.decoys[i]||u:u;
    sound(type);
    if(type==='fx'){spawnWeaponFx(d);return;}
    if(type==='flux'){addFx({...d,kind:'flux',dur:580});return;}
    if(d.from&&d.to)g.motion[i+(dk?'d':'')]={from:d.from,t};
    if(type==='action'||type==='ult')g.motion[i+(dk?'d':'')]={action:true,t};
    const text={
      action:d.name,ult:ULTS[d.key]?.name,miss:'MISS',down:'撃破',stun:'スタン',
      damage:'−'+d.amount,heal:'+'+d.amount,guts:'GUTS!',wallGen:'壁を生成',wallBreak:'壁を破壊',
      clash:'衝突',block:'GUARD',smokeBlock:'MISS',cancel:'行動中断',parry:'PARRY',
      fail:d.text,status:d.text,backstep:'回避',decoyDown:'分身消滅',mirage:'分身出現',bump:'移動失敗',
      hauntDodge:'回避',momentumGuard:'GUARD',mineBoom:'地雷起爆',hackLog:'HACK'
    }[type];
    if(text){
      g.message=(i!=null?labels[i]+'　':'')+text;
      g.log.push('T'+pad2(S.turn)+'　'+g.message);
      if(g.log.length>100)g.log.shift();
    }
    if(['damage','heal','guts','block','stun','down','miss','parry','smokeBlock','momentumGuard','bump','ult'].includes(type)){
      const color=type==='damage'||type==='down'?'#ff698c':type==='heal'?'#60ff9e':'#ffe375';
      g.floats.push({x:actor.x,y:actor.y,t,color,text});
      if(type==='damage'||type==='down'){
        sparks(cxOf(actor.x),cxOf(actor.y),color,18,5,{life:20});
        addFx({kind:'burst',x:actor.x,y:actor.y,color,dur:400,small:type!=='down'});
      }
    }
  }
  function paintPath(ctx,steps,color,weapon){
    if(!steps.length)return;
    ctx.save();
    ctx.strokeStyle=color;ctx.lineWidth=4;ctx.setLineDash([8,5]);
    ctx.beginPath();ctx.moveTo(cxOf(steps[0].from.x),cxOf(steps[0].from.y));
    for(const {to} of steps)ctx.lineTo(cxOf(to.x),cxOf(to.y));
    ctx.stroke();ctx.setLineDash([]);
    steps.forEach(({to,a,from,xray},j)=>{
      if(a.type==='attack'){
        const geo=previewGeom('atk',weapon,from.x,from.y,from.x+a.rx,from.y+a.ry,xray);
        drawGeom(ctx,geo,color,false);
      }
      if(!same(to,from))numBadge(ctx,to.x,to.y,j+1,color);
    });
    ctx.restore();
  }
  function drawPlans(ctx){
    const g=game,f=g.focus;
    for(const i of [myTeam(),myTeam()+2]){
      if(!S.units[i].alive)continue;
      const body=simPlanFor(i,g.plans[i]);
      for(const a of [body,body.D].filter(Boolean)){
        const color=a.isD?'#bd91ff':colors[i];
        paintPath(ctx,a.steps,color,S.units[i].weapon);
        if(i===g.active&&!!a.isD===g.decoy)bracket(ctx,a.x,a.y,color,1,4);
      }
    }
    if(!f)return;
    const col=f.color;
    for(const c of f.cells){
      ctx.fillStyle=hexA(col,same(c,g.hover)?.38:.14);ctx.fillRect(c.x*C+3,c.y*C+3,C-6,C-6);
      bracket(ctx,c.x,c.y,col,.85,4);
      if(c.path)numBadge(ctx,c.x,c.y,c.path.length,col);
    }
    const hover=f.cells.find(c=>same(c,g.hover));
    if(!hover)return;
    if(hover.path){
      let {x,y}=simulation().sim;
      paintPath(ctx,hover.path.map(([dx,dy])=>{const from={x,y};x+=dx;y+=dy;return {from,to:{x,y},a:{type:'move'}};}),col);
    }else if(hover.target==null)drawGeom(ctx,previewGeom(f.kind,f.key,f.s.x,f.s.y,hover.x,hover.y,f.s.xray),col,true);
  }
  function draw(t){
    const g=game;
    if(!g)return;
    g.raf=requestAnimationFrame(draw);
    if(t-g.last<26)return;
    const dt=Math.min(.06,(t-(g.last||t))/1000);
    g.last=t;
    const ctx=$('sqBoard').getContext('2d');
    const clock=Arcade.reduced?0:t;
    ctx.save();
    ctx.drawImage(bgCanvas,0,0,BW,BW);
    drawArenaLive(ctx,clock);drawWallsLive(ctx,clock);drawSpikes(ctx,clock);drawHazards(ctx,clock,myTeam());
    if(['plan','hack'].includes(g.phase))drawPlans(ctx);
    for(const u of actors().sort((a,b)=>a.y-b.y)){
      const i=u.side,color=colors[i],twin=u.isDecoy&&ours(i);
      const m=g.motion[i+(u.isDecoy?'d':'')],p=m?Math.min(1,Math.max(0,(t-m.t)*SPEED/245)):1;
      const x=cxOf(m?.from?lerp(m.from.x,u.x,easeOut(p)):u.x),y=cxOf(m?.from?lerp(m.from.y,u.y,easeOut(p)):u.y);
      const moving=m?.from&&p<1;
      ctx.save();
      ctx.shadowColor=color;ctx.shadowBlur=12;
      ctx.fillStyle=hexA(color,.24);ctx.strokeStyle=color;ctx.lineWidth=3;
      ctx.beginPath();ctx.ellipse(x,y+C*.27,C*.41,C*.15,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.shadowBlur=0;
      if(i===g.active&&canAct()&&!!u.isDecoy===g.decoy)bracket(ctx,u.x,u.y,color,1,2);
      drawMech(ctx,u.frame,u.weapon,PAL[i%2][u.frame],x,y+C*.01,C*.68,i%2?-1:1,clock,{
        state:moving?'walk':m?.action&&p<1?'attack':'idle',dir:facingName(u.facing),
        parts:(u.owner||u).parts,tone:(u.owner||u).tone,seed:i,alpha:twin?.65:1,stun:u.stunned
      });
      if(u.shield||u.fort||u.iron){
        ctx.strokeStyle=u.iron?'#ffe375':color;ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,y,C*.44,0,2*Math.PI);ctx.stroke();
      }
      ctx.fillStyle=color;ctx.fillRect(x-C*.47,y-C*.47,34,22);
      ctx.fillStyle='#06132b';ctx.font='900 18px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(twin?'◇':labels[i],x-C*.47+17,y-C*.47+11);
      ctx.fillRect(x-38,y+36,76,8);ctx.fillStyle=color;ctx.fillRect(x-37,y+37,74*(u.owner||u).hp/u.maxHp,6);
      ctx.restore();
    }
    drawFxAll(ctx,clock);drawParticles(ctx,dt);
    g.floats=g.floats.filter(f=>t-f.t<820);
    g.floats.forEach((f,j)=>{
      const q=(t-f.t)/820,offset=g.floats.slice(0,j).filter(c=>same(f,c)).length;
      ctx.globalAlpha=Math.min(1,2*(1-q));ctx.font='900 29px sans-serif';ctx.textAlign='center';
      const x=clamp(cxOf(f.x),59,BW-59),y=clamp(cxOf(f.y)-10-q*42+offset*26,27,BW-8);
      ctx.lineWidth=6;ctx.strokeStyle='#050d23';ctx.fillStyle=f.color;
      ctx.strokeText(f.text,x,y);ctx.fillText(f.text,x,y);
    });
    ctx.restore();
  }
  function click(command){
    const [cmd,param]=command.split(':'),n=+param;
    if(cmd==='home')return leave();
    if(cmd==='close')return $('sqDialog').close();
    if(cmd==='leave')return lobby();
    if(cmd==='mode'){mode=param;lobby();return;}
    if(cmd==='go')return mode==='solo'?launch():connect(true);
    if(cmd==='join')return connect(false);
    if(cmd==='edit')return edit(n);
    if(cmd==='import'){gear[n]=cfgOf(myCfg());store('squad',gear);refreshKits();return edit(n);}
    if(cmd==='copy'){
      navigator.clipboard?.writeText(room.code).then(()=>{if($('sqNotice'))$('sqNotice').textContent='コピーしました。';}).catch(()=>{});
      return;
    }
    if(cmd==='start')return launch();
    if(cmd==='rules')return popup('チーム戦の遊び方','<div class="sqSpecs">'+
      '<article><strong>勝利条件</strong><p>敵の2機を撃破すれば勝利。同じ手で両陣営が全滅すると引き分けです。味方には攻撃・地雷のダメージが入りません。</p></article>'+
      '<article><strong>予約と連携</strong><p>自機を選び、移動・武器・スキルを選んでマスを指定。1機ごとにBITを使い、確定で全機が1手ずつ同時に行動します。味方の確定済み予約は共有されます。</p><p>単体の妨害は敵をタップして指定。対象が撃破済みなら残る敵を狙います。必殺技は1機につき1回。HACKは指定した敵1機の行動を見て15秒間、自機の予約を変更できます。</p></article>'+
      '<article><strong>移動と衝突</strong><p>ほかの機体がいるマスも指定できます。相手が動かなければ移動失敗。敵と同じマスに進むか、すれ違うと両者に10ダメージとスタン。味方同士の衝突ではダメージなし。</p></article>'+
      '<article><strong>操作</strong><p>ⓘ で装備詳細。おまかせで選択中の機体に行動案を設定。PCは Q で機体切替、M で移動、A で攻撃、1・2 でスキル、U で必殺技、Z で戻す、Enter で確定。</p></article></div>');
    if(!game)return;
    const g=game,i=g.active;
    if(cmd==='quit')return popup('出撃を終了しますか？','<p>'+(room?.hosting?'ルームを閉じ、全員の対戦を終了します。':room?'退出するとCPUが操作を引き継ぎます。':'この対戦の途中経過は保存されません。')+'</p><div class="sqLaunch">'+btn('close','続ける','sqSoft')+btn('leave','編成に戻る','sqSoft')+'</div>');
    if(cmd==='result')return results();
    if(cmd==='retry'){stop();launch();return;}
    if(cmd==='speed'){
      SPEED=SPEED===1?2:1;store('fast',SPEED===2);root().querySelector('[data-cmd="speed"]').textContent=SPEED+'×';return;
    }
    if(cmd==='log')return popup('行動履歴','<div class="sqSpecs">'+(g.log.slice().reverse().map(s=>'<p>'+esc(s)+'</p>').join('')||'<p>まだ行動はありません。</p>')+'</div>');
    if(cmd==='info')return inspect(n);
    if(cmd==='pilot')return canAct()&&controllable().includes(n)?select(n):inspect(n);
    if(!canAct())return;
    if(cmd==='twin'){g.decoy=!g.decoy;cancel();return;}
    if(cmd==='confirm'){
      const idle=controllable().filter(s=>!g.plans[s].length);
      if(idle.length)popup('未予約の機体があります','<p>'+idle.map(s=>labels[s]).join('・')+' はこのターン待機します。</p><div class="sqLaunch">'+btn('close','戻る','sqSoft')+btn('pass','このまま確定','sqPrimary')+'</div>');
      else confirm();
    }
    if(cmd==='pass'){$('sqDialog').close();confirm();}
    if(cmd==='act')pickAction(param);
    if(cmd==='undo'||cmd==='clear'||cmd==='auto'){
      const p=g.plans[i],base=g.phase==='hack'?1:0;
      if(cmd==='auto'&&!base)g.plans[i]=SquadRules.auto(i);
      else if(cmd==='clear')p.length=base;
      else if(p.length>base)p.pop();
      if(!simPlanFor(i,g.plans[i]).D)g.decoy=false;
      cancel();
    }
  }
  function key(e,k){
    if($('sqDialog')?.open||e.target.matches('input,select')||e.repeat)return;
    if(k==='escape'){
      e.preventDefault();
      if(game?.focus)cancel();else click(game?'quit':room?'leave':'home');
      return;
    }
    if(!game)return;
    if(k==='q'&&controllable().length===2&&canAct()){select(game.active^2);return;}
    const cmd={a:'act:attack',m:'act:move',1:'act:0',2:'act:1',u:'act:ult',z:'undo',enter:'confirm'}[k];
    if(cmd&&!(k==='enter'&&e.target.matches('button'))){
      e.preventDefault();root().querySelector('[data-cmd="'+cmd+'"]')?.click();
    }
  }
  return {open,key};
})();
