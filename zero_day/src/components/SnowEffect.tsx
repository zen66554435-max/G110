import { useEffect, useRef } from "react";
import "../styles/snow-effect.css";

type Flake = {
  x: number; y: number; z: number; radius: number; speed: number;
  drift: number; phase: number; opacity: number; wobble: number;
};

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}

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
    let last = 0;
    let flakes: Flake[] = [];
    let running = true;
    const pointer = { x: -1000, y: -1000 };

    const makeFlake = (startAnywhere = false): Flake => {
      const z = random(0.25, 1);
      return {
        x: random(0, width),
        y: startAnywhere ? random(0, height) : random(-height * 0.2, -8),
        z,
        radius: random(0.65, 2.25) * z + 0.25,
        speed: random(18, 55) * z + 8,
        drift: random(-13, 13) * z,
        phase: random(0, Math.PI * 2),
        opacity: random(0.35, 0.9) * z + 0.12,
        wobble: random(0.5, 1.7)
      };
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = width + "px";
      canvas.style.height = height + "px";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(190, Math.max(55, Math.round(width * height / 7600)));
      flakes = Array.from({ length: count }, () => makeFlake(true));
    };

    const drawFlake = (flake: Flake, time: number) => {
      const shimmer = 0.82 + Math.sin(time * 0.0015 + flake.phase) * 0.18;
      ctx.save();
      ctx.globalAlpha = flake.opacity * shimmer;
      ctx.fillStyle = "#f4fbff";
      ctx.shadowColor = "#bceaff";
      ctx.shadowBlur = flake.radius * 4;
      ctx.beginPath();
      ctx.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
      ctx.fill();

      if (flake.z > 0.72 && flake.radius > 1.45) {
        ctx.globalAlpha *= 0.62;
        ctx.strokeStyle = "#e8f8ff";
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(flake.x - flake.radius * 2.4, flake.y);
        ctx.lineTo(flake.x + flake.radius * 2.4, flake.y);
        ctx.moveTo(flake.x, flake.y - flake.radius * 2.4);
        ctx.lineTo(flake.x, flake.y + flake.radius * 2.4);
        ctx.stroke();
      }
      ctx.restore();
    };

    const tick = (time: number) => {
      if (!running) return;
      if (!last) last = time;
      const dt = Math.min((time - last) / 1000, 0.04);
      last = time;
      ctx.clearRect(0, 0, width, height);

      for (const flake of flakes) {
        flake.phase += dt * flake.wobble;
        flake.x += (flake.drift + Math.sin(flake.phase) * 8) * dt;
        flake.y += flake.speed * dt;

        const dx = flake.x - pointer.x;
        const dy = flake.y - pointer.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 85 && distance > 0) {
          const force = (1 - distance / 85) * 26 * dt;
          flake.x += (dx / distance) * force;
          flake.y += (dy / distance) * force;
        }

        if (flake.y > height + 12 || flake.x < -20 || flake.x > width + 20) {
          Object.assign(flake, makeFlake(false));
          if (flake.x > width + 20) flake.x = random(0, width);
        }
        drawFlake(flake, time);
      }
      frame = window.requestAnimationFrame(tick);
    };

    const frostTargets = "button,[role='button'],.panel,.post,.auth-card,.welcome,.composer,.sidebar,.chat-window,.chat-sidebar,.notification-drawer,.profile-card,.feature-grid";
    const addFrost = (root: ParentNode) => {
      root.querySelectorAll<HTMLElement>(frostTargets).forEach((element) => {
        if (element.classList.contains("snow-dusted")) return;
        const before = window.getComputedStyle(element, "::before").content;
        const after = window.getComputedStyle(element, "::after").content;
        if ((before === "none" || before === "normal") && (after === "none" || after === "normal")) {
          element.classList.add("snow-dusted");
        }
      });
    };
    addFrost(document);
    const frostObserver = new MutationObserver((records) => {
      records.forEach((record) => record.addedNodes.forEach((node) => {
        if (node instanceof HTMLElement) {
          if (node.matches(frostTargets)) addFrost(node.parentNode ?? document);
          else addFrost(node);
        }
      }));
    });
    frostObserver.observe(document.body, { childList: true, subtree: true });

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
        last = 0;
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
      frostObserver.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="zd-winter-snow" aria-hidden="true" />;
}
