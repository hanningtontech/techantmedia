import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Star } from "lucide-react";
import {
  REVIEW_SHOOT_TYPES,
  submitStudioReview,
  subscribeClientOwnReview,
  type StudioReviewDoc,
} from "@/lib/tech-media/studioReviews";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  clientUid: string;
  defaultName: string;
  email: string;
};

/** Subtle "Leave a quick studio review" card for signed-in clients with an unlocked gallery. */
export function StudioReviewCard({ clientUid, defaultName, email }: Props) {
  const [existing, setExisting] = useState<StudioReviewDoc | null>(null);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [hover, setHover] = useState(0);
  const [shootType, setShootType] = useState<string>(REVIEW_SHOOT_TYPES[0]);
  const [text, setText] = useState("");
  const [name, setName] = useState(defaultName);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = subscribeClientOwnReview(clientUid, (r) => {
      setExisting(r);
      if (r) {
        setRating(r.rating);
        setShootType(r.shootType || REVIEW_SHOOT_TYPES[0]);
        setText(r.text);
        setName(r.clientName || defaultName);
      }
    });
    return () => unsub?.();
  }, [clientUid, defaultName]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 10) {
      toast.error("Please write at least 10 characters about your experience.");
      return;
    }
    setSubmitting(true);
    try {
      await submitStudioReview({ clientUid, clientName: name, clientEmail: email, rating, shootType, text });
      toast.success("Thank you! Your review was sent to the studio for approval.");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not submit your review right now.");
    } finally {
      setSubmitting(false);
    }
  };

  const statusLabel =
    existing?.status === "approved"
      ? "Published on our website"
      : existing?.status === "hidden"
        ? "Received by the studio"
        : existing
          ? "Awaiting studio approval"
          : "";

  return (
    <section className="mt-8 rounded-xl border border-white/[0.08] bg-[#10131A] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#D4A853]/30 bg-[#161B26] text-[#D4A853]">
            <Star className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-[#F5F3EE]">Leave a quick studio review</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {existing
                ? `Your ${existing.rating}-star review · ${statusLabel}`
                : "Tell us how your shoot went — it takes under a minute."}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex min-h-[36px] items-center rounded-lg border border-[#D4A853]/40 bg-[#161B26] px-3.5 py-1.5 text-xs font-semibold text-[#F5F3EE] transition hover:border-[#D4A853]"
        >
          {open ? "Close" : existing ? "Edit review" : "Write a review"}
        </button>
      </div>

      {open ? (
        <form onSubmit={(e) => void onSubmit(e)} className="mt-4 space-y-3 border-t border-white/[0.06] pt-4">
          <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
            {[1, 2, 3, 4, 5].map((n) => {
              const filled = (hover || rating) >= n;
              return (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n === 1 ? "" : "s"}`}
                  onMouseEnter={() => setHover(n)}
                  onMouseLeave={() => setHover(0)}
                  onClick={() => setRating(n)}
                  className="rounded p-1 transition hover:scale-110"
                >
                  <Star className={cn("h-6 w-6", filled ? "fill-[#D4A853] text-[#D4A853]" : "text-slate-600")} />
                </button>
              );
            })}
            <span className="ml-2 text-xs text-slate-400">{rating} / 5</span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Shoot type</span>
              <select
                value={shootType}
                onChange={(e) => setShootType(e.target.value)}
                className="h-10 w-full rounded-lg border border-white/15 bg-[#0A0D12] px-3 text-sm text-white focus:border-[#D4A853] focus:outline-none"
              >
                {REVIEW_SHOOT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Display name</span>
              <input
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Amina W."
                className="h-10 w-full rounded-lg border border-white/15 bg-[#0A0D12] px-3 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">Your review</span>
            <textarea
              rows={3}
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Share a few words about your experience with TechantMedia…"
              className="w-full rounded-lg border border-white/15 bg-[#0A0D12] px-3 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none"
            />
            <span className="block text-right text-[11px] text-slate-500">{text.length}/600</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Reviews are checked by the studio before appearing publicly.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#D4A853] px-4 text-sm font-semibold text-[#0A0D12] transition hover:bg-[#e1b868] disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {existing ? "Update review" : "Submit review"}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
