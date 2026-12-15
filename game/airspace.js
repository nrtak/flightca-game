const TAU = Math.PI * 2;
const limit = (v,a,b)=>Math.max(a,Math.min(b,v));
const wrapAngle = a=>Math.atan2(Math.sin(a),Math.cos(a));
const distance3 = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const bounds = {radius:3200, ceiling:1450, cell:240};
const trackHeading=p=>wrapAngle(p.heading+(Math.cos(p.pitch)<0?Math.PI:0));
const trackPitch=p=>Math.asin(limit(Math.sin(p.pitch),-1,1));
function aheadOf(p,distance){
  const horizontal=Math.cos(p.pitch)*distance;
  return {x:p.x+Math.sin(p.heading)*horizontal,y:p.y+Math.sin(p.pitch)*distance,z:p.z+Math.cos(p.heading)*horizontal};
}
const unitNames={tank:"Tank",gun:"Field gun",howitzer:"Howitzer",jammer:"Jammer"};
const islandShapes = [
  [-960,470,660,1320,290],[800,1050,750,880,245],
  [-1640,-1450,1150,790,330],[1260,-1070,660,1310,380],
  [240,2260,1150,440,170],[2450,740,630,1030,340]
];
function groundVertex(world,x,z){
  if(world.space)return 0;
  let height=-35;
  for(const [cx,cz,width,length,peak] of world.islands){
    const d=(x-cx)**2/width**2+(z-cz)**2/length**2;
    if(d<1.45)height=Math.max(height,(1-d)*peak+Math.sin(x*.012+z*.005)*19);
  }
  return Math.max(-35,height);
}
function groundAt(world,x,z){
  if(world.space)return 0;
  const size=bounds.cell, gx=Math.floor(x/size)*size,gz=Math.floor(z/size)*size;
  const u=(x-gx)/size,v=(z-gz)/size;
  const a=groundVertex(world,gx,gz),d=groundVertex(world,gx+size,gz+size);
  const height=u>v?a*(1-u)+groundVertex(world,gx+size,gz)*(u-v)+d*v:
    a*(1-v)+groundVertex(world,gx,gz+size)*(v-u)+d*u;
  return Math.max(0,height);
}
function makeSector(m) {
  const twist=(m.seed-1)*.72, cs=Math.cos(twist),sn=Math.sin(twist);
  const world={space:m.art==="orbit",islands:islandShapes.map(([x,z,w,l,h])=>[x*cs+z*sn,z*cs-x*sn,w,l,h]), fighters:[],sites:[]};
  const route=(x,z)=>({x:x*cs+z*sn,z:z*cs-x*sn});
  if(m.call==="coast"){
    world.islands[0][2]=540;world.islands[0][3]=1070;
    world.islands[1][2]=530;world.islands[3][2]=525;
  }
  const start=route(0,-1180);
  world.player={...start,y:390,heading:twist,pitch:0,bank:0,speed:116,cruise:116};
  world.wingmates=Array.from({length:m.wings},(_,i)=>{
    const side=i%2?1:-1,row=1+Math.floor(i/2),pos=route(side*(72+34*row),-1180+170+70*row);
    return {...pos,y:398+i*9,id:"wing"+i,kind:"wing",name:"Wing "+(i+1),side,row,heading:twist,bank:0,
      speed:116,offset:side*(72+34*row),lead:170+70*row,lift:8+i*9,nextMove:2+i*1.7};
  });
  for(const [i,type] of m.groundUnits.entries()){
    const [x,z]=world.islands[i],pos=world.space?route((i-1)*450,520+i*265):{x,z};
    const y=world.space?130+i*55:groundAt(world,pos.x,pos.z);
    const number=m.groundUnits.slice(0,i+1).filter(t=>t===type).length;
    world.sites.push({...pos,anchorX:pos.x,anchorZ:pos.z,y:y+(world.space?14:12),base:y,id:"site"+i,
      name:unitNames[type]+" "+number,kind:"site",type,hp:type==="tank"?2:1});
  }
  for(let i=0;i<m.air;i++){
    const pos=route(-160+(i%3)*390,80+Math.floor(i/3)*680+i*140);
    world.fighters.push({...pos,y:350+(i%3)*100,baseX:pos.x,baseZ:pos.z,angle:i*1.23,
      id:"air"+i,name:"Fighter "+(i+1),kind:"air",hp:2,fireIn:8+i*2});
  }
  const ferry=m.call==="ferry";
  world.route=m.call==="coast"?route(420,830):ferry?route(470,-330):route(-220,970);world.routeAngle=twist;
  const home=ferry?route(-120,210):route(180,1800);
  world.home={...home,y:groundAt(world,home.x,home.z),kind:"home",size:48};
  world.primary={...world.route,y:380,kind:"primary",name:m.asset,id:"primary"};
  if(m.task==="salvage"||m.task==="rendezvous"){
    world.stops=m.task==="salvage"?[route(0,-480),route(820,1050)]:[route(-450,-680),route(1050,470)];
  }
  if(m.task==="duel"){
    const center=route(140,420);
    world.boss={...center,baseX:center.x,baseZ:center.z,y:500,id:"crown",name:"Crown",kind:"air",boss:true,
      size:132,hp:12,maxHp:12,angle:0,fireIn:5,fast:false};
  }
  const landmarks=world.space?
    [["Array Six","array",-950,610],["Kepler Dock","dock",1640,-880],["Meridian Array","array",520,1940],["Outer Dock","dock",-1600,-1320]]:
    [["West Ridge","village",-960,470],["East Harbor","port",800,1050],["South Field","airfield",-1610,-1390],["Summit Station","observatory",1260,-1070],["North Point","village",240,2260]];
  world.places=landmarks.map(([name,kind,x,z],i)=>{
    const center=route(x,z),altitude=world.space?200+i*55:groundAt(world,center.x,center.z);
    return {...center,name,kind,y:altitude};
  });
  const landmark=world.places.find(o=>o.kind===(world.space?"dock":"airfield"));
  const approach=route(0,200);
  const rx=landmark.x+approach.x,rz=landmark.z+approach.z;
  world.recorder={x:rx,z:rz,y:world.space?landmark.y+90:groundAt(world,rx,rz)+120,
    kind:"bonus",id:"bonus",name:"Flight recorder",size:80,landmark:landmark.name};
  world.landmarks=[];
  for(let i=0;i<56;i++){
    const ang=i*2.39996+m.seed*.4,r=440+((i*839)%3230),x=r*Math.sin(ang),z=r*Math.cos(ang);
    const surface=groundAt(world,x,z);
    world.landmarks.push({x,z,y:world.space?90+(i*173)%810:surface,kind:world.space?"rock":surface>8?"tower":"buoy",size:10+(i*13)%34});
  }
  return world;
}
// Rotate the wing and nose in aircraft coordinates, including at a vertical pitch.
function aerobaticTurn(p,turn,vertical,dt){
  const ch=Math.cos(p.heading),sh=Math.sin(p.heading),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
  const roll=p.bank+turn*3.05*dt,cb=Math.cos(roll),sb=Math.sin(roll);
  const up={x:ch*sb-sh*sp*cb,y:cp*cb,z:-sh*sb-ch*sp*cb};
  const f={x:sh*cp,y:sp,z:ch*cp};
  const a=-vertical*1.10*dt,c=Math.cos(a),s=Math.sin(a);
  const x=f.x*c+up.x*s,y=f.y*c+up.y*s,z=f.z*c+up.z*s;
  const flat=Math.hypot(x,z);
  let pitch=Math.atan2(y,flat),heading=p.heading;
  if(flat>1e-8){
    heading=Math.atan2(x,z);
    if(Math.abs(wrapAngle(heading-p.heading))>Math.PI/2){
      heading=wrapAngle(heading+Math.PI);pitch=wrapAngle(Math.PI-pitch);
    }
  }
  const ux=up.x*c-f.x*s,uy=up.y*c-f.y*s,uz=up.z*c-f.z*s;
  const hsin=Math.sin(heading),hcos=Math.cos(heading);
  p.bank=Math.atan2(ux*hcos-uz*hsin,uy*Math.cos(pitch)-(ux*hsin+uz*hcos)*Math.sin(pitch));
  p.heading=heading;p.pitch=pitch;
}
function moveJet(world,turn,vertical,boost,dt){
  if(world.crashed)return;
  const p=world.player,rad=Math.hypot(p.x,p.z);
  if(rad>bounds.radius-55)world.returning=true;
  if(rad<bounds.radius-380)world.returning=false;
  if(world.returning){
    const inward=Math.atan2(-p.x,-p.z);
    const safePitch=p.y<groundAt(world,p.x,p.z)+230?.38:0;
    // Recover upright along the current ground track before steering back in.
    if(Math.cos(p.pitch)<0)p.bank=wrapAngle(p.bank+Math.PI);
    p.heading=trackHeading(p);p.pitch=trackPitch(p);
    turn=limit(wrapAngle(inward-p.heading)*2.4,-1,1);
    vertical=limit((p.pitch-safePitch)*2,-1,1);
  }
  const steep=Math.abs(Math.sin(p.pitch));
  if(steep>.84)p.steepRoll=true;
  if(world.returning||(steep<.56&&Math.abs(turn)<.12&&Math.abs(vertical)<.12))p.steepRoll=false;
  if(!world.returning&&(p.aerobatic||p.steepRoll)){
    aerobaticTurn(p,turn,vertical,dt);
  }else{
    const goalBank=turn*.88;
    p.pitch=wrapAngle(p.pitch-vertical*1.10*dt);
    const rollingOut=Math.abs(goalBank)<Math.abs(p.bank)||p.bank*goalBank<0;
    p.bank=wrapAngle(p.bank+wrapAngle(goalBank-p.bank)*(1-Math.exp(-(rollingOut?11:4.9)*dt)));
    p.heading=wrapAngle(p.heading+p.bank*1.35*Math.cos(p.pitch)*dt);
  }
  p.speed+=((boost?208:p.cruise??116)-p.speed)*(1-Math.exp(-1.65*dt));
  const horizontal=Math.cos(p.pitch)*p.speed*dt;
  p.x+=Math.sin(p.heading)*horizontal;p.z+=Math.cos(p.heading)*horizontal;
  const d=Math.hypot(p.x,p.z);
  if(d>bounds.radius){p.x*=bounds.radius/d;p.z*=bounds.radius/d;}
  p.y+=Math.sin(p.pitch)*p.speed*dt;
  if(p.y>=bounds.ceiling||(world.space&&p.y<=0)){
    p.y=limit(p.y,0,bounds.ceiling);
  }
  const floor=groundAt(world,p.x,p.z);
  if(!world.space&&p.y<=floor+2){
    p.y=floor+2;world.crashed=floor>0?"Terrain impact":"Water impact";
  }
}
function relativeTo(p,obj){
  const dx=obj.x-p.x,dz=obj.z-p.z,dy=obj.y-p.y,flat=Math.hypot(dx,dz);
  return {range:Math.hypot(flat,dy), bearing:wrapAngle(Math.atan2(dx,dz)-trackHeading(p)),
    elevation:Math.atan2(dy,flat)-trackPitch(p)};
}
function canEngage(world,obj){
  if(!obj||!["air","site"].includes(obj.kind)||obj.hp<=0)return false;
  const r=relativeTo(world.player,obj);
  if(r.range>(obj.kind==="air"?890:810)||Math.abs(r.bearing)>.28||Math.abs(r.elevation)>.31)return false;
  const p=world.player;
  for(let i=1;i<=6;i++){
    const f=i/7;
    if(p.y+(obj.y-p.y)*f<groundAt(world,p.x+(obj.x-p.x)*f,p.z+(obj.z-p.z)*f)+2)return false;
  }
  return true;
}
const hostile=o=>o?.kind==="air"||o?.kind==="site";
function tagFor(o){
  if(o.boss)return "Enemy · Crown";
  if(o.kind==="air")return "Enemy Aircraft";
  if(o.kind==="site")return "Enemy "+unitNames[o.type];
  if(o.kind==="wing")return o.id==="wing0"?"Mara":o.name;
  if(o.name)return o.name;
  return {home:"Home beacon",rock:"Asteroid",tower:"Radio tower",buoy:"Buoy"}[o.kind]||"";
}
const gunReach=1100;
const gunMuzzle=22;
// The damage volume covers the visible aircraft or surface installation. The
// ray and its first intersection also supply the endpoint of the drawn tracer.
function gunTrace(world){
  const p=world.player,origin=aheadOf(p,gunMuzzle),dir=aheadOf({...p,x:0,y:0,z:0},1);
  let nearest=gunReach,target=null;
  for(const o of [...world.fighters,...world.sites]){
    if(o.hp<=0)continue;
    const rx=o.boss?82:o.kind==="air"?39:o.type==="jammer"?55:38,ry=o.boss?31:o.kind==="air"?22:o.type==="jammer"?39:22;
    const dx=(origin.x-o.x)/rx,dy=(origin.y-o.y)/ry,dz=(origin.z-o.z)/rx;
    const vx=dir.x/rx,vy=dir.y/ry,vz=dir.z/rx,a=vx*vx+vy*vy+vz*vz,b=dx*vx+dy*vy+dz*vz;
    const c=dx*dx+dy*dy+dz*dz-1,disc=b*b-a*c;
    if(disc<0)continue;
    const t=c<=0?0:(-b-Math.sqrt(disc))/a;
    if(t>=0&&t<nearest){nearest=t;target=o;}
  }
  const at=t=>({x:origin.x+dir.x*t,y:origin.y+dir.y*t,z:origin.z+dir.z*t});
  if(!world.space){
    for(let d=0;d<=nearest+18;d+=18){
      const t=Math.min(d,nearest),q=at(t);
      if(q.y<=groundAt(world,q.x,q.z)){nearest=t;target=null;break;}
      if(t===nearest)break;
    }
  }
  return {origin,end:at(nearest),target,distance:nearest};
}
function flyWingmates(w,clock,dt){
  const p=w.player,heading=trackHeading(p),sin=Math.sin(heading),cos=Math.cos(heading);
  for(const wing of w.wingmates){
    if(clock>=wing.nextMove){
      wing.nextMove=clock+5+Math.random()*8;
      wing.lead=100+wing.row*45+Math.random()*240;
      wing.offset=wing.side*(60+wing.row*42+Math.random()*180);
      wing.lift=-30+Math.random()*120;
    }
    const dx=p.x+cos*wing.offset+sin*wing.lead-wing.x,dz=p.z-sin*wing.offset+cos*wing.lead-wing.z;
    const desired=Math.atan2(dx+sin*110,dz+cos*110),error=wrapAngle(desired-wing.heading);
    const turn=limit(error,-.8,.8);
    wing.heading=wrapAngle(wing.heading+turn*dt);
    wing.bank+=(limit(turn,-.68,.68)-wing.bank)*(1-Math.exp(-2.5*dt));
    wing.speed+=(limit(p.speed+(dx*sin+dz*cos)*.60,58,280)-wing.speed)*(1-Math.exp(-dt));
    wing.x+=Math.sin(wing.heading)*wing.speed*dt;wing.z+=Math.cos(wing.heading)*wing.speed*dt;
    const terrain=groundAt(w,wing.x,wing.z);
    wing.y=Math.max(terrain+24,wing.y+limit(p.y+wing.lift-wing.y,-55,55)*dt);
  }
}
function moveContacts(s,dt,m){
  const w=s.world, t=s.clock;
  if(dt>0)flyWingmates(w,t,dt);
  for(const unit of w.sites){
    if(unit.type!=="tank"||unit.hp<=0)continue;
    unit.x=unit.anchorX+Math.sin(t*.13)*93;unit.z=unit.anchorZ+Math.sin(t*.26)*31;
    unit.base=groundAt(w,unit.x,unit.z);unit.y=unit.base+12;
  }
  for(const f of w.fighters){
    if(f.hp<=0)continue;
    const lastY=f.y,lastX=f.x,lastZ=f.z;
    if(f.boss){
      f.angle+=dt*(f.fast?.27:.15);
      f.x=f.baseX+530*Math.sin(f.angle);f.z=f.baseZ+320*Math.cos(f.angle);
      const height=(f.fast?690:480)+Math.sin(f.angle*2)*95;
      f.y+=limit(height-f.y,-75,75)*dt;
      f.heading=Math.atan2(530*Math.cos(f.angle),-320*Math.sin(f.angle));
    }else{
      const a=t*.18+f.angle;
      f.x=f.baseX+Math.sin(a)*245;f.z=f.baseZ+Math.cos(a)*205;
      f.y=Math.max(groundAt(w,f.x,f.z)+84,350+70*Math.sin(a*.73+f.angle)+60*f.angle);
      f.heading=Math.atan2(Math.cos(a)*245,-Math.sin(a)*205);
    }
    f.bank=(f.boss?.24:.38)+.16*Math.sin(f.angle+t*.18);
    if(dt>0)f.flightPitch=limit(Math.atan2(f.y-lastY,Math.hypot(f.x-lastX,f.z-lastZ)),-.35,.35);
  }
  const a=w.primary, track=w.route, t0=t*.074;
  const moving=m.task==="escort"||m.task==="recover";
  a.x=track.x+(moving?Math.sin(t0)*(m.task==="escort"?480:170):0);
  a.z=track.z+(moving?Math.sin(t0*.83+.4)*230:0);
  if(m.call==="coast"&&!s.escortStart){
    const k=limit(t/15,0,1),blend=k*k*(3-2*k);
    a.x=235+(a.x-235)*blend;a.z=-865+116*t+(a.z+865-116*t)*blend;
  }
  const surface=groundAt(w,a.x,a.z);
  a.y=m.call==="ferry"?surface+8:m.task==="link"?surface+35:m.task==="survey"?780:Math.max(surface+110,390+Math.sin(t0)*55);
  if(m.call==="ferry"){
    // The holding pattern and its approach to the harbor are in the same tidal channel.
    const across=260*Math.sin(t0),along=140*Math.sin(t0*.83+.4);
    a.x=track.x+across*Math.cos(w.routeAngle)+along*Math.sin(w.routeAngle);
    a.z=track.z+along*Math.cos(w.routeAngle)-across*Math.sin(w.routeAngle);
    a.y=8;
  }
  if(s.escortStart){
    const progress=Math.min(1,s.link/m.seconds),start=s.escortStart;
    a.x=start.x+(w.home.x-start.x)*progress;
    a.z=start.z+(w.home.z-start.z)*progress;
    a.y=m.call==="ferry"?8:Math.max(groundAt(w,a.x,a.z)+85,start.y*(1-progress)+300*progress);
  }
  if(m.task==="survey"){
    const sample=Math.min(2,Math.floor(s.link/(m.seconds/3)));
    a.x=track.x+[-460,560,180][sample];a.z=track.z+[0,220,-760][sample];a.y=[570,880,425][sample];
    a.name="Survey point "+(sample+1);
  }
  if(w.stops){
    const leg=s.leg||0,stop=w.stops[leg];
    if(m.task==="salvage"){
      a.x=stop.x;a.z=stop.z;a.y=groundAt(w,a.x,a.z)+(leg?30:10);
      a.name=leg?"Coastal depot":"Rescue buoy";
    }else{
      a.x=stop.x+Math.sin(t*.19+leg)*280;a.z=stop.z+Math.cos(t*.19+leg)*230;
      a.y=(leg?900:385)+45*Math.sin(t*.15);a.name=leg?"Rescue Two":"Rescue One";
    }
  }
}
