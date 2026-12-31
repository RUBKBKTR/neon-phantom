'use strict';
// Each frame keeps five 2-bit cosmetic choices. Zero keeps the original artwork.
const Parts=(()=>{
  const slots=[
    ['頭','クロスフィン','モノアイ','ランス'],
    ['腕','スパイク','バスター','ガード'],
    ['胴体','リアクター','ブレスト','スリット'],
    ['脚','スラスター','グリーブ','ブレード'],
    ['背中','ウイング','ブースター','オービット']
  ];
  const mounts={
    // Full size illustration: head, shoulders, chest, shins, pack and facing.
    ASSAULT:[[82,45],[48,66],[104,75],[80,77],[47,133],[104,136],[64,70],1],
    HEAVY:[[66,40],[38,59],[102,58],[64,71],[39,135],[101,134],[82,63],-1],
    GHOST:[[77,44],[42,69],[109,66],[78,75],[44,136],[114,136],[73,70],1],
    ENGINEER:[[68,39],[43,63],[91,64],[68,68],[49,128],[90,134],[62,65],1],
  };
  const colors={
    ASSAULT:['#255cff','#72f5ff','#f4f8ff','#8898bd','#222c4d'],
    HEAVY:['#ef2e1f','#ffe364','#ff9751','#ab211b','#472235'],
    GHOST:['#468965','#9dff8f','#d2e1dc','#728980','#263635'],
    ENGINEER:['#f5ab0b','#fff58a','#fffce9','#bc9b66','#423043']
  };
  const pick=(s,i)=>(s>>(2*i))&3;
  let equipped;
  function saved(f){
    equipped??=store('parts')||{};
    return validParts(equipped[f]);
  }
  // Miniatures use feet anchors. While striking, the leading arm reaches beyond the torso.
  function anchors(frame,r,o){
    if(o.port)return mounts[frame];
    const flip=o.dir==='left'?-1:1,side=o.dir==='right'||flip===-1;
    const reach=side&&o.state==='atk',walk=side&&o.state==='walk',stride=side&&o.state==='walk2';
    const a=(x,y)=>[r.ax+flip*x*r.h/48,y*r.h/48];
    const span=frame==='ENGINEER'?6:frame==='HEAVY'?10:9;
    const head=frame==='ENGINEER'?14:frame==='GHOST'?17:15;
    const x=reach?6:side?4:0;
    return [a(x,head),a(side?-3:-12,22),side?null:a(12,22),a(x*.7,23),
      a(reach||stride?-9:side?-5:-span,39),a(reach||stride?10:walk?4:side?6:span,39),a(side?-5:0,20),flip];
  }
  const variants=new WeakMap();
  function compose(frame,raw,suit,o){
    if(!validParts(suit))return raw;
    let cache=variants.get(raw);
    if(!cache)variants.set(raw,cache=new Map());
    if(cache.has(suit))return cache.get(suit);
    const pad=Math.ceil(raw.h*.34),img=document.createElement('canvas');
    img.width=raw.w+pad*2;img.height=raw.h+pad*2;
    const g=img.getContext('2d'),scale=raw.h/48;
    g.translate(pad,pad);
    g.lineJoin='round';
    const [color,light,hi,steel,low]=colors[frame],ink='#070b17';
    const [head,l,r,chest,lf,rf,pack,flip]=anchors(frame,raw,o);
    const side=!r,back=o.dir==='back';
    function at(point,sign,draw,factor=1){
      g.save();g.translate(...point);g.scale(sign*scale*factor,scale*factor);draw();g.restore();
    }
    function facet(c,...pts){poly(g,pts);g.fillStyle=c;g.fill();}
    function plate(c,...pts){facet(c,...pts);g.strokeStyle=ink;g.lineWidth=.75;g.stroke();}
    function wing(){
      switch(pick(suit,4)){
        case 1:
          plate(low,1,-1,11,-9,27,-18,20,-4,11,3,24,11,10,9,0,3);
          facet(hi,4,0,11,-8,26,-17,16,-6);
          facet(color,6,1,17,-6,25,-15,19,-4,11,2);
          facet(steel,5,4,12,3,22,10,11,8);
          facet(light,12,0,19,-5,14,0);
          break;
        case 2:
          plate(low,3,2,12,-12,17,-12,21,-8,16,1,19,4,17,13,12,15,8,9);
          facet(steel,6,1,13,-11,16,-11,12,0);
          facet(color,13,0,17,-11,20,-8,15,0);
          facet(hi,11,3,16,2,18,4,16,10,11,10);
          facet(color,12,6,17,4,16,9,12,9);
          plate(color,12,13,16,12,14,19);
          facet(light,13,13,15,12,14,17);
          break;
        case 3:
          for(let i=-1;i<=1;i++){
            g.save();g.rotate(i*.77);
            plate(low,18,-7,20,-8,23,-4,23,4,20,8,18,7,20,3,20,-3);
            facet(color,19,-7,22,-4,22,4,19,7,21,3,21,-3);
            facet(light,21,-3,22,-2,22,2,21,3);
            g.restore();
          }
      }
    }
    function backpack(){
      for(const sign of side?[-flip]:[-1,1])at(pack,sign,wing);
      if(back&&pick(suit,4))at(pack,1,()=>{
        plate(low,-6,-4,6,-4,5,5,0,9,-5,5);
        facet(steel,-5,-3,5,-3,0,1);
        for(const sign of [-1,1])facet(light,sign,-1,4*sign,-2,3*sign,3,sign,5);
      });
    }
    function arm(){
      switch(pick(suit,1)){
        case 1:
          plate(steel,-4,-2,0,-4,10,-9,6,-2,9,2,2,1,-2,5);
          facet(hi,-3,-2,1,-3,9,-8,3,-1);
          facet(color,-2,3,0,-1,5,-3,3,0);
          facet(light,0,1,2,-1,4,-1);
          break;
        case 2:
          plate(low,-4,2,-3,-7,1,-9,5,-8,5,2,2,5,-2,4);
          facet(steel,-3,1,-2,-6,1,-8,1,0);
          facet(color,2,-7,4,-7,4,1,2,3);
          plate(ink,-3,-1,1,-3,4,-1,4,2,1,4,-3,2);
          facet(color,-2,0,1,-2,3,0,3,2,1,3,-2,2);
          facet(light,0,0,2,0,2,2,0,2);
          break;
        case 3:
          plate(low,-4,-1,0,-5,6,-3,7,3,3,10,-2,6);
          facet(hi,-3,0,0,-4,5,-3,1,0);
          facet(steel,-3,0,1,1,3,9,-1,5);
          facet(color,2,1,5,-2,6,3,3,8);
          facet(light,-1,1,1,2,2,5,-1,3);
      }
    }
    function leg(){
      switch(pick(suit,3)){
        case 1:
          plate(low,-2,-2,4,-6,6,-4,5,2,1,5,-2,3);
          facet(steel,-1,-2,4,-5,1,1,-1,3);
          facet(color,2,1,5,-4,4,2,2,3);
          facet(light,2,4,5,2,4,7);
          break;
        case 2:
          plate(steel,-4,-3,0,-6,4,-3,3,4,0,7,-3,4);
          facet(hi,-3,-3,0,-5,0,5,-2,3);
          facet(color,-2,-2,0,-4,3,-2,0,1);
          facet(low,1,1,3,-1,2,4,0,6);
          break;
        case 3:
          plate(low,-2,-2,2,-4,8,-10,6,-2,2,5,0,4);
          facet(hi,-1,-2,7,-8,2,-1,1,3);
          facet(color,2,3,3,-1,7,-8,5,-2);
      }
    }
    function torso(){
      switch(pick(suit,2)){
        case 1:
          plate(low,-6,-2,0,-4,6,-2,5,2,0,6,-5,2);
          facet(steel,-5,-2,0,-3,5,-2,0,4);
          plate(color,-3,0,0,-3,3,0,0,4);
          facet(light,-2,0,0,-2,2,0,0,3);
          facet('#fff',-1,0,0,-1,1,0,0,1);
          break;
        case 2:
          plate(low,-8,-5,0,-1,8,-5,5,1,0,5,-5,1);
          facet(hi,-7,-4,0,0,7,-4,0,2);
          facet(color,-6,-2,0,2,6,-2,0,4);
          facet(light,-2,1,2,1,0,3);
          break;
        case 3:
          plate(low,-7,-2,-3,-4,3,-4,7,-2,5,3,0,4,-5,3);
          facet(steel,-6,-2,-2,-3,2,-3,6,-2,0,-1);
          for(const i of [-4,-2,0,2,4])facet(i?color:light,i-1,-1,i+.5,-1,i,2,i-1,2);
      }
    }
    function helm(){
      switch(pick(suit,0)){
        case 1:
          for(const s of side?[-1]:[-1,1]){
            plate(steel,0,-1,4*s,-6,12*s,-9,6*s,-2,3*s,0);
            facet(hi,s,-1,5*s,-6,11*s,-8,5*s,-3);
            facet(color,3*s,-1,5*s,-4,10*s,-7,6*s,-3);
          }
          plate(color,-2,-3,0,-5,2,-3,0,1);facet(light,-1,-3,1,-3,0,0);
          break;
        case 2:
          plate(low,-7,-3,0,-5,6,-3,6,1,2,3,-4,2);
          facet(steel,-6,-3,0,-4,5,-3,0,-2);
          facet(ink,-6,-1,6,-2,5,1,-4,1);
          facet(color,-5,0,4,-2,5,1,-4,1);
          plate(light,-2,0,1,-3,4,0,1,2);
          facet('#fff',0,0,1,-1,2,0,1,1);
          break;
        case 3:
          plate(steel,-4,-2,-2,-7,4,-15,3,-5,0,0);
          facet(hi,-3,-2,-1,-7,3,-13,0,-4);
          facet(color,-1,-2,3,-12,2,-5,0,-1);
          plate(low,-6,-5,-2,-3,0,0,-4,-1);
          facet(light,-5,-4,-2,-2,-4,-2);
      }
    }
    if(!back)backpack();
    g.drawImage(raw.img,0,0);
    at(l,side?-flip:-1,arm,.8);if(r)at(r,1,arm,.8);
    at(lf,side?-flip:-1,leg,.76);at(rf,side?flip:1,leg,.76);
    if(!back)at(chest,flip,()=>{if(side)g.scale(.65,1);torso();},.78);
    else backpack();
    at(head,flip,helm,.81);
    const rec={...raw,img,w:img.width,h:img.height,ax:raw.ax+pad,ay:raw.ay+pad,pad,cache:new Map()};
    if(cache.size>=6)cache.delete(cache.keys().next().value);
    cache.set(suit,rec);
    return rec;
  }

  const badges=[
    'M4 7 2 2l7 4h6l7-4-2 5-3 3 2 2v6l-4 3H9l-4-3v-6l2-2ZM7 12l5 2 5-2M12 14v4',
    'M2 8 7 3l3 3v5l-3 2-5-2zM22 8l-5-5-3 3v5l3 2 5-2zM4 12l-1 6 4 3 2-7M20 12l1 6-4 3-2-7',
    'M3 5l5-2 4 4 4-4 5 2-1 7-3 2-1 6H8l-1-6-3-2zM4 9l8 4 8-4M12 13v4',
    'M6 3h5l-1 8-2 2v6l-1 2H2l3-5-1-4zM18 3h-5l1 8 2 2v6l1 2h5l-3-5 1-4zM5 11h5m4 0h5',
    'M10 9 2 3l2 8 4 2-3 6 5-3zM14 9l8-6-2 8-4 2 3 6-5-3zM12 10v10'
  ];
  const views=['全身','正面','側面','背面','動作'];
  let f,suit,slot,view,tone,lastPose,motionStart=0;
  const name=i=>i?slots[slot][i]:'標準';
  const withPart=i=>(suit&~(3<<(2*slot)))|(i<<(2*slot));
  function paint(cv,o,code,detail){
    const raw=artRec(f,o);
    if(!raw)return false;
    const rec=compose(f,raw,code,o);
    const art=artVariant(rec,tone?'t:'+tone:'n');
    const g=cv.getContext('2d'),{width:w,height:h}=cv;
    g.clearRect(0,0,w,h);g.imageSmoothingEnabled=false;
    const [head,shoulder,,chest,shin]=anchors(f,raw,o);
    const target=detail?[head,shoulder,chest,shin,[raw.w*.5,raw.h*.4]][slot]:[o.port?raw.w*.5:raw.ax,raw.h*.5];
    const zoom=detail?[2.4,2.3,2.6,2.3,.78][slot]:o.port?.81:.72;
    const size=h*zoom/(raw.refH||raw.h);
    g.drawImage(art,Math.round(w*.5-(target[0]+(rec.pad||0)+1)*size),
      Math.round(h*.5+((raw.refH||raw.h)-raw.h)*size/2-(target[1]+(rec.pad||0)+1)*size),Math.round(art.width*size),Math.round(art.height*size));
    return true;
  }
  function animate(t){
    const cv=$('partsMech'),phase=(t-motionStart)%2800;
    const walking=phase>=400&&phase<1040;
    const motion=walking?(Math.floor((phase-400)/160)%2?'walk2':'walk'):
      phase>=1200&&phase<1590?'atk':phase>=1980&&phase<2470?'skill':'idle';
    const state=view===4?motion:'idle';
    if(view===4&&!Arcade.reduced){
      const hop=walking?Math.abs(Math.sin((phase-400)*Math.PI/160)):0;
      const lunge=state==='atk'?Math.min((phase-1200)/70,(1590-phase)/320):0;
      cv.style.transform='translate('+(-3+5*lunge)+'%,'+(-2.4*hop)+'%)';
    }else if(cv.style.transform)cv.style.transform='';
    const o={port:!view,state,dir:['front','front','right','back','right'][view]};
    const key=[f,suit,view,state].join('/');
    if(key!==lastPose&&paint($('partsMech'),o,suit,false))lastPose=key;
  }
  function update(){
    const current=pick(suit,slot);
    $('partsTitle').textContent=slots[slot][0]+'　/　'+name(current);
    $('partsSave').disabled=suit===saved(f);
    $('partsReset').disabled=!suit;
    document.querySelectorAll('#partsSlots button').forEach((b,i)=>{
      b.setAttribute('aria-pressed',i===slot);
      b.classList.toggle('modified',pick(suit,i)!==0);
    });
    document.querySelectorAll('#partsViews button').forEach((b,i)=>b.setAttribute('aria-pressed',i===view));
    document.querySelectorAll('#partsOptions button').forEach((b,i)=>{
      b.setAttribute('aria-pressed',current===i);
      b.lastElementChild.textContent=name(i);
      paint(b.firstElementChild,slot===4?{state:'idle',dir:'back'}:{port:true},withPart(i),true);
    });
    lastPose=null;
    animate(now());
  }
  function wire(){
    const bay=$('partsBay'),btn=$('partsBtn');
    btn.innerHTML=Cockpit.icon('gear',17)+'外装<span>カスタム</span>';
    bay.innerHTML='<div class="partHead"><div><small id="partsCode"></small><h2 id="partsName">外装カスタム</h2></div>'+
      '<button id="partsExit" aria-label="保存せず閉じる">'+Cockpit.icon('close',22)+'</button></div>'+
      '<div class="partScene"><div class="partField"><i></i><canvas id="partsMech" width="720" height="540" aria-label="装着プレビュー"></canvas></div>'+
      '<div id="partsViews" role="group" aria-label="表示方向">'+views.map(v=>'<button>'+v+'</button>').join('')+'</div></div>'+
      '<div class="partControls"><div id="partsSlots" role="group" aria-label="部位">'+slots.map(([label],i)=>
      '<button><svg width="24" height="24" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.55"><path d="'+badges[i]+'"/></svg>'+label+'</button>').join('')+
      '</div><div id="partsTitle" aria-live="polite"></div><div id="partsOptions" role="group" aria-label="パーツ">'+
      slots[0].map(()=>'<button><canvas width="180" height="146" aria-hidden="true"></canvas><span></span></button>').join('')+
      '</div><p>機体ごとに保存できます。性能は変わりません。</p>'+
      '<div class="partApply"><button id="partsReset">すべて標準に</button><button id="partsSave">この外装を保存</button></div></div>';
    btn.onclick=()=>{
      f=CFG.frame;suit=saved(f);tone=toneOfFrame(f);view=slot=0;
      $('partsCode').textContent=f+'　/　'+FRAME_ART[f].alias;
      update();bay.showModal();bay.scrollTop=0;
    };
    $('partsExit').onclick=()=>bay.close();
    for(const group of ['partsViews','partsSlots','partsOptions']){
      [...$(group).children].forEach((b,i)=>b.onclick=()=>{
        if(group==='partsViews'){view=i;motionStart=now();}
        else if(group==='partsSlots')slot=i;
        else suit=withPart(i);
        update();sound('select');
      });
    }
    $('partsReset').onclick=()=>{suit=0;update();};
    $('partsSave').onclick=()=>{
      equipped={...equipped,[f]:suit};store('parts',equipped);
      bay.close();refreshSetup();sound('ok');
    };
  }
  return {compose,saved,wire,animate};
})();
