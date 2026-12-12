// Shared aircraft geometry for the chase view and the mission briefing.
function airframe(heavy){
  const faces=[];
  const face=(color,...points)=>faces.push({color,points});
  const hull=heavy?"#53657a":"#687d8e",light=heavy?"#9aabb6":"#b8c6cc",dark="#354351";
  const accent=heavy?"#e7a454":"#d05746";
  const ring=(z,width,height)=>[[0,height,z],[width,0,z],[0,-height*.72,z],[-width,0,z]];
  const rings=[ring(-28,5,4),ring(-9,7,6),ring(13,5,5),ring(35,.25,.24)];
  for(let n=1;n<rings.length;n++)for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face([light,hull,dark,hull][i],rings[n-1][i],rings[n-1][j],rings[n][j],rings[n][i]);
  }
  face(dark,...rings[0]);
  for(const side of [-1,1]){
    const point=(x,y,z)=>[side*x,y,z];
    const span=heavy?42:29;
    face(hull,point(3,0,13),point(span,-1,-12),point(span-1,-1,-16),point(9,0,-12),point(3,0,-18));
    face(light,point(4,.3,13),point(span,-.7,-12),point(10,.4,-4));
    face("#879aa7",point(10,.35,-5),point(span*.83,-.45,-11),point(span*.68,-.1,-12),point(8,.45,-9));
    face(accent,point(span*.8,-.35,-8),point(span,-.8,-12),point(span-1,-.8,-16),point(span*.78,-.3,-13));
    face(hull,point(3,2,-17),point(15,1,-27),point(15,1,-30),point(3,2,-27));
    face(light,point(3,2,-12),point(heavy?5:7,14,-24),point(heavy?5:7,14,-28),point(3,2,-26));
    face(accent,point(heavy?5:7,14,-24),point(heavy?5:7,14,-28),point(6,11,-27),point(6,11,-22));
    face("#465967",point(4,2,8),point(7,1,3),point(7,-2,-24),point(4,-3,-26));
    face("#263946",point(4,2,8),point(7,1,3),point(7,-2,3),point(4,-2,8));
    face("#293440",point(1,2,-28.3),point(4,1,-28.3),point(4,-1,-28.3),point(1,-2,-28.3));
  }
  for(const side of [-1,1])
    face(side===1?"#284456":"#4a7187",[0,4,23],[side*3.9,4.5,15],[side*3.8,5,5],[0,8.5,7],[0,8.8,14]);
  return faces;
}
const enemyFrames=[airframe(false),airframe(true)];
function drawEnemyAircraft(ctx,cam,o){
  const scale=o.boss?2:1,heading=o.heading??0,bank=o.bank??.22,pitch=o.flightPitch??0;
  const sh=Math.sin(heading),ch=Math.cos(heading),sb=Math.sin(bank),cb=Math.cos(bank),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const project=([x,y,z])=>{
    const right=x*cb+y*sb,up=y*cb-x*sb,forward=z*cp-up*sp;
    return cameraPoint(cam,{x:o.x+scale*(right*ch+forward*sh),y:o.y+scale*(up*cp+z*sp),z:o.z+scale*(forward*ch-right*sh)});
  };
  const surfaces=[];
  for(const part of enemyFrames[o.boss?1:0]){
    const points=clipped(part.points.map(project),"z",6);
    if(points.length>=3)surfaces.push({points,color:part.color,depth:points.reduce((total,p)=>total+p.z,0)/points.length});
  }
  surfaces.sort((a,b)=>b.depth-a.depth);
  for(const {color,points} of surfaces){
    ctx.beginPath();
    points.forEach((p,i)=>{const v=screen(cam,p);if(i)ctx.lineTo(v.x,v.y);else ctx.moveTo(v.x,v.y);});
    ctx.closePath();ctx.fillStyle=color;ctx.fill();
    ctx.strokeStyle="#26384388";ctx.lineWidth=.52;ctx.lineJoin="round";ctx.stroke();
  }
}
