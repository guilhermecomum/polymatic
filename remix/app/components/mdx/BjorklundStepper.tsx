import { useMemo, useState } from "react";
import { getBjorklundSteps, MAX_STEPS } from "~/framework/patterns";
import { RhythmPlayer } from "./RhythmPlayer";

export interface BjorklundStepperProps {
  pulses?: number;
  steps?: number;
  bpm?: number;
  sample?: string;
}

export function BjorklundStepper({
  pulses: initialPulses = 5,
  steps: initialSteps = 13,
  bpm = 120,
  sample = "claves",
}: BjorklundStepperProps) {
  const [steps, setSteps] = useState(
    Math.max(2, Math.min(MAX_STEPS, Math.round(initialSteps)))
  );
  const [pulses, setPulses] = useState(
    Math.max(1, Math.min(steps, Math.round(initialPulses)))
  );

  const history = useMemo(
    () => getBjorklundSteps(pulses, steps),
    [pulses, steps]
  );
  const [visibleStep, setVisibleStep] = useState(history.length - 1);
  const clampedStep = Math.min(visibleStep, Math.max(0, history.length - 1));

  const finalPattern = useMemo(
    () => (history[history.length - 1] ?? []).join(""),
    [history]
  );

  const handleStepsChange = (nextSteps: number) => {
    const safeSteps = Math.max(2, Math.min(32, nextSteps));
    setSteps(safeSteps);
    if (pulses > safeSteps) setPulses(safeSteps);
    setVisibleStep(99);
  };

  const handlePulsesChange = (nextPulses: number) => {
    const safePulses = Math.max(1, Math.min(steps, nextPulses));
    setPulses(safePulses);
    setVisibleStep(99);
  };

  return (
    <div className="my-6 rounded-xl border border-zinc-800 bg-zinc-950 p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-4">
        <div>
          <h4 className="text-sm font-semibold text-white">
            Simulador do Algoritmo de Bjorklund — E({pulses}, {steps})
          </h4>
          <p className="text-xs text-zinc-400">
            Ajuste pulsos (k) e passos (n) ou avance iteração por iteração.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs">
          <label className="flex items-center gap-2 text-zinc-300">
            <span>k (pulsos):</span>
            <input
              type="number"
              min={1}
              max={steps}
              value={pulses}
              onChange={(e) => handlePulsesChange(Number(e.target.value))}
              className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
          <label className="flex items-center gap-2 text-zinc-300">
            <span>n (passos):</span>
            <input
              type="number"
              min={2}
              max={32}
              value={steps}
              onChange={(e) => handleStepsChange(Number(e.target.value))}
              className="w-16 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 font-mono text-white"
            />
          </label>
        </div>
      </div>

      <div className="mt-4 grid gap-6 md:grid-cols-[1fr_220px]">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              disabled={clampedStep <= 0}
              onClick={() => setVisibleStep(Math.max(0, clampedStep - 1))}
              className="rounded border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:border-zinc-500 disabled:opacity-40"
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={clampedStep >= history.length - 1}
              onClick={() =>
                setVisibleStep(Math.min(history.length - 1, clampedStep + 1))
              }
              className="rounded border border-zinc-700 px-2.5 py-1 text-xs text-zinc-200 hover:border-zinc-500 disabled:opacity-40"
            >
              Próximo passo →
            </button>
            <span className="ml-auto font-mono text-xs text-zinc-500">
              Passo {clampedStep + 1} / {history.length}
            </span>
          </div>

          <div className="space-y-2">
            {history.slice(0, clampedStep + 1).map((groups, idx) => {
              const firstLen = groups[0]?.length ?? 0;
              return (
                <div
                  key={idx}
                  className={`flex flex-wrap items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-xs ${
                    idx === clampedStep
                      ? "border-[#cc2c11]/70 bg-zinc-900"
                      : "border-zinc-800/80 bg-zinc-900/40"
                  }`}
                >
                  <span className="mr-1 text-[10px] text-zinc-500">
                    #{idx}
                  </span>
                  {groups.map((g, gi) => (
                    <span
                      key={gi}
                      className={`rounded px-1.5 py-0.5 ${
                        g.length === firstLen
                          ? "bg-red-950/80 text-red-200"
                          : "bg-zinc-800 text-zinc-300"
                      }`}
                    >
                      [{g}]
                    </span>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        <RhythmPlayer
          pattern={finalPattern}
          bpm={bpm}
          sample={sample}
          label={`Resultado E(${pulses}, ${steps})`}
          size={150}
          allowRotate={false}
        />
      </div>
    </div>
  );
}
