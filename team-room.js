'use strict';
// A star, with one reliable channel per guest. The host assigns the seat
// associated with each channel. No packet gets to choose its own pilot.
class TeamRoom {
  constructor(code,hosting,events){
    this.code=code;
    this.hosting=hosting;
    this.events=events;
    this.links=new Map();
    this.self=hosting?'host':roomCode()+roomCode();
    this.closed=false;
  }
  async connect(local){
    this.expiry=setTimeout(()=>this.fail('接続がタイムアウトしました。コードと通信方式を確認してください。'),18000);
    try{
      if(local){
        this.channel=new BroadcastChannel('np-squad-'+this.code);
        this.channel.onmessage=({data})=>{
          if(!data||data.to!==this.self||this.closed)return;
          const {from,packet}=data;
          if(this.hosting&&packet?.type==='join'&&!this.links.has(from))this.attach(from);
          this.read(from,packet);
        };
        if(!this.hosting)this.attach('host');
        this.connected();
        return;
      }
      if(!window.Peer)await loadScript(PEERJS_URLS);
      if(this.closed)return;
      const name='npt-'+this.code.toLowerCase();
      const p=this.peer=this.hosting?new Peer(name,{debug:0}):new Peer({debug:0});
      p.on('open',()=>{
        if(this.closed)return;
        if(this.hosting)this.connected();
        else this.bind(p.connect(name,{reliable:true}),'host');
      });
      p.on('connection',c=>{
        if(!this.hosting||this.closed)c.close();
        else this.bind(c,c.peer);
      });
      p.on('error',e=>{
        if(this.playing&&this.hosting&&e.type==='peer-unavailable')return;
        this.fail(e.type==='peer-unavailable'?'ルームが見つかりません。':'接続できませんでした。時間をおいて再試行してください。');
      });
    }catch{this.fail('通信を開始できません。ネット接続とブラウザの設定を確認してください。');}
  }
  fail(message){
    if(!this.closed)this.events.error(message);
  }
  connected(){
    if(this.closed)return;
    if(this.hosting)clearTimeout(this.expiry);
    this.events.open();
    this.pulse=setInterval(()=>{
      for(const [id,link] of this.links){
        if(Date.now()-link.last>30000)this.drop(id);
        else this.send(id,{type:'ping'});
      }
    },3000);
  }
  attach(id,conn){
    this.links.set(id,{conn,last:Date.now()});
  }
  bind(conn,id){
    const drop=()=>{if(this.links.get(id)?.conn===conn)this.drop(id);};
    conn.on('open',()=>{
      if(this.closed||this.links.has(id)){conn.close();return;}
      this.attach(id,conn);
      if(!this.hosting)this.connected();
    });
    conn.on('data',data=>{
      if(this.links.get(id)?.conn!==conn||typeof data!=='string'||data.length>65536)return;
      let packet;
      try{packet=JSON.parse(data);}catch{return;}
      this.read(id,packet);
    });
    conn.on('close',drop);
    conn.on('error',drop);
  }
  read(id,packet){
    if(this.closed||!packet||!this.links.has(id))return;
    this.links.get(id).last=Date.now();
    if(packet.type==='bye'){this.drop(id);return;}
    if(packet.type==='ping')return;
    if(!this.hosting&&packet.type==='roster')clearTimeout(this.expiry);
    this.events.data(id,packet);
  }
  send(id,packet){
    if(this.closed||!this.links.has(id))return;
    try{
      if(this.channel)this.channel.postMessage({from:this.self,to:id,packet});
      else this.links.get(id).conn.send(JSON.stringify(packet));
    }catch{this.drop(id);}
  }
  drop(id){
    const link=this.links.get(id);
    if(!link)return;
    this.links.delete(id);
    link.conn?.close();
    if(!this.closed)this.events.drop(id);
  }
  close(){
    if(this.closed)return;
    clearInterval(this.pulse);
    clearTimeout(this.expiry);
    for(const id of this.links.keys())this.send(id,{type:'bye'});
    this.closed=true;
    this.links.clear();
    this.channel?.close();
    this.peer?.destroy();
  }
}
