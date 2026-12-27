'use strict';
// Combat artwork and overlays. The presenter only reads public frame information.
const Presentation=(()=>{
  // Visor centres in source pixels, crop width and original facing.
  const focus={
    ASSAULT:[83,46,107,1],HEAVY:[66,40,113,-1],
    ENGINEER:[68,37,101,1],GHOST:[77,44,112,1]
  };
  function portrait(cv,side,dir){
    const u=S.units[side],rec=artRec(u.frame,{port:true});
    const g=cv.getContext('2d'),{width:w,height:h}=cv;
    g.clearRect(0,0,w,h);
    if(!rec){
      const match=S;
      _art[FRAME_ART[u.frame].key].port.img.addEventListener('load',()=>{
        if(match===S)portrait(cv,side,dir);
      },{once:true});
      return;
    }
    const alt=side===1&&S.units[0].frame===u.frame&&(S.units[0].tone||'')===(u.tone||'');
    const img=artVariant(rec,alt?'alt':validTone(u.tone)?'t:'+u.tone:'n');
    const [x,y,width,facing]=focus[u.frame],zoom=w/width;
    g.save();
    g.imageSmoothingEnabled=false;
    g.translate(w*(.5+.065*dir),h*.49);
    g.scale(zoom*facing*dir,zoom);
    g.drawImage(img,-x,-y);
    g.restore();
  }
  function dismiss(){
    $('versus').classList.remove('enter');
  }
  function prepare(){
    hoverAction=null;
    dismiss();
    portrait($('face0'),0,1);
    portrait($('face1'),1,-1);
  }
  function intro(mode){
    if(Arcade.reduced)return;
    const vs=$('versus');
    vs.querySelectorAll('.duelist').forEach((el,i)=>{
      const u=S.units[i];
      portrait(el.querySelector('canvas'),i,i?-1:1);
      el.querySelector('small').textContent=u.name+'  /  '+WEAPONS[u.weapon].name;
      el.querySelector('b').textContent=u.mech||FRAME_ART[u.frame].alias;
    });
    $('versusMode').textContent=mode;
    vs.style.setProperty('--duration',1350/SPEED+'ms');
    void vs.offsetWidth;
    vs.classList.add('enter');
  }
  function verdict(kind){
    const winner=kind==='lose'?1:0,unit=S.units[winner];
    $('result').dataset.outcome=kind;
    $('winner').textContent=kind==='draw'?'DOUBLE K.O.':(unit.mech||FRAME_ART[unit.frame].alias)+'   /   '+unit.frame;
    portrait($('ace'),winner,-1);
    document.querySelectorAll('#survivors>div').forEach((el,i)=>{
      const u=S.units[i],hp=Math.max(0,u.hp);
      el.querySelector('span').textContent=UI.replay?u.name:i?'RIVAL':'YOU';
      el.querySelector('b').textContent=hp+' / '+u.maxHp+' HP';
      el.querySelector('i').style.setProperty('--hp',hp/u.maxHp*100+'%');
    });
  }
  // Draw the track below the pieces. Return its markers for the foreground pass.
  function route(g,from,to,col,t){
    const dx=to.x-from.x,dy=to.y-from.y;
    if(!dx&&!dy)return;
    const length=Math.hypot(dx,dy)*C;
    g.save();
    g.translate(cxOf(from.x),cxOf(from.y));
    g.rotate(Math.atan2(dy,dx));
    g.strokeStyle='#040b1e';g.lineWidth=Math.max(4,C*.075);
    line(g,0,0,length,0);
    g.strokeStyle=col;g.lineWidth=Math.max(1.6,C*.03);
    g.setLineDash([C*.09,C*.054]);g.lineDashOffset=Arcade.reduced?0:-t*.022;
    line(g,0,0,length,0);
    g.translate(length*.52,0);
    g.scale(C,C);g.fillStyle=col;
    poly(g,[-.065,-.085,.075,0,-.065,.085,-.03,0]);g.fill();
    g.restore();
  }
  function tracks(g,sim,u,t){
    const marks=[];
    const mirage=sim.steps.findIndex(st=>st.a.key==='PHANTOM_MIRAGE');
    for(const actor of [sim,sim.D]){
      if(!actor)continue;
      const twin=actor===sim.D;
      actor.steps.forEach(({a,from,to,xray},i)=>{
        const n=i+1+(twin?mirage+1:0);
        const selected=a===hoverAction;
        const color=twin?'#cd8fff':a.type==='move'?TEAM[0]:a.type==='attack'?'#ffa046':a.type==='ult'?ULT_COLOR:'#4bffc1';
        if(a.type==='move'){
          route(g,from,to,color,t);
          marks.push({...to,n,color,selected,move:true});
          return;
        }
        const attack=a.type==='attack';
        if(!attack&&!a.rx&&!a.ry&&a.key!=='ORBITAL_STRIKE'){
          if(selected)marks.push({...from,n,color,selected});
          return;
        }
        const x=clamp(from.x+a.rx,0,N-1),y=clamp(from.y+a.ry,0,N-1);
        const kind=attack?'atk':a.type==='ult'?'ult':'sk';
        if(kind!=='sk'||a.key==='HOOK'){
          const geo=previewGeom(kind,attack?u.weapon:a.key,from.x,from.y,x,y,xray&&xrTgt(WEAPONS[u.weapon]));
          drawGeom(g,geo,color,selected);
        }else bracket(g,x,y,color,.85,3);
        marks.push({x,y,n,color,selected,attack});
      });
    }
    return marks;
  }
  function sight(g,x,y,color,t,active){
    g.save();
    g.translate(cxOf(x),cxOf(y));
    const r=C*(.405+(Arcade.reduced||!active?0:.025*Math.sin(t*.01)));
    g.lineWidth=Math.max(1.6,C*.025);
    g.strokeStyle=color;
    g.beginPath();
    const angle=Arcade.reduced||!active?0:t*.001;
    for(let i=0;i<4;i++){
      const a=angle+i*Math.PI/2;
      g.moveTo(r*Math.cos(a+.25),r*Math.sin(a+.25));g.arc(0,0,r,a+.25,a+1.32);
    }
    g.stroke();
    g.fillStyle='#fff';
    for(let i=0;i<4;i++){
      poly(g,[r-C*.08,0,r+C*.04,-C*.04,r+C*.04,C*.04]);g.fill();
      g.rotate(Math.PI/2);
    }
    g.restore();
  }
  function markers(g,marks,t){
    if(!marks)return;
    g.save();
    const occupied=new Map();
    for(const m of marks){
      const {x,y,n,move,aim,selected}=m;
      const color=selected?'#fff':m.color;
      if(aim||selected||m.attack)sight(g,x,y,color,t,aim||selected);
      if(!n)continue;
      // Repeated attacks and returning to the same cell share a row of badges.
      const key=y*N+x,count=occupied.get(key)||0;
      occupied.set(key,count+1);
      const size=Math.max(13,C*.255);
      const pin=S.zone&&onTile(S.tiles,m);
      const center=move&&!pin&&count===0&&!marks.some(v=>v!==m&&v.x===x&&v.y===y);
      const cx=center?cxOf(x):x*C+size*(.56+count%3);
      const cy=center?cxOf(y):y*C+size*(.56+Math.floor(count/3));
      g.beginPath();g.arc(cx,cy,size*.5,0,Math.PI*2);
      g.lineWidth=2.2;g.strokeStyle='#040718';g.stroke();
      g.fillStyle=color;g.fill();
      g.textBaseline='middle';g.textAlign='center';g.fillStyle='#07132a';
      g.font='900 '+Math.round(size*.62)+'px Orbitron,sans-serif';
      g.fillText(n,cx,cy+.5,size*.83);
    }
    g.restore();
  }

  // Give simultaneous damage, guard and recovery labels separate lanes. Use
  // elapsed time for the arc so replay speed and refresh rate stay independent.
  function number(side,text,color,size,big){
    const p=unitPx(side),t0=now();
    size=Math.max(12,size);
    bctx.save();
    bctx.font='900 '+Math.round(size)+'px Orbitron,DotGothic16';
    const w=Math.min(BW-8,bctx.measureText(text).width*1.27+8);
    bctx.restore();
    const x=clamp(p.x,w/2+4,BW-w/2-4);
    const low=p.y<C*1.25;
    let y=p.y+(low?.64:-.64)*C;
    const active=V.floats.filter(f=>f.kind==='num'&&t0-f.t0<f.dur*.87&&Math.abs(x-f.x)<(w+f.w)/2);
    // Try above a unit first, then below if the numbers would leave the board.
    for(let n=0;n<=active.length;n++){
      const overlap=active.find(f=>Math.abs(f.y-y)<(size+f.size)*.57);
      if(!overlap)break;
      y=overlap.y+(low?1:-1)*(size+overlap.size)*.62;
      if(y<size*.6||y>BW-size*.6)y=p.y+(low?-.7:.7)*C;
    }
    y=clamp(y,size*.6,BW-size*.6);
    V.floats.push({kind:'num',text,color,big,size,w,x,y,t0,dur:1100/SPEED,down:y>p.y});
  }
  function drawNumber(g,f,p){
    const q=Arcade.reduced?1:clamp(p/.18,0,1);
    const scale=Arcade.reduced?1:1+.19*Math.sin(Math.PI*q);
    const arc=Arcade.reduced?0:Math.sin(Math.PI*Math.sqrt(p))*C*.39;
    const y=clamp(f.y+(f.down?arc:-arc),f.size*.65,BW-f.size*.65);
    g.translate(f.x,y);
    g.transform(scale,0,-.1,scale,0,0);
    g.globalAlpha=clamp((1-p)*4,0,1);
    g.font='900 '+Math.round(f.size)+'px Orbitron,DotGothic16';
    g.textAlign='center';g.textBaseline='middle';
    const maxWidth=(f.w-8)/scale;
    const outline=Math.max(3,f.size*.18);
    g.lineJoin='round';g.lineWidth=outline;g.strokeStyle='#05051a';
    g.strokeText(f.text,0,0,maxWidth);
    const gr=g.createLinearGradient(0,-f.size*.4,0,f.size*.45);
    gr.addColorStop(0,'#ffffff');gr.addColorStop(.52,f.color);gr.addColorStop(1,mixHex(f.color,'#080c20',.25));
    g.fillStyle=gr;g.fillText(f.text,0,0,maxWidth);
    if(f.big){
      const w=Math.min(maxWidth,g.measureText(f.text).width);
      g.fillStyle=f.color;
      poly(g,[-w*.55,f.size*.54,w*.55,f.size*.41,w*.46,f.size*.54,-w*.55,f.size*.58]);g.fill();
    }
  }
  function impact(g,f,p){
    if(Arcade.reduced||p>.88)return;
    const speed=easeOut(p),a=(1-p)**2;
    g.save();
    g.translate(f.px,f.py);g.rotate(f.rot);
    g.scale(C,C);
    for(let i=0;i<12;i++){
      const long=i%3===0;
      const r=.15+speed*(long?.7:.41);
      const tip=r+(long?.95:.53)*(1-p);
      const width=a*(long?.11:.06);
      g.fillStyle=hexA(long?'#ffe070':f.color,Math.min(1,a*1.6));
      poly(g,[r,0,r+.23,width,tip,0,r+.22,-width]);g.fill();
      g.fillStyle=hexA('#ffffff',a);
      poly(g,[r,0,r+.15,width*.52,tip-.1,0,r+.15,-width*.52]);g.fill();
      g.rotate(Math.PI/6);
    }
    g.restore();
  }
  function ribbon(g,b,p){
    const strong=b.finish;
    const e=Arcade.reduced?1:Math.min(easeOut(Math.min(p/.16,1)),clamp((1-p)/.18,0,1));
    const h=C*(strong?.91:.62);
    const cy=BW*b.y;
    g.save();g.translate(BW/2,cy);
    g.transform(1,strong?-.075:-.028,0,1,0,0);
    g.globalAlpha=e;
    g.scale(1,Math.max(.02,e));
    const gr=g.createLinearGradient(-BW/2,0,BW/2,0);
    gr.addColorStop(0,hexA(b.color,.52));gr.addColorStop(.3,'#05112cef');
    gr.addColorStop(.7,'#06132df5');gr.addColorStop(1,hexA(b.color,.52));
    g.fillStyle=gr;g.fillRect(-BW/2,-h,BW,2*h);
    g.fillStyle=b.color;
    g.fillRect(-BW/2,-h,BW,2);g.fillRect(-BW/2,h-2,BW,2);
    for(const side of [-1,1]){
      g.save();g.scale(side,1);
      for(let i=0;i<3;i++){
        const x=(.37+.052*i)*BW;
        g.fillStyle=hexA(b.color,1-.29*i);
        poly(g,[x,-h,x+.25*C,-h,x-.06*C,0,x+.25*C,h,x,h,x-.31*C,0]);g.fill();
      }
      g.restore();
    }
    g.transform(1,0,-.17,1,(1-e)*BW*.24*(p>.5?1:-1),0);
    g.textAlign='center';g.textBaseline='middle';
    g.font='900 '+Math.round(C*(strong?1.12:.58))+'px Orbitron,DotGothic16';
    const y=-C*.13;
    g.fillStyle=b.color;g.fillText(b.text,0,y+C*.045,BW*.63);
    g.fillStyle='#ffffff';g.fillText(b.text,0,y,BW*.63);
    g.font='400 '+Math.round(C*.285)+'px VT323,DotGothic16';
    g.fillStyle=b.color;g.fillText(b.sub,0,h*.62,BW*.62);
    g.restore();
  }

  let hoverAction=null;
  function wire(){
    function preview(e){
      const button=e.target.closest('button[data-step]');
      if(button&&(e.type==='focusin'||e.pointerType==='mouse'&&matchMedia('(hover:hover)').matches)){
        hoverAction=UI.plan[+button.dataset.step];
      }
    }
    const chips=$('chips');
    chips.addEventListener('pointerover',preview);
    chips.addEventListener('focusin',preview);
    for(const event of ['pointerout','focusout','click']){
      chips.addEventListener(event,()=>{hoverAction=null;});
    }
    $('versus').addEventListener('animationend',e=>{
      if(e.target===$('versus'))dismiss();
    });
    $('game').addEventListener('pointerdown',dismiss,true);
    window.addEventListener('keydown',dismiss,true);
  }
  return {prepare,intro,verdict,wire,portrait,tracks,markers,number,drawNumber,impact,ribbon};
})();

// Match inspection never reads the opponent's pending plan. A skill becomes
// public in doSkill, after the silence and cooldown checks have passed.
const BattleGuide=(()=>{
  let side=0,last='',phase='';
  function card(kind,key,label,state){
    if(!key)return '<section class="secret"><span>'+label+'</span><b>???</b>未使用のため非公開</section>';
    const u=S.units[side],weapon=kind==='atk',skill=kind==='sk';
    const def=weapon?weaponFor(u):skill?skillFor(key):ultFor(key);
    const info=weapon?weaponInfo(def,u.frame,S.version):def;
    const stats=['消費 '+(def.ap||0)+' BIT'];
    if(weapon)stats.push('威力 '+info.hit,def.rtag);
    if(skill)stats.push('CD '+def.cd);
    if(def.range)stats.push('射程 '+(def.range>=99?'∞':def.range));
    const answers=[];
    if(side&&S.version>=12)for(const sk of S.units[0].skills){
      const own=skillFor(sk.key),counter=counterFor(own,def);
      if(counter)answers.push(own.name+' '+counter);
    }
    return '<section><canvas aria-label="範囲の例" width="168" height="168" data-kind="'+kind+'" data-item="'+key+'"></canvas>'+
      '<div><h3><small>'+label+'</small>'+rb(def.name)+'<em>'+state+'</em></h3>'+
      '<div class="gearStats">'+stats.map(s=>'<span>'+s+'</span>').join('')+'</div>'+
      '<p>'+fmtNums(info.desc,kind)+'</p>'+(S.attributes?traitBadges(def):'')+
      (answers.length?'<p class="answer">自機の対策　'+answers.join('　/　')+'</p>':'')+'</div></section>';
  }
  function clock(left){
    const msg=NET.on&&left!=null?'残り '+left+' 秒　進行中':S.phase==='exec'?'行動中':S.phase==='wait'?'待機中':pauseMessage();
    if($('gearTime').textContent!==msg)$('gearTime').textContent=msg;
  }
  function update(){
    if(!$('gearBook').open)return;
    if(!S||S.over||UI.screen!=='game'||(NET.on&&phase!==S.phase)){close();return;}
    const u=S.units[side],f=FRAMES[u.frame],rows=$('gearRows');
    const known=k=>!side||u.revealed.includes(k);
    const skills=u.skills.map(sk=>known(sk.key)?sk:null);
    const stamp=[side,S.turn,u.gauge,u.ultUsed,u.silencedTurn,...skills.map(sk=>sk?sk.key+'/'+sk.cd+'/'+sk.usedTurn:'?')].join('|');
    if(stamp===last)return;
    last=stamp;
    const oldScroll=rows.scrollTop;
    let text=S.version>=12?'<p class="frameNote"><b>'+f.passive+'</b> '+f.pdesc+'</p>':'';
    text+=card('atk',u.weapon,'武器',weaponFor(u).cat);
    skills.forEach((sk,i)=>{
      let state='';
      if(sk){
        if(sk.usedTurn===S.turn)state='使用済み';
        else if(u.silencedTurn===S.turn)state='封印中';
        else if(sk.cd)state='残りCD '+sk.cd;
        else if(!side&&S.phase==='plan'&&!UI.replay){
          const st=skillState(i);
          state=st.ok?'予約可':st.why;
        }else state='CD解消';
        if(side&&sk.usedTurn!==S.turn)state='T'+pad2(sk.usedTurn)+' 使用 · '+state;
      }
      text+=card('sk',sk?.key,'スキル '+(i+1),state);
    });
    text+=card('ult',known('ULT')?u.ult:null,'必殺技',u.ultUsed?'使用済み':u.gauge+'%');
    rows.innerHTML=text;
    for(const cv of rows.querySelectorAll('canvas'))drawMini(cv,cv.dataset.kind,cv.dataset.item);
    rows.scrollTop=oldScroll;
  }
  function open(index){
    if(!S||S.over||UI.screen!=='game')return;
    const book=$('gearBook');
    if(!book.open){
      phase=S.phase;
      book.showModal();book.classList.add('show');
      syncPause();refreshClock();
    }
    side=index;last='';
    for(const b of book.querySelectorAll('[data-side]')){
      const n=Number(b.dataset.side);
      b.setAttribute('aria-pressed',n===side);
      b.querySelector('b').textContent=S.units[n].frame;
      Presentation.portrait(b.querySelector('canvas'),n,n?-1:1);
    }
    $('gearRows').scrollTop=0;
    update();
  }
  function close(){
    const book=$('gearBook');
    if(!book.open)return;
    book.close();book.classList.remove('show');
    $('gearRows').replaceChildren();last='';
    syncPause();
  }
  function wire(){
    document.querySelectorAll('#hud .hp').forEach((el,i)=>{
      el.addEventListener('click',e=>{
        if(e.target.closest('.hpmore')){
          const expanded=$('hud').classList.toggle('detail');
          for(const b of document.querySelectorAll('.hpmore'))b.setAttribute('aria-expanded',expanded);
          refreshHUD();layout();
        }else open(i);
      });
    });
    const book=$('gearBook');
    for(const b of book.querySelectorAll('[data-side]'))b.onclick=()=>open(Number(b.dataset.side));
    $('gearClose').onclick=close;
    book.oncancel=e=>{e.preventDefault();close();};
    book.onclick=e=>{if(e.target===book)close();};
  }
  return {wire,open,close,update,clock};
})();
