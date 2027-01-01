import { useEffect, useRef } from "react";
import "../styles/snow-effect.css";

declare global { interface Window { THREE?: any } }

const THREE_CDN = "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
const random = (min:number,max:number) => min + Math.random() * (max-min);

function loadThree(): Promise<any> {
  if (window.THREE) return Promise.resolve(window.THREE);
  return new Promise((resolve,reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-zero-day-three="true"]');
    if (existing) {
      existing.addEventListener("load",()=>window.THREE ? resolve(window.THREE) : reject(new Error("Three.js unavailable")),{once:true});
      existing.addEventListener("error",()=>reject(new Error("Three.js CDN unavailable")),{once:true});
      return;
    }
    const script=document.createElement("script");
    script.src=THREE_CDN; script.async=true; script.dataset.zeroDayThree="true";
    script.onload=()=>window.THREE ? resolve(window.THREE) : reject(new Error("Three.js global unavailable"));
    script.onerror=()=>reject(new Error("Three.js CDN unavailable"));
    document.head.appendChild(script);
  });
}

type Flake = { x:number; y:number; z:number; speed:number; size:number; phase:number; drift:number };

export default function SnowEffect() {
  const canvasRef=useRef<HTMLCanvasElement>(null);

  useEffect(()=>{
    const canvas=canvasRef.current;
    if(!canvas)return;
    let disposed=false,raf=0,renderer:any,scene:any,camera:any,points:any,material:any;
    let width=innerWidth,height=innerHeight,dpr=Math.min(devicePixelRatio||1,1.75),last=0;
    const flakes:Flake[]=[];
    const count=310;
    const seed=()=>{flakes.length=0;for(let i=0;i<count;i++){const layer=Math.random();flakes.push({x:random(-width/2,width/2),y:random(-height/2,height/2),z:random(-170,170),speed:random(.24,.62)*(layer<.22?.55:layer>.82?1.28:1),size:random(2.2,5.2)*(layer<.22?.7:layer>.82?1.22:1),phase:random(0,Math.PI*2),drift:random(.035,.12)});}};
    const resize=()=>{width=innerWidth;height=innerHeight;dpr=Math.min(devicePixelRatio||1,1.75);if(renderer){renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);}if(camera){camera.left=-width/2;camera.right=width/2;camera.top=height/2;camera.bottom=-height/2;camera.updateProjectionMatrix();}seed();};
    const makeTexture=(THREE:any)=>{
      const art=document.createElement("canvas");art.width=art.height=96;
      const ctx=art.getContext("2d")!;
      const glow=ctx.createRadialGradient(48,48,1,48,48,46);
      glow.addColorStop(0,"rgba(255,255,255,.98)");glow.addColorStop(.12,"rgba(247,253,255,.95)");glow.addColorStop(.38,"rgba(224,244,255,.48)");glow.addColorStop(.72,"rgba(202,235,255,.13)");glow.addColorStop(1,"rgba(202,235,255,0)");
      ctx.fillStyle=glow;ctx.fillRect(0,0,96,96);
      ctx.save();ctx.translate(48,48);ctx.strokeStyle="rgba(255,255,255,.92)";ctx.lineWidth=2.3;ctx.lineCap="round";
      for(let arm=0;arm<6;arm++){ctx.save();ctx.rotate(arm*Math.PI/3);ctx.beginPath();ctx.moveTo(0,-5);ctx.lineTo(0,-32);ctx.moveTo(0,-19);ctx.lineTo(-8,-26);ctx.moveTo(0,-19);ctx.lineTo(8,-26);ctx.stroke();ctx.restore();}
      ctx.restore();
      const texture=new THREE.CanvasTexture(art);texture.colorSpace=THREE.SRGBColorSpace;return texture;
    };
    const drawFallback=()=>{
      const ctx=canvas.getContext("2d");if(!ctx)return;
      canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);canvas.style.width=width+"px";canvas.style.height=height+"px";ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
      for(const f of flakes){const x=width/2+f.x,y=height/2-f.y;const g=ctx.createRadialGradient(x,y,0,x,y,f.size*3);g.addColorStop(0,"rgba(255,255,255,.9)");g.addColorStop(.3,"rgba(224,245,255,.5)");g.addColorStop(1,"rgba(224,245,255,0)");ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,f.size*3,0,Math.PI*2);ctx.fill();ctx.save();ctx.translate(x,y);ctx.rotate(f.phase);ctx.strokeStyle="rgba(255,255,255,.7)";ctx.lineWidth=.7;for(let a=0;a<6;a++){ctx.rotate(Math.PI/3);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-f.size*1.7);ctx.stroke();}ctx.restore();}
    };
    const animate=(time:number)=>{
      if(disposed)return;const dt=Math.min((time-last)/16.67||1,2);last=time;
      for(const f of flakes){f.phase+=.006*dt;f.x+=Math.sin(f.phase)*f.drift*dt;f.y-=f.speed*dt;if(f.y < -height/2-24){f.y=height/2+24;f.x=random(-width/2,width/2);}}
      if(points){const a=points.geometry.attributes.position.array as Float32Array;for(let i=0;i<flakes.length;i++){a[i*3]=flakes[i].x;a[i*3+1]=flakes[i].y;a[i*3+2]=flakes[i].z;}points.geometry.attributes.position.needsUpdate=true;renderer.render(scene,camera);}
      else drawFallback();
      raf=requestAnimationFrame(animate);
    };
    const init=async()=>{
      try{
        const THREE=await loadThree();if(disposed)return;
        renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
        renderer.setClearColor(0x000000,0);renderer.setPixelRatio(dpr);renderer.setSize(width,height,false);
        scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-width/2,width/2,height/2,-height/2,-500,500);camera.position.z=300;
        const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.BufferAttribute(new Float32Array(count*3),3));
        material=new THREE.PointsMaterial({map:makeTexture(THREE),color:0xffffff,size:7,transparent:true,opacity:.82,depthWrite:false,alphaTest:.015,sizeAttenuation:true});
        points=new THREE.Points(geometry,material);points.frustumCulled=false;scene.add(points);seed();resize();raf=requestAnimationFrame(animate);
      }catch{if(!disposed){seed();raf=requestAnimationFrame(animate);}}
    };
    resize();window.addEventListener("resize",resize,{passive:true});init();
    return()=>{disposed=true;cancelAnimationFrame(raf);window.removeEventListener("resize",resize);if(points){scene?.remove(points);points.geometry.dispose();}material?.map?.dispose();material?.dispose();renderer?.dispose();};
  },[]);

  useEffect(()=>{
    const selector=".snow-cap,.panel,.auth-card,.topbar,.welcome,.composer,.post,.sidebar,.admin-section,.chat-header,.chat-sidebar,.chat-window,.profile-card,.feature-grid,.notification-drawer,.account-menu,.primary-btn,.ghost-btn";
    const canvases=new Map<HTMLElement,HTMLCanvasElement>();
    const contexts=new Map<HTMLCanvasElement,CanvasRenderingContext2D>();
    const positions=new Map<HTMLElement,string>();
    const observers=new Map<HTMLElement,ResizeObserver>();
    const draw=(el:HTMLElement,c:HTMLCanvasElement)=>{
      const rect=el.getBoundingClientRect(),w=Math.max(1,rect.width),h=Math.min(25,Math.max(10,rect.height*.22)),ratio=Math.min(devicePixelRatio||1,2);
      c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);c.style.width=w+"px";c.style.height=h+"px";
      const ctx=contexts.get(c);if(!ctx)return;ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
      const cap=Math.min(7,Math.max(2.4,rect.height*.12)),segments=Math.max(12,Math.floor(w/5)),seed=(el.className.toString().length+Math.round(w))*.37;
      ctx.save();ctx.shadowColor="rgba(166,220,255,.55)";ctx.shadowBlur=4;
      const grad=ctx.createLinearGradient(0,0,0,cap+5);grad.addColorStop(0,"rgba(255,255,252,.98)");grad.addColorStop(.48,"rgba(239,249,255,.96)");grad.addColorStop(1,"rgba(155,205,238,.66)");
      ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(0,1);
      for(let i=0;i<=segments;i++){const x=w*i/segments,y=1+Math.sin(i*1.61+seed)*1.15+Math.sin(i*.39+seed*2)*.65;ctx.lineTo(x,y);}
      ctx.lineTo(w,cap+3);ctx.lineTo(0,cap+3);ctx.closePath();ctx.fill();ctx.restore();
      ctx.save();ctx.beginPath();ctx.rect(0,0,w,cap+4);ctx.clip();
      // Stable fine-grain crystal texture: generated once per redraw, never flickers frame-to-frame.
      let state=(Math.floor(w*13+seed*1000)>>>0)||1;const rnd=()=>{state=(state*1664525+1013904223)>>>0;return state/4294967296;};
      for(let i=0;i<Math.min(150,Math.floor(w*.24));i++){const x=rnd()*w,y=rnd()*(cap+3);ctx.fillStyle=rnd()>.55?"rgba(255,255,255,.82)":"rgba(99,167,211,.25)";ctx.fillRect(x,y,.45+rnd()*.85,.45+rnd()*.65);}
      ctx.restore();
      const icicleCount=Math.floor(w/62);
      for(let i=0;i<icicleCount;i++){const x=(i+.5)*w/icicleCount+Math.sin(i*2.1+seed)*3,len=Math.min(h- cap,2+Math.abs(Math.sin(i*7.7+seed))*Math.min(8,h*.5));const ice=ctx.createLinearGradient(x,cap,x,cap+len);ice.addColorStop(0,"rgba(244,252,255,.9)");ice.addColorStop(1,"rgba(134,201,239,.08)");ctx.fillStyle=ice;ctx.beginPath();ctx.moveTo(x-1.2,cap);ctx.lineTo(x+.2,cap+len);ctx.lineTo(x+1.3,cap);ctx.fill();}
    };
    const attach=(el:HTMLElement)=>{
      if(canvases.has(el))return;
      const c=document.createElement("canvas");c.className="zd-winter-cap-child";c.setAttribute("aria-hidden","true");
      const computed=getComputedStyle(el);if(computed.position==="static"){positions.set(el,el.style.position);el.style.position="relative";}
      el.classList.add("winter-frost");el.appendChild(c);const ctx=c.getContext("2d",{alpha:true});if(!ctx){c.remove();return;}
      canvases.set(el,c);contexts.set(c,ctx);draw(el,c);
      const ro=new ResizeObserver(()=>draw(el,c));ro.observe(el);observers.set(el,ro);
    };
    const sync=()=>{document.querySelectorAll<HTMLElement>(selector).forEach(attach);for(const [el,c] of canvases){if(!el.isConnected){observers.get(el)?.disconnect();observers.delete(el);contexts.delete(c);canvases.delete(el);positions.delete(el);}}};
    sync();const mo=new MutationObserver(sync);mo.observe(document.body,{childList:true,subtree:true});
    return()=>{mo.disconnect();for(const [el,c] of canvases){observers.get(el)?.disconnect();c.remove();if(positions.has(el))el.style.position=positions.get(el)!;el.classList.remove("winter-frost");}observers.clear();contexts.clear();canvases.clear();positions.clear();};
  },[]);

  return <canvas ref={canvasRef} className="zd-winter-three" aria-hidden="true" />;
}
