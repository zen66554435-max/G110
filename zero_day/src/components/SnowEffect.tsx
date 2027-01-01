import { useEffect, useRef } from "react";
import "../styles/snow-effect.css";

type Flake = {
  x: number;
  y: number;
  depth: number;
  size: number;
  speed: number;
  drift: number;
  rotation: number;
  spin: number;
  phase: number;
  opacity: number;
};

const random = (min: number, max: number) => min + Math.random() * (max - min);

export default function SnowEffect() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !ctx) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frame = 0;
    let previousTime = 0;
    let running = true;
    let flakes: Flake[] = [];
    const pointer = { x: -1000, y: -1000 };
    const wind = { value: 0, target: 0 };

    const makeFlake = (initial = false): Flake => {
      const depth = Math.pow(Math.random(), 0.72);
      return {
        x: random(0, width),
        y: initial ? random(0, height) : random(-height * 0.18, -12),
        depth,
        size: 0.7 + depth * 3.2,
        speed: 18 + depth * 82,
        drift: random(-15, 15) * (0.25 + depth),
        rotation: random(0, Math.PI * 2),
        spin: random(-1.4, 1.4) * (0.2 + depth),
        phase: random(0, Math.PI * 2),
        opacity: 0.22 + depth * 0.72
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(240, Math.max(90, Math.round(width * height / 5600)));
      flakes = Array.from({ length: count }, () => makeFlake(true));
    };

    const drawCrystal = (flake: Flake, time: number) => {
      const shimmer = 0.78 + Math.sin(time * 0.0018 + flake.phase) * 0.22;
      const perspective = 0.72 + flake.depth * 0.55;
      const radius = flake.size * perspective;
      ctx.save();
      ctx.translate(flake.x, flake.y);
      ctx.rotate(flake.rotation);
      ctx.globalAlpha = flake.opacity * shimmer;
      ctx.shadowColor = "#c8efff";
      ctx.shadowBlur = 2 + flake.depth * 13;
      ctx.fillStyle = "#f4fbff";
      ctx.strokeStyle = "rgba(245,252,255,.94)";
      ctx.lineWidth = Math.max(0.45, radius * 0.22);
      ctx.lineCap = "round";

      if (flake.depth > 0.42) {
        // Six-armed crystalline flakes create a stronger 3D foreground layer.
        for (let arm = 0; arm < 6; arm++) {
          const angle = (Math.PI * 2 * arm) / 6;
          ctx.save();
          ctx.rotate(angle);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(0, -radius * 2.8);
          ctx.moveTo(0, -radius * 1.55);
          ctx.lineTo(-radius * 0.62, -radius * 2.08);
          ctx.moveTo(0, -radius * 1.55);
          ctx.lineTo(radius * 0.62, -radius * 2.08);
          ctx.stroke();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(0.6, radius * 0.42), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, radius * 0.8, radius * 1.35, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const tick = (time: number) => {
      if (!running) return;
      if (!previousTime) previousTime = time;
      const dt = Math.min((time - previousTime) / 1000, 0.04);
      previousTime = time;
      wind.value += (wind.target - wind.value) * Math.min(1, dt * 0.22);
      if (Math.random() < 0.004) wind.target = random(-22, 22);
      ctx.clearRect(0, 0, width, height);

      // Draw distant flakes first, then the large close flakes for natural depth.
      flakes.sort((a, b) => a.depth - b.depth);
      for (const flake of flakes) {
        flake.phase += dt * (0.5 + flake.depth);
        flake.rotation += flake.spin * dt;
        flake.x += (flake.drift + wind.value + Math.sin(flake.phase) * (5 + flake.depth * 13)) * dt;
        flake.y += flake.speed * dt;

        const dx = flake.x - pointer.x;
        const dy = flake.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 110 && distance > 0) {
          const push = (1 - distance / 110) * (14 + flake.depth * 38) * dt;
          flake.x += (dx / distance) * push;
          flake.y += (dy / distance) * push;
        }

        if (flake.y > height + 24 || flake.x < -35 || flake.x > width + 35) {
          Object.assign(flake, makeFlake(false));
        }

        ctx.save();
        // Atmospheric blur makes far flakes recede while near crystals stay sharp.
        ctx.filter = flake.depth < 0.28 ? "blur(1.5px)" : flake.depth < 0.48 ? "blur(.55px)" : "none";
        drawCrystal(flake, time);
        ctx.restore();
      }
      frame = window.requestAnimationFrame(tick);
    };

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
    };
    const onPointerLeave = () => {
      pointer.x = -1000;
      pointer.y = -1000;
    };
    const onVisibility = () => {
      if (document.hidden) {
        window.cancelAnimationFrame(frame);
        previousTime = 0;
      } else if (running && !reducedMotion.matches) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerleave", onPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    if (!reducedMotion.matches) frame = window.requestAnimationFrame(tick);

    return () => {
      running = false;
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="zd-winter-snow" aria-hidden="true" />;
}
