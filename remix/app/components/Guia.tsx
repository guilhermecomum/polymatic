import {
  useEffect,
  useLayoutEffect,
  useRef,
  useCallback,
  useMemo,
} from "react";

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import { createPattern } from "~/framework/patterns";
import {
  connectDots,
  coords,
  drawDotBeat,
  drawDotOff,
  drawDotOn,
  drawOuterCircle,
  theme,
  width,
  height,
} from "~/framework/ui";

type Props = {
  id: number;
  pattern: string;
  currentStep: number;
  onEdit: any;
  mute: boolean;
  only: boolean;
};

// Define proper type for pattern position
interface PatternPosition {
  x: number;
  y: number;
  dot: Path2D;
}

export default function Guia({
  id,
  pattern,
  currentStep,
  onEdit,
  mute,
  only,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Create memoized pattern to avoid recalculations
  const necklace = useMemo(() => createPattern(pattern), [pattern]);

  // Initialize pattern positions with proper typing
  const patternPos = useRef<PatternPosition[]>([]);

  // Move draw function outside render cycle with useCallback
  const draw = useCallback(
    (context: CanvasRenderingContext2D) => {
      context.clearRect(0, 0, width, height);
      drawOuterCircle(context);
      const patternDots: Array<[number, number]> = [];

      const startAngle = -0.5 * Math.PI;
      const angle = (2 * Math.PI) / necklace.length;
      const radius = theme["outer-circle-radius"];

      // Clear existing pattern positions
      patternPos.current = [];

      for (let i = 0; i < necklace.length; i++) {
        const a = startAngle + angle * i;
        const [x, y] = coords(a, radius);
        let dot: Path2D;

        if (necklace[i] === 1) {
          dot = drawDotOn(context, x, y);
          patternDots.push([x, y]);
        } else {
          dot = drawDotOff(context, x, y);
        }

        patternPos.current[i] = { x, y, dot };
      }

      if (patternDots.length >= 1) {
        connectDots(context, patternDots);
      }

      const beatPos = patternPos.current[currentStep] ?? patternPos.current[0];
      if (beatPos) {
        drawDotBeat(context, beatPos.x, beatPos.y);
      }
    },
    [necklace, currentStep],
  );

  // Paint synchronously before browser repaint so beat dot stays aligned with Tone.Draw
  useIsomorphicLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext("2d");
    if (!context) return;

    draw(context);
  }, [draw]);

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    event.stopPropagation();

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Ensure we have pattern positions
    if (patternPos.current.length === 0) return;

    // Check each dot to see if it was clicked
    for (let index = 0; index < patternPos.current.length; index++) {
      const circ = patternPos.current[index];

      // Use isPointInPath as in original code
      if (
        ctx.isPointInPath(
          circ.dot,
          event.nativeEvent.offsetX,
          event.nativeEvent.offsetY,
        )
      ) {
        // Convert pattern string to array for manipulation
        const patternArray = pattern.split("");
        patternArray[index] = patternArray[index] === "1" ? "0" : "1";
        const newPattern = patternArray.join("");

        // Submit form with the updated pattern

        onEdit(id, newPattern, mute, only);
        // Exit after processing the first clicked dot
        break;
      }
    }
  };

  return (
    <div className="space-y-2">
      <canvas
        key={id}
        ref={canvasRef}
        width={width}
        height={height}
        onClick={handleClick}
      />
    </div>
  );
}
