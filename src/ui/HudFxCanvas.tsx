import React, { useImperativeHandle, useRef } from 'react';
import type { BattleWorld } from '../game/ecs/world';
import type { ThreeRenderer25D } from '../game/renderer3d';

interface FlyingLootToken {
  kind: 'coin' | 'spirit';
  amount: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  elapsed: number;
  duration: number;
  spin: number;
}

export interface HudFxController {
  launchLoot: (kind: 'coin' | 'spirit', amount: number, startX: number, startY: number) => void;
  render: (
    dt: number,
    world: BattleWorld,
    renderer3d: ThreeRenderer25D | null,
    showFloatingNumbers: boolean
  ) => void;
  clear: () => void;
}

interface HudFxCanvasProps {
  coinPillRef: React.RefObject<HTMLSpanElement | null>;
  spiritPillRef: React.RefObject<HTMLSpanElement | null>;
  onArrive: (kind: 'coin' | 'spirit', amount: number) => void;
  controllerRef: React.RefObject<HudFxController | null>;
}

export const HudFxCanvas: React.FC<HudFxCanvasProps> = ({
  coinPillRef,
  spiritPillRef,
  onArrive,
  controllerRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tokensRef = useRef<FlyingLootToken[]>([]);
  const onArriveRef = useRef(onArrive);
  onArriveRef.current = onArrive;

  useImperativeHandle(
    controllerRef,
    () => ({
      launchLoot: (kind, amount, startX, startY) => {
        const tokens = tokensRef.current;
        if (tokens.length >= 120) {
          const evicted = tokens.shift()!;
          onArriveRef.current(evicted.kind, evicted.amount);
        }
        const side = Math.random() < 0.5 ? -1 : 1;
        const arcSpread = 55 + Math.random() * 85;
        tokens.push({
          kind,
          amount,
          startX,
          startY,
          ctrlX: startX + side * arcSpread,
          ctrlY: Math.max(40, startY - 90 - Math.random() * 70),
          elapsed: 0,
          duration: 0.42 + Math.random() * 0.1,
          spin: Math.random() * Math.PI * 2,
        });
      },

      clear: () => {
        const tokens = tokensRef.current;
        if (tokens.length > 0) {
          tokens.length = 0;
        }
        const canvas = canvasRef.current;
        if (canvas) {
          const ctx = canvas.getContext('2d');
          ctx?.clearRect(0, 0, canvas.width, canvas.height);
        }
      },

      render: (dt, world, renderer3d, showFloatingNumbers) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth || window.innerWidth;
        const h = canvas.clientHeight || window.innerHeight;
        const targetW = Math.floor(w * dpr);
        const targetH = Math.floor(h * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        // 1. World-space floating +N numbers projected to screen
        if (showFloatingNumbers && renderer3d && world.effects.length > 0) {
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (const fx of world.effects) {
            const pt = renderer3d.worldToScreen(fx.x, fx.y, fx.z);
            if (!pt) continue;
            const lifeFrac = Math.max(0, Math.min(1, fx.life / Math.max(0.01, fx.maxLife)));
            const ageFrac = 1 - lifeFrac;
            const popScale = ageFrac < 0.18 ? 0.6 + (ageFrac / 0.18) * 0.52 : 1.12 - Math.min(0.12, (ageFrac - 0.18) * 0.3);
            const alpha = lifeFrac < 0.35 ? lifeFrac / 0.35 : 1;

            ctx.save();
            ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
            ctx.translate(pt.x, pt.y);
            ctx.scale(popScale, popScale);
            ctx.font = "800 14px 'Trebuchet MS', 'Segoe UI', sans-serif";
            ctx.lineWidth = 3.5;
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#231a15';
            ctx.strokeText(fx.text, 0, 0);
            ctx.fillStyle = fx.color;
            ctx.fillText(fx.text, 0, 0);
            ctx.restore();
          }
        }

        // 2. Curved Bézier flying coins & souls
        const tokens = tokensRef.current;
        if (tokens.length > 0) {
          const coinRect = coinPillRef.current?.getBoundingClientRect();
          const spiritRect = spiritPillRef.current?.getBoundingClientRect();
          const coinTargetX = coinRect ? coinRect.left + coinRect.width * 0.35 : 185;
          const coinTargetY = coinRect ? coinRect.top + coinRect.height * 0.5 : 24;
          const spiritTargetX = spiritRect ? spiritRect.left + spiritRect.width * 0.35 : 255;
          const spiritTargetY = spiritRect ? spiritRect.top + spiritRect.height * 0.5 : 24;

          for (let i = tokens.length - 1; i >= 0; i--) {
            const tk = tokens[i];
            tk.elapsed += dt;
            tk.spin += dt * 16;
            const rawT = Math.min(1, tk.elapsed / tk.duration);
            if (rawT >= 1) {
              tokens.splice(i, 1);
              onArriveRef.current(tk.kind, tk.amount);
              continue;
            }

            // Ease-in-out quad for snappy acceleration into HUD pill
            const t = rawT < 0.5 ? 2 * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 2) * 0.5;
            const tx = tk.kind === 'coin' ? coinTargetX : spiritTargetX;
            const ty = tk.kind === 'coin' ? coinTargetY : spiritTargetY;
            const inv = 1 - t;
            const px = inv * inv * tk.startX + 2 * inv * t * tk.ctrlX + t * t * tx;
            const py = inv * inv * tk.startY + 2 * inv * t * tk.ctrlY + t * t * ty;

            // Subtle trailing glow
            const tPrev = Math.max(0, t - 0.08);
            const invP = 1 - tPrev;
            const prevX = invP * invP * tk.startX + 2 * invP * tPrev * tk.ctrlX + tPrev * tPrev * tx;
            const prevY = invP * invP * tk.startY + 2 * invP * tPrev * tk.ctrlY + tPrev * tPrev * ty;

            ctx.save();
            ctx.beginPath();
            ctx.moveTo(prevX, prevY);
            ctx.lineTo(px, py);
            ctx.strokeStyle = tk.kind === 'coin' ? 'rgba(250, 204, 21, 0.55)' : 'rgba(56, 189, 248, 0.6)';
            ctx.lineWidth = tk.kind === 'coin' ? 5 : 6;
            ctx.lineCap = 'round';
            ctx.stroke();

            ctx.translate(px, py);
            if (tk.kind === 'coin') {
              const flip = 0.35 + 0.65 * Math.abs(Math.cos(tk.spin));
              ctx.scale(flip, 1);
              ctx.beginPath();
              ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
              ctx.fillStyle = '#f4c158';
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = '#231a15';
              ctx.stroke();

              ctx.beginPath();
              ctx.arc(0, 0, 5.8, 0, Math.PI * 2);
              ctx.strokeStyle = '#faf6ee';
              ctx.lineWidth = 1.2;
              ctx.stroke();
            } else {
              const pulse = 0.9 + Math.sin(tk.spin) * 0.12;
              ctx.scale(pulse, pulse);
              ctx.beginPath();
              ctx.moveTo(0, -10);
              ctx.lineTo(8, 0);
              ctx.lineTo(0, 10);
              ctx.lineTo(-8, 0);
              ctx.closePath();
              ctx.fillStyle = '#38bdf8';
              ctx.fill();
              ctx.lineWidth = 2;
              ctx.strokeStyle = '#faf6ee';
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        ctx.restore();
      },
    }),
    [coinPillRef, spiritPillRef]
  );

  return <canvas ref={canvasRef} className="hud-fx-canvas" aria-hidden="true" />;
};
