import { Link } from "wouter";
import { ArrowRight } from "lucide-react";
import type { RateCardGroup } from "@/lib/portfolio/portfolioTypes";
import { RATE_CARDS_PAGE_HREF, rateCardGroupHref } from "@/lib/tech-media/routes";
import { cn } from "@/lib/utils";

type Props = {
  groups: RateCardGroup[];
};

export function RateCardPromo({ groups }: Props) {
  const sorted = [...groups].sort((a, b) => a.order - b.order);
  if (!sorted.length) return null;

  return (
    <section className="border-t border-white/10 bg-[#0b0b0d]">
      <div className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="rounded-2xl border border-white/10 bg-[#10131A] shadow-[inset_0_1px_0_rgba(255,255,255,0.05)] px-4 py-7 shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:px-8 sm:py-10 lg:px-12">
          <div className="flex flex-col gap-4 border-b border-white/10 pb-6 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4A853]">Packages & Pricing</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-3xl">Find your package</h2>
            </div>
            <Link
              href={RATE_CARDS_PAGE_HREF}
              className="inline-flex min-h-[42px] items-center gap-2 self-start rounded-md bg-[#F5F3EE] px-4 py-2 text-sm font-semibold text-[#0E1117] shadow-[0_6px_14px_rgba(0,0,0,0.35)] transition hover:bg-white sm:self-auto"
            >
              View full rate card
              <ArrowRight size={15} aria-hidden />
            </Link>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
            {sorted.map((g, i) => {
              const pkgs = g.packages.filter((p) => p.visible !== false);
              const featured = pkgs.find((p) => p.highlight) ?? pkgs[Math.min(1, pkgs.length - 1)];
              const gold = Boolean(pkgs.some((p) => p.highlight)) || (sorted.length >= 3 && i === 1);
              return (
                <Link
                  key={g.id}
                  href={rateCardGroupHref(g.id)}
                  className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.48)] transition-all duration-200 hover:-translate-y-1 hover:border-[#D4A853]/40 hover:shadow-[0_24px_52px_rgba(0,0,0,0.6)]"
                >
                  <span className={cn("block h-1 w-full", gold ? "bg-[#D4A853]" : "bg-[#3B4A6B]")} aria-hidden />
                  <div className="flex flex-1 flex-col px-5 py-5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#D4A853]">
                      {pkgs.length} package{pkgs.length === 1 ? "" : "s"}
                    </p>
                    <h3 className="mt-1.5 text-lg font-bold tracking-tight text-[#F5F3EE]">{g.label}</h3>
                    {featured ? (
                      <p className="mt-3 border-t border-white/10 pt-3 text-sm text-zinc-300">
                        {featured.name} ·{" "}
                        <span className="font-bold text-[#F5F3EE] tabular-nums">{featured.price}</span>
                      </p>
                    ) : null}
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#F5F3EE] group-hover:text-[#D4A853]">
                      View packages
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
