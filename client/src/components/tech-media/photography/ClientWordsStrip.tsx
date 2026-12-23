import { useEffect, useState } from "react";
import { Quote, Star } from "lucide-react";
import { subscribeApprovedStudioReviews, type StudioReviewDoc } from "@/lib/tech-media/studioReviews";
import { cn } from "@/lib/utils";

/**
 * Dark-studio "Client Words" strip. Renders ONLY when at least one real,
 * studio-approved client review exists in Firestore — never placeholder reviews.
 */
export function ClientWordsStrip() {
  const [reviews, setReviews] = useState<StudioReviewDoc[]>([]);

  useEffect(() => {
    const unsub = subscribeApprovedStudioReviews(setReviews);
    return () => unsub?.();
  }, []);

  if (reviews.length === 0) return null;

  return (
    <section className="border-t border-white/10 bg-[#0A0D12]" aria-labelledby="client-words-heading">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-[#D4A853]">Client Words</p>
          <h2 id="client-words-heading" className="mt-1.5 text-2xl font-semibold tracking-tight text-[#F5F3EE] sm:text-3xl">
            What our clients say
          </h2>
        </div>
        <div
          className={cn(
            "flex snap-x gap-4 overflow-x-auto pb-2 md:grid md:overflow-visible md:pb-0",
            reviews.length === 1 ? "md:grid-cols-1" : reviews.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3",
          )}
        >
          {reviews.map((r) => (
            <figure
              key={r.id}
              className="relative flex w-[85%] shrink-0 snap-start flex-col rounded-2xl border border-white/[0.08] bg-[#161B26] p-5 sm:w-[60%] md:w-auto"
            >
              <Quote className="absolute right-4 top-4 h-6 w-6 text-[#D4A853]/25" aria-hidden />
              <div className="flex items-center gap-0.5" aria-label={`${r.rating} out of 5 stars`}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className={cn("h-4 w-4", n <= r.rating ? "fill-[#D4A853] text-[#D4A853]" : "text-slate-600")}
                  />
                ))}
              </div>
              <blockquote className="mt-3 flex-1 text-sm leading-relaxed text-slate-200">“{r.text}”</blockquote>
              <figcaption className="mt-4 border-t border-white/[0.06] pt-3 text-xs text-slate-400">
                <span className="font-semibold text-[#F5F3EE]">{r.clientName || "TechantMedia client"}</span>
                {r.shootType ? <span> · {r.shootType}</span> : null}
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
