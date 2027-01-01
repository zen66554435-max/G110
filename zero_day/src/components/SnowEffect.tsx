import { useEffect, useRef, useState } from "react";
import "../styles/snow-effect.css";

type SnowMode = "light" | "medium" | "storm" | "off";
type Flake = { x:number; y:number; z:number; vx:number; vy:number; r:number; phase:number; spin:number };
type Puff = { x:number; y:number; vx:number; vy:number; life:number; max:number; r:number };

declare global { interface Window { THREE?: any } }

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
const MODE_LABELS: Record<SnowMode,string> = { light:"خفيف", medium:"متوسط", storm:"عاصفة", off:"إيقاف" };
const random = (a:number,b:number) => a + Math.random()*(b-a);

function loadThree(): Promise<any> {
  if (window.THREE) return Promise.resolve(window.THREE);
  return new Promise((resolve,reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-zero-day-three="true"]');
    if (existing) {
      existing.addEventListener("load",()=>window.THREE ? resolve(window.THREE) : reject(new Error("Three.js failed")),{once:true});
      existing.addEventListener("error",()=>reject(new Error("Three.js CDN unavailable")),{once:true});
      if (window.THREE) resolve(window.THREE);
      return;
    }
    const script=document.createElement("script");
    script.src=THREE_CDN; script.async=true; script.dataset.zeroDayThree="true";
    script.onload=()=>window.THREE ? resolve(window.THREE) : reject(new Error("Three.js global unavailable"));
    script.onerror=()=>reject(new Error("Three.js CDN unavailable"));
    document.head.appendChild(script);
  });
}

export default function SnowEffect() {
  const threeRef=useRef<HTMLCanvasElement>(null);
  const capsRef=useRef<HTMLCanvasElement>(null);
  const [mode,setMode]=useState<SnowMode>("medium");

  useEffect(()=>{
    const threeCanvas=threeRef.current, capsCanvas=capsRef.current;
    const capsCtx=capsCanvas?.getContext("2d",{alpha:true});
    if(!threeCanvas || !capsCanvas || !capsCtx) return;
    let disposed=false, raf=0, renderer:any, scene:any, camera:any, points:any, material:any;
    let flakes:Flake[]=[], puffs:Puff[]=[];
    let width=innerWidth,height=innerHeight,dpr=1,last=0,modeNow:SnowMode=mode;
    const pointer={x:-1000,y:-1000,nx:0,ny:0};
    const targets=()=>Array.from(document.querySelectorAll<HTMLElement>(
      ".snow-cap,.panel,.auth-card,.topbar,.welcome,.composer,.post,.sidebar,.admin-section,.chat-header,.chat-sidebar,.chat-window,.profile-card,.feature-grid,.notification-drawer,.account-menu,.primary-btn,.ghost-btn"
    ));
    const countFor=(m:SnowMode)=>m==="light"?180:m==="storm"?1150:m==="off"?0:560;
    const seedFlakes=()=>{ const n=countFor(modeNow); flakes=Array.from({length:n},()=>{const z=Math.random();return{x:random(-width/2,width/2),y:random(-height/2,height/2),z,vx:random(-.18,.18),vy:random(.18,.85)*(0.35+z*1.9),r:.65+z*2.5,phase:random(0,7),spin:random(-1,1)}}); };
    const resize=()=>{
      width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,2);
      for(const c of [threeCanvas,capsCanvas]){c.width=Math.round(width*dpr);c.height=Math.round(height*dpr);c.style.width=width+"px";c.style.height=height+"px";}
      capsCtx.setTransform(dpr,0,0,dpr,0,0);
      if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);}
      if(camera){camera.aspect=width/height;camera.updateProjectionMatrix();}
      seedFlakes();
    };
    const addPuff=(x:number,y:number)=>{
      for(let i=0;i<18;i++)puffs.push({x,y,vx:random(-1.7,1.7),vy:random(-2.7,-.3),life:random(22,42),max:42,r:random(1,3.4)});
    };
    const onMove=(e:PointerEvent)=>{pointer.x=e.clientX;pointer.y=e.clientY;pointer.nx=(e.clientX/width-.5)*2;pointer.ny=-(e.clientY/height-.5)*2;};
    const onLeave=()=>{pointer.x=pointer.y=-1000;pointer.nx=pointer.ny=0;};
    const onClick=(e:MouseEvent)=>{const el=e.target as HTMLElement|null;if(el?.closest("button,.primary-btn,.ghost-btn,[role=button],.snow-cap"))addPuff(e.clientX,e.clientY);};
    const onHover=(e:PointerEvent)=>{const el=e.target as HTMLElement|null;if(el?.closest("button,.primary-btn,.ghost-btn,[role=button],.snow-cap")){if(Math.random()<.22)addPuff(e.clientX,e.clientY);}};
    const paintCaps=(time:number)=>{
      capsCtx.clearRect(0,0,width,height);
      if(modeNow==="off")return;
      if(!points){for(const f of flakes){capsCtx.globalAlpha=.18+f.z*.68;capsCtx.fillStyle="#f2faff";capsCtx.shadowColor="#d4f0ff";capsCtx.shadowBlur=f.z<.3?2:8;capsCtx.beginPath();capsCtx.arc(width/2+f.x,height/2+f.y,f.r,0,Math.PI*2);capsCtx.fill();}capsCtx.globalAlpha=1;capsCtx.shadowBlur=0;}
      const list=targets();
      for(const el of list){
        const r=el.getBoundingClientRect();
        if(r.width<35||r.height<20||r.bottom<0||r.top>height)continue;
        const x=Math.max(0,r.left),right=Math.min(width,r.right),top=Math.max(0,r.top);
        if(right-x<20)continue;
        const capH=Math.min(7,Math.max(2.5,r.width*.012));
        const segments=Math.max(8,Math.floor((right-x)/8));
        const seed=(el.className?.toString().length||1)*.73;
        capsCtx.save();
        capsCtx.shadowColor="rgba(182,225,255,.72)";capsCtx.shadowBlur=8;
        const g=capsCtx.createLinearGradient(0,top-capH,0,top+3);
        g.addColorStop(0,"rgba(255,255,250,.98)");g.addColorStop(.42,"rgba(232,247,255,.96)");g.addColorStop(1,"rgba(115,177,220,.42)");
        capsCtx.fillStyle=g;capsCtx.beginPath();capsCtx.moveTo(x,top+1);
        for(let i=0;i<=segments;i++){const px=x+(right-x)*i/segments;const wave=Math.sin(i*1.77+seed)*1.15+Math.sin(i*.47+seed*2)*.8;capsCtx.lineTo(px,top-capH+wave);}
        capsCtx.lineTo(right,top+3);capsCtx.lineTo(x,top+3);capsCtx.closePath();capsCtx.fill();
        // Fine procedural crystalline grain clipped to the snow ridge.
        capsCtx.save();capsCtx.clip();capsCtx.shadowBlur=0;
        for(let i=0;i<Math.min(55,Math.floor((right-x)*.12));i++){
          const px=random(x,right),py=top-capH+random(-1,4);
          capsCtx.fillStyle=Math.random()>.5?"rgba(255,255,255,.72)":"rgba(91,159,205,.22)";
          capsCtx.fillRect(px,py,random(.35,1.2),random(.35,1.2));
        }
        capsCtx.restore();
        // Short, irregular icicles hang below the snowy lip.
        const icicles=Math.floor((right-x)/38);
        for(let i=0;i<icicles;i++){const px=x+(i+.5)*(right-x)/icicles+Math.sin(i*2.4+seed)*5;const len=2+Math.abs(Math.sin(i*8.3+seed))*8;
          const ig=capsCtx.createLinearGradient(px,top,px,top+len);ig.addColorStop(0,"rgba(230,249,255,.88)");ig.addColorStop(1,"rgba(119,190,232,0)");
          capsCtx.fillStyle=ig;capsCtx.beginPath();capsCtx.moveTo(px-1.5,top);capsCtx.lineTo(px+.4,top+len);capsCtx.lineTo(px+1.7,top);capsCtx.fill();}
        // Animated tiny glints on selected ridges.
        for(let i=0;i<3;i++){const sx=x+((time*.018+i*97+seed*31)%(right-x));const sy=top-capH+1+Math.sin(time*.003+i)*.7;capsCtx.globalAlpha=.35+.55*(.5+.5*Math.sin(time*.006+i*2));capsCtx.fillStyle="#fff";capsCtx.fillRect(sx,sy,2,2);}
        capsCtx.restore();
      }
      // Pointer-responsive snow puffs from hover/click interactions.
      for(let i=puffs.length-1;i>=0;i--){const p=puffs[i];p.x+=p.vx;p.y+=p.vy;p.vy+=.035;p.life--;capsCtx.globalAlpha=Math.max(0,p.life/p.max);capsCtx.fillStyle="#eaf8ff";capsCtx.shadowColor="#b9e8ff";capsCtx.shadowBlur=5;capsCtx.beginPath();capsCtx.arc(p.x,p.y,p.r,0,Math.PI*2);capsCtx.fill();if(p.life<=0)puffs.splice(i,1);}
      capsCtx.globalAlpha=1;capsCtx.shadowBlur=0;
      // Pointer-near sparkles.
      if(pointer.x>0){for(let i=0;i<7;i++){const a=time*.001+i*2.4, sx=pointer.x+Math.cos(a)*random(18,68),sy=pointer.y+Math.sin(a)*random(12,46);capsCtx.globalAlpha=.25+.65*(.5+.5*Math.sin(time*.008+i));capsCtx.fillStyle="#fff";capsCtx.fillRect(sx,sy,1.7,1.7);}}
      capsCtx.globalAlpha=1;
    };
    const animate=(time:number)=>{
      if(disposed)return;const dt=Math.min((time-last)/16.67||1,2);last=time;
      if(modeNow!=="off"){
        for(const f of flakes){f.phase+=.012*dt;f.x+=f.vx*dt+Math.sin(f.phase)*(.12+f.z*.45)*dt+pointer.nx*.045*f.z*dt;f.y+=f.vy*dt*(modeNow==="storm"?2.1:1);if(f.y>height/2+15){f.y=-height/2-10;f.x=random(-width/2,width/2);}if(f.x>width/2+12)f.x=-width/2-12;if(f.x< -width/2-12)f.x=width/2+12;}
        if(points){const arr=points.geometry.attributes.position.array as Float32Array;flakes.forEach((f,i)=>{arr[i*3]=f.x;arr[i*3+1]=f.y;arr[i*3+2]=(f.z-.5)*150;});points.geometry.attributes.position.needsUpdate=true;points.geometry.setDrawRange(0,flakes.length);material.opacity=modeNow==="storm"?.92:modeNow==="light"?.52:.78;}
        if(renderer&&scene&&camera)renderer.render(scene,camera);
      }
      paintCaps(time);raf=requestAnimationFrame(animate);
    };
    const initThree=async()=>{
      try{
        const THREE=await loadThree();if(disposed)return;
        renderer=new THREE.WebGLRenderer({canvas:threeCanvas,alpha:true,antialias:true,powerPreference:"low-power"});
        renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);renderer.setClearColor(0x000000,0);
        scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,-1000,1000);camera.position.z=260;
        const flakeArt=document.createElement("canvas");flakeArt.width=flakeArt.height=64;const flakeCtx=flakeArt.getContext("2d")!;flakeCtx.translate(32,32);flakeCtx.strokeStyle="#ffffff";flakeCtx.lineWidth=2.2;flakeCtx.lineCap="round";for(let arm=0;arm<6;arm++){flakeCtx.save();flakeCtx.rotate(arm*Math.PI/3);flakeCtx.beginPath();flakeCtx.moveTo(0,0);flakeCtx.lineTo(0,-27);flakeCtx.moveTo(0,-16);flakeCtx.lineTo(-7,-22);flakeCtx.moveTo(0,-16);flakeCtx.lineTo(7,-22);flakeCtx.stroke();flakeCtx.restore();}const flakeTexture=new THREE.CanvasTexture(flakeArt);
        const geometry=new THREE.BufferGeometry();const positions=new Float32Array(countFor("storm")*3);
        geometry.setAttribute("position",new THREE.BufferAttribute(positions,3));
        material=new THREE.PointsMaterial({color:0xf1f9ff,size:7, map:flakeTexture,transparent:true,opacity:.78,alphaTest:.08,depthWrite:false,sizeAttenuation:true});
        points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);
        seedFlakes();resize();if(!raf)raf=requestAnimationFrame(animate);
      }catch{ // CDN/WebGL fallback: HiDPI Canvas still renders the full three-depth snowfall.
        if(!disposed){seedFlakes();if(!raf)raf=requestAnimationFrame(animate);}
      }
    };
    const onMode=(event:Event)=>{const next=(event as CustomEvent<SnowMode>).detail;modeNow=next;seedFlakes();if(points)points.geometry.setDrawRange(0,flakes.length);threeCanvas.dataset.mode=next;capsCanvas.dataset.mode=next;};
    window.addEventListener("zd-winter-mode",onMode);
    const observer=new MutationObserver(()=>{for(const el of targets())el.classList.add("winter-frost");});
    const markTargets=()=>{targets().forEach(el=>el.classList.add("winter-frost"));};
    const resizeObserver=new ResizeObserver(()=>resize());
    resizeObserver.observe(document.documentElement);
    observer.observe(document.body,{childList:true,subtree:true});
    markTargets();window.addEventListener("resize",resize,{passive:true});window.addEventListener("scroll",markTargets,{passive:true});
    window.addEventListener("pointermove",onMove,{passive:true});window.addEventListener("pointerleave",onLeave,{passive:true});
    document.addEventListener("click",onClick,true);document.addEventListener("pointerover",onHover,true);
    resize();initThree();
    return()=>{disposed=true;cancelAnimationFrame(raf);observer.disconnect();resizeObserver.disconnect();window.removeEventListener("zd-winter-mode",onMode);window.removeEventListener("resize",resize);window.removeEventListener("scroll",markTargets);window.removeEventListener("pointermove",onMove);window.removeEventListener("pointerleave",onLeave);document.removeEventListener("click",onClick,true);document.removeEventListener("pointerover",onHover,true);if(points){scene?.remove(points);points.geometry.dispose();material?.map?.dispose();material?.dispose();}renderer?.dispose();document.querySelectorAll(".winter-frost").forEach(el=>el.classList.remove("winter-frost"));};
  },[]);

  useEffect(()=>{window.dispatchEvent(new CustomEvent<SnowMode>("zd-winter-mode",{detail:mode}));},[mode]);

  return <>
    <canvas ref={threeRef} className="zd-winter-three" aria-hidden="true" />
    <canvas ref={capsRef} className="zd-winter-caps" aria-hidden="true" />
    <div className="zd-winter-control" role="group" aria-label="التحكم بالثلج">
      <span className="zd-winter-control-label">❄ الثلج</span>
      {(Object.keys(MODE_LABELS) as SnowMode[]).map(m=><button key={m} type="button" className={mode===m?"active":""} aria-pressed={mode===m} onClick={()=>setMode(m)}>{MODE_LABELS[m]}</button>)}
    </div>
  </>;
}
