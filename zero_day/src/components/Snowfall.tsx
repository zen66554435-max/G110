import { useEffect, useRef } from "react";

type Snowflake = {
  x: number; y: number; radius: number; fall: number; drift: number;
  phase: number; opacity: number; depth: number; rotation: number;
};

export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0, height = 0, raf = 0, previous = 0;
    let flakes: Snowflake[] = [];
    const makeFlake = (spread = false): Snowflake => {
      const depth = Math.random();
      return {
        x: Math.random() * width, y: spread ? Math.random() * height : -12,
        radius: 0.45 + depth * 2.3, fall: 0.35 + depth * 1.35,
        drift: 0.15 + depth * 0.7, phase: Math.random() * Math.PI * 2,
        opacity: 0.22 + depth * 0.7, depth, rotation: Math.random() * Math.PI,
      };
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(340, Math.max(100, Math.round(width * height / 3900)));
      flakes = Array.from({ length: count }, () => makeFlake(true));
      if (reducedMotion) paint();
    };

    const paint = () => {
      ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rotation);
        ctx.globalAlpha = f.opacity;
        ctx.shadowColor = "rgba(190,235,255,.95)";
        ctx.shadowBlur = f.depth > .72 ? 11 : f.depth > .4 ? 5 : 1;
        const r = f.radius;
        if (f.depth > .78 && r > 1.7) {
          ctx.strokeStyle = "rgba(239,251,255,.95)"; ctx.lineWidth = .65;
          ctx.beginPath();
          ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0);
          ctx.moveTo(0, -r * 1.6); ctx.lineTo(0, r * 1.6);
          ctx.moveTo(-r, -r); ctx.lineTo(r, r);
          ctx.moveTo(r, -r); ctx.lineTo(-r, r); ctx.stroke();
        } else {
          const g = ctx.createRadialGradient(-r * .35, -r * .4, .1, 0, 0, r * 1.4);
          g.addColorStop(0, "rgba(255,255,255,1)");
          g.addColorStop(.42, "rgba(225,246,255,.96)");
          g.addColorStop(1, "rgba(151,207,235,.55)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    };

    const draw = (time: number) => {
      const delta = Math.min((time - (previous || time)) / 16.67, 2);
      previous = time; ctx.clearRect(0, 0, width, height);
      for (const f of flakes) {
        f.phase += .009 + f.depth * .009;
        f.x += (Math.sin(f.phase) * f.drift + .1 + f.depth * .22) * delta;
        f.y += f.fall * delta;
        if (f.y > height + 14) Object.assign(f, makeFlake());
        if (f.x > width + 12) f.x = -12;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.rotation + f.phase * .12);
        ctx.globalAlpha = f.opacity;
        ctx.shadowColor = "rgba(190,235,255,.95)";
        ctx.shadowBlur = f.depth > .75 ? 12 : f.depth > .42 ? 6 : 2;
        if (f.depth > .82 && f.radius > 1.7) {
          ctx.strokeStyle = "rgba(246,253,255,.98)"; ctx.lineWidth = .7;
          ctx.beginPath(); ctx.moveTo(-f.radius*1.6,0); ctx.lineTo(f.radius*1.6,0);
          ctx.moveTo(0,-f.radius*1.6); ctx.lineTo(0,f.radius*1.6);
          ctx.moveTo(-f.radius,-f.radius); ctx.lineTo(f.radius,f.radius);
          ctx.moveTo(f.radius,-f.radius); ctx.lineTo(-f.radius,f.radius); ctx.stroke();
        } else {
          const grad = ctx.createRadialGradient(-f.radius*.35,-f.radius*.4,.1,0,0,f.radius*1.5);
          grad.addColorStop(0,"#fff"); grad.addColorStop(.5,"#e4f7ff"); grad.addColorStop(1,"rgba(151,207,235,.55)");
          ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(0,0,f.radius,0,Math.PI*2); ctx.fill();
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      raf = window.requestAnimationFrame(draw);
    };

    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
    const start = () => {
      if (document.hidden || reducedMotion || raf) return;
      previous = 0; raf = requestAnimationFrame(draw);
    };
    const onVisibility = () => document.hidden ? stop() : start();
    resize(); start();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop(); window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="zero-day-snowfall" aria-hidden="true" />;
}
