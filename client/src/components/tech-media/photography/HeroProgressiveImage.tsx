import { useEffect, useState } from "react";
import { isHeroImageCached, preloadHeroImage } from "@/lib/portfolio/heroImageCache";
import { cn } from "@/lib/utils";
import { toMediaCdnUrl } from "@/lib/mediaCdn";

type Props = {
  lq: string;
  hq: string;
  alt: string;
  className?: string;
  /** Preload HQ even when slide is not visible */
  preload?: boolean;
  /** High fetch priority for the active hero slide */
  priority?: boolean;
};

/**
 * Shows LQ preview immediately, preloads HQ, then cross-fades HQ over LQ when ready.
 * Uses a session cache so revisiting slides does not flash empty frames.
 */
export function HeroProgressiveImage({
  lq,
  hq,
  alt,
  className,
  preload = true,
  priority = true,
}: Props) {
  const preview = toMediaCdnUrl(lq || hq);
  const hqCdn = toMediaCdnUrl(hq);
  const lqCdn = toMediaCdnUrl(lq);
  const hasSeparateHq = Boolean(hq && hq !== lq);
  const [previewReady, setPreviewReady] = useState(() => Boolean(preview && isHeroImageCached(preview)));
  const [hqReady, setHqReady] = useState(() => Boolean(hqCdn && isHeroImageCached(hqCdn)));

  useEffect(() => {
    setPreviewReady(Boolean(preview && isHeroImageCached(preview)));
  }, [preview]);

  useEffect(() => {
    if (!hqCdn) {
      setHqReady(false);
      return;
    }
    if (isHeroImageCached(hqCdn)) {
      setHqReady(true);
      return;
    }
    if (!preload && !hasSeparateHq) return;

    let cancelled = false;
    setHqReady(false);
    void preloadHeroImage(hqCdn).then(() => {
      if (!cancelled) setHqReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [hqCdn, hasSeparateHq, preload]);

  useEffect(() => {
    if (!lqCdn || lqCdn === hqCdn) return;
    void preloadHeroImage(lqCdn);
  }, [lqCdn, hqCdn]);

  if (!preview) return null;

  const showHqLayer = Boolean(hq) && hqReady;
  const showPreviewLayer = Boolean(preview) && (!showHqLayer || hasSeparateHq);

  return (
    <>
      {showPreviewLayer ? (
        <img
          src={preview}
          alt={alt}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          onLoad={() => setPreviewReady(true)}
          className={cn(
            className,
            "absolute inset-0 transition-opacity duration-500 ease-out",
            previewReady || showHqLayer ? "opacity-100" : "opacity-0",
          )}
          aria-hidden={showHqLayer && hasSeparateHq}
        />
      ) : null}
      {hq ? (
        <img
          src={hqCdn}
          alt={alt}
          decoding="async"
          fetchPriority={priority && !hasSeparateHq ? "high" : "auto"}
          onLoad={() => setHqReady(true)}
          className={cn(
            className,
            "absolute inset-0 transition-opacity duration-700 ease-out",
            showHqLayer ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </>
  );
}
