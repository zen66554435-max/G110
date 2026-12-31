import { useEffect, useRef } from "react";

type Snowflake = {
  x: number;
  y: number;
  radius: number;
  fall: number;
  drift: number;
  phase: number;
  opacity: number;
};

export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let raf = 0;
    let previous = 0;
    let flakes: Snowflake[] = [];

    const makeFlake = (spread = false): Snowflake => ({
      x: Math.random() * width,
      y: spread ? Math.random() * height : -8,
      radius: 0.65 + Math.random() * 2.1,
      fall: 0.45 + Math.random() * 1.25,
      drift: 0.12 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.3 + Math.random() * 0.62,
    });

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const amount = Math.min(260, Math.max(85, Math.round((width * height) / 5200)));
      flakes = Array.from({ length: amount }, () => makeFlake(true));
      if (reducedMotion) paintStatic();
    };

    const paintStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        ctx.beginPath();
        ctx.fillStyle = `rgba(226,245,255,${flake.opacity})`;
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const draw = (time: number) => {
      const delta = Math.min((time - (previous || time)) / 16.67, 2);
      previous = time;
      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        flake.phase += 0.012 * delta;
        flake.x += (Math.sin(flake.phase) * flake.drift + 0.12) * delta;
        flake.y += flake.fall * delta;
        if (flake.y > height + 10) Object.assign(flake, makeFlake());
        if (flake.x > width + 8) flake.x = -8;

        ctx.beginPath();
        ctx.fillStyle = `rgba(226,245,255,${flake.opacity})`;
        ctx.shadowColor = "rgba(154,218,255,.7)";
        ctx.shadowBlur = flake.radius > 1.7 ? 5 : 1.5;
        ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
      raf = window.requestAnimationFrame(draw);
    };

    const stop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };

    const start = () => {
      if (document.hidden || reducedMotion || raf) return;
      previous = 0;
      raf = window.requestAnimationFrame(draw);
    };

    resize();
    start();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) stop();
      else start();
    });

    return () => {
      stop();
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="zero-day-snowfall" aria-hidden="true" />;
}
