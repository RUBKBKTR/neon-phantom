'use strict';
// Shape, resolution and AI evaluation use the same coordinates.
const pattern=(cat,ap,dmg,range,tgt,color,rtag,desc)=>({kind:'pattern',cat,ap,dmg,range,tgt,color,rtag,desc,ranged:cat==='射撃'});
const EXTRA_WEAPONS={
  LANCE:pattern('近接',3,25,3,'line','#60eaff','貫き・直線3','敵を貫いて3マス先まで突く。生成壁には2倍ダメージ'),
  ROTOR:pattern('近接',3,29,1,'adj','#52ffb6','周囲8マス','回転刃で隣接する全方向を攻撃。背後の敵にも届く'),
  TALON:pattern('近接',2,25,1,'adj','#ff8298','隣接1・追撃','鋭い爪で連撃。HP半分以下の相手には威力+7'),
  BREAKER:pattern('近接',4,40,1,'adj','#ffb556','前方3・破砕','大槌で前方3マスを攻撃。生成壁を一撃で破壊'),
  MAGNET:pattern('近接',3,24,3,'line','#df89ff','直線3・吸引','磁力の槍で最初の相手を1マス引き寄せる'),
  RAIL:pattern('射撃',4,33,6,'line','#5bdfff','直線6・遠距離','直線上の最初の相手に命中。4マス以上先なら威力+14'),
  TRIDENT:pattern('射撃',4,32,3,'line','#97ff68','前方3方向','3方向へ同時射撃。各射線は壁や最初の相手で止まる'),
  LEECH:pattern('射撃',3,19,4,'line','#ff5991','直線4・吸収','与えたダメージの半分を回復する吸血弾'),
  NEEDLE:pattern('射撃',3,23,5,'line','#a797ff','直線5・妨害','命中すると相手の次ターンのBITを1減らす。1ターン1回'),
  PRISM:pattern('射撃',4,30,99,'ray','#ffce51','直線∞・蓄電','壁を貫く光線。相手にダメージを与えると必殺ゲージ+10'),
  NOVA:pattern('特殊',4,34,4,'throw','#ffa044','投擲4・周囲8','着弾点の周囲8マスに爆風。中心は生成壁のみ破壊可能。自機は無傷'),
  X_BOMB:pattern('特殊',3,33,4,'throw','#ff6acd','投擲4・X字','中心と斜め4マスに即着弾する分裂弾'),
  QUAKE:pattern('特殊',4,31,5,'lob3','#eeae78','曲射3〜5・十字','着弾点とそこから縦横2マスをまとめて揺らす地震弾'),
  COMET:pattern('特殊',5,43,6,'lob3','#95aeff','曲射3〜6・広域','即着弾する隕石。中心は直撃、周囲8マスは威力17'),
  PULSE:pattern('特殊',3,23,2,'adj','#38ffde','周囲2マス','周囲2マスに衝撃波。壁越しにも届き、爆心の自分は無傷')
};
for(const [key,w] of Object.entries(EXTRA_WEAPONS))w.name=key.replace('_','-');

function fieldPattern(w,x,y,tx,ty,xray,side){
  const main=[],sub=[],rays=[],k=dirIndex(tx-x,ty-y);
  const ray=dir=>{
    const [dx,dy]=DIR8[dir],line=[];
    for(let i=1;i<=Math.min(N,w.range);i++){
      const a=x+dx*i,b=y+dy*i;if(!inB(a,b))break;
      const c={x:a,y:b};main.push(c);line.push(c);
      if(w.tgt==='ray')continue;
      if(S.map[b][a]&&!xray)break;
      if(w.name!=='LANCE'&&side!=null&&hitAt(a,b,side))break;
    }
    rays.push(line);
  };
  const center={x:tx,y:ty};
  switch(w.name){
    case 'ROTOR':main.push(...ring8(x,y));break;
    case 'BREAKER':main.push(...arcCells(x,y,k,1));break;
    case 'TALON':main.push(center);break;
    case 'NOVA':main.push(...ring8(tx,ty));if(S?.map[ty]?.[tx]===2)main.push(center);break;
    case 'X-BOMB':main.push(center,...ring8(tx,ty).filter(c=>c.x!==tx&&c.y!==ty));break;
    case 'QUAKE':main.push(...box25(tx,ty).filter(c=>c.x===tx||c.y===ty));break;
    case 'COMET':main.push(center);sub.push(...ring8(tx,ty));break;
    case 'PULSE':main.push(...box25(x,y).filter(c=>c.x!==x||c.y!==y));break;
    case 'TRIDENT':for(const j of [-1,0,1])ray((k+j+8)%8);break;
    default:ray(k);
  }
  return {main,sub,rays,path:[],push:[]};
}
function nextBits(u,amount,why,announce=true){
  const owner=u.owner||u;
  owner.nextApMod+=amount;
  if(amount<0)owner.bitPenalty=(owner.bitPenalty||0)-amount;
  (owner.apNotes??=[]).push(why+' '+(amount>0?'+':'')+amount);
  if(announce)ev('status',{side:u.side,text:'BIT'+(amount>0?'+':'')+amount+' NEXT'});
}
function patternAttack(u,a,w,src,bonus,scale){
  const tx=u.x+a.rx,ty=u.y+a.ry;
  if(['throw','lob3'].includes(w.tgt)&&(!inB(tx,ty)||S.map[ty][tx]===1)){
    ev('fail',{side:u.side,text:'NO TARGET'});return;
  }
  const geo=fieldPattern(w,u.x,u.y,tx,ty,u.xray,u.side);
  const cells=geo.main.concat(geo.sub);
  if(geo.rays.length)for(const path of geo.rays){
    if(path.length)ev('fx',{type:w.tgt==='ray'?'beam':'tracer',x:u.x,y:u.y,k:dirIndex(path[0].x-u.x,path[0].y-u.y),path,color:w.color});
  }else if(w.cat==='近接')ev('fx',{type:'slash',x:u.x,y:u.y,k:u.facing,arc:w.name==='ROTOR'?4:w.name==='BREAKER'?1:0,cells,color:w.color});
  else if(w.name!=='PULSE')ev('fx',{type:'throw',x0:u.x,y0:u.y,x1:tx,y1:ty,color:w.color});
  const area=w.cat==='特殊',pulse=w.name==='PULSE';
  ev('flux',{cells,color:w.color,style:area?'blast':'strike',delay:area&&!pulse?230:45});
  // Snapshot contacts before MAGNET moves a target. Resolve in host coordinates.
  const hits=[];
  const position=c=>c.y*N+c.x;
  for(const c of cells.sort((a,b)=>(S.hostSide?-1:1)*(position(a)-position(b)))){
    const t=hitAt(c.x,c.y,u.side);
    const extra=w.name==='RAIL'&&cheb(c,u)>=4?14:w.name==='TALON'&&t&&t.hp*2<=t.maxHp?7:0;
    const power=scale((geo.sub.includes(c)?17:w.dmg)+bonus+extra);
    if(t)hits.push({t,power});
    wallDamage(c.x,c.y,wallPower(w,power));
  }
  for(const {t,power} of hits){
    const dealt=dealDamage(t,power,src);
    if(!dealt)continue;
    if(w.name==='MAGNET'&&t.alive)knock(t,dirIndex(u.x-t.x,u.y-t.y),1,false,u.side);
    if(w.name==='LEECH')healUnit(u.owner||u,Math.floor(dealt/2),'LEECH');
    if(w.name==='NEEDLE'&&t.needleTurn!==S.turn){t.needleTurn=S.turn;nextBits(t,-1,'NEEDLE');}
    if(w.name==='PRISM')addGauge(u.owner||u,10);
  }
}

function moduleDef(cat,ap,cd,tag,desc,fx,test,run){
  return {cat,ap,cd,tag,desc,fx,test,run,tgt:'none'};
}
const EXTRA_SKILLS={
  BATTERY:moduleDef('強化',2,5,'+24%','必殺ゲージを24%充電','charge',u=>!u.ultUsed&&u.gauge<80,u=>addGauge(u,24)),
  DRAIN:moduleDef('妨害',1,5,'吸収','相手の必殺ゲージを最大25%奪い、同じ量を自分に加算','jam',
    (u,o)=>!o.ultUsed&&o.gauge>=70&&o.gauge<100,(u,o)=>{
      if(S.version<12){o.gauge=Math.max(0,o.gauge-18);return;}
      const n=Math.min(25,o.gauge);
      o.gauge-=n;addGauge(u,n);
    }),
  PURGE:moduleDef('回復',1,4,'解除','弱体を解除。次ターンの封印・移動制限・BIT減少とHUNTに対応','repair',
    (u,o,d)=>u.bitPenalty||pendingDebuffs(u,d).length,(u,o,d)=>{
    if(S.attributes){cleanse(u,d);return;}
    u.haunt=null;if(u.silencedTurn>S.turn)u.silencedTurn=0;
    if(u.nextApMod<0){u.nextApMod=0;u.apNotes=[];}
  }),
  PATCH:moduleDef('回復',2,6,'+16','HPを16回復し、次のターンのBIT+1','repair',u=>u.hp<=u.maxHp-16,u=>{healUnit(u,S.version>=12?16:18,'PATCH');nextBits(u,1,'PATCH');}),
  RESET:moduleDef('強化',1,4,'CD-4','もう一つのスキルの残りCDを4短縮し、次ターンBIT+2','charge',u=>u.skills.some(s=>s.key!=='RESET'&&s.cd>=3),u=>{
    for(const sk of u.skills)if(sk.key!=='RESET')sk.cd=Math.max(0,sk.cd-(S.version>=12?4:3));
    if(S.version>=12)nextBits(u,2,'RESET');
  }),
  AEGIS:moduleDef('防御',1,5,'-7','このターンの被ダメージを毎回7軽減。波動は10軽減','shield',(u,o)=>cheb(u,o)<=4,u=>{u.aegis=true;}),
  CAPACITOR:moduleDef('強化',1,5,'蓄電','このターンに被弾すると次ターンのBIT+3。1回限り','charge',(u,o)=>cheb(u,o)<=3,u=>{u.capacitor=true;}),
  THORNS:moduleDef('防御',1,4,'反刺','このターン、直撃を受けるたび相手に9ダメージ','reflect',(u,o)=>cheb(u,o)<=3,u=>{u.thorns=true;}),
  STASIS:moduleDef('妨害',2,5,'減速','相手本体の次ターンの通常移動の基本上限を1マスにする。移動スキルは使用可能','silence',(u,o)=>o.mv>=4,(u,o)=>{o.stasisTurn=S.turn+1;}),
  SHORT:moduleDef('妨害',1,4,'解除','敵の防御スキルの持続効果をすべて解除。必殺技は対象外','jam',
    (u,o,d)=>activeStatuses(o,d.clears).length,(u,o,d)=>{
      if(S.attributes)dispel(o,d);
      else{o.fort=false;o.shield=false;o.aegis=false;}
    }),
  EMP:moduleDef('妨害',2,4,'EMP','周囲1マスの敵に14ダメージ。次ターンのBIT-1','jam',(u,o)=>cheb(u,o)<=1,u=>localPulse(u,1,14,'EMP')),
  REPULSE:moduleDef('防御',2,4,'押出','周囲1マスの敵に15ダメージ、2マス押し出す','anchor',(u,o)=>cheb(u,o)<=1,u=>localPulse(u,1,S.version>=12?15:10,'REPULSE')),
  SONAR:moduleDef('設置',1,3,'探知','周囲2マスの罠と敵の幻影を除去。自分の罠も対象','xray',
    (u,o,d)=>S.decoys[o.side]&&cheb(u,o)<=2||S.spikes.some(c=>cheb(u,c)<=2)||
      o.revealed.some(k=>matchesTrait(SKILLS[k],d.clears))&&cheb(u,o)<=3,(u,o,d)=>{
      if(S.attributes)clearArea(u,d,2);
      else{
        S.mines=S.mines.filter(m=>cheb(u,m)>2);
        const twin=S.decoys[1-u.side];if(twin&&cheb(u,twin)<=2)killDecoy(twin,'SONAR');
      }
      ev('flux',{cells:box25(u.x,u.y),color:'#50ffff',style:'heal'});
    }),
  MELT:moduleDef('設置',1,3,'破壊','周囲2マスの生成壁と敵の壁属性の防御を解除。1つにつきHP8回復','repair',
    (u,o,d)=>box25(u.x,u.y).some(c=>S.map[c.y][c.x]===2)||cheb(u,o)<=2&&activeStatuses(o,d.clears).length,(u,o,d)=>{
      let n=0;
      if(d.clears.includes(WALL_TAG)){
        for(const c of hostOrder(box25(u.x,u.y)))if(wallDamage(c.x,c.y,WALL_HP))n++;
      }
      if(S.attributes&&cheb(u,o)<=2)n+=dispel(o,d);
      if(n)healUnit(u.owner||u,8*n,'MELT');
    }),
  VENT:moduleDef('回復',1,4,'冷却','周囲1マスの炎と煙を消し、HPを12回復','repair',
    u=>u.hp<=u.maxHp-12||inSmoke(u)||S.burns.some(c=>cheb(u,c)<=1),(u,o,d)=>{
      if(S.attributes)clearArea(u,d,1);
      else{S.burns=S.burns.filter(b=>cheb(u,b)>1);S.smokes=S.smokes.filter(b=>cheb(u,b)>1);}
      healUnit(u.owner||u,12,'VENT');
    })
};
EXTRA_SKILLS.DRAIN.afterVolley=true;
for(const [key,d] of Object.entries(EXTRA_SKILLS)){
  d.name=key;
  d.local=['EMP','REPULSE','SONAR','MELT','VENT'].includes(key);
}
function localPulse(u,r,amt,key){
  const cells=ring8(u.x,u.y);
  ev('flux',{cells,style:'blast',color:'#36eaff'});
  for(const t of actors().filter(t=>t.side!==u.side&&cheb(t,u)<=r)){
    const src={side:u.side,atk:true,effect:SKILLS[key]};
    dealDamage(t,amt,src);
    if(!t.alive||src.evaded)continue;
    if(key==='EMP')nextBits(t,-1,key);
    else knock(t,dirIndex(t.x-u.x,t.y-u.y),2,false,u.side);
  }
}

// Campaign-only field rules are deterministic. The replay stores their ID,
// while the normal and network arenas never enter these hooks.
const SECTORS=[
  {hp:116,tag:'整備床',color:'#38ffc1',power:14,mark:'+',floor:'緑の床でターンを終えるとHPが14回復。敵も利用する。',trait:'KITEはHPが半分以下になると、次のターンに一度だけシールドを張る。'},
  {tag:'貨物列車',color:'#ff9a44',power:20,mark:'»',floor:'橙の線路を毎ターン列車が通過。終了時に20ダメージ。',trait:'VESPERは3の倍数ターンに最初の攻撃を後退してかわす。退路を塞ごう。'},
  {tag:'溶鉱炉',color:'#ff6551',power:18,mark:'!',floor:'赤い床が交互に噴火。終了時に18ダメージ、生成壁も損傷。',trait:'GOLIATHは壁に隣接すると直撃を6軽減。開けた場所に誘い出そう。'},
  {tag:'電力ノード',color:'#5effff',power:2,mark:'ϟ',floor:'水色の床を確保すると次のターンのBIT+2。',trait:'偶数ターン終了時、君が床を確保していなければCIRCUITがHPを12回復。'},
  {tag:'追尾照準',color:'#ea81ff',power:16,mark:'×',floor:'自機の開始位置と上下左右を追尾砲が狙う。終了時に16ダメージ。',trait:'AFTERIMAGEはHP半分以下で一度だけ分身。範囲攻撃かSONARで対処しよう。'},
  {hp:138,tag:'防衛レーザー',color:'#ff4774',power:22,mark:'!',floor:'縦横と斜めが切り替わるレーザー。終了時に22ダメージ。',trait:'PHANTOMはHP半分以下で第2形態へ。以降の攻撃が強化されるが、被ダメージも増える。'}
];
function fieldTiles(id,map,turn,origin){
  const tiles=[];
  const add=(x,y)=>{if(inB(x,y)&&map[y][x]!==1&&!tiles.some(c=>c.x===x&&c.y===y))tiles.push({x,y});};
  if(id===1||id===4){
    const points=id===1?[[1,4],[3,3],[5,2]]:[[2,5],[3,2],[5,4],[1,1]];
    for(const [x,y] of points){
      const p=[{x,y},...crossCells(x,y),...ring8(x,y)].find(c=>map[c.y][c.x]!==1&&!tiles.some(q=>q.x===c.x&&q.y===c.y));
      if(p)add(p.x,p.y);
    }
  }else if(id===2){
    const y=[4,2,1,5,3][(turn-1)%5];
    for(let x=0;x<N;x++)add(x,y);
  }else if(id===3){
    for(let y=0;y<N;y++)for(let x=0;x<N;x++)if((x+2*y)%4===(turn%2?2:0))add(x,y);
  }else if(id===5){
    add(origin.x,origin.y);for(const p of crossCells(origin.x,origin.y))add(p.x,p.y);
  }else if(id===6){
    for(let i=0;i<N;i++){
      if(turn%2){add(3,i);add(i,3);}else{add(i,i);add(i,N-1-i);}
    }
  }
  return tiles;
}
function onTile(tiles,p){return tiles.some(c=>c.x===p.x&&c.y===p.y);}
function fieldStart(){
  const id=S.zone,me=S.units[0],boss=S.units[1];
  S.tiles=fieldTiles(id,S.map,S.turn,me);
  if(!boss.alive)return;
  const announce=text=>ev('field',{text,color:SECTORS[id-1].color});
  if(id===2&&S.turn%3===0){boss.backstep=true;announce('VESPER　後退回避を展開');}
  if(!S.awake&&boss.hp*2<=boss.maxHp){
    S.awake=true;
    if(id===1){boss.shield=S.turn;ev('fx',{type:'shield',x:boss.x,y:boss.y});announce('KITE　緊急シールド');}
    if(id===5){S.decoys[1]=makeDecoy(boss);ev('mirage',{side:1,x:boss.x,y:boss.y});announce('AFTERIMAGE　残像分身');}
    if(id===6){announce('PHANTOM　第二形態　双方の直撃 +8');ev('flux',{cells:box9(boss.x,boss.y),style:'blast',color:'#ff487b'});}
  }
}
function fieldEnd(){
  const id=S.zone,tiles=S.tiles,d=SECTORS[id-1];
  const safe=id===1||id===4;
  ev('flux',{cells:tiles,style:safe?'heal':'blast',color:d.color,zone:id,turn:S.turn});
  for(const u of actors()){
    if(!onTile(tiles,u))continue;
    if(id===1){if(!u.isDecoy)healUnit(u,d.power,d.tag);}
    else if(id===4){if(!u.isDecoy)nextBits(u,d.power,d.tag);}
    else dealDamage(u,d.power,{field:true});
  }
  if(id===3)for(const c of tiles)wallDamage(c.x,c.y,d.power);
  if(id===4&&S.turn%2===0&&!onTile(tiles,S.units[0]))healUnit(S.units[1],12,'CIRCUIT');
}
function fieldDanger(p){return S.zone&&S.zone!==1&&S.zone!==4&&onTile(S.tiles,p);}
function fieldLabel(){
  const id=S.zone,d=SECTORS[id-1];
  if(!d)return '';
  if(id===1)return '整備床　HP +14';
  if(id===4)return '電力床　BIT +2';
  return d.tag+'　−'+d.power;
}

// Grid overlays share the battle canvas and camera, including shake and zoom.
function drawField(g,t){
  const d=SECTORS[S.zone-1],safe=[1,4].includes(S.zone);
  const time=Arcade.reduced?0:t,glow=.72+.22*Math.sin(time*.004);
  g.save();
  for(const {x,y} of S.tiles){
    g.save();g.translate(cxOf(x),cxOf(y));g.scale(C,C);
    g.fillStyle=hexA(d.color,.15+.12*glow);g.fillRect(-.48,-.48,.96,.96);
    g.strokeStyle=hexA(d.color,glow);g.lineWidth=.026;
    if(safe){
      g.strokeRect(-.46,-.46,.92,.92);
      g.save();g.rotate(time*.0006);
      g.beginPath();
      for(let i=0;i<7;i++)g.lineTo(Math.cos(i*Math.PI/3)*.37,Math.sin(i*Math.PI/3)*.37);
      g.stroke();g.restore();
    }else{
      g.setLineDash([.23,.063]);g.lineDashOffset=-time*.00025;
      g.strokeRect(-.445,-.445,.89,.89);g.setLineDash([]);
      if(S.zone===2||S.zone===6){
        const line=angle=>{
          g.save();g.rotate(angle);
          for(const dy of [-.17,.17])g.fillRect(-.5,dy,1,.045);
          g.restore();
        };
        if(S.zone===2)line(0);
        else if(S.turn%2){if(y===3)line(0);if(x===3)line(Math.PI/2);}
        else{if(x===y)line(Math.PI/4);if(x+y===6)line(-Math.PI/4);}
      }else{
        for(const r of [.18,.33]){g.beginPath();g.arc(0,0,r,0,Math.PI*2);g.stroke();}
      }
    }
    g.restore();
  }
  g.restore();
}
function drawFieldPins(g){
  const d=SECTORS[S.zone-1];g.save();g.textAlign='center';g.textBaseline='middle';
  const size=Math.max(11,C*.24);g.font='900 '+size+'px sans-serif';
  for(const {x,y} of S.tiles){
    const px=cxOf(x),py=cxOf(y);
    g.fillStyle='#071224e6';g.beginPath();g.arc(px,py,size*.68,0,Math.PI*2);g.fill();
    g.fillStyle=d.color;g.fillText(d.mark,px,py);
  }
  g.restore();
}
function drawFlux(g,f,p){
  if(!Arcade.reduced&&f.zone===2)return drawTrain(g,f,p);
  if(!Arcade.reduced&&f.zone===6)return drawLasers(g,f,p);
  const fade=1-p,progress=easeOut(p),heal=f.style==='heal';
  g.save();
  for(const {x,y} of f.cells){
    if(!inB(x,y))continue;
    const px=cxOf(x),py=cxOf(y),radius=C*(.15+progress*.42);
    g.fillStyle=hexA(f.color,fade*.28);
    g.fillRect(px-.47*C,py-.47*C,.94*C,.94*C);
    if(Arcade.reduced)continue;
    g.strokeStyle=hexA(f.color,fade);g.lineWidth=C*.045*fade+1;
    g.beginPath();g.arc(px,py,radius,0,Math.PI*2);g.stroke();
    g.strokeStyle=hexA('#ffffff',fade*.94);g.lineWidth=C*.023;
    g.beginPath();
    for(let j=0;j<6;j++){
      const a=Math.PI*j/3+(x*7+y)*.7+p;
      g.moveTo(px+Math.cos(a)*radius*.7,py+Math.sin(a)*radius*.7);
      g.lineTo(px+Math.cos(a)*radius*1.2,py+Math.sin(a)*radius*1.2-(heal?C*p*.7:0));
    }
    g.stroke();
    if(f.style==='blast'){
      const beam=g.createLinearGradient(px,py-C,px,py);
      beam.addColorStop(0,hexA(f.color,0));beam.addColorStop(1,hexA(f.color,.76*fade));
      g.fillStyle=beam;g.fillRect(px-C*.22*fade,py-C,C*.44*fade,C);
    }
  }
  g.restore();
}

// Draw the convoy in tile coordinates so it lines up with the active track.
function drawTrain(g,f,p){
  if(!f.cells.length)return;
  g.save();
  g.beginPath();g.rect(0,0,C*N,C*N);g.clip();
  g.translate((p*(N+5.4)-.2)*C,cxOf(f.cells[0].y));g.scale(C,C);
  const shade=g.createLinearGradient(0,-.4,0,.4);
  ['#ffc257','#533634','#182544','#394968','#0c1634'].forEach((c,i)=>shade.addColorStop(i/4,c));
  const light=g.createLinearGradient(0,0,1.6,0);
  light.addColorStop(0,'#fff399c9');light.addColorStop(1,'#ffae4300');
  g.fillStyle=light;g.fillRect(-.03,-.3,1.6,.6);
  g.fillStyle='#ffaa44';g.fillRect(-5.1,-.05,5,.1);
  for(let i=0;i<3;i++){
    g.save();g.translate(-i*1.7,0);
    g.fillStyle=shade;g.strokeStyle='#ffd36b';g.lineWidth=.024;
    g.beginPath();g.moveTo(-1.61,-.4);g.lineTo(-.27,-.4);
    g.lineTo(0,-.22);g.lineTo(0,.22);g.lineTo(-.27,.4);g.lineTo(-1.61,.4);
    g.closePath();g.fill();g.stroke();
    for(const y of [-.3,.24]){
      g.fillStyle='#ff8a2c';g.fillRect(-1.58,y,1.27,.06);
      g.fillStyle='#ffedb6';g.fillRect(-.23,y,.15,.06);
    }
    g.fillStyle='#81f4ff';g.fillRect(-.32,-.18,.14,.36);
    for(let j=0;j<6;j++){
      g.fillStyle=j%2?'#65739a':'#11193a';g.fillRect(-1.5+j*.165,-.17,.12,.34);
    }
    g.restore();
  }
  g.restore();
}
function drawLasers(g,f,p){
  g.save();
  const intensity=Math.sin(Math.PI*Math.sqrt(p));
  g.globalAlpha=intensity;
  g.beginPath();
  for(const {x,y} of f.cells){
    const segment=(dx,dy)=>{
      g.moveTo(cxOf(x)-dx*C*.5,cxOf(y)-dy*C*.5);
      g.lineTo(cxOf(x)+dx*C*.5,cxOf(y)+dy*C*.5);
    };
    if(f.turn%2){if(x===3)segment(0,1);if(y===3)segment(1,0);}
    else{if(x===y)segment(1,1);if(x+y===6)segment(1,-1);}
  }
  for(const [width,color] of [[.64,hexA(f.color,.28)],[.21,f.color],[.065,'#fff']]){
    g.lineWidth=Math.max(1,C*width*intensity);g.strokeStyle=color;g.stroke();
  }
  g.restore();
}
