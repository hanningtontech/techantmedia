import type { ProcessStep } from "@/lib/portfolio/portfolioTypes";

type Props = {
  steps: ProcessStep[];
};

export function ProcessStepsSection({ steps }: Props) {
  if (!steps.length) return null;

  return (
    <section className="border-t border-white/10 bg-[#0b0b0d]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">How It Works</p>
        <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Our process</h2>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step) => (
            <div
              key={`${step.step}-${step.title}`}
              className="border-t border-white/15 pt-4"
            >
              <span className="font-mono text-xs text-zinc-500">{step.step}</span>
              <h3 className="mt-2 text-base font-semibold text-white">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{step.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
