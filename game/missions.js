const cast = {
  jason: ["Jason", "Wing pilot"],
  mara: ["Mara", "Flight lead"],
  dave: ["Dave", "Flight control"],
  tay: ["Tay", "Flight engineer"],
  kaley: ["Kaley", "Blockade commander"]
};

const gate = (title, x, y, speaker, line, extras = {}) =>
  ({type: "gate", title, x, y, speaker, line, duration: 8, ...extras});

const sorties = [
  {
    name: "Glass Canyon", area: "Coastal airspace", art: "canyon", wings: 1,
    brief: "Fly Mara’s trail through the canyon, protect the relay plane from drones, and bring the lighthouse back on air.",
    phases: [
      gate("Follow Mara’s trail", -.52, .08, "mara", "Jason, ease the stick left. Put your sight inside the gate."),
      gate("Clear the headland", .44, -.30, "mara", "There’s the bay. Climb through the next gate."),
      {type: "duel", title: "Cover the relay plane", count: 3, speaker: "dave", line: "Three drones over the relay plane. Track each one with your sight and fire."},
      gate("Reconnect the lighthouse", .16, .17, "tay", "The relay is clear! Bring the signal home through the final gate.")
    ],
    end: "The lighthouse answers", voice: "mara", reply: "See that beam, Jason? The keeper can hear us again."
  },
  {
    name: "Halo Drift", area: "Outer orbit", art: "orbit", wings: 2,
    brief: "Thread a gap in the debris belt, pulse-bomb two jammer pads on the unmanned station, then rendezvous with its relay.",
    phases: [
      gate("Thread the debris gap", -.20, -.16, "mara", "The opening drifts. Keep your sight in the gap until we’re through.", {drift: .32, debris: true}),
      {type: "bomb", title: "Disable the jammer pads", count: 2, speaker: "tay", line: "Fly over a lit pad. When the drop sight turns green, release a pulse bomb."},
      gate("Rendezvous with the relay", .32, -.20, "dave", "Jamming is down. Match the drifting relay for pickup.", {drift: .21})
    ],
    end: "Orbital relay recovered", voice: "tay", reply: "A clear signal all the way to the surface. Good drop, Jason."
  }
];

const relayRoutes = [
  ["Copper Narrows", "Crosswind corridor", 4, .13, "Four repeater stations are dark. Follow the swaying signals through the crosswind.", "The island clinic has a line to the mainland."],
  ["Lantern Sound", "Coastal fog", 5, .065, "Trace five ferry signals through the sea mist and restore convoy communications.", "All five captains have checked in."],
  ["Night Orchard", "Dusk patrol", 6, .065, "Reach six relay towers before the orchard disappears into dusk.", "The orchard crews have a signal to land by."],
  ["Breakwater Dawn", "Evacuation corridor", 7, .065, "Reopen seven evacuation links around Kaley’s blockade. Recovery flight can catch one missed link.", "The last ferry is home. Everyone is accounted for."]
];
for (const [i, [name, area, count, drift, brief, reply]] of relayRoutes.entries()) {
  sorties.push({name, area, brief, art: "canyon", wings: i+2, tint: ["#c88f57","#849cb4","#463459","#dfad91"][i],
    tow: i===3, end: "Signals restored", voice: "dave", reply,
    phases: Array.from({length:count}, (_,n)=>gate("Restore relay "+(n+1)+" / "+count,
      Math.sin(n*2.1+i+1)*.63,Math.cos(n*1.7+i+1)*.47,
      i===3 && n===0 ? "kaley" : "dave",
      i===3 && n===0 ? "Turn home, Jason. This harbor is closed." : "Relay "+(n+1)+" ahead. Hold the signal in your sight.",
      {drift,duration:i<2?3.7:4.3,relay:true}))
  });
}
