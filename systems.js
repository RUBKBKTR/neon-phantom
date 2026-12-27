'use strict';
// Shape, resolution and AI evaluation use the same coordinates.
const pattern=(cat,ap,dmg,range,tgt,color,rtag,desc)=>({kind:'pattern',cat,ap,dmg,range,tgt,color,rtag,desc,ranged:cat==='射撃'});
// Equipment added with chapter II. The existing armory enumerates both catalogs.
const ECHO_WEAPONS={
  CLEAVER:pattern('近接',4,37,1,'adj','#ff916c','前方5マス','正面から左右90度まで薙ぎ払う。すれ違う相手も狙える'),
  BATON:pattern('近接',3,30,2,'line','#67ebff','前後2マス','前後へ伸びる二節棍。前と後ろでそれぞれ最初の敵か壁を打つ'),
  RAPTOR:pattern('近接',2,23,1,'adj','#b4ff59','助走・隣接1','爪で1マスを切り裂く。このターンに2マス以上走っていれば威力+9'),
  SEVER:pattern('近接',3,34,1,'adj','#ff64ba','対壁・隣接1','壁属性の防御が発動中の相手には威力+16。生成壁には2倍ダメージ'),
  FORK:pattern('射撃',3,28,3,'adj','#66ebff','Y字・3段','隣の1マスに発射。そこが空なら左右45度に枝分かれして各2マス進む'),
  DRIVER:pattern('射撃',3,20,4,'line','#ffb456','直線4・押出','直線上の敵を1マス押し出す。危険な床や地雷に追い込める'),
  GLINT:pattern('射撃',4,27,6,'ray','#d38bff','直線6・屈折','壁を貫く光線。射線上の壁を通り抜けた先では威力+12'),
  DIODE:pattern('射撃',3,23,5,'line','#6ab4ff','直線5・放電','電撃弾で相手本体の必殺ゲージを8%削る。分身には放電しない'),
  HALO:{outer:20,...pattern('特殊',4,37,4,'throw','#ffcf69','着弾点＋外周','中心に直撃。その2マス外側の正方形の縁に威力{outer}の光輪を発生させる')},
  TIDAL:pattern('特殊',4,35,5,'throw','#41ffe6','投擲5・横断','着弾点を通る5マスの波。横方向の距離が長いか同じなら縦列、それ以外は横列'),
  CAGE:pattern('特殊',4,39,5,'throw','#ffa6ed','中心＋桂馬跳び','中心と、そこから縦横に2マスと1マスずつ離れた最大8地点に落雷'),
  SNARE:pattern('特殊',3,21,4,'throw','#9df266','十字・足止め','中心と上下左右を爆破。ターン開始位置にいる相手には威力+6')
};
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
  COMET:{outer:17,...pattern('特殊',5,43,6,'lob3','#95aeff','曲射3〜6・広域','即着弾する隕石。中心は直撃、周囲8マスは威力{outer}')},
  PULSE:pattern('特殊',3,23,2,'adj','#38ffde','周囲2マス','周囲2マスに衝撃波。壁越しにも届き、爆心の自分は無傷'),
  ...ECHO_WEAPONS
};
for(const [key,w] of Object.entries(EXTRA_WEAPONS))w.name=key.replace('_','-');

function fieldPattern(w,x,y,tx,ty,xray,side){
  const main=[],sub=[],rays=[],k=dirIndex(tx-x,ty-y);
  const boosted=[];
  const ray=(dir,startX=x,startY=y,len=w.range)=>{
    let passedWall=false;
    const [dx,dy]=DIR8[dir],line=[];
    for(let i=1;i<=Math.min(N,len);i++){
      const a=startX+dx*i,b=startY+dy*i;if(!inB(a,b))break;
      const c={x:a,y:b};main.push(c);line.push(c);
      if(w.tgt==='ray'){
        if(passedWall&&w.name==='GLINT')boosted.push(c);
        if(S.map[b][a])passedWall=true;
        continue;
      }
      if(S.map[b][a]&&!xray)break;
      if(w.name!=='LANCE'&&side!=null&&hitAt(a,b,side))break;
    }
    rays.push(line);return line;
  };
  const center={x:tx,y:ty};
  switch(w.name){
    case 'CLEAVER':main.push(...arcCells(x,y,k,2));break;
    case 'BATON':ray(k);ray((k+4)%8);break;
    case 'RAPTOR':case 'SEVER':if(inB(tx,ty))main.push(center);break;
    case 'FORK':{
      const first=ray(k,x,y,1)[0];
      if(first&&(xray||isFloor(first.x,first.y))&&(side==null||!hitAt(first.x,first.y,side))){
        for(const j of [-1,1])ray((k+j+8)%8,first.x,first.y,2);
      }
      break;
    }
    case 'HALO':
      main.push(center);
      sub.push(...box25(tx,ty).filter(c=>cheb(c,center)===2));break;
    case 'TIDAL':{
      const vertical=Math.abs(tx-x)>=Math.abs(ty-y);
      main.push(...box25(tx,ty).filter(c=>vertical?c.x===tx:c.y===ty));break;
    }
    case 'CAGE':
      main.push(center,...box25(tx,ty).filter(c=>Math.abs((c.x-tx)*(c.y-ty))===2));break;
    case 'SNARE':main.push(center,...ring8(tx,ty).filter(c=>c.x===tx||c.y===ty));break;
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
  return {main,sub,rays,boosted,path:[],push:[]};
}
function nextBits(u,amount,why,announce=true){
  const owner=u.owner||u;
  owner.nextApMod+=amount;
  if(amount<0)owner.bitPenalty=(owner.bitPenalty||0)-amount;
  (owner.apNotes??=[]).push(why+' '+(amount>0?'+':'')+amount);
  if(announce)ev('status',{side:u.side,text:'BIT'+(amount>0?'+':'')+amount+' NEXT'});
}
function patternBonus(w,geo,c,attacker,target){
  switch(w.name){
    case 'RAPTOR':return attacker.moveDist>=2?9:0;
    case 'SEVER':return target&&activeStatuses(target,[WALL_TAG]).length?16:0;
    case 'GLINT':return geo.boosted.includes(c)?12:0;
    case 'SNARE':return target&&c.x===target.sx&&c.y===target.sy?6:0;
    case 'RAIL':return cheb(c,attacker)>=4?14:0;
    case 'TALON':return target&&target.hp*2<=target.maxHp?7:0;
    default:return 0;
  }
}
function patternAttack(u,a,w,src,bonus,scale){
  const tx=u.x+a.rx,ty=u.y+a.ry;
  if(['throw','lob3'].includes(w.tgt)&&(!inB(tx,ty)||S.map[ty][tx]===1)){
    ev('fail',{side:u.side,text:'NO TARGET'});return;
  }
  const geo=fieldPattern(w,u.x,u.y,tx,ty,u.xray,u.side);
  const cells=geo.main.concat(geo.sub);
  if(geo.rays.length)for(const path of geo.rays){
    const start=w.name==='FORK'&&path!==geo.rays[0]?geo.rays[0][0]:u;
    if(path.length)ev('fx',{type:w.tgt==='ray'?'beam':'tracer',x:start.x,y:start.y,k:dirIndex(path[0].x-start.x,path[0].y-start.y),path,color:w.color});
  }else if(w.cat==='近接')ev('fx',{type:'slash',x:u.x,y:u.y,k:u.facing,arc:w.name==='ROTOR'?4:w.name==='CLEAVER'?2:w.name==='BREAKER'?1:0,cells,color:w.color});
  else if(w.name!=='PULSE')ev('fx',{type:'throw',x0:u.x,y0:u.y,x1:tx,y1:ty,color:w.color});
  const area=w.cat==='特殊',pulse=w.name==='PULSE';
  ev('flux',{cells,color:w.color,style:area?'blast':'strike',delay:area&&!pulse?230:45});
  // Snapshot contacts before MAGNET moves a target. Resolve in host coordinates.
  const hits=[];
  const position=c=>c.y*N+c.x;
  for(const c of cells.sort((a,b)=>(S.hostSide?-1:1)*(position(a)-position(b)))){
    const t=hitAt(c.x,c.y,u.side);
    const extra=patternBonus(w,geo,c,u,t);
    const power=scale((geo.sub.includes(c)?w.outer:w.dmg)+bonus+extra);
    if(t)hits.push({t,power});
    wallDamage(c.x,c.y,wallPower(w,power));
  }
  for(const {t,power} of hits){
    const dealt=dealDamage(t,power,src);
    if(!dealt)continue;
    if(w.name==='DRIVER'&&t.alive)knock(t,dirIndex(t.x-u.x,t.y-u.y),1,false,u.side);
    if(w.name==='DIODE'&&!t.isDecoy&&!t.ultUsed&&t.gauge){
      const loss=Math.min(8,t.gauge);t.gauge-=loss;
      ev('status',{side:t.side,text:'ULT −'+loss+'%'});
    }
    if(w.name==='MAGNET'&&t.alive)knock(t,dirIndex(u.x-t.x,u.y-t.y),1,false,u.side);
    if(w.name==='LEECH')healUnit(u.owner||u,Math.floor(dealt/2),'LEECH');
    if(w.name==='NEEDLE'&&t.needleTurn!==S.turn){t.needleTurn=S.turn;nextBits(t,-1,'NEEDLE');}
    if(w.name==='PRISM')addGauge(u.owner||u,10);
  }
}

function moduleDef(cat,ap,cd,tag,desc,fx,test,run){
  return {cat,ap,cd,tag,desc,fx,test,run,tgt:'none'};
}
// One-use guards are consumed only by a matching source this turn.
function filterGuard(key,tag,desc){
  return moduleDef('防御',1,4,tag,desc,'shield',
    (u,o,d)=>matchesTrait(WEAPONS[o.weapon],d.filters)||o.revealed.some(k=>matchesTrait(SKILLS[k],d.filters)),
    u=>{u[key]=true;});
}
const ECHO_SKILLS={
  MESH:filterGuard('mesh','-18','このターン、最初の弾丸・光線ダメージを18軽減'),
  BRACE:filterGuard('brace','-20','このターン、最初の近接ダメージを20軽減'),
  GROUND:filterGuard('ground','-18','このターン、最初の波動・電撃・爆発ダメージを18軽減'),
  BOOST:moduleDef('強化',1,4,'加速','次ターンの移動上限+2、BIT+1。減速中は移動上限1が優先','charge',
    (u,o)=>cheb(u,o)>u.mv||u.mv<=4,u=>{u.boostTurn=S.turn+1;nextBits(u,1,'BOOST');}),
  FEINT:moduleDef('強化',1,4,'賭け','発動後ターン終了までにHPを失わなければ、次のターンのBIT+3','charge',
    (u,o)=>cheb(u,o)>2,u=>{u.feint=true;}),
  RELAY:moduleDef('強化',1,4,'中継','必殺ゲージ+12%。壁に隣接していればもう一方のスキルのCDも2短縮','charge',
    u=>nearWall(u.x,u.y)&&u.skills.some(s=>s.key!=='RELAY'&&s.cd>=2),u=>{
      addGauge(u,12);
      if(nearWall(u.x,u.y))for(const sk of u.skills)if(sk.key!=='RELAY')sk.cd=Math.max(0,sk.cd-2);
    }),
  DEGAUSS:moduleDef('妨害',1,3,'消磁','相手の強化スキルの持続効果を解除。解除に成功すると必殺ゲージ+18%','jam',
    (u,o,d)=>activeStatuses(o,d.clears).length,(u,o,d)=>{if(dispel(o,d))addGauge(u,18);}),
  LOCKON:moduleDef('妨害',1,4,'照準','このターン、相手本体に次に命中する直撃のダメージ+12。回避されても印は残る','xray',
    (u,o)=>cheb(u,o)<=WEAPONS[u.weapon].range+1,(u,o)=>{o.lockedTurn=S.turn;}),
  BRAND:moduleDef('妨害',2,5,'刻印','相手本体の現在地を刻印。ターン終了時に同じマスにいれば22ダメージ','silence',
    (u,o)=>o.fort||o.mv<=4,(u,o)=>{o.brand={x:o.x,y:o.y,owner:u.side};ev('status',{side:o.side,text:'BRAND'});}),
  FLARE:moduleDef('設置',2,4,'火輪','隣接する空間8マスを次ターン終了まで炎上させる。自分の炎は無傷','charge',
    (u,o)=>cheb(u,o)<=2,u=>{
      const cells=ring8(u.x,u.y).filter(c=>isFloor(c.x,c.y));
      for(const c of cells){
        S.burns=S.burns.filter(b=>b.x!==c.x||b.y!==c.y);
        S.burns.push({...c,source:'FLARE',owner:u.side,expire:S.turn+1});
      }
      ev('flux',{cells,color:'#ff7626',style:'blast'});ev('burnSet',{cells,side:u.side,name:'FLARE'});
    }),
  VORTEX:moduleDef('妨害',2,4,'吸引','周囲2マスの敵に10ダメージ。1マス引き寄せる','jam',
    (u,o)=>cheb(u,o)===2&&WEAPONS[u.weapon].range<=2,u=>localPulse(u,2,10,'VORTEX')),
  CHIME:moduleDef('妨害',2,4,'共鳴','自機からちょうど2マス離れた外周16マスに18ダメージ。壁を貫通','xray',
    (u,o)=>cheb(u,o)===2,u=>localPulse(u,2,18,'CHIME'))
};
for(const key of ['BOOST','RELAY'])ECHO_SKILLS[key].afterVolley=true;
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
      if(S.attributes)for(const t of S.units)if(t.alive&&hostile(t.side,u.side)&&cheb(u,t)<=2)n+=dispel(t,d);
      if(n)healUnit(u.owner||u,8*n,'MELT');
    }),
  VENT:moduleDef('回復',1,4,'冷却','周囲1マスの炎と煙を消し、HPを12回復','repair',
    u=>u.hp<=u.maxHp-12||inSmoke(u)||S.burns.some(c=>cheb(u,c)<=1),(u,o,d)=>{
      if(S.attributes)clearArea(u,d,1);
      else{S.burns=S.burns.filter(b=>cheb(u,b)>1);S.smokes=S.smokes.filter(b=>cheb(u,b)>1);}
      healUnit(u.owner||u,12,'VENT');
    }),
  ...ECHO_SKILLS
};
EXTRA_SKILLS.DRAIN.afterVolley=true;
for(const [key,d] of Object.entries(EXTRA_SKILLS)){
  d.name=key;
  d.local=['EMP','REPULSE','SONAR','MELT','VENT','VORTEX','CHIME','FLARE'].includes(key);
}
function pulseCells(u,key,r){
  return r===1?ring8(u.x,u.y):box25(u.x,u.y).filter(c=>cheb(c,u)>=(key==='CHIME'?2:1));
}
function localPulse(u,r,amt,key){
  const cells=pulseCells(u,key,r);
  ev('flux',{cells,style:'blast',color:key==='CHIME'?'#ffaaff':'#36eaff'});
  for(const t of actors().filter(t=>hostile(t.side,u.side)&&(r===1?cheb(t,u)<=1:onTile(cells,t)))){
    const src={side:u.side,atk:true,effect:SKILLS[key]};
    dealDamage(t,amt,src);
    if(!t.alive||src.evaded)continue;
    if(key==='EMP')nextBits(t,-1,key);
    else if(key==='REPULSE')knock(t,dirIndex(t.x-u.x,t.y-u.y),2,false,u.side);
    else if(key==='VORTEX')knock(t,dirIndex(u.x-t.x,u.y-t.y),1,false,u.side);
  }
}

// Campaign-only field rules are deterministic. The replay stores their ID,
// while the normal and network arenas never enter these hooks.
const SECTORS=[
  {hp:116,safe:true,tag:'整備床',color:'#38ffc1',power:14,mark:'+',floor:'緑の床でターンを終えるとHPが14回復。敵も利用する。',trait:'KITEはHPが半分以下になると、次のターンに一度だけシールドを張る。'},
  {tag:'貨物列車',color:'#ff9a44',power:20,mark:'»',floor:'橙の線路を毎ターン列車が通過。終了時に20ダメージ。',trait:'VESPERは3の倍数ターンに最初の攻撃を後退してかわす。退路を塞ごう。'},
  {tag:'溶鉱炉',color:'#ff6551',power:18,mark:'!',floor:'赤い床が交互に噴火。終了時に18ダメージ、生成壁も損傷。',trait:'GOLIATHは壁に隣接すると直撃を6軽減。開けた場所に誘い出そう。'},
  {safe:true,tag:'電力ノード',color:'#5effff',power:2,mark:'ϟ',floor:'水色の床を確保すると次のターンのBIT+2。',trait:'偶数ターン終了時、君が床を確保していなければCIRCUITがHPを12回復。'},
  {tag:'追尾照準',color:'#ea81ff',power:16,mark:'×',floor:'自機の開始位置と上下左右を追尾砲が狙う。終了時に16ダメージ。',trait:'AFTERIMAGEはHP半分以下で一度だけ分身。範囲攻撃かSONARで対処しよう。'},
  {hp:138,tag:'防衛レーザー',color:'#ff4774',power:22,mark:'!',floor:'縦横と斜めが切り替わるレーザー。終了時に22ダメージ。',trait:'PHANTOMはHP半分以下で第2形態へ。以降の攻撃が強化されるが、被ダメージも増える。'},
  {hp:125,tag:'潮流',color:'#4dd8ff',power:12,mark:'↓',label:'潮流　−12 / 移動',floor:'青い水路で終了すると12ダメージ。矢印の方向へ1マス流される。',trait:'TUGは3の倍数ターンに固定。押し引きが効かず、ダメージが25%減る。'},
  {hp:132,safe:true,tag:'蓄電ブイ',color:'#89ff7d',power:18,mark:'ϟ',label:'ブイ　必殺 +18%',floor:'毎ターン移る緑のブイで終了すると必殺ゲージが18%増加。敵も使う。',trait:'LUMENはHPが半分以下になると、一度だけ必殺ゲージを35%充電する。'},
  {hp:124,tag:'漏電',color:'#ffb14f',power:2,mark:'−',label:'漏電　BIT −2',floor:'橙の斜線は毎ターン移動。終了時に乗っていると次のターンのBIT−2。',trait:'COILは3の倍数ターンに武器威力が1.5倍。移動して射線を外そう。'},
  {hp:154,tag:'圧壊',color:'#ff647b',power:19,mark:'!',floor:'外周と中央3×3が交互に圧壊。終了時に19ダメージ。生成壁にも有効。',trait:'CAISSONはHP半分以下で一度だけシールドを展開。近寄ると火輪を放つ。'},
  {hp:109,tag:'反響',color:'#ce93ff',power:17,mark:'◎',floor:'自機の開始位置に隣接する8マスが共鳴。終了時に17ダメージ。中心は安全。',trait:'SIRENは偶数ターンに近接攻撃を1回だけ20軽減。待機するなら刻印に注意。'},
  {hp:138,tag:'灯台光',color:'#ffdf65',power:21,mark:'✦',floor:'灯台が縦、横、斜めの順で照射。終了時に21ダメージ。第2形態では中央も危険。',trait:'BEACONはHP半分以下で第2形態へ。毎ターン双方の必殺ゲージが15%増える。'}
];
function fieldTiles(id,map,turn,origin,awake=false){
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
  }else if(id===7){
    for(let x=0;x<N;x++)for(let y=turn%2?1:2;y<N;y+=3)add(x,y);
  }else if(id===8){
    // Each buoy moves around a ring, skipping impassable terrain.
    const ring=[[1,1],[3,1],[5,1],[5,3],[5,5],[3,5],[1,5],[1,3]];
    for(const offset of [0,4,1,5,2,6,3,7]){
      if(tiles.length===2)break;
      add(...ring[(turn-1+offset)%8]);
    }
    add(3,3);
  }else if(id===11){
    for(const c of ring8(origin.x,origin.y))add(c.x,c.y);
  }else if(id===9||id===10||id===12){
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){
      const radius=Math.max(Math.abs(x-3),Math.abs(y-3));
      if(id===9&&(x+y+turn)%3===0)add(x,y);
      if(id===10&&(turn%2?radius===3:radius<=1))add(x,y);
      if(id===12){
        const phase=(turn-1)%3;
        if((phase===0?Math.abs(x-3)===2:phase===1?Math.abs(y-3)===2:x===y||x+y===6)
          ||(awake&&radius<=1))add(x,y);
      }
    }
  }
  return tiles;
}
function onTile(tiles,p){return tiles.some(c=>c.x===p.x&&c.y===p.y);}
function fieldStart(){
  const id=S.zone,me=S.units[0],boss=S.units[1];
  S.tiles=fieldTiles(id,S.map,S.turn,me,S.awake||boss.hp*2<=boss.maxHp);
  if(!boss.alive)return;
  const announce=text=>ev('field',{text,color:SECTORS[id-1].color});
  if(id===2&&S.turn%3===0){boss.backstep=true;announce('VESPER　後退回避を展開');}
  if(id===7&&S.turn%3===0){boss.anchor=true;announce('TUG　投錨');}
  if(id===9&&S.turn%3===0){boss.overclock=true;announce('COIL　過充電');}
  if(id===11&&S.turn%2===0){boss.brace=true;announce('SIREN　近接ガード');}
  if(!S.awake&&boss.hp*2<=boss.maxHp){
    S.awake=true;
    if(id===1){boss.shield=S.turn;ev('fx',{type:'shield',x:boss.x,y:boss.y});announce('KITE　緊急シールド');}
    if(id===5){S.decoys[1]=makeDecoy(boss);ev('mirage',{side:1,x:boss.x,y:boss.y});announce('AFTERIMAGE　残像分身');}
    if(id===6){announce('PHANTOM　第二形態　双方の直撃 +8');ev('flux',{cells:box9(boss.x,boss.y),style:'blast',color:'#ff487b'});}
    if(id===8){addGauge(boss,35);announce('LUMEN　急速充電');}
    if(id===10){boss.shield=S.turn;ev('fx',{type:'shield',x:boss.x,y:boss.y});announce('CAISSON　隔壁展開');}
    if(id===12)announce('BEACON　第二形態　中央封鎖');
  }
  if(id===12&&S.awake)for(const u of S.units)addGauge(u,15);
}
function fieldEnd(){
  const id=S.zone,tiles=S.tiles,d=SECTORS[id-1];
  const safe=d.safe;
  ev('flux',{cells:tiles,style:safe?'heal':'blast',color:d.color,zone:id,turn:S.turn});
  for(const u of actors()){
    if(!onTile(tiles,u))continue;
    if(id===1){if(!u.isDecoy)healUnit(u,d.power,d.tag);}
    else if(id===4){if(!u.isDecoy)nextBits(u,d.power,d.tag);}
    else if(id===8){if(!u.isDecoy)addGauge(u,d.power);}
    else if(id===9){if(!u.isDecoy)nextBits(u,-d.power,d.tag);}
    else{
      dealDamage(u,d.power,{field:true});
      if(id===7)knock(u,S.turn%2?2:6,1,false,null);
    }
  }
  if(id===3||id===10)for(const c of tiles)wallDamage(c.x,c.y,d.power);
  if(id===4&&S.turn%2===0&&!onTile(tiles,S.units[0]))healUnit(S.units[1],12,'CIRCUIT');
}
function fieldDanger(p){return S.zone&&!SECTORS[S.zone-1].safe&&onTile(S.tiles,p);}
function fieldLabel(){
  const id=S.zone,d=SECTORS[id-1];
  if(!d)return '';
  if(d.label)return d.label;
  if(id===1)return '整備床　HP +14';
  if(id===4)return '電力床　BIT +2';
  return d.tag+'　−'+d.power;
}

// Grid overlays share the battle canvas and camera, including shake and zoom.
function drawField(g,t){
  const d=SECTORS[S.zone-1],safe=d.safe;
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
      if(S.zone===7){
        g.scale(1,S.turn%2?1:-1);
        for(const h of [-.3,.13]){
          const a=h+.12*Math.sin(time*.004);
          g.beginPath();g.moveTo(-.26,a);g.lineTo(0,a+.15);g.lineTo(.26,a);g.stroke();
        }
      }else if(S.zone===9||S.zone===12){
        const phase=(S.turn-1)%3;
        g.rotate(S.zone===9?-Math.PI/4:phase===0?Math.PI/2:phase===1?0:x===y?Math.PI/4:-Math.PI/4);
        for(const y of [-.12,.12])g.fillRect(-.5,y,1,.065);
      }else if(S.zone===2||S.zone===6){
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
    g.fillStyle=d.color;g.fillText(S.zone===7&&S.turn%2===0?'↑':d.mark,px,py);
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
