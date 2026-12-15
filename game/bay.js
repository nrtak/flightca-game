function harborScene(cam,world,queue,time){
  const point=(x,y,z)=>visiblePoint(cam,{x,y,z});
  function line(a,b,width,color){
    if(a&&b)stroke(a.x,a.y,b.x,b.y,color,limit(width*(a.scale+b.scale)*.5,.55,30));
  }
  const origin=point(0,100,80);
  const depth=origin?.z||0;
  queue.push({depth,paint(){
    const z=x=>130+x*.32,deck=(x,height)=>point(x,height,z(x));
    const span=v=>85+140*(1-Math.abs(Math.abs(v)-400)/400)**2;
    for(let x=-840;x<840;x+=40){
      const a=deck(x,span(x)),b=deck(x+40,span(x+40));
      line(deck(x,73),deck(x+40,73),18,"#34536a");
      line(deck(x,80),deck(x+40,80),10,"#f5ead4");
      line(a,b,4,"#f9f0d8");line(a,deck(x,80),2.4,"#dae6e7");
    }
    for(const x of [-800,-400,400,800]){
      const height=Math.abs(x)===400?232:85;
      line(deck(x,0),deck(x,height),35,"#264865");
      line(deck(x-6,0),deck(x-6,height),20,"#dde7e4");
      line(deck(x,2),deck(x,16),58,"#738e96");
      if(height>100){
        line(deck(x,151),deck(x,202),23,"#0a959f");
        line(deck(x-17,height),deck(x+17,height),12,"#f6f1de");
      }
    }
  }});
  for(let i=0;i<3;i++){
    const x=[335,-75,460][i],z=[-290,520,860][i]+Math.sin(time*.055+i)*180;
    const q=point(x,5,z);if(!q)continue;
    queue.push({depth:q.z,paint(){
      for(const dir of [-1,1])line(q,point(x+dir*45,1,z-215),5,"#d9ffffb5");
      line(q,point(x,4,z-190),19,"#acf3f370");
      line(q,point(x,10,z+86),31,"#253f5d");
      line(point(x,15,z),point(x,22,z+82),23,"#fff5df");
      line(point(x,27,z+20),point(x,29,z+56),18,"#7ba8b8");
      line(point(x,37,z+24),point(x,39,z+60),13,"#ffffff");
    }});
  }
  if(!flight.ready){
    const source=world.places.find(place=>place.kind==="port");
    const center=visiblePoint(cam,source);if(!center)return;
    queue.push({depth:center.z,paint(){
      for(let i=0;i<22;i++){
        const t=(i/22+time*.065)%1;
        const q=point(source.x-325*t+Math.sin(23*t)*40,source.y+540*t,source.z);
        if(!q)continue;
        const r=limit(q.scale*(50+128*t),1,cam.h*.35);
        const smoke=pen.createRadialGradient(q.x,q.y,0,q.x,q.y,r);
        smoke.addColorStop(0,"rgba(46,48,67,"+(.72*(1-t))+")");
        smoke.addColorStop(.65,"rgba(68,68,81,"+(.38*(1-t))+")");
        smoke.addColorStop(1,"#81818d00");circle(q.x,q.y,r,smoke);
      }
    }});
  }
}
function relayAircraft(ctx,q,size){
  ctx.save();ctx.translate(q.x,q.y);ctx.scale(size/100,size/100);
  function face(color,...points){
    ctx.beginPath();for(const [x,y] of points)ctx.lineTo(x,y);ctx.closePath();ctx.fillStyle=color;ctx.fill();
  }
  function disk(x,y,r,color){
    ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fillStyle=color;ctx.fill();
  }
  for(const d of [-1,1]){
    ctx.save();ctx.scale(d,1);
    face("#172d49",[0,0],[59,-6],[57,-2],[2,7]);
    face("#f8f9ee",[0,-5],[57,-6],[4,2]);
    face("#2377a7",[52,-5],[59,-11],[58,-4]);
    for(const x of [20,36]){
      disk(x,3,5,"#d9e7e7");disk(x,4,3.7,"#142f42");
    }
    ctx.restore();
  }
  disk(0,0,11,"#16436b");disk(0,-3,10,"#f9f6ea");
  face("#1465ab",[-2,2],[-4,-27],[2,-28],[5,2]);
  face("#9be2ea",[0,-13],[4,-25],[4,-18]);
  face("#effbff",[-24,-20],[24,-20],[16,-16],[-16,-16]);
  ctx.restore();
}
function flightScales(cam,boxes){
  const y=cam.cy,x=cam.w*.5,gap=Math.min(.148*cam.w,.31*cam.h);
  pen.save();pen.textBaseline="middle";pen.textAlign="center";
  pen.font="italic 800 "+limit(cam.h*.032,11,18)+"px Oxanium, sans-serif";
  for(const dir of [-1,1]){
    const cx=x+gap*dir,label=$(dir<0?"airspeed":"altitude").textContent.toUpperCase();
    const r=pen.measureText(label).width/2+9;
    poly([{x:cx-r+6,y:y-10},{x:cx+r+6,y:y-10},{x:cx+r,y:y+10},{x:cx-r,y:y+10}],"#063549bd");
    pen.fillStyle="#bfffe4";pen.fillText(label,cx+3,y+1);
    stroke(x+dir*22,y,cx-dir*(r+6),y,"#8dffcebd",1);
    stroke(x+dir*44,y-4,x+dir*44,y+4,"#8dffcebd",1);
    boxes.push({x:cx,y,w:r*2+8,h:22});
  }
  pen.restore();
}
