'use strict';
// Noncompetitive progression stays outside the deterministic battle engine.
const Arcade=(()=>{
  const icons={
    team:'M2 5l4-2 4 2v5l-4 2-4-2zM14 5l4-2 4 2v5l-4 2-4-2zM1 21v-4l5-2 5 2v4m2 0v-4l5-2 5 2v4',
    mission:'M5 22V3m0 1 7-2 7 3v10l-7-3-7 2M3 22h4',
    duel:'M3 2l5 2 12 14-2 2L4 8zM14 20l6-6M19 19l3 3M14 8l4-5 4-1-1 4-5 5M4 14l6 6M8 15l-6 7',
    network:'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M2 12h20M12 2c-6 5-6 15 0 20 6-5 6-15 0-20',
    target:'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M1 12h5m12 0h5M12 1v5m0 12v5m-2-11a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
    sound:'M11 4 5 9H2v6h3l6 5zM15 8q4 4 0 8M18 5q7 7 0 14',
    muted:'M11 4 5 9H2v6h3l6 5z M16 9l6 6m0-6-6 6',
    gear:'M9.5 2h5l.7 2.8 2 .9L20 5l2 4-2 2v2l2 2-2 4-2.8-.7-2 .9-.7 2.8h-5l-.7-2.8-2-.9L4 19l-2-4 2-2v-2L2 9l2-4 2.8.7 2-.9zM8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
    book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
    replay:'M3 4v6h6M3 10a9 9 0 1 1 1 7M10 9l6 3-6 3Z',
    right:'M9 5l7 7-7 7',left:'M13 5l-7 7 7 7M6 12h15',arrows:'M4 5l7 7-7 7m9-14 7 7-7 7',
    close:'M5 5l14 14M19 5L5 19',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
    wrench:'M21 5l-4 4-3-3 4-4A7 7 0 0 0 9 11L2 18l4 4 7-7A7 7 0 0 0 21 5z',
    paint:'M2 4h15v6H2zM17 7h4v7H10v3m-2 0h4v5H8z'
  };
  const icon=k=>'<svg class="symbol" aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
  const missions=[
    {zone:'湾岸ゲート',name:'KITE',level:'EASY',seed:9628,frame:'ASSAULT',weapon:'NEON_BLADE',skills:['BLINK','CHARGE'],ult:'OVERDRIVE',tone:'SUNSET',turns:10,hp:30,
      story:'夜明け前、湾岸区が停電した。送電塔へ向かう君の前に、無人の警備機が立ちはだかる。',
      tip:'敵の斬撃は隣接マスだけ。近づいてくる位置を読んで、先に攻撃を予約しよう。'},
    {zone:'高架貨物線',name:'VESPER',level:'EASY',seed:10566,frame:'GHOST',weapon:'TWIN_TRIG',skills:['OVERCLOCK','SHIELD'],ult:'PHANTOM_MIRAGE',tone:'VIOLET',turns:9,hp:35,
      story:'警備機の記録に、見覚えのない指令が残っていた。発信元を追い、高架の追撃機を振り切れ。',
      tip:'射程3の連射が来る。壁を挟んで接近し、分身が出たら広い攻撃で巻き込もう。'},
    {zone:'製鉄プラント',name:'GOLIATH',level:'NORMAL',seed:75507,frame:'HEAVY',weapon:'PILE_BNKR',skills:['HOOK','ANCHOR'],ult:'GIGA_CANNON',tone:'CRIMSON',turns:11,hp:30,
      story:'街から消えた電力は、地下へ送られている。搬入口の重装機を突破し、送電網に接続せよ。',
      tip:'直線上にいると引き寄せられる。壁を背負わずに戦い、相手のHPを少しずつ削ろう。'},
    {zone:'地下変電所',name:'CIRCUIT',level:'NORMAL',seed:50839,frame:'ENGINEER',weapon:'HOWITZER',skills:['WALL_GEN','MINE'],ult:'ORBITAL_STRIKE',tone:'CITRUS',turns:9,hp:35,
      story:'端末に浮かぶ文字は「PHANTOM」。街を守るはずの防衛網が、すべての無人機を乗っ取っている。',
      tip:'砲撃には3マス以上の距離が必要だ。横にかわしながら、敵の懐へ飛び込もう。'},
    {zone:'第七中継塔',name:'AFTERIMAGE',level:'NORMAL',seed:63424,frame:'GHOST',weapon:'RESONANCE',skills:['BLINK','OVERCLOCK'],ult:'STATIC_HAUNT',tone:'SAKURA',turns:8,hp:35,
      story:'中枢への進入コードを奪い返せ。立ち塞がるのは、かつて君の相棒が乗っていたはずの機体だ。',
      tip:'壁際では共振波が強くなる。HUNTを受けたら、開始位置から2マス以上離れて終えよう。'},
    {zone:'夜明けの中枢',name:'PHANTOM',level:'HARD',seed:85685,frame:'ASSAULT',weapon:'TRIDENT',skills:['AEGIS','REFLECT'],ult:'COUNTER_RUSH',tone:'NEGATIVE',turns:12,hp:25,
      story:'火の海の向こう、最後の端末が起動する。防衛網の本体を停止させ、街に朝を取り戻せ。',
      tip:'3方向の射撃を壁でかわそう。敵の必殺ゲージが満ちたら、反撃を警戒して間合いを取ろう。'},
    {zone:'逆潮の水門',name:'TUG',level:'NORMAL',seed:90243,frame:'HEAVY',weapon:'DRIVER',skills:['GROUND','VORTEX'],ult:'GIGA_CANNON',tone:'AQUA',turns:10,hp:30,
      story:'朝の港で、相棒の空の機体が鳴った。短く二度、長く一度。ナギが沖から君を呼んでいる。',
      tip:'水路に押し込まれる前に射線を外そう。ANCHORで流れと押し出しを無効化できる。'},
    {zone:'浮標群',name:'LUMEN',level:'HARD',seed:38841,frame:'GHOST',weapon:'RAPTOR',skills:['BOOST','FEINT'],ult:'PHANTOM_MIRAGE',tone:'VIPER',turns:9,hp:35,
      story:'海図から消えた人工島に、まだ人がいる。消灯したブイに一つずつ電気を通し、島への航路を描け。',
      tip:'2マス走った後の爪は強烈。ブイを先取りし、接近に合わせて必殺技を使おう。'},
    {zone:'海底送電路',name:'COIL',level:'HARD',seed:69186,frame:'ENGINEER',weapon:'GLINT',skills:['MESH','RELAY'],ult:'ORBITAL_STRIKE',tone:'VIOLET',turns:11,hp:30,
      story:'停電の夜、街の電力は島の排水ポンプに流れていた。送電路を守る機体の奥で、ポンプの音が一つ止まる。',
      tip:'GLINTは壁を抜けると威力が12上がる。壁の陰を避け、射線の斜め外へ動こう。'},
    {zone:'第八乾ドック',name:'CAISSON',level:'HARD',seed:77086,frame:'HEAVY',weapon:'CLEAVER',skills:['BRACE','FLARE'],ult:'IRON_WALL',tone:'CRIMSON',turns:12,hp:25,
      story:'ドックの救難艇には定員38名と書いてある。乗船名簿は37名。最後の一行だけ、油で黒く塗られていた。',
      tip:'2マス以上離れて外周の一つ内側へ。必殺技が点灯したら反射を警戒しよう。'},
    {zone:'残響回廊',name:'SIREN',level:'HARD',seed:99600,frame:'GHOST',weapon:'HALO',skills:['BRAND','CHIME'],ult:'STATIC_HAUNT',tone:'SAKURA',turns:10,hp:30,
      story:'島の出口まであと一枚。隔壁の向こうからナギの声がする。「その艇を出して。私はここでレバーを押さえる」',
      tip:'刻印と反響をまとめて避けるなら開始地点から2マス以上移動。光輪の内側を狙おう。'},
    {zone:'帰港灯台',name:'BEACON',level:'HARD',seed:94473,frame:'ASSAULT',weapon:'TIDAL',skills:['LOCKON','DEGAUSS'],ult:'OVERDRIVE',tone:'GOLD',turns:12,hp:20,
      story:'灯台の管理機は無人島の記録を信じ、船を止めている。航路をこじ開けろ。最後の一席に、相棒を乗せるために。',
      tip:'横から撃つ波は縦に伸びる。敵に近づくか離れて軸をずらし、後半は中央の光を避けよう。'}
  ];
  // Before and after each sortie. The recovery bit in the original save
  // unlocks the corresponding message, including old chapter I victories.
  const radio=[
    ['管制室','湾岸区の全信号が消えた。ゲートの警備機、手動停止も受け付けない。そっちから塔は見える？',
      'KITE 通信履歴','最終命令「線路を空けろ」。貨物線を、乗客のいない列車が沖へ走っていく。'],
    ['管制室','終電は二時間前だよ。あの列車、製鉄所から何を運び出す気だろう。',
      '車掌室の録音','「毛布をもう一箱。あと、子どもの靴を」。声を最後に、貨車の位置信号が途切れた。'],
    ['管制室','炉が冷えてる。街じゅうの電気を飲み込んだのに、ここでは鉄の一枚も焼いてない。',
      '送電記録','地下変電所から先の行き先は空欄。欄外に鉛筆で、小さな灯台が描いてある。'],
    ['管制室','PHANTOMには緊急時、街の電力を丸ごと動かす権限がある。誰かが救難信号を出したのかも。',
      '防衛網','「救助対象、三十七。所在、登録なし」。同じ報告が、もう千回も繰り返されている。'],
    ['管制室','あの肩の白い傷、覚えてる？　ナギが初出撃で桟橋にぶつけた傷だよ。',
      '機体照合','操縦席は空だ。座席の下に、二人で作った古い短波無線機が残っている。'],
    ['管制室','このままだと病院の予備電源も切れる。防衛網を止めて。三十七人のことは私が調べる。',
      '短波無線','街に朝が戻った。港で拾った無線機から、短く二度、長く一度。二人だけの呼び出し音だ。'],
    ['ナギ','聞こえる？　こっちの水門は錆びててね。船を引いてたタグまで、私たちを押し戻そうとするんだ。',
      'ナギ','「遅いよ、相棒」。笑い声の後ろで、子どもが大声で「おはよう！」と叫んだ。'],
    ['管制室','十年前に閉鎖された島だ。廃止された航路も、ブイの電池が生きていればたどれる。',
      'ナギ','昨夜、工事の人とその家族を乗せた列車がここで止まった。あの防衛網が、水をかき出してくれてた。'],
    ['ナギ','ポンプが止まれば、あと十分で足元まで水が来る。非常電源の切り替えを頼む。青い線だよ、相棒。',
      '管制室','ポンプ再起動。病院からも返事が来たよ。「こっちは大丈夫。みんな連れて帰って」だって。'],
    ['管制室','救難艇を固定する爪が一つ外れない。赤い機体の肩が、爪の制御装置につながってる。',
      '乗船名簿','黒い油を指で拭った。三十八番。見慣れた左上がりの字で、自分の名を消した跡がある。'],
    ['ナギ','手を離すと扉が閉まる。だから、先に行って。……ちょっと、何でこっちに来るの！',
      'ナギ','扉の隙間に君の機体の腕が挟まった。「それ、高いんだよ」。ナギはそう言って、レバーを放した。'],
    ['管制室','灯台は、名簿のない船を通さない。管理機を止めたら私が数える。最後の一人まで、声で。いいね？',
      '帰港記録','「三十七」「三十八！」。ナギが最後に手を挙げる。桟橋で待つ君に、汽笛が短く二度、長く一度。']
  ];
  let selected=0,refitting=false,mode=null,homeIndex=0,dialogOrigin=null;
  let reduced=false,music=false,previewTone=null,replayFrom=null;
  const training=()=>mode==='training';
  const story=()=>Number.isInteger(mode);
  const activeStage=()=>story()?missions[mode]:null;
  const getKit=f=>Object.keys(FRAMES).includes(f)?f:'ASSAULT';
  const progress=()=>{
    const data=store('career')||{};
    const num=v=>Number.isSafeInteger(v)&&v>0?v:0;
    const stats={};
    for(const k of ['win','lose','draw','xp','streak','best','damage'])stats[k]=num(data[k]);
    stats.trained=!!data.trained;
    stats.marks=missions.map((_,i)=>num(data.marks?.[i])&7);
    stats.fastest=missions.map((_,i)=>num(data.fastest?.[i]));
    stats.kits={};
    for(const f of Object.keys(FRAMES))stats.kits[f]=num(data.kits?.[f]);
    return stats;
  };
  const countStars=mask=>(mask&1)+((mask>>1)&1)+((mask>>2)&1);
  const starTotal=p=>p.marks.reduce((sum,m)=>sum+countStars(m),0);
  const frontier=p=>{const i=p.marks.findIndex(m=>!(m&1));return i<0?missions.length-1:i;};
  const level=p=>1+Math.floor(p.xp/300);
  const title=p=>['ROOKIE','RUNNER','ACE','VANGUARD','PHANTOM'][Math.min(4,Math.floor((level(p)-1)/3))];
  const stars=mask=>[1,2,4].map(m=>'<i class="'+(mask&m?'won':'')+'">★</i>').join('');
  function portrait(id,frame,tone,flip=1){
    const cv=$(id);if(!cv)return;
    const g=cv.getContext('2d'),w=cv.width,h=cv.height;
    g.clearRect(0,0,w,h);
    if(id==='pilotPic')drawMechFit(g,frame,null,PAL[0][frame],-27,6,150,154,1,1000,{tone,noGlow:true});
    else drawMechFit(g,frame,null,PAL[0][frame],0,0,w,h,flip,1000,{tone,noGlow:true});
  }
  function pilot(){
    const p=progress();
    const campaign=$('missionBtn').querySelector('small');
    const cleared=p.marks.every(mask=>mask&1);
    campaign.textContent=cleared?'★ '+starTotal(p)+' / '+missions.length*3:frontier(p)?'STAGE '+pad2(frontier(p)+1):'CAMPAIGN';
    $('pilotRank').textContent='LV. '+pad2(level(p));
    $('pilotLabel').textContent=title(p);
    $('pilotBar').style.width=(p.xp%300/3)+'%';
    portrait('pilotPic',CFG.frame,toneOfFrame(CFG.frame));
  }
  function screen(name){
    for(const id of ['setup','home','missions','teams'])$(id).hidden=id!==name;
    if(name==='setup')$('setup').style.display='block';
    if(name!=='game'){
      UI.screen=name;
      $(name).scrollTop=0;
      if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
    }
  }
  function home(){
    refitting=false;mode=null;screen('home');pilot();syncAudio();
  }
  function hangar(mission=false){
    refitting=mission;
    screen('setup');
    $('setup').classList.toggle('refit',mission);
    $('opHeading').textContent=mission?'STAGE '+pad2(selected+1)+'　'+missions[selected].zone:'';
    $('hangarBack').title=mission?'作戦に戻る':'タイトルに戻る';
    refreshSetup();showTab(0);
  }
  function activate(i){
    const count=$('playMenu').children.length;
    homeIndex=(i+count)%count;
    Array.from($('playMenu').children).forEach((b,j)=>b.classList.toggle('lit',j===homeIndex));
  }
  function transmission(i){
    const [from,before,to,after]=radio[i],p=progress(),received=!!(p.marks[i]&1);
    const message=(label,speaker,line)=>'<section><small>'+label+'</small><b>'+speaker+'</b><p>'+line+'</p></section>';
    openDialog('通信記録　/　'+pad2(i+1)+'　'+missions[i].zone,
      '<div class="transcript">'+message('出撃前',from,before)+
      (received?message('帰還後',to,after):'<div class="sealed">'+icon('lock')+'この作戦に勝利すると続きが届きます</div>')+
      '<nav><button id="previousLog" '+(i===0?'disabled':'')+'>‹ 前の記録</button><b>'+pad2(i+1)+' / '+pad2(missions.length)+'</b>'+
      '<button id="nextLog" '+(i>=frontier(p)?'disabled':'')+'>次の記録 ›</button></nav></div>');
    dialogOrigin=$('comms');
    $('previousLog').onclick=()=>transmission(i-1);
    $('nextLog').onclick=()=>transmission(i+1);
  }
  // A low-resolution backdrop for the second chapter, drawn once.
  function drawHarbor(canvas){
    const g=canvas.getContext('2d'),random=mulberry32(3721);
    const rect=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(Math.floor(x),Math.floor(y),w,h);};
    const grad=g.createLinearGradient(0,0,0,152);
    for(const [t,c] of [[0,'#080e37'],[.37,'#284884'],[.65,'#ff9e88'],[.67,'#ffd496'],[.68,'#3f7fba'],[1,'#161939']])grad.addColorStop(t,c);
    rect(0,0,380,152,grad);
    for(let i=0;i<130;i++)rect(random()*380,random()*64,1,1,'#9ae9ff');
    for(let y=-23;y<=23;y++){
      const r=Math.floor(Math.sqrt(529-y*y));
      rect(327-r,51+y,r*2,1,y<4?'#fff5c8':'#ffdcaf');
    }
    for(let i=0;i<70;i++)rect(random()*380,40+random()*54,5+Math.floor(random()*56),1+Math.floor(random()*3),'#f699c947');
    for(let x=0;x<380;x+=6){
      const h=4+Math.floor(random()*16);
      rect(x,102-h,7,h,'#353263');
      rect(x,104-h,2,2,'#ffc580');
    }
    for(let y=0;y<14;y++)rect(180+y*2,102-y,84-y*4,1,'#101838');
    for(let y=0;y<49;y++)rect(216+(y>>4),89-y,14-(y>>4)*2,1,'#111634');
    for(let y=0;y<3;y++)rect(220,52+y*12,2,4,'#ffd8a9');
    rect(214,39,18,4,'#12172d');rect(217,32,12,7,'#fffbd9');
    rect(215,30,16,3,'#071735');rect(220,27,6,4,'#071735');rect(222,19,2,10,'#071735');
    g.fillStyle='#fff0b96e';g.beginPath();g.moveTo(224,35);g.lineTo(380,5);g.lineTo(380,37);g.fill();
    for(let y=104;y<152;y++){
      const x=222+random()*20-10;
      rect(x,y,1+Math.floor(random()*15),1,y%3?'#ffcb8a':'#ba7a85');
      for(let i=0;i<9;i++)rect(random()*380,y,Math.floor(random()*25),1,i%3?'#090f3e66':'#6ecaff55');
    }
  }
  function campaign(index=frontier(progress())){
    mode=null;refitting=false;
    const p=progress(),next=frontier(p);
    selected=Math.min(next,Math.max(0,index));
    const stage=missions[selected];
    screen('missions');
    $('totalStars').textContent='★ '+starTotal(p)+' / '+missions.length*3;
    const offset=selected-selected%6,second=offset>0;
    $('chapterOne').setAttribute('aria-pressed',!second);
    $('chapterTwo').setAttribute('aria-pressed',second);
    $('chapterTwo').disabled=next<6;
    $('chapterTwo').title=next<6?'ステージ06をクリアすると解放':'ステージ07〜12';
    $('chapterOne').onclick=()=>campaign(Math.min(next,second?0:selected));
    $('chapterTwo').onclick=()=>campaign(second?selected:Math.max(6,next));
    $('comms').onclick=()=>transmission(selected);
    $('brief').classList.toggle('sea',second);
    $('harbor').hidden=!second;
    $('route').innerHTML=missions.slice(offset,offset+6).map((s,local)=>{
      const i=offset+local;
      const cleared=p.marks[i]&1,locked=i>next;
      const mark=locked?icon('lock'):stars(p.marks[i]);
      return '<button '+(locked?'disabled':'')+' aria-label="'+pad2(i+1)+' '+s.zone+'" aria-pressed="'+(i===selected)+'"><em>'+pad2(i+1)+'</em><span><b>'+s.zone+'</b><small>'+(cleared?'BEST '+pad2(p.fastest[i])+' TURNS':locked?'LOCKED':s.level)+'</small></span><span class="stars">'+mark+'</span></button>';
    }).join('');
    Array.from($('route').children).forEach((button,i)=>button.onclick=()=>campaign(offset+i));
    $('operationId').textContent='STAGE  '+pad2(selected+1)+'   /   '+stage.level;
    $('sector').textContent=stage.zone;
    $('operationStory').textContent=stage.story;
    $('targetName').textContent=stage.name;
    $('brief').style.setProperty('--tint',TONES[stage.tone].sw);
    portrait('boss',stage.frame,stage.tone,-1);
    $('enemyKit').textContent=stage.frame+'   /   '+WEAPONS[stage.weapon].name+'　'+(SECTORS[selected].hp||FRAMES[stage.frame].hp)+' HP';
    const d=SECTORS[selected];
    $('tactic').textContent=d.trait;
    $('sectorRule').style.setProperty('--signal',d.color);
    $('sectorRule').innerHTML='<b>'+d.mark+'　'+d.tag+'</b> '+d.floor;
    $('medals').innerHTML=['勝利',stage.turns+'ターン以内','残りHP '+stage.hp+'%以上'].map((t,i)=>'<li class="'+(p.marks[selected]&(1<<i)?'won':'')+'">★ '+t+'</li>').join('');
    $('missionBuild').textContent='YOU　'+CFG.frame+'　/　'+WEAPONS[CFG.weapon].name+'　/　'+CFG.skills.map(k=>SKILLS[k].name).join(' + ');
    const grid=$('miniBoard').getContext('2d');
    const map=genMap(mulberry32(stage.seed)).map;
    const tiles=fieldTiles(selected+1,map,1,{x:0,y:6});
    grid.fillStyle='#080e20';grid.fillRect(0,0,168,168);
    map.forEach((row,y)=>row.forEach((wall,x)=>{
      grid.fillStyle=wall?'#526291':!x&&y===6?'#28faff':x===6&&!y?'#ff4669':onTile(tiles,{x,y})?d.color:'#152542';
      grid.fillRect(24*x+1,24*y+1,22,22);
    }));
  }
  function launch(){
    if(selected>frontier(progress()))return;
    const m=missions[selected];
    mode=selected;refitting=false;
    RIVAL={...m,skills:m.skills.slice()};
    startBattle({seed:m.seed,zone:selected+1});
  }
  function beginTraining(){
    mode='training';
    RIVAL={frame:'ASSAULT',weapon:'TWIN_TRIG',skills:['SHIELD'],ult:'OVERDRIVE',name:'SPARROW',tone:'CRIMSON'};
    startBattle({seed:81,pilot:{frame:'ASSAULT',weapon:'NEON_BLADE',skills:['SHIELD','BLINK'],ult:'COUNTER_RUSH'}});
  }
  function battle(){
    if(!UI.replay)replayFrom=null;
    else if(!replayFrom)replayFrom=story()?'missions':UI.screen==='home'?'home':refitting?'refit':'setup';
    if(UI.replay||NET.on)mode=null;
    screen('game');
    $('game').classList.toggle('lesson',training());
    UI.threat=training()?false:store('threat')!==false;
    $('bThreat').classList.toggle('on',UI.threat);
    $('game').classList.toggle('story',story());
    if(training()){
      S.map.forEach(row=>row.fill(0));
      for(const [x,y] of [[1,1],[5,1],[3,2],[2,5],[4,5]])S.map[y][x]=1;
      Object.assign(S.units[0],{x:1,y:3,sx:1,sy:3});
      const hp=WEAPONS.NEON_BLADE.dmg*3;
      Object.assign(S.units[1],{x:4,y:3,sx:4,sy:3,hp,maxHp:hp});
      REC=null;
    }
  }
  function leave(){
    const lesson=training(),mission=story(),back=replayFrom;
    mode=null;replayFrom=null;
    if(lesson||back==='home')home();
    else if(mission||back==='missions')campaign(selected);
    else hangar(back==='refit');
  }
  function missionInfo(){
    const m=activeStage(),panel=$('missionIntel');
    $('menuRetry').hidden=!training()&&!m;
    panel.hidden=!m;
    if(!m)return;
    const u=S.units[0],threshold=Math.ceil(u.maxHp*m.hp/100);
    const d=SECTORS[mode];
    panel.innerHTML='<b>'+m.zone+'</b>　勝利でクリア<br>★ '+m.turns+'ターン以内　★ 残りHP '+threshold+'以上<br>'+d.floor+'<br>'+d.trait+'<br>'+m.tip;
  }
  function retry(){
    if(training()){toSetup();campaign();return true;}
    if(!story())return false;
    const win=S.units[0].alive&&!S.units[1].alive;
    if(!win)launch();
    else if(mode===missions.length-1){toSetup();home();}
    else{toSetup();campaign(selected+1);}
    return true;
  }
  function lessonStep(){
    if(S.turn===1){
      const pos=simPlanFor(0,UI.plan);
      if(pos.x<3)return ['move',3,3,'黄色のマスへ移動を予約。1マスで1 BIT消費。'];
      if(!UI.plan.some(a=>a.type==='attack'))return ['atk',4,3,'赤い敵を選んで、BLADEで攻撃を予約しよう。'];
      return ['exec',null,null,'EXECUTEで実行。両者の予約が1手ずつ同時に進む。'];
    }
    if(!UI.plan.length)return ['sk0',null,null,'敵が撃ってくる。SHIELDを先に予約して防ごう。'];
    if(UI.plan.length<3)return ['atk',4,3,UI.plan.length===1?'残り'+budget(S.units[0],simAct()).ap+' BIT。敵を選んでBLADEを予約しよう。':'もう一度、敵にBLADEを予約。連続攻撃ができる。'];
    return ['exec',null,null,'EXECUTEで決着。残ったBITは次のターンに持ち越せない。'];
  }
  function guide(){
    for(const el of document.querySelectorAll('.coach'))el.classList.remove('coach');
    if(!training()||!S||S.phase!=='plan'||S.over)return false;
    if($('hint').classList.contains('live'))$('hint').classList.remove('live');
    const [action,x,y,hint]=lessonStep();
    const id={move:'bMove',atk:'bAtk',sk0:'bSk0',exec:'bExec'}[action];
    $(id).classList.add('coach');
    const again=UI.touch&&UI.sel?.x===x&&UI.sel?.y===y;
    $('hint').innerHTML='<b>訓練 '+S.turn+'/2</b>　'+(again?'同じマスをもう一度タップして予約しよう。':hint);
    return true;
  }
  function guideCell(g,t){
    if(!training()||S.phase!=='plan')return;
    const [,x,y]=lessonStep();if(x===null)return;
    const pulse=reduced?0:Math.sin(t*.006);
    g.save();g.translate(x*C,y*C);g.strokeStyle='#ffeb56';g.lineWidth=Math.max(2,C*.045);
    g.fillStyle='rgba(255,224,60,'+(.12+pulse*.05)+')';g.fillRect(1,1,C-2,C-2);
    g.strokeRect(2,2,C-4,C-4);g.fillStyle='#fff976';
    g.translate(.5*C,-.25*C+pulse*3);
    g.beginPath();g.moveTo(-C*.15,0);g.lineTo(C*.15,0);g.lineTo(0,C*.16);g.fill();g.restore();
  }
  function permit(action,c){
    if(!training())return true;
    const [next,x,y,hint]=lessonStep();
    if(action===next&&(!c||x===c.x&&y===c.y))return true;
    toast(hint);return false;
  }
  // The previous save format kept a single equipped colour per frame.
  function colors(f){
    const known=store('paints')?.[f],list=Array.isArray(known)?known:[];
    return [...new Set([...list,toneOfFrame(f)].filter(validTone))];
  }
  function collect(f){
    const paints=Object.fromEntries(Object.keys(FRAMES).map(k=>[k,colors(k)]));
    const pool=Object.keys(TONES).filter(k=>!paints[f].includes(k));
    const weights=pool.map(k=>RARITY[TONES[k].rar].w);
    let r=Math.random()*weights.reduce((a,b)=>a+b,0);
    const loot=pool.find((k,i)=>(r-=weights[i])<=0);
    if(loot)paints[f].push(loot);
    store('paints',paints);return loot;
  }
  function equip(f,tone){
    const list=colors(f);
    if(tone&&!list.includes(tone))return;
    const saved=store('paints')||{};
    saved[f]=list;store('paints',saved);
    setFrameTone(f,tone);
    if(f===CFG.frame)CFG.tone=tone;
  }
  let reward=null,recorded=null;
  function record(kind,controlled=[0]){
    if(!S||UI.replay||recorded===S||S.disconnected)return;
    recorded=S;
    const p=progress();
    if(training()){
      p.trained=p.trained||kind==='win';store('career',p);return;
    }
    const u=S.units[controlled[0]],f=getKit(u.frame),won=kind==='win';
    const m=activeStage(),before=level(p);
    const previous=achievements(p);
    p[kind]++;
    for(const frame of new Set(controlled.map(i=>getKit(S.units[i].frame))))p.kits[frame]++;
    for(const i of controlled)p.damage+=S.stats[i].dealt;
    p.streak=won?p.streak+1:0;p.best=Math.max(p.streak,p.best);
    let bits=0,extra=0;
    if(m&&won){
      bits=1|(S.turn<=m.turns?2:0)|(u.hp*100>=u.maxHp*m.hp?4:0);
      extra=countStars(bits&~p.marks[mode]);
      p.marks[mode]|=bits;
      p.fastest[mode]=Math.min(p.fastest[mode]||Infinity,S.turn);
    }
    const xp=(won?100:kind==='draw'?60:35)+extra*50;
    p.xp+=xp;store('career',p);
    const tickets=Supply.grant((won?2:1)+extra);
    const loot=collect(f);
    const unlocked=achievements(p).filter(([, ,value,goal],i)=>previous[i][2]<goal&&value>=goal);
    reward={xp,tickets,bits,extra,levelUp:before<level(p),loot,unlocked};
    return reward;
  }
  function result(kind){
    const recap=$('arcResult'),drop=$('rDrop'),again=$('bRematch'),back=$('bLoadout');
    const caption=(b,main,sub)=>{b.querySelector('.bt').textContent=main;b.querySelector('.bs').textContent=sub;};
    $('returnTitle').hidden=training()||(story()&&mode===missions.length-1&&kind==='win');
    recap.hidden=true;drop.hidden=true;
    if(UI.replay||S.disconnected)return;
    record(kind);
    if(training()){
      $('rT').textContent=$('rT').dataset.t='CLEAR';
      $('rS').textContent='訓練完了　次は自分の機体で出撃しよう。';
      caption(again,'CAMPAIGN','作戦一覧へ');caption(back,'TITLE','タイトルに戻る');
      $('bWatch').hidden=$('bShare').hidden=true;return;
    }
    if(!reward)return;
    const {xp,bits,extra,levelUp,loot}=reward,p=progress(),m=activeStage();
    recap.hidden=false;
    const tickets=NET.on?'<b class="ticketEarn">チケット +'+reward.tickets+'</b>':
      '<button class="ticketEarn" id="resultSupply">ガチャ　+'+reward.tickets+'枚 〉</button>';
    recap.innerHTML='<div><strong>+'+xp+' XP</strong>'+tickets+'<span>'+(levelUp?'LEVEL UP　':'')+'LV. '+pad2(level(p))+'　'+p.xp%300+' / 300</span></div>'+
      '<div class="meter"><i style="width:'+(p.xp%300/3)+'%"></i></div>';
    if(m){
      const victory=kind==='win',last=mode===missions.length-1;
      $('rS').textContent='STAGE '+pad2(mode+1)+'　'+m.zone+'　/　'+m.name;
      if(victory){
        if(last)$('rS').textContent='第2章 完　潮の向こう　／　全員帰港';
        if(mode===5)$('rS').textContent='第1章 完　停電の街　／　第2章 解放';
        const [, ,from,line]=radio[mode];
        recap.innerHTML+='<p class="signal"><b>'+from+'</b>'+line+'</p>';
      }
      if(victory)recap.innerHTML+='<div class="earned"><span class="stars">'+stars(bits)+'</span>今回の評価　'+(extra?'新しい星 +'+extra:'記録 '+countStars(p.marks[mode])+'/3')+'</div>';
      else recap.innerHTML+='<p>'+m.tip+'</p>';
      caption(again,victory?(last?'TITLE':'NEXT STAGE'):'RETRY',victory?(last?'タイトルに戻る':mode===5?'第2章へ':'次の作戦へ'):'同じ作戦に挑む');
      caption(back,'STAGES','作戦一覧へ');
    }
    if(reward.unlocked.length){
      recap.innerHTML+='<div class="achieved">実績解除　'+reward.unlocked.map(([name])=>'★ '+name).join('　')+'</div>';
    }
    if($('resultSupply'))$('resultSupply').onclick=()=>Supply.open();
    const f=S.units[0].frame;
    if(!loot)return;
    drop.hidden=false;
    drop.style.setProperty('--rc',RARITY[TONES[loot].rar].c);
    drop.innerHTML='<canvas id="prize" width="184" height="184"></canvas><div><div class="rk">NEW COLOR　/　'+f+'</div><div class="rn">'+loot+'　'+TONES[loot].kana+'</div><div class="rj">格納庫のカラーに追加しました</div><button id="bTone">この色を装備</button></div>';
    portrait('prize',f,loot);
    $('bTone').onclick=()=>{equip(f,loot);$('bTone').textContent='装備中';$('bTone').disabled=true;sound('ok');};
  }
  function openDialog(title,html){
    dialogOrigin=document.activeElement;
    $('consoleTitle').textContent=title;
    $('consoleContent').innerHTML=html;
    $('consoleBox').classList.add('show');
    $('consoleContent').scrollTop=0;
    $('consoleClose').focus({preventScroll:true});
  }
  function closeDialog(){
    $('consoleBox').classList.remove('show');
    dialogOrigin?.focus({preventScroll:true});
  }
  function paint(){
    const f=CFG.frame,owned=colors(f);
    previewTone=toneOfFrame(f);
    const swatch=k=>{
      const name=k||'ORIGINAL',locked=k&&!owned.includes(k);
      return '<button title="'+name+'" aria-label="'+name+'" data-tone="'+(k||'')+'" '+(locked?'disabled':'')+' style="--sw:'+(k?TONES[k].sw:'linear-gradient(135deg,#fff 50%,#265dd8 50%)')+'">'+(locked?icon('lock'):'')+'</button>';
    };
    openDialog('COLOR　/　'+f,'<div class="paintKit"><canvas id="paintPreview" width="400" height="390"></canvas><h3 id="paintName"></h3><div id="swatches">'+[null,...Object.keys(TONES)].map(swatch).join('')+'</div><p>対戦で新しい色を獲得　'+owned.length+' / '+Object.keys(TONES).length+'</p><button class="action launch" id="applyTone">この色を装備</button></div>');
    const refresh=()=>{
      portrait('paintPreview',f,previewTone);
      $('paintName').textContent=previewTone?previewTone+'　'+TONES[previewTone].kana:'ORIGINAL';
      $('swatches').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tone===(previewTone||'')));
    };
    $('swatches').onclick=e=>{const b=e.target.closest('button:not(:disabled)');if(!b)return;previewTone=validTone(b.dataset.tone);refresh();sound('select');};
    $('applyTone').onclick=()=>{equip(f,previewTone);refreshSetup();closeDialog();sound('ok');};
    refresh();
  }
  function records(){
    const p=progress(),n=p.win+p.lose+p.draw;
    const goals=achievements(p);
    openDialog('PILOT RECORD','<div class="rankRow"><b>LV. '+pad2(level(p))+'　'+title(p)+'</b><span>'+p.xp+' XP</span></div>'+
      '<div class="statsGrid">'+[['対戦',n],['勝利',p.win],['敗北',p.lose],['引分',p.draw],['最高連勝',p.best],['累計ダメージ',p.damage]].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</div>'+
      '<h3>実績</h3>'+goals.map(([name,text,value,goal])=>'<div class="medal '+(value>=goal?'won':'')+'"><b>★ '+name+'</b><span>'+text+'</span><small>'+Math.min(value,goal)+' / '+goal+'</small></div>').join('')+
      '<p>訓練・リプレイ・通信切断は戦績に含みません。記録はこのブラウザに保存されます。</p>');
  }
  function achievements(p){
    const paints=Object.keys(FRAMES).reduce((v,f)=>v+colors(f).length,0);
    return [['初陣','初勝利',p.win,1],['連戦連勝','3連勝',p.best,3],['テストパイロット','全4機体で出撃',Object.values(p.kits).filter(Boolean).length,4],
      ['コレクター','カラーを10色入手',paints,10],['夜明け','第1章をクリア',p.marks.slice(0,6).filter(v=>v&1).length,6],
      ['完全制圧','第1章の星をすべて獲得',starTotal({marks:p.marks.slice(0,6)}),18],
      ['ただいま','第2章をクリア',p.marks.slice(6).filter(v=>v&1).length,6],
      ['航路の星','すべての星を獲得',starTotal(p),missions.length*3]];
  }
  // Synthwave sequence. Schedule a short lookahead, never queue an entire track.
  let bus,nextNote=0,beat=0;
  function note(midi,t,length,vol,wave){
    const o=audioCtx.createOscillator(),g=audioCtx.createGain();
    o.type=wave;o.frequency.value=440*2**((midi-69)/12);
    g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vol,t+.015);
    g.gain.exponentialRampToValueAtTime(.0001,t+length);
    o.connect(g);g.connect(bus);o.start(t);o.stop(t+length+.02);
  }
  function score(){
    if(!music||!audioCtx||document.hidden||audioCtx.state!=='running')return;
    const now=audioCtx.currentTime;
    if(!bus){bus=audioCtx.createGain();bus.gain.value=.74;bus.connect(audioCtx.destination);}
    const fight=UI.screen==='game'&&!S?.over,step=60/(fight?127:96)/2;
    if(nextNote<now)nextNote=now+.03;
    while(nextNote<now+.18){
      const pos=beat%8,root=[38,34,41,36,38,34,33,36][Math.floor(beat/8)%8],major=[34,41,36].includes(root)?4:3;
      if(pos===0)for(const interval of [0,major,7])note(root+12+interval,nextNote,step*7.8,.019,'triangle');
      note(root+12+[0,7,12,major,7,12,19,12][pos],nextNote,step*.98,.022,'sine');
      if(fight||pos%2===0)note(root+(pos%2?12:0),nextNote,step*1.7,.041,'triangle');
      if(fight&&pos%2===0)note(30,nextNote,.135,.075,'sine');
      if(beat%32>=16&&pos%2===0)note([74,72,69,65,67,69,72,64][Math.floor(beat/2)%8],nextNote,step*2.1,.013,'triangle');
      nextNote+=step;beat++;
    }
  }
  function syncAudio(){
    music=!!store('music');
    $('audioBtn').innerHTML=icon(music||UI.sound?'sound':'muted');
    $('audioBtn').setAttribute('aria-pressed',music||UI.sound);
    $('menuMusic').textContent=music?'ON':'OFF';
    if(bus)bus.gain.setTargetAtTime((music&&!document.hidden) ? .74 : 0,audioCtx.currentTime,.03);
  }
  function setMusic(on){store('music',on);syncAudio();enableAudio();score();}
  function options(){
    const rows=[['se','効果音'],['bgm','BGM'],['motion','揺れ・フラッシュを抑える'],['quick','CPU戦の演出を2倍速にする'],['clock','CPU戦の制限時間をなくす']];
    openDialog('SETTINGS',rows.map(([id,name])=>'<div class="option">'+name+'<button id="set_'+id+'" aria-label="'+name+'"></button></div>').join('')+'<p>キャンペーン・訓練は時間無制限。オンラインは20秒制です。</p>');
    function sync(){
      [UI.sound,music,reduced,!!store('fast'),!!store('untimed')].forEach((on,i)=>{
        const button=$('set_'+rows[i][0]);
        button.setAttribute('aria-pressed',on);button.textContent=on?'ON':'OFF';
      });
    }
    sync();
    $('set_se').onclick=()=>{$('bSound').click();sync();};
    $('set_bgm').onclick=()=>{setMusic(!music);sync();};
    $('set_motion').onclick=()=>{reduced=!reduced;store('reduced',reduced);document.body.classList.toggle('reduce',reduced);sync();};
    $('set_quick').onclick=()=>{store('fast',!store('fast'));sync();};
    $('set_clock').onclick=()=>{$('bClock').click();sync();};
  }
  function key(e,k){
    if($('consoleBox').classList.contains('show')){
      if(k==='escape')closeDialog();
      if(k==='tab'){
        const items=$('consoleBox').querySelectorAll('button:not(:disabled)');
        const first=items[0],last=items[items.length-1];
        if(e.shiftKey&&e.target===first){e.preventDefault();last.focus();}
        else if(!e.shiftKey&&e.target===last){e.preventDefault();first.focus();}
      }
      return true;
    }
    if(document.querySelector('.ovl.show'))return false;
    if(UI.screen==='setup'&&k==='escape'&&!e.target.matches('input')){
      $('hangarBack').click();return true;
    }
    if(!['home','missions'].includes(UI.screen))return false;
    if(k==='escape'){home();return true;}
    if(k==='enter'&&e.target.closest('button'))return true;
    if(k==='enter'&&!e.repeat){
      e.preventDefault();
      if(UI.screen==='home')$('playMenu').children[homeIndex].click();else launch();
    }
    if(['arrowup','arrowdown','arrowleft','arrowright'].includes(k)){
      e.preventDefault();const d=k==='arrowup'||k==='arrowleft'?-1:1;
      if(UI.screen==='home'){activate(homeIndex+d);$('playMenu').children[homeIndex].focus();}
      else campaign(selected+d);
      sound('select');
    }
    return true;
  }
  function boot(){
    document.querySelectorAll('[data-symbol]').forEach(el=>el.innerHTML=icon(el.dataset.symbol));
    reduced=store('reduced')??matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.body.classList.toggle('reduce',reduced);
    const rand=mulberry32(2026);
    for(let i=0;i<36;i++){
      const spark=document.createElement('i');
      spark.style.cssText='left:'+rand()*100+'%;animation-duration:'+(4+rand()*10)+'s;animation-delay:'+(-14*rand())+'s';
      $('embers').appendChild(spark);
    }
    drawHarbor($('harbor'));
    $('missionBtn').onclick=()=>campaign();
    $('freeBtn').onclick=()=>hangar();
    $('teamBtn').onclick=()=>{screen('teams');Team.open(home);};
    $('versusBtn').onclick=()=>{hangar();$('bOnline').click();};
    $('lessonBtn').onclick=beginTraining;
    $('rulesBtn').onclick=()=>$('bHow').click();
    $('historyBtn').onclick=()=>$('bReplays').click();
    $('pilotBtn').onclick=records;
    $('preferencesBtn').onclick=options;
    $('audioBtn').onclick=()=>{
      const on=!(UI.sound||music);store('sound',on);syncSound();setMusic(on);sound('ok');
    };
    $('consoleClose').onclick=closeDialog;
    $('consoleBox').onclick=e=>{if(e.target===$('consoleBox'))closeDialog();};
    $('missionBack').onclick=home;
    $('refit').onclick=()=>hangar(true);
    $('launch').onclick=launch;
    $('opReturn').onclick=()=>campaign(selected);
    $('opStart').onclick=launch;
    $('hangarBack').onclick=()=>refitting?campaign(selected):home();
    $('paintBtn').onclick=paint;
    $('menuMusic').onclick=()=>setMusic(!music);
    $('menuRetry').onclick=()=>{
      if(!(story()||training())||!confirm('この戦闘を最初からやり直しますか？'))return;
      hideDialogs();
      if(training())beginTraining();else launch();
    };
    $('returnTitle').onclick=()=>{toSetup();home();};
    Array.from($('playMenu').children).forEach((b,i)=>{
      b.onpointerenter=e=>{if(e.pointerType==='mouse'&&i!==homeIndex){activate(i);sound('select');}};
      b.onfocus=()=>activate(i);
    });
    document.addEventListener('click',e=>{if(e.target.closest('#home button,#missions button'))sound('ok');});
    document.addEventListener('visibilitychange',syncAudio);
    document.addEventListener('keydown',enableAudio);
    setInterval(score,90);syncAudio();
    if(/^#room=/i.test(location.hash))hangar();else home();
    window.addEventListener('load',()=>{pilot();if(UI.screen==='missions')campaign(selected);});
  }
  return {boot,refreshBrief:()=>campaign(selected),training,story,battle,guide,guideCell,permit,retry,missionInfo,record,result,leave,key,syncAudio,
    get music(){return music;},get reduced(){return reduced;},get refitting(){return refitting;},
    get level(){return activeStage()?.level;},
    get header(){return training()?'TRAINING':story()&&S?.zone===6&&S.awake?'PHANTOM II':story()&&S?.zone===12&&S.awake?'BEACON II':story()?'STAGE '+pad2(mode+1)+' / '+activeStage().name:'';},
    get stage(){return activeStage();}};
})();
