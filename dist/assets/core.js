"use strict";

(() => {
  const stage = document.querySelector(".lab-stage");
  if (!stage) return;
  const canvas = stage.querySelector("canvas");
  const ctx = canvas.getContext("2d", {alpha:true});
  if (!ctx) return;

  const hero = stage.closest(".hero");
  const explode = stage.querySelector("#explode-core");
  const liveButton = hero.querySelector('[data-view="live"]');
  const intro = document.getElementById("intro-dialog");
  const TAU = Math.PI * 2;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const normal = v => {
    const n = Math.hypot(...v) || 1;
    return v.map(c => c / n);
  };
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const mix = (a,b,f) => a.map((value,i) => value+(b[i]-value)*f);
  const rgb = (v, alpha=1) => "rgba("+v.map(k=>Math.round(clamp(k,0,255))).join(",")+","+alpha+")";

  // Shared vertices keep the pulse paths attached to the rotating crystal.
  function crystalMesh() {
    const g=(1+Math.sqrt(5))/2;
    const vertices=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(normal);
    const coarse=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    const indices=new Map();
    function midpoint(a,b) {
      const key=[Math.min(a,b),Math.max(a,b)].join("/");
      if (!indices.has(key)) {
        indices.set(key,vertices.length);
        vertices.push(normal(mix(vertices[a],vertices[b],.5)));
      }
      return indices.get(key);
    }
    const faces=[];
    coarse.forEach(([a,b,c])=>{
      const ab=midpoint(a,b),bc=midpoint(b,c),ca=midpoint(c,a);
      faces.push([a,ab,ca],[b,bc,ab],[c,ca,bc],[ab,bc,ca]);
    });
    return {vertices,faces,coarse};
  }

  const mesh=crystalMesh();
  let width=1,height=1,scale=1,centerX=0,centerY=0;
  let yaw=-.64, targetYaw=yaw, pitch=.43, targetPitch=pitch;
  let spread=.23, targetSpread=spread, time=0;
  let cy,sy,cp,sp;
  let handle=0, last=0, inView=true, pointer=null;
  let dirty=true;
  function project(x,y,z) {
    const side=x*cy+z*sy, forward=z*cy-x*sy;
    const up=y*cp-forward*sp, depth=forward*cp+y*sp;
    const perspective=8.4/(8.4-depth);
    return {x:centerX+side*scale*perspective,y:centerY-up*scale*perspective,d:depth,k:perspective};
  }
  function path(points,fill,stroke=null,weight=1,closed=true) {
    if (!points.length) return;
    ctx.beginPath();
    points.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));
    if(closed) ctx.closePath();
    if(fill){ctx.fillStyle=fill;ctx.fill();}
    if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=weight;ctx.stroke();}
  }
  function line(a,b,color,weight=1) {path([a,b],null,color,weight,false);}
  function localLine(x1,z1,x2,z2,y,color,weight=1) {line(project(x1,y,z1),project(x2,y,z2),color,weight);}
  function corners(r,y,bevel=.19) {
    return [[-r+bevel,-r],[r-bevel,-r],[r,-r+bevel],[r,r-bevel],[r-bevel,r],[-r+bevel,r],[-r,r-bevel],[-r,-r+bevel]].map(([x,z])=>project(x,y,z));
  }
  function glow(p,r,color,alpha) {
    const grd=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    grd.addColorStop(0,rgb(color,alpha));grd.addColorStop(.28,rgb(color,alpha*.39));grd.addColorStop(1,rgb(color,0));
    ctx.fillStyle=grd;ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
  }
  function dotAt(p,r,color) {
    ctx.beginPath();ctx.arc(p.x,p.y,Math.max(.28,r),0,TAU);ctx.fillStyle=color;ctx.fill();
  }
  function ringAt(y,r,color,weight=1,lead=0,span=TAU) {
    const steps=Math.max(4,Math.ceil(72*span/TAU));
    const ps=Array.from({length:steps+1},(_,i)=>{
      const a=lead+span*i/steps;return project(Math.cos(a)*r,y,Math.sin(a)*r);
    });
    path(ps,null,color,weight,false);
  }
  const graphite={dark:[17,25,42],light:[91,120,147],top:[44,68,88],edge:[136,187,208],alpha:1};
  const mid={dark:[18,44,61],light:[64,132,163],top:[34,90,111],edge:[113,239,237],alpha:.97};
  const glass={dark:[22,63,90],light:[88,180,210],top:[37,108,139],edge:[142,248,255],alpha:.47};
  const violet={dark:[43,45,81],light:[126,137,206],top:[45,65,99],edge:[170,181,254],alpha:.81};

  function plate(y,r,thick,m) {
    const top=corners(r,y), bottom=corners(r-.025,y-thick);
    const sides=top.map((p,i)=>({i,d:(p.d+top[(i+1)%8].d)/2})).sort((a,b)=>a.d-b.d);
    sides.forEach(({i})=>{
      const j=(i+1)%8, side=[top[i],top[j],bottom[j],bottom[i]];
      const facing=(Math.cos(i*Math.PI/4+yaw-.3)+1)/2;
      const clr=mix(m.dark,m.light,.17+facing*.53);
      const grad=ctx.createLinearGradient(side[0].x,side[0].y,side[3].x+.5,side[3].y+1);
      grad.addColorStop(0,rgb(mix(clr,m.light,.33),m.alpha));
      grad.addColorStop(.3,rgb(clr,m.alpha));grad.addColorStop(1,rgb(m.dark,m.alpha));
      path(side,grad,rgb(m.edge,.29*m.alpha),.72);
    });
    const g=ctx.createLinearGradient(top[0].x,top[0].y,top[4].x+.1,top[4].y+.1);
    g.addColorStop(0,rgb(mix(m.top,m.light,.36),m.alpha));
    g.addColorStop(.49,rgb(m.top,m.alpha));g.addColorStop(1,rgb(mix(m.top,m.dark,.58),m.alpha));
    path(top,g,rgb(m.edge,.86),Math.max(.8,scale*.009));
    path(corners(r-.055,y+.001),null,rgb(m.edge,.37),Math.max(.55,scale*.005));
  }
  function boardTracks(y,r,tint) {
    for(let k=0;k<4;k++){
      const angle=k*Math.PI/2,co=Math.cos(angle),si=Math.sin(angle);
      const pt=(x,z)=>project(x*co-z*si,y,z*co+x*si);
      for(let i=0;i<8;i++){
        const v=(i-3.5)*r*.139, bend=(i%3)*r*.044;
        const trace=[pt(v*.45,r*.31),pt(v*.45,r*(.47+i%2*.06)),pt(v,r*.66+bend),pt(v,r*.86)];
        path(trace,null,rgb(tint,.35+(i%2)*.13),Math.max(.55,scale*.006));
        dotAt(trace[3],Math.max(.7,scale*.011),rgb(tint,.88));
        if(i%3===0){
          const f=(time*.52+i*.21+k*.29)%1;
          const a=trace[2],b=trace[3];
          dotAt({x:a.x+(b.x-a.x)*f,y:a.y+(b.y-a.y)*f},Math.max(.8,scale*.009),rgb(tint,.98));
        }
      }
    }
  }
  function contacts(y,r) {
    const brass=[216,176,117];
    for(let k=0;k<4;k++){
      const rot=k*Math.PI/2,co=Math.cos(rot),si=Math.sin(rot);
      const at=(x,z)=>project(x*co-z*si,y,z*co+x*si);
      for(let i=-5;i<=5;i++){
        const x=i*.153;
        path([at(x-.025,r-.04),at(x+.025,r-.04),at(x+.025,r+.095),at(x-.025,r+.095)],rgb(brass,.9),null);
      }
    }
  }
  function pillars(bottom,top,r) {
    for(const x of [-r,r])for(const z of [-r,r]){
      const a=project(x,bottom,z),b=project(x,top,z);
      line(a,b,"rgba(43,118,151,.66)",Math.max(2,scale*.037));
      line(a,b,"rgba(125,237,255,.52)",Math.max(.55,scale*.009));
    }
  }
  function drawFloor(y) {
    const foot=project(0,y,0);
    ctx.save();ctx.translate(foot.x,foot.y);ctx.scale(1,.3);
    glow({x:0,y:0},scale*2.2,[24,152,196],.26);ctx.restore();
    for (let i=-6;i<=6;i++){
      const s=i*.39,col="rgba(89,151,171,"+(.075*(1-Math.abs(i)/8))+")";
      localLine(-2.55,s,2.55,s,y,col,.65);localLine(s,-2.55,s,2.55,y,col,.65);
    }
    ringAt(y+.01,1.74,"rgba(80,188,213,.26)",.9);
    ringAt(y+.01,1.83,"rgba(102,177,218,.16)",.78);
    ringAt(y+.014,1.74,"rgba(131,248,249,.86)",1.65,time*.18,.55);
    ringAt(y+.014,1.74,"rgba(157,147,255,.83)",1.5,time*.18+Math.PI,.39);
  }
  function crystal(y,r) {
    const spin=.32*time, tilt=.22*Math.sin(time*.38)+.22, c=Math.cos(spin),s=Math.sin(spin);
    const ct=Math.cos(tilt),st=Math.sin(tilt);
    const world=mesh.vertices.map(([x,h,z])=>{
      const bx=x*c+z*s,bz=z*c-x*s;
      return [bx*ct-h*st,bx*st+h*ct,bz];
    });
    const points=world.map(([x,h,z])=>project(r*x,y+r*h,r*z));
    const camera=normal([-sy*cp,sp,cy*cp]);
    const light=normal([-.46,.79,.7]);
    const center=project(0,y,0);
    glow(center,r*scale*1.55,[42,160,237],.38);
    function orbit(angle,plane) {
      const a=Math.cos(angle)*r*1.43,b=Math.sin(angle)*r*1.43;
      const ta=plane?.94:-.48, twist=plane?-.5:.48;
      const xx=a*Math.cos(twist)-b*Math.cos(ta)*Math.sin(twist);
      const zz=a*Math.sin(twist)+b*Math.cos(ta)*Math.cos(twist);
      return project(xx,y+b*Math.sin(ta),zz);
    }
    function orbitHalf(front) {
      for(let k=0;k<2;k++){
        const tone=k?[148,157,253]:[98,231,239];
        let a=orbit(0,k);
        for(let n=1;n<=72;n++){
          const b=orbit(n/72*TAU,k);
          if(((a.d+b.d)*.5>center.d)===front)line(a,b,rgb(tone,front?.59:.25),front?1.05:.72);
          a=b;
        }
        const pulse=orbit((time*(k?.65:-.52)+k+1)%TAU,k);
        if((pulse.d>center.d)===front){glow(pulse,scale*.092,tone,.78);dotAt(pulse,scale*.021,"#cdffff");}
      }
    }
    orbitHalf(false);
    const facets=mesh.faces.map((face,id)=>{
      const n=normal(face.reduce((sum,i)=>sum.map((v,k)=>v+world[i][k]),[0,0,0]));
      return {face,id,n,depth:face.reduce((a,i)=>a+points[i].d,0)/3};
    }).sort((a,b)=>a.depth-b.depth);
    facets.forEach(({face,id,n})=>{
      const front=dot(n,camera);
      if(front<-.13)return;
      const diffuse=Math.max(0,dot(n,light));
      const spec=Math.pow(Math.max(0,dot(n,normal(mix(light,camera,.5)))),18);
      const rim=(1-Math.max(0,front))**2;
      const lavender=clamp(.28+n[0]*.83-n[2]*.24,0,1);
      const base=mix([12,84,116],[62,53,132],lavender);
      const edge=mix([83,241,245],[163,157,255],lavender);
      const color=mix(base,edge,.1+diffuse*.41+rim*.29+(id%5)*.024);
      const final=mix(color,[231,255,255],Math.min(.9,spec*.84));
      path(face.map(i=>points[i]),rgb(final,.97),rgb(mix(edge,[242,255,255],rim*.39),.43+rim*.4),Math.max(.6,scale*.0065));
    });
    world.forEach((n,i)=>{
      const front=dot(n,camera);
      if(front<.12)return;
      const p=points[i],pulse=.5+.5*Math.cos(time*1.4+i*1.7);
      dotAt(p,Math.max(.7,scale*(.009+pulse*.006)),rgb([193,252,255],.63+pulse*.37));
      if(i%6===0)glow(p,scale*.057,[110,244,255],.43+pulse*.3);
    });
    orbitHalf(true);
  }

  function draw() {
    ctx.clearRect(0,0,width,height);
    cy=Math.cos(yaw);sy=Math.sin(yaw);cp=Math.cos(pitch);sp=Math.sin(pitch);
    // Fit the orbit and the floor ring in the frame at every camera angle.
    const crystalTop = .54 + spread * .73 + .046;
    const upperExtent = (crystalTop * cp + .88) * 8.4 / (8.4 - crystalTop * sp - .88);
    const lowerExtent = (1.15 * cp + 1.83 * sp) * 8.4 / (8.4 - 1.83 * cp + 1.15 * sp);
    scale = Math.min(width / 4.14, height * .93 / (upperExtent + lowerExtent));
    centerX = width * .505;
    centerY = (height + scale * (upperExtent - lowerExtent)) / 2;
    drawFloor(-1.15);
    plate(-.92,1.24,.17,graphite);boardTracks(-.91,1.18,[113,169,190]);
    contacts(-.90,1.22);
    const middle=-.70+spread*.30, upper=-.41+spread*.52, cap=-.18+spread*.62;
    pillars(-.91,middle,.89);plate(middle,1.14,.095,mid);
    boardTracks(middle+.007,1.10,[114,234,236]);
    pillars(middle+.01,upper,.86);plate(upper,1.08,.055,glass);
    boardTracks(upper+.009,1.01,[135,226,247]);
    plate(cap,.77,.095,violet);boardTracks(cap+.008,.75,[175,196,254]);
    ringAt(cap+.015,.55,"rgba(105,240,240,.8)",1.15);
    ringAt(cap+.018,.47,"rgba(91,202,237,.55)",.9);
    const float=.046*Math.sin(time*1.3);
    const centerHeight=.54+spread*.73+float;
    for(let i=0;i<7;i++){
      const a=i*TAU/7;
      line(project(Math.cos(a)*.38,cap+.02,Math.sin(a)*.38),project(Math.cos(a)*.19,centerHeight-.36,Math.sin(a)*.19),"rgba(100,222,247,.16)",.8);
    }
    crystal(centerHeight,.61);
  }
  function size() {
    const box=canvas.getBoundingClientRect();
    if(box.width<2||box.height<2)return;
    width=box.width;height=box.height;
    const dpr=Math.min(window.devicePixelRatio||1,1.65);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
    dirty=true;schedule();
  }
  function playAllowed(){return document.documentElement.dataset.motion==="on";}
  function canDraw(){return hero.dataset.scene==="live"&&inView&&!document.hidden&&!intro?.open;}
  function frame(now) {
    handle=0;
    if(!canDraw()){last=0;return;}
    const animate=playAllowed();
    if(!last || dirty || now-last>=32) {
      const dt=last?Math.min((now-last)/1000,.075):0;
      last=now;
      if(animate){
        time+=dt;
        if(!pointer)targetYaw+=dt*.16;
        const blend=1-Math.exp(-dt*10);
        yaw+=(targetYaw-yaw)*blend;pitch+=(targetPitch-pitch)*blend;
        spread+=(targetSpread-spread)*blend;
      }else{yaw=targetYaw;pitch=targetPitch;spread=targetSpread;}
      draw();dirty=false;
    }
    if(animate)schedule();
  }
  function schedule(){if(canDraw()&&!handle)handle=requestAnimationFrame(frame);}
  function refresh(){
    if(handle)cancelAnimationFrame(handle);
    handle=0;last=0;dirty=true;schedule();
  }
  function setView() {
    stage.hidden=hero.dataset.scene!=="live";
    if(!stage.hidden)size();
    refresh();
  }
  hero.addEventListener("scenechange",setView);
  document.addEventListener("portfolio-motion",refresh);
  document.addEventListener("intro-visibility",refresh);
  document.addEventListener("visibilitychange",refresh);
  window.addEventListener("pageshow",refresh);
  if("IntersectionObserver" in window)new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;refresh();}).observe(hero);
  if("ResizeObserver" in window)new ResizeObserver(size).observe(stage);
  else window.addEventListener("resize",size);
  canvas.addEventListener("pointerdown",event=>{
    if(!event.isPrimary||event.button!==0)return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY,pitch:targetPitch,yaw:targetYaw};
    canvas.setPointerCapture(event.pointerId);canvas.classList.add("grabbing");
  });
  canvas.addEventListener("pointermove",event=>{
    if(!pointer||event.pointerId!==pointer.id)return;
    targetYaw=pointer.yaw+(event.clientX-pointer.x)*.012;
    targetPitch=clamp(pointer.pitch+(event.clientY-pointer.y)*.006,.19,.78);
    dirty=true;schedule();
  });
  function release(event){
    if(pointer?.id!==event.pointerId)return;
    pointer=null;canvas.classList.remove("grabbing");schedule();
  }
  canvas.addEventListener("pointerup",release);
  canvas.addEventListener("pointercancel",release);
  canvas.addEventListener("lostpointercapture",release);
  canvas.addEventListener("keydown",event=>{
    if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home"].includes(event.key))return;
    event.preventDefault();
    if(event.key==="Home"){targetPitch=.43;targetYaw=-.64;}
    if(event.key==="ArrowLeft")targetYaw-=.25;
    if(event.key==="ArrowRight")targetYaw+=.25;
    if(event.key==="ArrowUp")targetPitch=clamp(targetPitch+.1,.19,.78);
    if(event.key==="ArrowDown")targetPitch=clamp(targetPitch-.1,.19,.78);
    dirty=true;schedule();
  });
  explode.addEventListener("click",()=>{
    const expanded=explode.getAttribute("aria-pressed")!=="true";
    targetSpread=expanded?1.38:.23;
    explode.setAttribute("aria-pressed",String(expanded));explode.querySelector("span").textContent=expanded?"Bring layers together":"Separate layers";
    dirty=true;schedule();
  });
  liveButton.hidden=false;
  liveButton.click();
})();
