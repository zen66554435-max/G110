import { useEffect, useRef } from "react";

type Flake = {
  x: number;
  y: number;
  radius: number;
  speed: number;
  drift: number;
  phase: number;
  opacity: number;
};

export default function Snowfall() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let frame = 0;
    let lastTime = 0;
    let flakes: Flake[] = [];

    const createFlake = (initial = false): Flake => ({
      x: Math.random() * width,
      y: initial ? Math.random() * height : -8,
      radius: 0.7 + Math.random() * 2.2,
      speed: 0.35 + Math.random() * 1.15,
      drift: 0.12 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
      opacity: 0.28 + Math.random() * 0.62,
    });

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.min(260, Math.max(90, Math.round((width * height) / 5200)));
      flakes = Array.from({ length: count }, () => createFlake(true));
    };

    const render = (time: number) => {
      const delta = Math.min((time - (lastTime || time)) / 16.67, 2);
      lastTime = time;
      context.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        flake.phase += 0.012 * delta;
        flake.x += (Math.sin(flake.phase) * flake.drift + 0.16) * delta;
        flake.y += flake.speed * delta;

        if (flake.y > height + 10) {
          Object.assign(flake, createFlake());
        }
        if (flake.x > width + 8) flake.x = -8;

        context.beginPath();
        context.fillStyle = `rgba(226, 245, 255, ${flake.opacity})`;
        context.shadowColor = "rgba(154, 218, 255, 0.75)";
        context.shadowBlur = flake.radius > 1.8 ? 6 : 2;
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }

      context.shadowBlur = 0;
      frame = window.requestAnimationFrame(render);
    };

    const start = () => {
      if (document.hidden) return;
      if (reducedMotion) {
        resize();
        renderStatic();
        return;
      }
      if (!frame) frame = window.requestAnimationFrame(render);
    };

    const renderStatic = () => {
      context.clearRect(0, 0, width, height);
      for (const flake of flakes) {
        context.beginPath();
        context.fillStyle = `rgba(226, 245, 255, ${flake.opacity})`;
        context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
        context.fill();
      }
    };

    const stop = () => {
      if (frame) window.cancelAnimationFrame(frame);
      frame = 0;
    };

    resize();
    start();
    window.addEventListener("resize", resize, { passive: true });
    document.addEventListener("visibilitychange", start);

    return () => {
      stop();
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", start);
    };
  }, []);

  return <canvas ref={canvasRef} className="zero-day-snowfall" aria-hidden="true" />;
}
