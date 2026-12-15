// Clip textured triangles before projection. Keeping UVs at the clipped
// vertices makes the surface stay attached to the world in a dive or loop.
function textureFace(cam,vertices,texture,opacity=1){
  if(!texture.naturalWidth)return;
  const input=vertices.map(v=>({...cameraPoint(cam,v),u:v.u,v:v.v}));
  const out=[];let a=input[input.length-1];
  for(const b of input){
    if((a.z>=6)!==(b.z>=6)){
      const t=(6-a.z)/(b.z-a.z);out.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:6,u:a.u+t*(b.u-a.u),v:a.v+t*(b.v-a.v)});
    }
    if(b.z>=6)out.push(b);a=b;
  }
  if(out.length<3)return;
  const points=out.map(v=>({...screen(cam,v),u:v.u*texture.naturalWidth,v:v.v*texture.naturalHeight}));
  if(points.every(v=>v.x<0)||points.every(v=>v.x>cam.w)||points.every(v=>v.y<0)||points.every(v=>v.y>cam.h))return;
  for(let i=1;i<points.length-1;i++){
    const [p,q,r]=[points[0],points[i],points[i+1]];
    const x1=q.x-p.x,x2=r.x-p.x,y1=q.y-p.y,y2=r.y-p.y;
    const u1=q.u-p.u,u2=r.u-p.u,v1=q.v-p.v,v2=r.v-p.v,det=u1*v2-u2*v1;
    if(Math.abs(det)<.00001)continue;
    const xx=(x1*v2-x2*v1)/det,xy=(y1*v2-y2*v1)/det,yx=(x2*u1-x1*u2)/det,yy=(y2*u1-y1*u2)/det;
    pen.save();pen.beginPath();pen.moveTo(p.x,p.y);pen.lineTo(q.x,q.y);pen.lineTo(r.x,r.y);pen.closePath();pen.clip();
    pen.globalAlpha=opacity;pen.transform(xx,xy,yx,yy,p.x-xx*p.u-yx*p.v,p.y-xy*p.u-yy*p.v);
    // Tile-window draw avoids decoding/sampling the entire atlas on each face.
    const sx=Math.max(0,Math.floor(Math.min(p.u,q.u,r.u))-1),sy=Math.max(0,Math.floor(Math.min(p.v,q.v,r.v))-1);
    const sw=Math.min(texture.naturalWidth-sx,Math.ceil(Math.max(p.u,q.u,r.u))-sx+1),sh=Math.min(texture.naturalHeight-sy,Math.ceil(Math.max(p.v,q.v,r.v))-sy+1);
    if(sw>0&&sh>0)pen.drawImage(texture,sx,sy,sw,sh,sx,sy,sw,sh);pen.restore();
  }
}
const skyShell=[];
for(let col=0;col<24;col++)for(let row=0;row<7;row++){
  const vertex=(x,y)=>{
    const u=x/24,v=y/7,angle=u*TAU,elev=(1-v)*Math.PI*.5,flat=Math.cos(elev);
    return {x:10000*Math.sin(angle)*flat,y:10000*Math.sin(elev),z:10000*Math.cos(angle)*flat,u,v};
  };
  const a=vertex(col,row),b=vertex(col+1,row),c=vertex(col,row+1),d=vertex(col+1,row+1);
  skyShell.push([a,b,d],[a,d,c]);
}
function drawCloudDome(cam){
  if(!art.cloudscape.naturalWidth)return;
  const fixed={...cam,x:0,y:0,z:0};
  for(const face of skyShell)textureFace(fixed,face,art.cloudscape);
}
function textureTerrain(cam,tile,face){
  if(!face.material)return;
  const span=bounds.cell*3,ix=Math.floor((tile.x-bounds.cell/2)/span),iz=Math.floor((tile.z-bounds.cell/2)/span);
  const vertices=face.points.map(q=>({...q,u:q.x/span-ix,v:q.z/span-iz}));
  textureFace(cam,vertices,art.scrubland,mission().call==="coast"?.38:face.material==="rock"?.57:.82);
}

// One background pass. World-space texture coordinates interpolate in perspective
// even close to the ground, and every camera ray can sample the whole sky.
function environmentRenderer(){
  const surface=document.getElementById("environment");
  const gl=surface.getContext("webgl",{alpha:false,antialias:false,preserveDrawingBuffer:false});
  if(!gl)return null;
  const vert=`
    attribute vec3 world; attribute vec3 tint; attribute float material;
    uniform vec3 eye,right,up,forward; uniform vec2 lens; uniform float center;
    varying vec3 location,color; varying float kind,depth;
    void main(){
      location=world;color=tint;kind=material;
      if(material<0.0){gl_Position=vec4(world.xy,.99999,1.0);depth=1.0;return;}
      vec3 v=world-eye;float z=dot(v,forward);depth=z;
      gl_Position=vec4(dot(v,right)*lens.x,dot(v,up)*lens.y+center*z,z*1.0004-4.0,z);
    }`;
  const frag=`
    precision highp float;
    uniform sampler2D clouds,land,bay; uniform float coastal;
    uniform vec3 eye,right,up,forward;uniform vec2 lens,viewport;uniform float center,dusk;
    varying vec3 location,color;varying float kind,depth;
    void main(){
      vec3 rgb;
      vec2 xy=gl_FragCoord.xy/viewport*2.0-1.0;
        vec3 ray=normalize(forward+right*xy.x/lens.x+up*(xy.y-center)/lens.y);
        float yaw=atan(ray.x,ray.z),el=asin(clamp(ray.y,-1.0,1.0));
      if(kind<0.0){
        rgb=texture2D(clouds,vec2(fract(yaw/6.2831853),clamp(1.0-el/1.5708,0.002,0.998))).rgb;
        float peaks=.042+.024*sin(yaw*3.0)+.020*sin(yaw*9.0)+.009*sin(yaw*23.0)+.005*cos(yaw*47.0);
        vec3 farRock=texture2D(land,vec2(yaw*1.8,el*5.0)).rgb;
        rgb=mix(rgb,mix(vec3(.58,.69,.74),farRock,.10),1.0-smoothstep(peaks-.002,peaks+.002,el));
        float ridge=.018+.010*sin(yaw*7.0)+.005*cos(yaw*27.0);
        rgb=mix(rgb,mix(vec3(.41,.57,.62),farRock,.14),1.0-smoothstep(ridge-.001,ridge+.001,el));
        rgb=mix(rgb,mix(vec3(.49,.63,.66),vec3(.19,.43,.52),smoothstep(.0,.12,-el)),1.0-smoothstep(-.002,.003,el));
      }else{
        vec2 uv=location.xz/710.0;
        vec3 detail=texture2D(land,uv).rgb;
        if(kind<.5){
          float wave=.5+.5*sin(location.z*.11+location.x*.026+4.0*sin(location.x*.016)+2.0*sin(location.z*.021));
          float foam=smoothstep(.89,1.,wave)*(.2+.8*detail.g)*exp(-depth*.0007);
          rgb=mix(color,vec3(.48,.76,.77),foam*.47);
        }else if(kind<1.5){
          rgb=mix(color,vec3(.92,.86,.62),.28+.25*detail.r);
          if(coastal>.5){
            float surf=smoothstep(0.,7.,location.y+detail.g*3.);
            rgb=mix(vec3(.63,.99,.97),mix(vec3(.38,.47,.53),vec3(.99,.91,.76),detail.r),surf);
          }
        }else{
          vec3 vegetation=detail*vec3(.84,1.02,.80)+vec3(.05,.10,.07);
          rgb=mix(color,vegetation,kind>2.5?.50:.80);
          if(coastal>.5){
            vec3 grove=texture2D(land,uv*5.7).rgb;
            float light=clamp((grove.g*.6+detail.g*.4-.37)*3.5+.2,0.,1.);
            vec3 leaves=mix(vec3(.04,.25,.25),vec3(.77,.89,.32),light);
            vec3 granite=mix(vec3(.22,.29,.41),vec3(.96,.88,.74),light);
            float belt=1.-smoothstep(30.,86.,location.y+36.*(grove.r-.45));
            rgb=mix(leaves,granite,belt)*(.68+.6*grove.g);
          }
        }
        rgb=mix(rgb,vec3(.50,.65,.69),smoothstep(450.,5500.,depth)*.55);
      }
      if(coastal>.5 && kind<.5){
        vec2 coastUV=vec2(.5+(yaw+eye.x/15000.)/1.91,.425-.93*(el+eye.y/9000.));
        float edge=smoothstep(.0,.08,coastUV.y)*(1.-smoothstep(.83,1.,coastUV.y));
        edge*=1.-smoothstep(.40,.50,abs(coastUV.x-.5));
        vec3 painted=texture2D(bay,coastUV).rgb;
        if(kind>=0.)painted=mix(painted,painted*(.6+rgb*1.1),smoothstep(.06,.34,-el));
        rgb=mix(rgb,painted,edge);
      }
      rgb=mix(rgb,rgb*vec3(1.12,.87,.90)+vec3(.055,.012,.045),dusk);
      gl_FragColor=vec4(rgb,1.);
    }`;
  function compile(type,source){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,vert));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);const uniforms={};
  for(const key of ["eye","right","up","forward","lens","center","viewport","dusk","clouds","land","bay","coastal"])uniforms[key]=gl.getUniformLocation(program,key);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  for(const [key,size,offset] of [["world",3,0],["tint",3,12],["material",1,24]]){
    const attr=gl.getAttribLocation(program,key);gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,size,gl.FLOAT,false,28,offset);
  }
  for(const [i,key] of ["cloudscape","scrubland","harbor"].entries()){
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,art[key]);
    if(i===2){
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.uniform1i(uniforms.bay,i);continue;
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(!i)gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniforms[i?"land":"clouds"],i);
  }
  let loaded=null,count=0;
  return (cam,w,m)=>{
    if(gl.isContextLost())return false;
    if(w!==loaded){
      const data=[-1,-1,0,0,0,0,-1,3,-1,0,0,0,0,-1,-1,3,0,0,0,0,-1];
      w.mesh??=makeLandscape(w,m);
      for(const tile of w.mesh)for(const face of tile.faces){
        const rgb=face.color.match(/\d+/g).map(n=>Number(n)/255);
        const kind=face.material==="grass"?2:face.material==="rock"?3:face.points.some(p=>p.y>0)?1:0;
        for(let j=1;j<face.points.length-1;j++)for(const p of [face.points[0],face.points[j],face.points[j+1]])data.push(p.x,p.y,p.z,...rgb,kind);
      }
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);count=data.length/7;loaded=w;
    }
    if(surface.width!==canvas.width||surface.height!==canvas.height){surface.width=canvas.width;surface.height=canvas.height;}
    gl.viewport(0,0,surface.width,surface.height);
    const {s,c,sp,cp,sb,cb}=cam;
    gl.uniform3f(uniforms.eye,cam.x,cam.y,cam.z);gl.uniform3f(uniforms.forward,s*cp,sp,c*cp);
    gl.uniform3f(uniforms.right,c*cb-s*sp*sb,cp*sb,-s*cb-c*sp*sb);
    gl.uniform3f(uniforms.up,-c*sb-s*sp*cb,cp*cb,s*sb-c*sp*cb);
    gl.uniform2f(uniforms.lens,2*cam.f/cam.w,2*cam.f/cam.h);gl.uniform2f(uniforms.viewport,surface.width,surface.height);
    gl.uniform1f(uniforms.coastal,m.call==="coast"?1:0);
    gl.uniform1f(uniforms.center,1-2*cam.cy/cam.h);gl.uniform1f(uniforms.dusk,m.call==="tide"?.12:m.call==="windward"?.30:m.seed>=5?.62:0);
    gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);gl.drawArrays(gl.TRIANGLES,0,count);return true;
  };
}
let renderEnvironment;
function drawEnvironment(cam,w,m){
  if(w.space||!art.cloudscape.naturalWidth||!art.scrubland.naturalWidth||!art.harbor.naturalWidth)return false;
  if(renderEnvironment===undefined){
    try{renderEnvironment=environmentRenderer();}catch{renderEnvironment=null;}
    document.getElementById("environment").addEventListener("webglcontextlost",e=>e.preventDefault());
    document.getElementById("environment").addEventListener("webglcontextrestored",()=>{renderEnvironment=undefined;},{once:true});
  }
  return !!renderEnvironment&&renderEnvironment(cam,w,m);
}
