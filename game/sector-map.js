// The chart and the scenery use the same sector coordinates, including the route rotation.
function drawChart(world,selected){
  const chart=document.getElementById("sectorMap"),g=chart.getContext("2d");
  const side=chart.width,r=side*.45,mid=side/2,scale=r/bounds.radius;
  const coord=(x,z)=>[mid+x*scale,mid-z*scale];
  g.fillStyle=world.space?"#141c36":"#133746";g.fillRect(0,0,side,side);
  if(!world.space){
    const step=2;
    for(let y=0;y<side;y+=step)for(let x=0;x<side;x+=step){
      const h=groundAt(world,(x-mid)/scale,(mid-y)/scale);
      if(h>0){g.fillStyle=h<23?"#afac80":h<125?"#547969":"#79907a";g.fillRect(x,y,step,step);}
    }
  }
  g.strokeStyle="#a4d3df25";g.lineWidth=1;g.beginPath();
  for(let n=1;n<8;n++){const k=n*side/8;g.moveTo(0,k);g.lineTo(side,k);g.moveTo(k,0);g.lineTo(k,side);}g.stroke();
  g.setLineDash([4,4]);g.strokeStyle="#c9e4d0aa";g.beginPath();g.arc(mid,mid,r,0,TAU);g.stroke();g.setLineDash([]);
  g.font="600 17px Oxanium, system-ui";g.textBaseline="middle";
  for(const place of world.places){
    const [x,y]=coord(place.x,place.z);g.fillStyle="#e5d6b2";g.fillRect(x-2,y-2,4,4);
    g.textAlign=x>mid?"right":"left";g.lineWidth=3;g.strokeStyle="#132e39";
    const lx=x+(x>mid?-6:6);g.strokeText(place.name,lx,y-8);g.fillText(place.name,lx,y-8);
  }
  if(world.harbor&&flight?.approach){
    const [x,y]=coord(world.harbor.x,world.harbor.z);
    g.strokeStyle="#9bf8fd";g.lineWidth=3;g.beginPath();
    g.moveTo(x-7,y-2);g.lineTo(x,y+3);g.lineTo(x+7,y-2);g.stroke();
    g.textAlign="center";g.fillStyle="#bafffe";g.fillText("Harbor",x,y+21);
  }
  for(const o of [...world.fighters,...world.sites,...(world.boss?[]:[world.primary]),world.recorder]){
    if(o.hp===0||(o.kind==="bonus"&&flight?.world===world&&flight.bonus))continue;
    const [x,y]=coord(o.x,o.z);g.fillStyle=o.hp?"#ff9c86":o.kind==="primary"?"#80fff1":"#ffd174";
    if(o.kind==="bonus")recorderCase(g,x,y,8);
    else if(o.kind==="primary"){g.save();g.translate(x,y);g.rotate(Math.PI/4);g.fillRect(-4,-4,8,8);g.restore();}
    else {g.beginPath();g.arc(x,y,3,0,TAU);g.fill();}
    if(o.id===selected){g.strokeStyle="#fff";g.lineWidth=2;g.strokeRect(x-6,y-6,12,12);}
  }
  const p=world.player,[x,y]=coord(p.x,p.z);g.save();g.translate(x,y);g.rotate(trackHeading(p));
  g.beginPath();g.moveTo(0,-9);g.lineTo(6,7);g.lineTo(0,4);g.lineTo(-6,7);g.closePath();g.fillStyle="#fff";g.fill();g.restore();
}

function placeGeometry(world,place){
  const faces=[],ang=world.routeAngle,co=Math.cos(ang),si=Math.sin(ang);
  function vertex(x,z,h){
    const wx=place.x+x*co+z*si,wz=place.z+z*co-x*si;
    return {x:wx,z:wz,y:(world.space?place.y:groundAt(world,wx,wz))+h};
  }
  function slab(x,z,width,length,base,height,roof,side){
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const layer=h=>corners.map(([a,b])=>vertex(x+a*width/2,z+b*length/2,h));
    const top=layer(base+height),bottom=layer(base);
    function face(points,color){faces.push({points,color,center:points.reduce((c,v)=>({x:c.x+v.x/4,y:c.y+v.y/4,z:c.z+v.z/4}),{x:0,y:0,z:0})});}
    if(height)for(let i=0;i<4;i++){let j=(i+1)%4;face([bottom[i],bottom[j],top[j],top[i]],side);}
    face(top,roof);
  }
  const k=place.kind;
  if(k==="array"||k==="dock"){
    slab(0,0,38,155,0,26,"#c2bda9","#5b637e");
    for(const z of [-51,0,51])for(const sign of [-1,1]){
      slab(sign*64,z,115,7,8,5,"#ccb782","#5f677a");
      slab(sign*90,z,k==="array"?93:45,k==="array"?36:25,11,8,k==="array"?"#678bba":"#b4a6a6","#475c83");
    }
  }else if(k==="observatory"){
    slab(0,0,85,50,1,20,"#bebfbc","#697b82");slab(22,0,22,22,20,34,"#e6ddd1","#91a0aa");
    slab(22,0,62,12,54,5,"#a2bcc7","#7b8c90");
  }else{
    const strip=k==="airfield";
    slab(0,0,strip?46:15,strip?450:235,2,0,strip?"#434e57":"#b8a58e");
    if(strip)for(let z=-174;z<=174;z+=42)slab(0,z,3,18,3,0,"#e7ddd1");
    else for(const z of [-76,0,76])slab(0,z,188,10,2,0,"#b8a58e");
    for(const sign of [-1,1])for(let j=0;j<(strip?3:5);j++){
      const x=sign*(strip?64:45+j%2*18),z=(j-(strip?1:2))*(strip?93:46);
      slab(x,z,strip?52:28,strip?43:25,2,strip?15:14+j%3*5,
        ["#bf816d","#dfcdab","#70939a"][j%3],"#8e8881");
    }
    if(k==="port"){slab(0,124,90,18,3,4,"#a89880","#696c62");slab(-38,152,10,65,3,4,"#b7a38a","#696c62");}
  }
  return faces;
}
function addPlaces(cam,w,queue){
  for(const place of w.places){
    const center=cameraPoint(cam,place);if(center.z< -330||center.z>5700)continue;
    place.faces??=placeGeometry(w,place);
    for(const face of place.faces){
      const depth=cameraPoint(cam,face.center).z;if(depth< -100)continue;
      const points=clipped(face.points.map(v=>cameraPoint(cam,v)),"z",6);
      if(points.length>=3)queue.push({depth:depth-3,paint:()=>poly(points.map(q=>screen(cam,q)),face.color)});
    }
  }
}
