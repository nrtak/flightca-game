const cast = {
  jason:["Jason","Wing pilot"], mara:["Mara","Flight lead"], dave:["Dave","Flight control"],
  tay:["Tay","Flight engineer"], kaley:["Kaley","Blockade commander"]
};

const missionCatalog = [
  {name:"First Response", area:"Lighthouse Bay", art:"canyon", wings:1, seed:1, air:3, groundUnits:["tank","gun","howitzer","jammer"],
   call:"coast", done:"safe", primary:"Escort the relay plane", asset:"Relay plane", task:"escort", seconds:10,
   brief:"Escort the relay plane to Lighthouse Bay. Three enemy fighters patrol above a tank, a field gun, a howitzer and a jammer. Clear them in any order, then join the relay plane."},
  {name:"Halo Drift", area:"Outer orbit", art:"orbit", wings:2, seed:2, air:3, groundUnits:["jammer","jammer","jammer"],
   call:"orbit", done:"pickup", primary:"Recover the orbital relay", asset:"Orbital relay", task:"recover", seconds:3,
   brief:"Recover a drifting relay. Fighters circle the wreck field and three jammers are mounted on station decks. Clear both threats and approach the relay for pickup."},
  {name:"Copper Narrows", area:"Clinic inlet", art:"canyon", wings:2, seed:3, air:2, groundUnits:["howitzer","jammer","gun","tank"],
   call:"clinic", done:"clinicSafe", primary:"Reconnect the clinic", asset:"Clinic transmitter", task:"link", seconds:6,
   brief:"Get the island clinic talking to the mainland. Clear the armored positions, jammer and patrolling fighters, then stay within radio range of its transmitter."},
  {name:"Lantern Sound", area:"Ferry crossing", art:"canyon", wings:3, seed:4, air:4, groundUnits:["gun","tank"],
   call:"ferry", done:"ferrySafe", primary:"Cover the lead ferry", asset:"Lead ferry", task:"escort", seconds:12,
   brief:"Bring the lead ferry into harbor. Silence the shore sites and clear the fighters over the sound. Keep the ferry in range during its final approach."},
  {name:"Night Orchard", area:"Orchard highlands", art:"canyon", wings:4, seed:5, air:3, groundUnits:["jammer","howitzer","tank"],
   call:"orchard", done:"dataSafe", primary:"Survey the highlands", asset:"Survey beacon", task:"survey", seconds:8,
   brief:"Open a radio corridor for the survey crew. Clear the ridge sites and interceptors, then fly within range of the blue beacon above the highlands to collect its readings."},
  {name:"Breakwater Dawn", area:"Outbound channel", art:"canyon", wings:5, seed:6, air:5, groundUnits:["tank","gun","howitzer"],
   call:"blockade", done:"transportSafe", primary:"Escort the last transport", asset:"Last transport", task:"escort", seconds:14,
   brief:"Cover Kaley’s last transport. Five enemy fighters and three ground units guard the channel. Clear both groups and escort the transport out."},
  {name:"Low Tide",area:"Tidal flats",art:"canyon",wings:2,seed:7,air:2,groundUnits:["gun","tank","jammer"],
   call:"tide",requires:"blockade",primary:"Recover the buoy",asset:"Rescue buoy",task:"salvage",seconds:2.5,
   brief:"Clear the tidal flats. Make a low pass by the orange buoy to collect its data capsule, then deliver it to the coastal depot."},
  {name:"Windward Run",area:"Windward cliffs",art:"canyon",wings:3,seed:8,air:4,groundUnits:["jammer","howitzer"],
   call:"windward",requires:"tide",primary:"Join the rescue flight",asset:"Rescue One",task:"rendezvous",seconds:4,
   brief:"Clear the cliffs for two rescue planes. Join Rescue One above the inlet, then climb to meet Rescue Two over the ridge."},
  {name:"Crown Point",area:"Outer headland",art:"canyon",wings:4,seed:9,air:2,groundUnits:["jammer","jammer"],
   call:"crown",requires:"windward",primary:"Defeat the Crown",asset:"Crown",task:"duel",seconds:1,
   brief:"Two fighters and two shore jammers screen the Crown. Clear the screen, then face the flying wing over the headland. Expect a change of pace at half health."}
];
const sorties=missionCatalog.filter(m=>m.art!=="orbit");
const mapNames={coast:"Bay",clinic:"Inlet",ferry:"Sound",orchard:"Ridge",blockade:"Harbor",tide:"Flats",windward:"Cliffs",crown:"Headland"};
const recorderRange=260;
const objectiveRange=m=>({recover:250,survey:390,salvage:300,rendezvous:380}[m.task]||620);
function finalTask(m,leg=0){
  switch(m.task){
    case "escort": return "Follow the "+m.asset.toLowerCase();
    case "link": return "Link to the clinic transmitter";
    case "survey": return "Scan three survey beacons";
    case "salvage": return leg?"Deliver the capsule to the depot":"Collect the rescue buoy’s capsule";
    case "rendezvous": return "Join Rescue "+(leg?"Two":"One");
    case "duel": return "Defeat the Crown";
    default: return m.primary;
  }
}
