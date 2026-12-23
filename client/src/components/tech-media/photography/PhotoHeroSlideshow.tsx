import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { HeroProgressiveImage } from "@/components/tech-media/photography/HeroProgressiveImage";
import type { HeroAnimation, PhotoHeroSlide } from "@/lib/portfolio/portfolioTypes";
import {
  preloadHeroSlide,
  waitUntilHeroSlidePreviewReady,
} from "@/lib/portfolio/heroImageCache";
import { heroSlideHasMedia, heroSlideHq, heroSlideLq, resolveHeroAnimation } from "@/lib/portfolio/heroSlideMedia";

type Props = {
  slides: PhotoHeroSlide[];
  title: string;
  subtitle: string;
  defaultAnimation?: HeroAnimation;
  /** e.g. Book a session button below the hero copy */
  actions?: ReactNode;
};

const SLIDE_HOLD_BASE_MS = 4500;
const SLIDE_HOLD_JITTER_MS = 1000;
const FILM_DISSOLVE_S = 1.25;

function randomHoldMs(): number {
  return SLIDE_HOLD_BASE_MS + Math.floor(Math.random() * SLIDE_HOLD_JITTER_MS);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function slidesFingerprint(slides: PhotoHeroSlide[]): string {
  return slides
    .filter(heroSlideHasMedia)
    .map((s) => `${s.id}:${s.src}:${s.srcLq}:${s.order}`)
    .join("|");
}

// Pure GPU-composited transitions (opacity + transform only — no brightness filter repaints)
const slideVariants = {
  filmDissolve: {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
  },
  slide: {
    initial: { opacity: 0, x: 48 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -48 },
  },
  kenburns: {
    initial: { opacity: 0, scale: 1.06 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 1.02 },
  },
};

function transitionFor(animation: HeroAnimation, prefersReducedMotion: boolean) {
  if (prefersReducedMotion) return { duration: 0 };
  if (animation === "filmDissolve") {
    return { duration: FILM_DISSOLVE_S, ease: [0.42, 0.02, 0.58, 1] as const };
  }
  if (animation === "kenburns") return { duration: 1.1, ease: "easeOut" as const };
  return { duration: 0.7, ease: "easeOut" as const };
}

export function PhotoHeroSlideshow({
  slides,
  title,
  subtitle,
  defaultAnimation = "filmDissolve",
  actions,
}: Props) {
  const reducedMotion = useReducedMotion();
  const prefersReducedMotion = reducedMotion === true;

  const validSlides = useMemo(() => slides.filter(heroSlideHasMedia), [slides]);
  const fingerprint = useMemo(() => slidesFingerprint(slides), [slides]);
  const slideCount = validSlides.length;

  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const touchStartX = useRef<number | null>(null);
  const validSlidesRef = useRef(validSlides);
  validSlidesRef.current = validSlides;
  indexRef.current = index;

  // Progressive warming: prioritize active slide first, then warm only immediate next/prev neighbor
  useEffect(() => {
    if (!slideCount) return;
    let cancelled = false;

    const warmCurrentThenNeighbors = async () => {
      const list = validSlidesRef.current;
      const i = indexRef.current;
      const active = list[i];
      if (active) await preloadHeroSlide(active);
      if (cancelled || list.length <= 1) return;

      const next = list[(i + 1) % list.length];
      if (next) void preloadHeroSlide(next);
      if (list.length > 2) {
        const prev = list[(i - 1 + list.length) % list.length];
        if (prev) void preloadHeroSlide(prev);
      }
    };

    void warmCurrentThenNeighbors();
    return () => {
      cancelled = true;
    };
  }, [fingerprint, slideCount, index]);

  const goToIndex = useCallback(async (nextIdx: number) => {
    const list = validSlidesRef.current;
    if (!list.length) return;
    const wrapped = ((nextIdx % list.length) + list.length) % list.length;
    const target = list[wrapped];
    if (!target) return;

    const ready = await waitUntilHeroSlidePreviewReady(target);
    if (!ready) return;

    void preloadHeroSlide(target);
    indexRef.current = wrapped;
    setIndex(wrapped);
  }, []);

  const go = useCallback(
    (dir: 1 | -1) => {
      if (validSlidesRef.current.length <= 1) return;
      void goToIndex(indexRef.current + dir);
    },
    [goToIndex],
  );

  useEffect(() => {
    if (slideCount <= 1) return;

    let cancelled = false;

    const runAutoplay = async () => {
      const list = validSlidesRef.current;
      await waitUntilHeroSlidePreviewReady(list[indexRef.current]!);

      while (!cancelled && list.length > 1) {
        await sleep(randomHoldMs());
        if (cancelled) break;

        const nextIdx = (indexRef.current + 1) % list.length;
        const target = list[nextIdx]!;
        const ready = await waitUntilHeroSlidePreviewReady(target);
        if (cancelled) break;
        if (!ready) {
          void preloadHeroSlide(target);
          continue;
        }

        void preloadHeroSlide(target);
        indexRef.current = nextIdx;
        setIndex(nextIdx);
      }
    };

    void runAutoplay();

    return () => {
      cancelled = true;
    };
  }, [fingerprint, slideCount]);

  const handleTouchStart = (e: TouchEvent<HTMLElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: TouchEvent<HTMLElement>) => {
    if (touchStartX.current === null || slideCount <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) > 48) {
      go(delta < 0 ? 1 : -1);
    }
  };

  if (!slideCount) {
    return (
      <section className="tm-photo-hero relative flex min-h-[68dvh] w-full items-start bg-[#0c0c12] sm:min-h-[82dvh] sm:items-end lg:min-h-[92dvh]">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative z-10 w-full px-4 pb-12 pt-6 sm:px-8 sm:pb-16 sm:pt-20 lg:px-12 lg:pb-20"
        >
          <p className="tm-eyebrow text-orange-400">Visual storytelling</p>
          <h1 className="tm-heading-hero mt-2 max-w-4xl font-bold text-white">{title}</h1>
          <p className="tm-body-lg mt-3 max-w-2xl text-zinc-300 sm:mt-4">{subtitle}</p>
          {actions ? <div className="pointer-events-auto mt-6 sm:mt-8">{actions}</div> : null}
        </motion.div>
      </section>
    );
  }

  const current = validSlides[index]!;
  const animation = resolveHeroAnimation(current.animation, defaultAnimation);
  const variants = slideVariants[animation];
  const kenburnsClass = animation === "kenburns" && !prefersReducedMotion ? "tm-hero-kenburns" : "";
  const imageClass = `h-full w-full object-cover ${kenburnsClass}`;
  const useFilmDissolve = animation === "filmDissolve" && !prefersReducedMotion;

  return (
    <section
      className="tm-photo-hero relative min-h-[66dvh] w-full overflow-hidden bg-[#0c0c12] sm:min-h-[76dvh] md:min-h-[82dvh] lg:min-h-[92dvh]"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence initial={false} mode={useFilmDissolve ? "sync" : "wait"}>
        <motion.div
          key={current.id}
          className="absolute inset-0 tm-hero-slide-layer"
          style={{ zIndex: useFilmDissolve ? 1 : 0 }}
          initial={prefersReducedMotion ? false : variants.initial}
          animate={variants.animate}
          exit={prefersReducedMotion ? undefined : variants.exit}
          transition={transitionFor(animation, prefersReducedMotion)}
        >
          <HeroProgressiveImage
            lq={heroSlideLq(current)}
            hq={heroSlideHq(current)}
            alt={current.alt}
            className={imageClass}
            preload
            priority
          />
        </motion.div>
      </AnimatePresence>

      {/* Desktop / tablet: bottom-weighted scrim behind the copy block */}
      <div className="pointer-events-none absolute inset-0 z-[2] hidden bg-gradient-to-t from-[#08080c] via-[#08080c]/45 to-black/25 sm:block" />
      {/* Phone: top-down scrim so the title reads crisply, light bottom gradient behind the CTA + dots.
          The middle of the photo stays clear so the slideshow subjects are fully visible. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[2] h-[46%] bg-gradient-to-b from-black/80 via-black/40 to-transparent sm:hidden" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] h-[30%] bg-gradient-to-t from-[#08080c]/85 via-[#08080c]/35 to-transparent sm:hidden" />

      <div className="relative z-10 flex min-h-[66dvh] flex-col justify-between sm:min-h-[76dvh] sm:justify-end md:min-h-[82dvh] lg:min-h-[92dvh]">
        {/* Phone: title block pinned to the top of the hero */}
        <div className="mx-auto w-full max-w-7xl px-4 pt-5 sm:hidden">
          {current.caption ? (
            <p className="tm-eyebrow mb-1.5 text-orange-300/95 [text-shadow:0_1px_8px_rgba(0,0,0,0.6)]">{current.caption}</p>
          ) : null}
          <h1 className="tm-heading-hero max-w-5xl font-bold text-white [text-shadow:0_2px_14px_rgba(0,0,0,0.65)]">{title}</h1>
          <p className="tm-body-lg mt-2 max-w-2xl text-zinc-100/95 [text-shadow:0_1px_10px_rgba(0,0,0,0.6)]">{subtitle}</p>
        </div>

        {/* Tablet / desktop: original bottom-aligned copy + all actions */}
        <div className="mx-auto hidden w-full max-w-7xl px-4 pb-12 pt-20 sm:block sm:px-6 sm:pb-14 sm:pt-24 md:px-8 lg:px-12 lg:pb-20">
          {current.caption ? (
            <p className="tm-eyebrow mb-2 text-orange-300/95">{current.caption}</p>
          ) : null}
          <h1 className="tm-heading-hero max-w-5xl font-bold text-white 2xl:max-w-6xl">{title}</h1>
          <p className="tm-body-lg mt-3 max-w-2xl text-zinc-200/95 sm:mt-4">{subtitle}</p>
          {actions ? <div className="pointer-events-auto mt-6 sm:mt-8">{actions}</div> : null}
        </div>

        {/* Phone: single action (Describe your shoot) sits just above the slide dots */}
        {actions ? (
          <div className="pointer-events-auto mx-auto w-full max-w-7xl px-4 pb-11 pt-6 sm:hidden">{actions}</div>
        ) : null}

        {slideCount > 1 ? (
          <>
            <div className="absolute bottom-4 left-1/2 z-20 flex -translate-x-1/2 gap-2 sm:bottom-7">
              {validSlides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to slide ${i + 1}`}
                  className={`h-2 rounded-full transition-all ${i === index ? "w-8 bg-orange-500" : "w-2 bg-white/40 hover:bg-white/70"}`}
                  onClick={() => void goToIndex(i)}
                />
              ))}
            </div>
            <button
              type="button"
              aria-label="Previous slide"
              className="absolute left-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-white/20 bg-black/40 p-2.5 text-white backdrop-blur hover:bg-black/60 sm:left-6 sm:flex"
              onClick={() => go(-1)}
            >
              <ChevronLeft size={22} />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              className="absolute right-3 top-1/2 z-20 hidden -translate-y-1/2 rounded-full border border-white/20 bg-black/40 p-2.5 text-white backdrop-blur hover:bg-black/60 sm:right-6 sm:flex"
              onClick={() => go(1)}
            >
              <ChevronRight size={22} />
            </button>
          </>
        ) : null}
      </div>
    </section>
  );
}
