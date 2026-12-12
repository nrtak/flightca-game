const armory = [
  {id:"gun",name:"Gun",family:"gun",wins:0,delay:.27,damage:1},
  {id:"cannon",name:"Cannon",family:"cannon",wins:0,delay:.62,damage:2},
  {id:"missile",name:"Guided missile",family:"missile",wins:0,delay:.68,damage:2,lock:.80},
  {id:"rapid",name:"Rapid gun",family:"gun",wins:1,delay:.17,damage:1},
  {id:"heavy",name:"Heavy cannon",family:"cannon",wins:2,delay:.74,damage:3},
  {id:"swift",name:"Quick-lock missile",family:"missile",wins:3,delay:.62,damage:2,lock:.42}
];
const missileStock=4;
const victories=new Set();
try{
  const saved=JSON.parse(localStorage.getItem("jet-force-cleared")||"[]");
  if(Array.isArray(saved))for(const id of saved)if(missionCatalog.some(m=>m.call===id))victories.add(id);
}catch{}
function recordVictory(m){
  if(victories.has(m.call))return [];
  victories.add(m.call);
  try{localStorage.setItem("jet-force-cleared",JSON.stringify([...victories]));}catch{}
  return armory.filter(item=>item.wins===victories.size);
}
const availableWeapons=()=>armory.filter(item=>item.wins<=victories.size);
function equip(id){
  const weapon=availableWeapons().find(item=>item.id===id);
  if(!weapon)return;
  if(weapon.family==="missile"){
    if(flight.missile!==weapon)flight.lockTime=0;
    flight.missile=weapon;
  }else{
    flight.weapon=weapon;flight.firing=false;
  }
  updateHud();
}
function missileLocked(s){return s.lockTime>=s.missile.lock&&s.ammo>0;}
function updateLock(s,dt){
  const o=selectedContact(),w=s.missile;
  if(!s.ammo||!canEngage(s.world,o)){s.lockTime=0;return;}
  const wasLocked=missileLocked(s);
  s.lockTime=Math.min(w.lock,s.lockTime+dt);
  if(!wasLocked&&missileLocked(s))flightAudio.sound("lock");
}

const iconPaths={
  objective:"M12 2l10 10-10 10L2 12z M10 12h4m-2-2v4",
  recorder:"M3 7h18v13H3z M8 7V4h8v3 M6 16l5-6m1 6 5-6",
  lock:"M6 11h12v10H6z M8 11V8a4 4 0 0 1 8 0v3",check:"m4 12 5 5L20 6",
  pause:"M8 5v14M16 5v14",
  crew:"M3 20v-2c0-3 2-5 6-5s6 2 6 5v2 M14 13c4-1 7 1 7 5v2 M12 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0 M16 4a3 3 0 1 1 0 6",
  jet:"M12 2l2 7 7 6v2l-8-3v5l2 2-3-1-3 1 2-2v-5l-8 3v-2l7-6z",
  site:"M3 15h18v4H3z M6 15l2-5h6l2 5 M13 10l8-3",
  radar:"M21 12a9 9 0 1 1-9-9 M12 12l8-8 M16 12a4 4 0 1 1-4-4",
  play:"M7 3l13 9-13 9z",sound:"M3 9h4l5-4v14l-5-4H3z M15 8q5 4 0 8 M18 5q8 7 0 14",
  muted:"M3 9h4l5-4v14l-5-4H3z M16 9l6 6m0-6-6 6",exit:"M10 4H4v16h6 M9 12h12m-5-5 5 5-5 5",
  guide:"M12 5C9 3 5 3 2 4v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 1v15",
  gear:"M3 7h18 M3 17h18 M8 4v6 M16 14v6",target:"M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M10 12h4",
  shield:"M12 2l8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z",box:"M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10",
  gun:"M3 16l12-12 2 2L5 18z M6 20l4-4",cannon:"M3 16l12-12 4 4L7 20z M12 7l5 5",
  missile:"M5 16C7 9 13 4 21 3c-1 7-6 13-13 16z M6 12l-3 1v4m9 1-1 3H7 M3 21l3-3",
  stick:"M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3m14-6 3 3-3 3",
  boost:"M3 18l8-6-8-6m9 12 8-6-8-6",map:"M2 5l7-2 6 3 7-2v15l-7 2-6-3-7 2z M9 3v15m6-12v15",
  replay:"M4 9a8 8 0 1 1-1 6 M3 3v7h7",arrow:"M3 12h17m-7-7 7 7-7 7"
};
function menuIcon(key){
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),path=document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 24 24");svg.setAttribute("class","ui-icon");svg.setAttribute("aria-hidden","true");
  path.setAttribute("d",iconPaths[key]);svg.append(path);return svg;
}
function iconLabel(el,icon,label){el.replaceChildren(menuIcon(icon),document.createTextNode(label));}
function weaponImage(item){
  if(!item.wins)return menuIcon(item.family);
  const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg"),use=document.createElementNS(ns,"use");
  svg.setAttribute("viewBox","0 0 100 48");svg.setAttribute("class","weapon-image");svg.setAttribute("aria-hidden","true");
  use.setAttribute("href","#item-"+item.id);svg.append(use);return svg;
}
