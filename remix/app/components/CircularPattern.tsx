import { useEffect, useLayoutEffect, useRef } from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

interface CircularPatternProps {
  pattern: string;
  size?: number;
  currentStep?: number | null;
  className?: string;
}

export function CircularPattern({
  pattern,
  size = 120,
  currentStep = null,
  className = "",
}: CircularPatternProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const steps = pattern.split("").filter((c) => c === "0" || c === "1");
    if (steps.length === 0) return;

    const cx = size / 2;
    const cy = size / 2;
    const radius = size * 0.37;
    const angleStep = (2 * Math.PI) / steps.length;
    const startAngle = -0.5 * Math.PI;

    // Outer guide circle
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#52525b";
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    ctx.stroke();

    const activeDots: Array<[number, number]> = [];
    const positions: Array<[number, number]> = [];

    for (let i = 0; i < steps.length; i++) {
      const a = startAngle + angleStep * i;
      const x = Math.cos(a) * radius + cx;
      const y = Math.sin(a) * radius + cy;
      positions.push([x, y]);
      if (steps[i] === "1") {
        activeDots.push([x, y]);
      }
    }

    // Polygon connecting active pulses
    if (activeDots.length >= 2) {
      ctx.strokeStyle = "#cc2c11";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(activeDots[0][0], activeDots[0][1]);
      for (let i = 1; i < activeDots.length; i++) {
        ctx.lineTo(activeDots[i][0], activeDots[i][1]);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Step dots
    for (let i = 0; i < steps.length; i++) {
      const [x, y] = positions[i];
      const isOn = steps[i] === "1";
      const isCurrent = currentStep === i;

      ctx.beginPath();
      ctx.arc(
        x,
        y,
        isCurrent ? 5 : isOn ? 4 : 2.5,
        0,
        2 * Math.PI
      );
      ctx.fillStyle = isCurrent ? "#ffffff" : isOn ? "#ef4444" : "#52525b";
      ctx.fill();

      if (isCurrent) {
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }
  }, [pattern, size, currentStep]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={className}
      aria-label={`Padrão circular ${pattern}`}
    />
  );
}
