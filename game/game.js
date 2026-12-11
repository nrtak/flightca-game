const $=id=>document.getElementById(id);
let missionIndex=0,flight=null,running=false,paused=false,frame=0,previous=0;
const keys=new Set(),stick={id:null,x:0,y:0};
const stickCurves={fine:.75,balanced:.42,quick:0};
let stickResponse="fine";
try{
  const saved=localStorage.getItem("jet-force-stick-response");
  if(Object.hasOwn(stickCurves,saved))stickResponse=saved;
}catch{}
let drag=null,boostPress=null,boostLatched=false,actionPointer=null;
const mission=()=>sorties[missionIndex];
function show(id){for(const key of ["brief","play","result"])$(key).hidden=key!==id;}
function portrait(who){const img=new Image();img.src=art[who].src;img.alt="";return img;}
const crewExchanges=[
  ["wingCheck","wingReply"],["relayCheck","relayReply"],["wingPosition","wingCopy"],["traffic","trafficReply"],
  ["trim","trimReply"],["noise","noiseReply"],["logCheck","logReply"],["visor","visorReply"],["signal","signalReply"],
  ["glassWater","glassReply","coast"],["ferryWake","ferryReply","ferry"],["ridge","ridgeReply","land"],
  ["weather","weatherReply","land"],["island","islandReply","land"],["orbitGlow","orbitAnswer","space"],
  ["station","stationReply","space"],["stars","starsReply","space"]
];
let heardRadio=[];
let chatterOn=true;
try{chatterOn=localStorage.getItem("jet-force-chatter")!=="off";}catch{}
try{const saved=JSON.parse(localStorage.getItem("jet-force-radio-history"));if(Array.isArray(saved))heardRadio=saved.filter(k=>Object.hasOwn(crewCalls,k)).slice(-72);}catch{}
function chooseRadio(options){
  const oldest=Math.min(...options.map(key=>heardRadio.lastIndexOf(key)));
  const fresh=options.filter(key=>heardRadio.lastIndexOf(key)===oldest);
  const key=fresh[Math.floor(Math.random()*fresh.length)];
  heardRadio=heardRadio.filter(k=>k!==key).concat(key).slice(-72);
  try{localStorage.setItem("jet-force-radio-history",JSON.stringify(heardRadio));}catch{}
  return key;
}
function nextExchange(m){
  const pool=crewExchanges.filter(([,,scope])=>!scope||scope===m.call||scope===(m.art==="orbit"?"space":"land"));
  const key=chooseRadio(pool.map(pair=>pair[0]));return pool.find(pair=>pair[0]===key);
}
function radio(id,slot="comms",ambient=false){
  const [who,text]=crewCalls[id],box=document.createElement("div"),name=document.createElement("b");
  name.textContent=cast[who][0];box.append(name,document.createTextNode(text));
  $(slot).replaceChildren(portrait(who),box);$(slot).hidden=false;
  if(slot==="comms"){
    $(slot).classList.toggle("ambient",ambient);flight.ambient=ambient;
    if(!ambient){flight.reply=null;flight.chatterAt=flight.clock+12;}
    flight.currentCall=id;flight.radioTime=ambient?Math.max(1.1,text.length*.05):Math.max(3,text.length*.068);
  }
  flightAudio.speak(id,ambient);
}
function queueRadio(id){
  if(flight.ambient&&!flight.callQueue.length){radio(id);return;}
  if(!flight.callQueue.includes(id)&&flight.currentCall!==id)flight.callQueue.push(id);
}
function urgentRadio(id){
  const s=flight;
  if(s.ready&&s.currentCall===mission().task)s.callQueue.unshift(s.currentCall);
  radio(id);
}
function tip(text){$("feedback").textContent=text;flight.tipTime=2.8;}
const missionAvailable=m=>!m.requires||victories.has(m.requires);
function openAreas(){
  const unlocked=victories.has("crown");
  $("inland").classList.toggle("unlocked",unlocked);
  $("areaState").textContent=unlocked?"Area unlocked · Missions to come":"Clear Crown Point to unlock";
  $("coastProgress").textContent=sorties.filter(m=>victories.has(m.call)).length+" / "+sorties.length+" cleared";
  $("areaRoute").replaceChildren(...sorties.map((m,i)=>{
    const b=document.createElement("button");b.textContent=String(i+1);b.classList.toggle("cleared",victories.has(m.call));
    b.disabled=!missionAvailable(m);b.title=m.name;b.setAttribute("aria-label",m.name+(victories.has(m.call)?", cleared":""));
    b.onclick=()=>{$("areaDialog").close();selectMission(i);$("launch").focus();};return b;
  }));
  $("areaDialog").showModal();
}
function selectMission(index,rewards=[]){
  if(!sorties[index]||!missionAvailable(sorties[index]))return;
  for(const [i,option] of [...$("mission").options].entries())option.disabled=!missionAvailable(sorties[i]);
  flightAudio.stop();missionIndex=index;const m=mission();$("mission").value=String(index);
  $("cover").style.backgroundImage="url("+art[m.art].src+")";
  $("heroJet").src=(m.task==="duel"?art.crown:art.jet).src;
  $("area").textContent=mapNames[m.call];$("missionName").textContent=m.name;$("summary").textContent=m.primary;
  $("formation").textContent=m.wings+(m.wings===1?" wingmate":" wingmates");
  $("unlockTray").replaceChildren(...rewards.map(item=>{
    const tile=document.createElement("figure"),caption=document.createElement("figcaption"),label=document.createElement("small");
    label.textContent="Unlocked";caption.append(label,item.name);
    tile.append(weaponImage(item),caption);return tile;
  }));$("unlockTray").hidden=!rewards.length;
  $("briefStats").replaceChildren(...[["jet",m.air+" fighters"],["site",m.groundUnits.length+" ground"],["missile",missileStock+" missiles"]].map(([icon,label])=>{
    const el=document.createElement("span");iconLabel(el,icon,label);return el;
  }));show("brief");
}
function launch(){
  if(!missionAvailable(mission()))return;
  cancelAnimationFrame(frame);releaseControls();
  const m=mission(),world=makeSector(m);
  flight={world,clock:0,boost:false,firing:false,cooldown:0,flash:0,effects:[],incoming:[],shields:3,
    shieldTimer:0,tipTime:0,radioTime:0,hudTime:0,air:0,ground:0,link:0,bonus:false,ready:false,
    selected:world.fighters[0].id,weapon:armory[0],ammo:missileStock,lockTime:0,enemyTracking:false,
    callQueue:["ready"],chatterAt:12,reply:null,ambient:false,killNotices:[]};
  moveContacts(flight,0,m);running=true;paused=false;previous=0;show("play");
  $("pausePanel").hidden=true;$("warning").hidden=true;$("feedback").textContent="";$("killFeed").hidden=true;
  flightAudio.start(m.art);flightAudio.setPhase("duel");radio(m.call);updateHud();
  canvas.focus({preventScroll:true});renderFlight();frame=requestAnimationFrame(tick);
}
function objectives(){
  const w=flight.world;
  return [...w.fighters.filter(o=>o.hp>0),...w.sites.filter(o=>o.hp>0),...(w.boss?[]:[w.primary]),...(flight.bonus?[]:[w.recorder])];
}
function selectedContact(){return objectives().find(o=>o.id===flight.selected);}
function selectTarget(id){flight.selected=id;flight.firing=false;flight.lockTime=0;updateHud();}
function nextTarget(){
  const contacts=objectives(),i=contacts.findIndex(o=>o.id===flight.selected);
  selectTarget(contacts[(i+1)%contacts.length].id);
}
function suggestTarget(){
  const s=flight,w=s.world,p=w.player;
  const candidates=objectives().filter(o=>s.ready&&!w.boss?o.kind==="primary":o.hp>0);
  candidates.sort((a,b)=>distance3(p,a)-distance3(p,b));
  selectTarget(candidates[0]?.id||"primary");
}
function guidance(p,obj){
  const rel=relativeTo(p,obj),deg=Math.round(rel.bearing*180/Math.PI);
  const delta=obj.y-p.y;
  const horizontal=Math.abs(deg)>13?(deg>0?"Right ":"Left ")+Math.abs(deg)+"°":"Ahead";
  return horizontal+(Math.abs(delta)>85?(delta>0?" · climb":" · descend"):"");
}
function updateHud(){
  const s=flight,w=s.world,p=w.player,m=mission(),o=selectedContact();
  const boss=s.ready&&w.boss;
  $("objective").textContent=s.ready?(w.stops?(m.task==="salvage"?(s.leg?"Deliver the capsule":"Recover the buoy"):"Join "+w.primary.name):m.primary):"Clear hostiles";
  $("tally").textContent=boss?Math.ceil(100*boss.hp/boss.maxHp)+"% HP":s.ready?(w.stops?((s.leg||0)+1)+"/2 · ":"")+Math.floor(s.link/m.seconds*100)+"%":(s.air+s.ground)+"/"+(m.air+m.groundUnits.length);
  const hp=Math.round(s.shields*100/3),meter=$("health");
  meter.style.setProperty("--hp",hp+"%");meter.setAttribute("aria-valuenow",String(hp));meter.setAttribute("aria-valuetext",hp+" percent");
  meter.classList.toggle("critical",s.shields===1);meter.classList.toggle("damaged",s.shields===2);
  const degrees=180/Math.PI,heading=(Math.round(trackHeading(p)*degrees)+360)%360;
  const pitch=Math.round(trackPitch(p)*degrees),bank=Math.round(wrapAngle(p.bank+(Math.cos(p.pitch)<0?Math.PI:0))*degrees);
  $("airspeed").textContent=Math.round(p.speed*1.94384)+" kt";
  $("speedSet").textContent=Math.round(p.cruise*1.94384)+" kt";$("slower").disabled=p.cruise<=68;$("faster").disabled=p.cruise>=188;
  $("altitude").textContent=Math.round(p.y*3.28084)+" ft";
  $("heading").textContent=String(heading).padStart(3,"0")+"°";
  orientHud((trackHeading(p)*degrees+360)%360,trackPitch(p)*degrees,wrapAngle(p.bank+(Math.cos(p.pitch)<0?Math.PI:0))*degrees);
  $("pitch").textContent=(pitch>0?"＋":"")+pitch+"°";
  $("bank").textContent=Math.abs(bank)+"°"+(bank>0?" R":bank<0?" L":"");
  $("clearance").textContent=w.space?"—":Math.max(0,Math.round((p.y-groundAt(w,p.x,p.z))*3.28084))+" ft";
  $("aglLine").style.display=w.space?"none":"";
  $("aglLine").classList.toggle("low",!w.space&&p.y-groundAt(w,p.x,p.z)<85);
  $("navigation").textContent=o?o.name+"   ·   "+Math.round(distance3(p,o))+" m   ·   "+guidance(p,o):"";
  const held=s.incoming.length>0;
  const edgeDistance=bounds.radius-Math.hypot(p.x,p.z);
  const hazard=w.returning?"Returning to sector":!w.space&&p.y-groundAt(w,p.x,p.z)<85?"PULL UP":held?"INCOMING · Evade":s.enemyTracking?"ENEMY LOCK":s.shields===1?"CRITICAL DAMAGE":edgeDistance<520?"Sector edge · "+Math.round(edgeDistance)+" m":p.y>bounds.ceiling-12?"Altitude limit":"";
  $("warning").classList.toggle("tracking",s.enemyTracking&&!held);
  $("warning").hidden=!hazard;$("warning").textContent=hazard;
  const guided=s.weapon.family==="missile",aimed=guided?null:gunTrace(w).target,inSight=guided?canEngage(w,o):!!aimed;
  const fireLabel=guided?(s.ammo?"Launch":"Empty"):"Fire";
  if($("action").textContent!==fireLabel)$("action").textContent=fireLabel;
  $("action").disabled=guided&&(!o?.hp||!missileLocked(s));
  $("action").classList.toggle("locked",guided?missileLocked(s):inSight);
  const weaponLabel=s.weapon.name+(guided?" · "+s.ammo:"");
  if($("weaponCycle").dataset.weapon!==weaponLabel){
    const b=$("weaponCycle");b.dataset.weapon=weaponLabel;iconLabel(b,s.weapon.family,weaponLabel);b.setAttribute("aria-label","Change weapon, "+weaponLabel);
  }
  let instruction="";
  if(o?.kind==="primary")instruction=s.ready?(m.task==="recover"?"Stay within 250 m for pickup":m.task==="escort"?"Fly within 620 m to cover the approach":m.task==="survey"?"Close within 390 m to take a reading":"Stay within 620 m to link"):"Clear the air and surface contacts first";
  else if(o?.kind==="bonus")instruction="Fly within 190 m to collect";
  else instruction=guided?(!s.ammo?"Missiles empty · switch weapon":missileLocked(s)?"LOCKED · Tap Launch":inSight?"Acquiring lock…":"Center target to lock"):inSight?"IN SIGHT · "+tagFor(aimed):"Aim the sight at a red diamond";
  if(!guided&&aimed)instruction="IN SIGHT · "+tagFor(aimed);
  if(o?.kind==="primary"&&s.ready&&w.stops)instruction=m.task==="salvage"?(s.leg?"Pass within 300 m of the depot":"Pass within 300 m of the buoy"):"Fly within 380 m of "+o.name;
  $("instruction").textContent=instruction;
}
function finish(win){
  const s=flight,m=mission();
  if(!running)return;
  running=false;paused=false;releaseControls();cancelAnimationFrame(frame);show("result");
  $("result").style.setProperty("--scene","url("+art[m.art].src+")");flightAudio.stop();
  $("result").classList.toggle("victory",win);$("successMark").hidden=!win;
  $("debriefTitle").hidden=win;$("flightReport").hidden=win;$("replay").hidden=win;
  if(win){
    const rewards=recordVictory(m),next=missionIndex+1;
    $("outcome").textContent="Mission Successful";iconLabel($("advance"),"arrow","Next Mission");
    $("advance").onclick=()=>{
      if(next===sorties.length){selectMission(missionIndex);openAreas();return;}
      selectMission(next,rewards);$("launch").focus({preventScroll:true});
    };
    $("advance").focus({preventScroll:true});flightAudio.sound("finish");return;
  }
  $("outcome").textContent=s.world.crashed||"Aircraft disabled";$("debriefTitle").textContent=m.name;
  $("endDetail").textContent=s.world.crashed?"Aircraft lost on impact.":"Aircraft health reached zero after an incoming hit. Command recalled the flight.";
  flightAudio.sound(s.world.crashed?"explosion":"hit");radio(s.world.crashed?"crash":"recall","report");
  const stats=[[s.air+"/"+m.air,"Fighters"],[s.ground+"/"+m.groundUnits.length,"Ground targets"],[s.bonus?"Aboard":"Missed","Recorder"],[Math.round(s.shields*100/3)+"%","Health"]];
  $("stats").replaceChildren(...stats.map(([v,label],i)=>{const el=document.createElement("div"),b=document.createElement("b");b.textContent=v;el.append(menuIcon(["jet","site","box","shield"][i]),b,label);return el;}));
  iconLabel($("advance"),"map","Mission Select");$("advance").onclick=()=>selectMission(missionIndex);
  $("advance").focus({preventScroll:true});
}
function fire(){
  const s=flight;if(!running||paused||s.cooldown>0)return;
  const o=selectedContact();
  const p=s.world.player,weapon=s.weapon,guided=weapon.family==="missile";
  if(guided&&(!canEngage(s.world,o)||!missileLocked(s)))return;
  if(guided){s.ammo--;s.lockTime=0;s.firing=false;}
  s.cooldown=weapon.delay;flightAudio.sound(guided?"missile":weapon.family==="cannon"?"cannon":"guns");
  const trace=guided?null:gunTrace(s.world),dest=guided?o:trace.end,duration=guided?.48:.15;
  s.effects.push({kind:guided?"missile":"bolt",x:dest.x,y:dest.y,z:dest.z,from:guided?aheadOf(p,6):trace.origin,life:duration,duration,target:guided?o:null,damage:weapon.damage});
  if(trace?.target)impact(trace.target,weapon.damage);updateHud();
}
function impact(o,damage=1){
  if(!running||o.hp<=0)return;
  const s=flight,site=o.kind==="site";
  o.hp=Math.max(0,o.hp-damage);o.hitUntil=s.clock+.32;
  if(o.boss&&o.hp>0&&o.hp<=o.maxHp/2&&!o.fast){
    o.fast=true;o.fireIn=Math.min(3,o.fireIn);urgentRadio("crownTurn");tip("Crown climbing");return;
  }
  if(o.hp>0){flightAudio.sound("impact");tip("Hit · "+tagFor(o)+" · "+o.hp+" HP left");return;}
  s.effects.push({kind:"burst",x:o.x,y:o.y,z:o.z,life:.58});
  flightAudio.sound("explosion");
  if(o.boss){finish(true);return;}
  if(site)s.ground++;else s.air++;
  s.killNotices=s.killNotices.filter(n=>n.until>s.clock);
  s.killNotices.push({text:"Destroyed · "+o.name,until:s.clock+3.6});
  $("killFeed").replaceChildren(...s.killNotices.slice(-3).map(n=>{const line=document.createElement("div");line.textContent=n.text;return line;}));$("killFeed").hidden=false;
  // One acknowledgment can cover a burst of kills. Urgent safety calls retain priority.
  const praise=chooseRadio(["killMara","killJason","killTay","killDave","killKaley"]);
  if(!s.callQueue.some(k=>k.startsWith("kill")))queueRadio(praise);
  const m=mission();
  if(site&&s.ground===m.groundUnits.length||!site&&s.air===m.air){
    s.callQueue=s.callQueue.filter(id=>id!=="ready");
    queueRadio(site?"groundClear":"airClear");
  }
  if(s.air===m.air&&s.ground===m.groundUnits.length){
    s.ready=true;s.callQueue=[...s.callQueue.filter(id=>id.startsWith("kill")),m.task,...s.callQueue.filter(id=>id==="bonus")];s.incoming=[];flightAudio.setPhase("cruise");
    if(s.ambient)radio(s.callQueue.shift());
    if(m.task==="escort")s.escortStart={...s.world.primary};
    if(s.world.boss){
      s.world.fighters.push(s.world.boss);flightAudio.setPhase("duel");
      radio("duel");s.callQueue=[];tip("Crown inbound");
    }else tip("Sector clear · "+m.primary);
  }else tip(o.name+(site?" offline":" cleared"));
  if(s.ready||s.selected===o.id)suggestTarget();
}
function advanceSimulation(dt){
  const s=flight,w=s.world,p=w.player,m=mission();s.clock+=dt;
  const turn=limit((drag?drag.dx:stick.x)+Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft")),-1,1);
  const vertical=limit((drag?drag.dy:stick.y)+Number(keys.has("ArrowDown"))-Number(keys.has("ArrowUp")),-1,1);
  const wasReturning=w.returning;moveJet(w,turn,vertical,s.boost,dt);
  if(w.crashed){s.shields=0;finish(false);return;}
  moveContacts(s,dt,m);
  updateLock(s,dt);
  const edge=bounds.radius-Math.hypot(p.x,p.z);
  if(w.returning&&!wasReturning)urgentRadio("turnback");
  else if(edge<520&&!s.edgeWarned){s.edgeWarned=true;urgentRadio("back");}
  if(edge>620)s.edgeWarned=false;
  const chatterSafe=!s.incoming.length&&edge>620&&!w.returning&&(w.space||p.y-groundAt(w,p.x,p.z)>125);
  if(!chatterSafe){
    s.reply=null;s.chatterAt=s.clock+10;
    if(s.ambient){flightAudio.endTransmission();s.ambient=false;s.currentCall=null;s.radioTime=0;$("comms").hidden=true;}
  }
  s.cooldown=Math.max(0,s.cooldown-dt);s.flash=Math.max(0,s.flash-dt);
  const landed=[];
  for(const e of s.effects){e.life-=dt;if(e.target){e.x=e.target.x;e.y=e.target.y;e.z=e.target.z;if(e.life<=0)landed.push(e);}}
  s.effects=s.effects.filter(e=>e.life>0);
  for(const shot of landed)impact(shot.target,shot.damage);
  if(!running)return;
  s.tipTime-=dt;if(s.tipTime<=0&&$("feedback").textContent)$("feedback").textContent="";
  if(s.killNotices.length&&s.killNotices[0].until<=s.clock){
    s.killNotices=s.killNotices.filter(n=>n.until>s.clock);
    $("killFeed").textContent=s.killNotices.slice(-3).map(n=>n.text).join("\n");$("killFeed").hidden=!s.killNotices.length;
  }
  s.radioTime-=dt;if(s.radioTime<=0){
    const audio=flightAudio.status();
    if(!audio.activeClip&&!audio.pendingClip){
      if(s.callQueue.length)radio(s.callQueue.shift());
      else{
        if(s.currentCall){s.currentCall=null;s.ambient=false;$("comms").hidden=true;}
        if(chatterOn&&chatterSafe&&!s.ready&&s.clock>=s.chatterAt){
          if(s.reply){const reply=s.reply;s.reply=null;radio(reply,"comms",true);s.chatterAt=s.clock+25+Math.random()*17;}
          else{const pair=nextExchange(m);
            radio(pair[0],"comms",true);s.reply=pair[1];s.chatterAt=s.clock+s.radioTime+.55;}
        }
      }
    }
  }
  const wasTracking=s.enemyTracking;s.enemyTracking=false;
  for(const f of w.fighters){
    if(!f.hp)continue;
    f.fireIn-=dt;
    if(distance3(f,p)<530&&!s.incoming.length){
      f.track=(f.track||0)+dt;
      if(f.fireIn<1.8)s.enemyTracking=true;
    }else f.track=0;
    if(f.fireIn<=0&&f.track>=1.3&&!s.incoming.length){
      s.incoming.push({heading:trackHeading(p),y:p.y,time:2.5});f.fireIn=f.boss?(f.fast?5:8):13;
      if(s.clock>=(s.nextWarning||0)){s.nextWarning=s.clock+18;urgentRadio(chooseRadio(["warning","warningAlt"]));}flightAudio.sound("incoming");
    }
  }
  if(s.enemyTracking&&!wasTracking&&!s.incoming.length)flightAudio.sound("tracked");
  for(const shot of s.incoming){
    shot.time-=dt;
    if(shot.time<=0&&Math.abs(wrapAngle(trackHeading(p)-shot.heading))<.32&&Math.abs(p.y-shot.y)<65){
      s.shields--;s.flash=.6;s.shieldTimer=0;flightAudio.sound("hit");tip(s.shields===1?"Critical damage · Break away":"Aircraft hit");
      if(!s.shields){finish(false);return;}
      if(s.shields===1)urgentRadio("lastShield");
    }
  }
  s.incoming=s.incoming.filter(v=>v.time>0);
  s.jammed=w.sites.some(o=>o.type==="jammer"&&o.hp&&distance3(p,o)<850);
  if(!s.jammed&&!s.incoming.length&&s.shields<3){
    s.shieldTimer+=dt;if(s.shieldTimer>=12){s.shields++;s.shieldTimer=0;tip("Health restored");}
  }
  if(s.firing)fire();
  if(!running)return;
  if(!s.bonus&&distance3(p,w.recorder)<=190){
    s.bonus=true;queueRadio("bonus");tip("Flight recorder recovered");if(s.selected==="bonus")suggestTarget();
  }
  const radius={recover:250,survey:390,salvage:300,rendezvous:380}[m.task]||620;
  if(s.ready&&!w.boss&&distance3(p,w.primary)<radius){
    s.link=Math.min(m.seconds,s.link+dt);
    if(s.link>=m.seconds){
      if(!w.stops||s.leg){finish(true);return;}
      s.leg=1;s.link=0;moveContacts(s,0,m);selectTarget(w.primary.id);
      radio(m.task==="salvage"?"handoff":"climbOut");tip(w.primary.name);
    }
  }
  s.hudTime-=dt;if(s.hudTime<=0){updateHud();s.hudTime=.10;}
}
function tick(now){
  if(!running||paused)return;
  let dt=previous?Math.min(.10,(now-previous)/1000):0;previous=now;
  while(dt>1e-7&&running){const step=Math.min(dt,1/30);advanceSimulation(step);dt-=step;}
  if(running){renderFlight();frame=requestAnimationFrame(tick);}
}
function touchSteering(x,y){
  const length=Math.hypot(x,y);
  if(length<=.09)return {x:0,y:0};
  const travel=limit((length-.09)/.91,0,1),curve=stickCurves[stickResponse];
  const gain=travel*(1-curve+curve*travel)/length;
  return {x:x*gain,y:y*gain};
}
function aimStick(e){
  const el=$("stick"),cap=$("stickCap"),width=el.clientWidth;
  const x=(e.clientX-stick.startX)/(width*.48),y=(e.clientY-stick.startY)/(width*.48);
  const input=touchSteering(x,y);stick.x=input.x;stick.y=input.y;
  const travel=(width-cap.offsetWidth)/2/Math.max(1,Math.hypot(x,y));
  cap.style.transform="translate("+x*travel+"px,"+y*travel+"px)";
}
function releaseStick(){
  const el=$("stick"),id=stick.id;stick.id=null;stick.x=stick.y=0;
  if(id!==null&&el.hasPointerCapture(id))el.releasePointerCapture(id);
  $("stickCap").style.transform="";el.classList.remove("active");
}
function releaseControls(){
  keys.clear();releaseStick();
  const entries=[[canvas,drag?.id],[$("action"),actionPointer],[$("throttle"),boostPress?.id]];
  drag=null;actionPointer=null;boostPress=null;boostLatched=false;
  for(const [el,id] of entries)if(id!=null&&el.hasPointerCapture(id))el.releasePointerCapture(id);
  if(flight){flight.firing=false;updateBoost();}
}
$("stick").onpointerdown=e=>{
  if(!running||paused||drag||stick.id!==null)return;
  stick.id=e.pointerId;stick.startX=e.clientX;stick.startY=e.clientY;
  $("stick").setPointerCapture(e.pointerId);$("stick").classList.add("active");aimStick(e);
};
$("stick").onpointermove=e=>{if(e.pointerId===stick.id)aimStick(e);};
$("stick").onpointerup=$("stick").onpointercancel=$("stick").onlostpointercapture=e=>{if(e.pointerId===stick.id)releaseStick();};
canvas.onpointerdown=e=>{
  if(!running||paused||drag||stick.id!==null)return;
  const bounds=canvas.getBoundingClientRect();
  if(e.clientX>=bounds.left+bounds.width/2)return;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,dx:0,dy:0};
};
canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  const range=Math.max(50,Math.min(canvas.clientWidth,canvas.clientHeight)*.22);
  const input=touchSteering((e.clientX-drag.x)/range,(e.clientY-drag.y)/range);
  drag.dx=input.x;drag.dy=input.y;
};
canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null;};
function updateBoost(){
  const on=boostLatched||boostPress!==null||keys.has("Shift");
  flight.boost=on;flightAudio.setBoost(on);$("throttle").classList.toggle("on",on);$("throttle").setAttribute("aria-pressed",String(on));
}
function changeCruise(step){
  if(!running||paused)return;
  const p=flight.world.player;p.cruise=limit(p.cruise+step*24,68,188);
  if(step<0&&boostLatched){boostLatched=false;updateBoost();}
  updateHud();
}
function bindFlightTap(id,action){
  const button=$(id);let finger=null;
  button.onpointerdown=e=>{
    if(!running||paused||finger!==null||e.button!==0)return;
    finger=e.pointerId;button.setPointerCapture(finger);
  };
  button.onpointerup=e=>{
    if(e.pointerId!==finger)return;
    finger=null;
    if(running&&!paused&&button.contains(document.elementFromPoint(e.clientX,e.clientY)))action();
  };
  button.onpointercancel=button.onlostpointercapture=e=>{if(e.pointerId===finger)finger=null;};
  // Keyboard and accessibility activations arrive as clicks without a physical tap.
  button.onclick=e=>{if(e.detail===0&&running&&!paused)action();};
}
bindFlightTap("slower",()=>changeCruise(-1));bindFlightTap("faster",()=>changeCruise(1));
const throttle=$("throttle");
throttle.onpointerdown=e=>{
  if(!running||paused||boostPress)return;
  boostPress={id:e.pointerId,start:performance.now()};throttle.setPointerCapture(e.pointerId);updateBoost();
};
throttle.onpointerup=throttle.onpointercancel=throttle.onlostpointercapture=e=>{
  if(e.pointerId!==boostPress?.id)return;if(e.type==="pointerup"&&performance.now()-boostPress.start<230)boostLatched=!boostLatched;
  boostPress=null;updateBoost();
};
throttle.onclick=e=>{if(e.detail===0&&running&&!paused){boostLatched=!boostLatched;updateBoost();}};
$("action").onpointerdown=e=>{
  if(!running||paused||actionPointer!==null)return;actionPointer=e.pointerId;$("action").setPointerCapture(e.pointerId);flight.firing=true;fire();
};
$("action").onpointerup=$("action").onpointercancel=$("action").onlostpointercapture=e=>{
  if(e.pointerId===actionPointer){actionPointer=null;flight.firing=false;}
};
$("action").onclick=e=>{if(e.detail===0)fire();};
bindFlightTap("target",nextTarget);
function pauseFlight(){
  if(!running||paused)return;paused=true;releaseControls();cancelAnimationFrame(frame);
  const audio=flightAudio.status();flight.scorePosition=audio.scorePosition;flight.interruptedCall=flight.ambient?null:(audio.activeClip||audio.pendingClip);flightAudio.stop();
  if(flight.ambient){flight.reply=null;flight.currentCall=null;flight.ambient=false;flight.chatterAt=flight.clock+12;$("comms").hidden=true;}
  document.querySelector(".flight-controls").inert=true;document.querySelector(".system-strip").inert=true;canvas.inert=true;
  updateMute();$("pausePanel").hidden=false;closePane(false);drawChart(flight.world,flight.selected);
  $("pausedTitle").textContent=mapNames[mission().call]+" map";
  $("sectorMap").setAttribute("aria-label",mapNames[mission().call]+" map. "+flight.world.places.map(o=>o.name).join(", ")+". Selected target: "+selectedContact().name);
  $("objectives").replaceChildren(...objectives().map(o=>{
    const b=document.createElement("button");b.classList.toggle("enemy",hostile(o));iconLabel(b,({air:"jet",site:"site",primary:"radar",bonus:"box"})[o.kind],(hostile(o)?"Enemy ":"")+o.name+" · "+Math.round(distance3(flight.world.player,o))+" m");
    b.setAttribute("aria-pressed",String(o.id===flight.selected));b.onclick=()=>{selectTarget(o.id);resumeFlight();};return b;
  }));$("resume").focus({preventScroll:true});
}
let paneButton=null;
function closePane(restore=true){
  $("drawer").hidden=true;document.querySelector(".pause-body").inert=false;document.querySelector(".pause-head").inert=false;
  if(restore)paneButton?.focus();
}
function openPane(button){
  paneButton=button;const id=button.dataset.pane;
  $("drawerTitle").textContent=button.textContent;
  for(const key of ["guide","contacts","loadout","missionInfo","confirmLeave","settingsPane"])$(key).hidden=key!==id;
  if(id==="missionInfo"){$("pauseMissionName").textContent=mission().primary;$("pauseBrief").textContent=mission().brief;}
  if(id==="loadout")$("loadout").replaceChildren(...armory.map(w=>{
    const b=document.createElement("button"),unlocked=w.wins<=victories.size;
    b.append(weaponImage(w),w.name+(unlocked?(w.family==="missile"?" · "+flight.ammo:""):" · "+w.wins+" wins"));
    b.disabled=!unlocked;b.setAttribute("aria-pressed",String(w===flight.weapon));b.onclick=()=>{equip(w.id);closePane();};return b;
  }));
  document.querySelector(".pause-head").inert=true;document.querySelector(".pause-body").inert=true;
  $("drawer").hidden=false;$("closeDrawer").focus();
}
function updateMute(){
  const on=!flightAudio.muted;iconLabel($("mute"),on?"sound":"muted","Sound · "+(on?"On":"Off"));
  $("mute").setAttribute("aria-label",on?"Mute sound":"Enable sound");$("mute").setAttribute("aria-pressed",String(on));
  iconLabel($("toggleChatter"),"crew","Crew chatter · "+(chatterOn?"On":"Off"));$("toggleChatter").setAttribute("aria-pressed",String(chatterOn));
}
for(const b of document.querySelectorAll("[data-pane]")){
  const icon={guide:"guide",contacts:"target",loadout:"gear",missionInfo:"map",settingsPane:"gear"}[b.dataset.pane];iconLabel(b,icon,b.textContent);b.onclick=()=>openPane(b);
}
for(const [icon,text] of [["stick","Left thumb · Steer with the stick or drag on the left"],["boost","Right thumb · Set speed with − / + or use Boost"],["target","Target · Cycle enemies and objectives"],["gear","Weapon · Tap to switch"],["gun","Guns & cannon · Aim and hold fire"],["missile","Missiles · Hold target in sight, then tap Launch"]]){
  const row=document.createElement("p");iconLabel(row,icon,text);$("guide").append(row);
}
for(const [id,icon] of [["resume","play"],["openRoster","crew"],["launch","jet"],["replay","replay"]])iconLabel($(id),icon,id==="launch"?"Launch":$(id).textContent);
$("closeDrawer").onclick=()=>closePane();bindFlightTap("weaponCycle",cycleWeapon);
function resumeFlight(){
  if(!running||!paused)return;paused=false;previous=0;$("pausePanel").hidden=true;
  document.querySelector(".flight-controls").inert=false;document.querySelector(".system-strip").inert=false;canvas.inert=false;
  flightAudio.start(mission().art,flight.scorePosition);flightAudio.setPhase(flight.ready&&!flight.world.boss?"cruise":"duel");
  if(flight.interruptedCall)radio(flight.interruptedCall);
  flight.interruptedCall=null;
  canvas.focus({preventScroll:true});frame=requestAnimationFrame(tick);
}
window.addEventListener("keydown",e=>{
  if(!running)return;
  if(e.key==="Escape"){e.preventDefault();if(!e.repeat){if(paused&&!$("drawer").hidden)closePane();else (paused?resumeFlight:pauseFlight)();}return;}
  if(paused)return;
  if(e.key.startsWith("Arrow")){e.preventDefault();keys.add(e.key);}
  if(e.code==="Space"&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat){flight.firing=true;fire();}}
  if(e.key.toLowerCase()==="t"&&!e.repeat)nextTarget();
  if(e.key.toLowerCase()==="w"&&!e.repeat)cycleWeapon();
  if(["+","=","-","_"].includes(e.key)){e.preventDefault();if(!e.repeat)changeCruise(e.key==="-"||e.key==="_"?-1:1);}
  if(e.key==="Shift"){e.preventDefault();keys.add(e.key);updateBoost();}
});
window.addEventListener("keyup",e=>{keys.delete(e.key);if(!running)return;if(e.code==="Space")flight.firing=false;if(e.key==="Shift")updateBoost();});
window.addEventListener("blur",pauseFlight);
document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseFlight();});
$("mute").onclick=()=>{flightAudio.toggle();updateMute();};
$("stickResponse").value=stickResponse;
$("stickResponse").onchange=e=>{
  stickResponse=e.target.value;
  try{localStorage.setItem("jet-force-stick-response",stickResponse);}catch{}
};
$("toggleChatter").onclick=()=>{chatterOn=!chatterOn;try{localStorage.setItem("jet-force-chatter",chatterOn?"on":"off");}catch{}updateMute();};
iconLabel($("settings"),"gear","");iconLabel($("hold"),"pause","");
iconLabel($("target"),"target","Target");
bindFlightTap("settings",()=>{pauseFlight();openPane(document.querySelector("[data-pane=settingsPane]"));});
bindFlightTap("hold",pauseFlight);$("resume").onclick=resumeFlight;
$("askLeave").onclick=()=>{$("missionInfo").hidden=true;$("drawerTitle").textContent="Leave mission?";$("confirmLeave").hidden=false;$("stayFlight").focus();};
$("stayFlight").onclick=resumeFlight;
$("leaveFlight").onclick=()=>{running=false;paused=false;releaseControls();cancelAnimationFrame(frame);document.querySelector(".flight-controls").inert=false;document.querySelector(".system-strip").inert=false;canvas.inert=false;selectMission(missionIndex);};
$("launch").onclick=launch;$("replay").onclick=launch;
$("openAreas").onclick=openAreas;$("closeAreas").onclick=()=>$("areaDialog").close();iconLabel($("openAreas"),"map","Area map");
for(const [i,m] of sorties.entries())$("mission").add(new Option(m.name,i));
$("mission").onchange=e=>selectMission(Number(e.target.value));
$("lead").src=art.jason.src;$("heroJet").src=art.jet.src;$("openRoster").onclick=()=>$("crewDialog").showModal();$("closeRoster").onclick=()=>$("crewDialog").close();
for(const [key,[name,role]] of Object.entries(cast)){
  const card=document.createElement("div"),info=document.createElement("div"),job=document.createElement("span");
  card.className="crew-card";job.textContent=role;info.append(document.createTextNode(name),job);card.append(portrait(key),info);$("roster").append(card);
}
const nextUncleared=sorties.findIndex(m=>missionAvailable(m)&&!victories.has(m.call));
selectMission(Math.max(0,nextUncleared));
