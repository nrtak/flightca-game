const $=id=>document.getElementById(id);
const clamp=(v,lo=-.96,hi=.96)=>Math.min(hi,Math.max(lo,v));
let missionIndex=0,flight=null,running=false,paused=false,frame=0,previous=0,drag=null;
const keys=new Set();
const stick={id:null,x:0,y:0};
let boostPress=null,boostLatched=false;
const mission=()=>sorties[missionIndex];
const phase=()=>mission().phases[flight.phaseIndex];

function show(id){for(const key of ["brief","play","result"])$(key).hidden=key!==id;}
function portrait(who){
  const img=document.createElement("img");img.src=art[who].src;img.alt="";return img;
}
function radio(id,who,words){
  const box=document.createElement("div"),name=document.createElement("b");
  name.textContent=cast[who][0];box.append(name,document.createTextNode(words));
  $(id).replaceChildren(portrait(who),box);
  if(id==="comms"){flight.radioTime=7;$(id).hidden=false;}
}
const voiceLines=[["mara-bend","mara-climb","dave-duel","tay-light"],["mara-debris","tay-pad","dave-pickup"]];
function phaseVoice(){
  if(missionIndex<2)return voiceLines[missionIndex][flight.phaseIndex];
  return phase().speaker==="kaley"?"kaley-block":"dave-relay";
}
function selectMission(index){
  flightAudio.stop();
  missionIndex=index;const m=mission();$("mission").value=String(index);
  $("cover").style.backgroundImage="url("+art[m.art].src+")";
  $("area").textContent=m.area;$("missionName").textContent=m.name;$("summary").textContent=m.brief;
  $("formation").textContent="Wing pilot · "+m.wings+" on wing";show("brief");
}
function controlsReleased(){
  keys.clear();
  if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id);
  releaseStick();
  boostLatched=false;boostPress=null;
  drag=null;if(flight){flight.firing=false;flight.boost=false;}
  $("throttle").classList.remove("on");$("throttle").setAttribute("aria-pressed","false");
}
function launch(){
  cancelAnimationFrame(frame);controlsReleased();
  flight={x:0,y:0,ax:0,ay:0,bank:0,clock:0,travel:0,phaseIndex:0,queue:mission().phases.map((_,i)=>i),time:0,
    kills:0,pads:0,gates:0,misses:0,shields:3,towUsed:false,cooldown:0,flash:0,effects:[],boost:false,firing:false,tipTime:0};
  flightAudio.start(mission().art);
  running=true;paused=false;previous=0;show("play");$("pausePanel").hidden=true;$("warning").hidden=true;$("feedback").textContent="";
  $("location").textContent=mission().name;
  canvas.focus({preventScroll:true});startPhase();renderFlight();frame=requestAnimationFrame(tick);
}
function startPhase(){
  const s=flight;
  if(!s.queue.length){finish(true);return;}
  s.phaseIndex=s.queue.shift();s.time=0;s.wave=0;s.waveTime=0;s.enemyTimer=4.8;s.firing=false;s.bomb=null;s.cooldown=0;
  const ph=phase();
  $("action").hidden=ph.type==="gate";$("action").textContent=ph.type==="bomb"?"Drop pulse":"Fire";
  radio("comms",ph.speaker,ph.line);flightAudio.setPhase(ph.type);flightAudio.speak(phaseVoice());updateHud();
}
function updateHud(){
  const ph=phase(),s=flight;
  $("objective").textContent=ph.title+(ph.count?" · "+s.wave+"/"+ph.count:"");
  $("shield").textContent="Shield "+s.shields+"/3";
}
function tip(text){$("feedback").textContent=text;flight.tipTime=1.8;}
function targetPoint(){
  const ph=phase(),s=flight,t=s.waveTime;
  if(ph.type==="gate")return {x:ph.x+Math.sin(s.travel*.72)* (ph.drift||0),y:ph.y};
  if(ph.type==="bomb")return {x:(s.wave%2?.40:-.43)+.12*Math.sin(t*.55),y:.09+.18*Math.cos(t*.41)};
  return {x:.51*Math.sin(t*.85+s.wave*2+.45),y:-.08+.35*Math.sin(t*.68+s.wave*1.8)};
}
function onTarget(){
  const p=targetPoint(),s=flight,ph=phase();
  return Math.hypot(p.x-s.x,p.y-s.y)<(ph.type==="gate"?.29:ph.type==="bomb"?.23:.24);
}
function effect(type,x,y,life,extra={}){
  flight.effects.push({type,x,y,life,total:life,...extra});
}
function hitObjective(type){
  const s=flight,ph=phase(),p=targetPoint();
  effect(type==="bomb"?"wave":"burst",p.x,p.y,.68);
  flightAudio.sound(type==="bomb"?"wave":"burst");
  if(type==="bomb")s.pads++;else s.kills++;
  s.wave++;s.waveTime=0;s.enemyTimer=4.4;updateHud();
  tip(type==="bomb"?"Pad offline":"Drone cleared");
  if(s.wave===ph.count)startPhase();
}
function act(){
  if(!running||paused||flight.cooldown>0)return;
  const s=flight,ph=phase();if(ph.type==="gate"||s.bomb)return;
  const pulse=ph.type==="bomb";s.cooldown=pulse?.85:.22;
  flightAudio.sound(pulse?"drop":"fire");
  effect(pulse?"pulse":"shot",s.x,s.y,pulse?.48:.18);
  if(pulse)s.bomb={remaining:.38,x:s.x,y:s.y};
  else if(onTarget())hitObjective("duel");
}
function finish(win){
  running=false;paused=false;controlsReleased();cancelAnimationFrame(frame);show("result");
  const m=mission(),s=flight;$("outcome").textContent=win?m.end:"Flight recalled";
  flightAudio.stop();flightAudio.sound(win?"finish":"hit");
  flightAudio.speak(win?["mara-light","tay-home","dave-clinic","dave-ferry","dave-orchard","dave-end"][missionIndex]:"dave-recall");
  radio("report",win?m.voice:"dave",win?m.reply:"Shields depleted. Regroup and fly the approach again.");
  $("debriefTitle").textContent=m.name+" / Debrief";
  $("result").style.setProperty("--scene","url("+art[m.art].src+")");
  const stats=[[s.gates,"Links restored"]];
  if(m.phases.some(p=>p.type==="duel"))stats.push([s.kills,"Drones cleared"]);
  if(m.phases.some(p=>p.type==="bomb"))stats.push([s.pads,"Pads disabled"]);
  stats.push([s.misses,"Missed passes"]);
  $("stats").replaceChildren(...stats.map(([value,label])=>{
    const cell=document.createElement("div"),n=document.createElement("b");n.textContent=value;cell.append(n,label);return cell;
  }));
  $("advance").textContent=win?"Next briefing":"Return to briefing";
  $("advance").onclick=()=>selectMission(win?(missionIndex+1)%sorties.length:missionIndex);
}
function advanceSimulation(dt){
  const s=flight,ph=phase(),rate=s.boost?1.52:1;
  s.clock+=dt;s.travel+=dt*rate;s.time+=dt*rate;s.waveTime+=dt*rate;
  const dx=stick.x+Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft"));
  const dy=stick.y+Number(keys.has("ArrowDown"))-Number(keys.has("ArrowUp"));
  const magnitude=Math.max(1,Math.hypot(dx,dy));
  s.ax=clamp(s.ax+dx/magnitude*dt*1.45);s.ay=clamp(s.ay+dy/magnitude*dt*1.45);
  const blend=1-Math.exp(-10*dt),turn=clamp((s.ax-s.x)*3.4+dx*.13,-.57,.57);
  s.bank+=(turn-s.bank)*(1-Math.exp(-7*dt));s.x+=(s.ax-s.x)*blend;s.y+=(s.ay-s.y)*blend;
  s.cooldown=Math.max(0,s.cooldown-dt);s.flash=Math.max(0,s.flash-dt);
  if(s.tipTime>0){s.tipTime-=dt;if(s.tipTime<=0)$("feedback").textContent="";}
  s.radioTime-=dt;if(s.radioTime<=0)$("comms").hidden=true;
  for(const e of s.effects){
    e.life-=dt;
    if(e.life<=0&&e.type==="return"&&Math.hypot(s.x-e.x,s.y-e.y)<.19){
      s.shields--;s.flash=.48;flightAudio.sound("hit");updateHud();tip("Shield hit · keep moving");
      if(s.shields===0){finish(false);return;}
    }
  }
  s.effects=s.effects.filter(e=>e.life>0);
  $("warning").hidden=!s.effects.some(e=>e.type==="return");
  if(ph.type==="gate"){
    if(s.time<ph.duration)return;
    const p=targetPoint(),aligned=onTarget(),recover=!aligned&&mission().tow&&!s.towUsed;
    if(aligned||recover){s.gates++;s.towUsed||=recover;effect("wave",p.x,p.y,.58);flightAudio.sound("link");startPhase();if(running)tip(recover?"Recovery flight caught the link":"Link confirmed");}
    else{
      s.misses++;s.time=0;
      if(ph.relay&&s.queue.length){s.queue.push(s.phaseIndex);startPhase();}
      tip("Missed · another pass");radio("comms","mara","Come around with me. Center the sight on the gate.");flightAudio.speak("mara-miss");
    }
  }else if(ph.type==="duel"){
    s.enemyTimer-=dt;
    if(s.enemyTimer<=0){
      const p=targetPoint();effect("return",s.x,s.y,1.15,{ox:p.x,oy:p.y});s.enemyTimer=3.65;
      $("warning").hidden=false;flightAudio.sound("incoming");
      if(!s.warned){s.warned=true;radio("comms","dave","Incoming! Break away!");flightAudio.speak("dave-break");}
    }
    if(s.firing)act();
  }else if(s.bomb){
    s.bomb.remaining-=dt;
    if(s.bomb.remaining<=0){
      const p=targetPoint(),b=s.bomb;s.bomb=null;
      if(Math.hypot(b.x-p.x,b.y-p.y)<.24)hitObjective("bomb");
      else{effect("wave",b.x,b.y,.4);tip("Wide · line up again");}
    }
  }
}
function tick(now){
  if(!running||paused)return;const dt=previous?Math.min(.05,(now-previous)/1000):0;previous=now;
  advanceSimulation(dt);if(running){renderFlight();frame=requestAnimationFrame(tick);}
}
function aimStick(e){
  const bounds=$("stick").getBoundingClientRect(),cap=$("stickCap");
  const radius=(bounds.width-cap.offsetWidth)/2;
  const x=(e.clientX-bounds.left-bounds.width/2)/radius,y=(e.clientY-bounds.top-bounds.height/2)/radius;
  const length=Math.hypot(x,y),distance=Math.min(1,length);
  const rate=Math.max(0,(distance-.12)/.88);
  stick.x=length?x/length*rate:0;stick.y=length?y/length*rate:0;
  cap.style.transform="translate("+x/Math.max(1,length)*radius+"px,"+y/Math.max(1,length)*radius+"px)";
}
function releaseStick(){
  const el=$("stick"),id=stick.id;stick.id=null;stick.x=stick.y=0;
  if(id!==null&&el.hasPointerCapture(id))el.releasePointerCapture(id);
  $("stickCap").style.transform="";el.classList.remove("active");
}
$("stick").onpointerdown=e=>{
  if(!running||paused||drag||stick.id!==null)return;
  stick.id=e.pointerId;$("stick").setPointerCapture(stick.id);$("stick").classList.add("active");aimStick(e);
};
$("stick").onpointermove=e=>{if(e.pointerId===stick.id)aimStick(e);};
$("stick").onpointerup=$("stick").onpointercancel=$("stick").onlostpointercapture=e=>{if(e.pointerId===stick.id)releaseStick();};
canvas.onpointerdown=e=>{
  if(!running||paused||drag||stick.id!==null)return;canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,ax:flight.ax,ay:flight.ay};
};
canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const range=Math.max(65,Math.min(canvas.clientWidth,canvas.clientHeight)*.32);
  flight.ax=clamp(drag.ax+(e.clientX-drag.x)/range);
  flight.ay=clamp(drag.ay+(e.clientY-drag.y)/range);
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
function holdButton(el,start,stop){
  let owner=null;
  el.onpointerdown=e=>{if(!running||paused||owner!==null)return;owner=e.pointerId;el.setPointerCapture(owner);start();};
  el.onpointerup=el.onpointercancel=el.onlostpointercapture=e=>{if(e.pointerId===owner){owner=null;stop();}};
  el.onclick=e=>{if(e.detail===0&&running&&!paused){start();stop();}};
}
function updateBoost(){
  const on=boostLatched||boostPress!==null||keys.has("Shift");
  flight.boost=on;flightAudio.setBoost(on);$("throttle").classList.toggle("on",on);
  $("throttle").setAttribute("aria-pressed",String(on));
}
const throttle=$("throttle");
throttle.onpointerdown=e=>{
  if(!running||paused||boostPress!==null)return;
  boostPress={id:e.pointerId,start:performance.now()};throttle.setPointerCapture(e.pointerId);updateBoost();
};
throttle.onpointerup=throttle.onpointercancel=throttle.onlostpointercapture=e=>{
  if(e.pointerId!==boostPress?.id)return;
  if(e.type==="pointerup"&&performance.now()-boostPress.start<230)boostLatched=!boostLatched;
  boostPress=null;updateBoost();
};
throttle.onclick=e=>{if(e.detail===0&&running&&!paused){boostLatched=!boostLatched;updateBoost();}};
holdButton($("action"),()=>{flight.firing=phase().type==="duel";act();},()=>{flight.firing=false;});
function pauseFlight(){
  if(!running||paused)return;paused=true;controlsReleased();cancelAnimationFrame(frame);
  flightAudio.stop();$("mute").textContent=flightAudio.muted?"Sound off":"Sound on";
  $("pausePanel").hidden=false;$("resume").focus({preventScroll:true});
}
function resumeFlight(){
  if(!running||!paused)return;paused=false;previous=0;$("pausePanel").hidden=true;
  flightAudio.start(mission().art);flightAudio.setPhase(phase().type);
  canvas.focus({preventScroll:true});frame=requestAnimationFrame(tick);
}
window.addEventListener("keydown",e=>{
  if(!running)return;
  if(e.key==="Escape"){e.preventDefault();if(!e.repeat)(paused?resumeFlight:pauseFlight)();return;}
  if(paused)return;
  if(e.key.startsWith("Arrow")){e.preventDefault();keys.add(e.key);}
  if(e.code==="Space"){e.preventDefault();if(!e.repeat){flight.firing=phase().type==="duel";act();}}
  if(e.key==="Shift"){e.preventDefault();keys.add(e.key);updateBoost();}
});
window.addEventListener("keyup",e=>{
  keys.delete(e.key);if(!running)return;
  if(e.code==="Space")flight.firing=false;if(e.key==="Shift")updateBoost();
});
window.addEventListener("blur",pauseFlight);
$("mute").onclick=()=>{$("mute").textContent=flightAudio.toggle()?"Sound off":"Sound on";};
document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseFlight();});
$("hold").onclick=pauseFlight;$("resume").onclick=resumeFlight;
$("exit").onclick=()=>{running=false;paused=false;controlsReleased();cancelAnimationFrame(frame);selectMission(missionIndex);};
$("launch").onclick=launch;$("replay").onclick=launch;
for(const [i,m] of sorties.entries())$("mission").add(new Option(m.name,i));
$("mission").onchange=e=>selectMission(Number(e.target.value));
$("lead").src=art.jason.src;
$("heroJet").src=art.jet.src;
$("openRoster").onclick=()=>$("crewDialog").showModal();
$("closeRoster").onclick=()=>$("crewDialog").close();
for(const [key,[name,role]] of Object.entries(cast)){
  const card=document.createElement("div"),info=document.createElement("div"),job=document.createElement("span");
  card.className="crew-card";job.textContent=role;info.append(document.createTextNode(name),job);
  card.append(portrait(key),info);$("roster").append(card);
}
selectMission(0);
