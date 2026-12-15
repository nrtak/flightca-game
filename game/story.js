let introFrame=0,tapeTimer=0;
function setBriefView(view){
  $("brief").dataset.view=view;
  $("mapHint").hidden=true;
  $("mapRecorder").setAttribute("aria-expanded","false");
  const bar=document.querySelector(".launch-bar");
  if(view==="route")$("routeFrame").append($("launch"));
  else bar.prepend($("launch"));
  $("launch").classList.toggle("art-button",view==="route");
}
function initStory(){
  for(const [id,key] of Object.entries({homeArt:"base",routeArt:"route",departArt:"departure",returnArt:"return"})){
    $(id).src=art[key].src;
  }
  $("launch").setAttribute("aria-label","Launch mission");
  $("continueGame").onclick=()=>{selectMission(missionIndex);$("launch").focus({preventScroll:true});};
  $("chooseMission").onclick=()=>openAreas();
  $("visitHangar").onclick=()=>{
    $("crewTitle").textContent="Hangar · Flight crew";$("crewDialog").showModal();
  };
  $("crewDialog").onclose=()=>{$("crewTitle").textContent="Flight crew";};
  $("toHome").onclick=()=>{setBriefView("home");$("continueGame").focus({preventScroll:true});};
  $("mapHint").textContent="South Field · Fly within "+recorderRange+" m of the orange case. Track it from Pause → Mission info.";
  $("mapRecorder").onclick=()=>{
    $("mapHint").hidden=!$("mapHint").hidden;
    $("mapRecorder").setAttribute("aria-expanded",String(!$("mapHint").hidden));
  };
  $("skipIntro").onclick=endTakeoff;
  $("playTape").onclick=playTransmission;
  window.addEventListener("keydown",e=>{
    if(e.key!=="Escape"||document.querySelector("dialog[open]"))return;
    if(!$("takeoff").hidden){endTakeoff();return;}
    if(!$("brief").hidden&&$("brief").dataset.view!=="home"){
      if(!$("mapHint").hidden)$("mapRecorder").click();
      else $("toHome").click();
    }
  });
  document.addEventListener("visibilitychange",()=>{
    if(!document.hidden)return;
    if(!$("takeoff").hidden){cancelAnimationFrame(introFrame);selectMission(missionIndex);}
    stopTransmission();
  });
  setBriefView("home");
}
function startTakeoff(){
  show("takeoff");
  flightAudio.start(mission().art);flightAudio.setPhase("cruise");flightAudio.setBoost(true);
  flightAudio.speak("depart");
  $("skipIntro").focus({preventScroll:true});
  const start=performance.now();
  function advance(now){
    const progress=Math.min(1,(now-start)/3500);
    $("introLine").style.transform="scaleX("+progress+")";
    if(progress>=1)endTakeoff();
    else introFrame=requestAnimationFrame(advance);
  }
  advance(start);
}
function endTakeoff(){
  if($("takeoff").hidden||document.hidden)return;
  cancelAnimationFrame(introFrame);launch();
}
function showReturn(firstWin,recovered){
  $("returnFrame").hidden=!firstWin;
  document.querySelector(".result-content").hidden=firstWin;
  $("result").classList.toggle("homecoming",firstWin);
  $("advance").classList.toggle("art-button",firstWin);
  if(firstWin)$("advance").setAttribute("aria-label","Next Mission");
  else $("advance").removeAttribute("aria-label");
  if(firstWin){
    $("returnFrame").append($("advance"));
    $("playTape").hidden=!recovered;$("missedTape").hidden=recovered;
  }else document.querySelector(".result-actions").prepend($("advance"));
}
function stopTransmission(){
  if(!tapeTimer)return;
  clearTimeout(tapeTimer);tapeTimer=0;
  flightAudio.endTransmission();
  $("transcript").hidden=true;
  $("playTape").setAttribute("aria-pressed","false");
  $("playTape").setAttribute("aria-label","Recorder recovered. Play transmission");
}
function playTransmission(){
  if(tapeTimer){stopTransmission();return;}
  if(!flight?.bonus||$("returnFrame").hidden)return;
  $("playTape").setAttribute("aria-pressed","true");
  $("playTape").setAttribute("aria-label","Stop transmission");
  $("transcript").textContent=crewCalls.blackbox[1];$("transcript").hidden=false;
  flightAudio.speak("blackbox");
  tapeTimer=setTimeout(stopTransmission,8600);
}
