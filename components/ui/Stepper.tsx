import { cn } from "@/lib/utils";

interface StepperProps {
  steps: string[];
  current: number; // indice 0-based dello step corrente
}

/** Indicatore di avanzamento a step, compatto per mobile. */
export function Stepper({ steps, current }: StepperProps) {
  return (
    <div>
      <div className="flex items-center gap-1.5">
        {steps.map((step, index) => (
          <div
            key={step}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index < current && "bg-brand-600",
              index === current && "bg-brand-500",
              index > current && "bg-gray-200"
            )}
          />
        ))}
      </div>
      <p className="mt-2 text-sm font-medium text-gray-700">
        Passo {current + 1} di {steps.length}:{" "}
        <span className="text-gray-900">{steps[current]}</span>
      </p>
    </div>
  );
}
