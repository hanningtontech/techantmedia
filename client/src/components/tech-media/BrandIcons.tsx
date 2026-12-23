import type { SVGProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Crisp inline brand vectors for TechantMedia: M-Pesa, social channels and
 * small contact glyphs. Icons are 24x24, scale with className sizing and
 * inherit currentColor unless noted.
 */

type IconProps = SVGProps<SVGSVGElement> & { title?: string };

function base(props: IconProps) {
  const { title, className, ...rest } = props;
  return {
    svg: {
      viewBox: "0 0 24 24",
      width: "1em",
      height: "1em",
      fill: "currentColor",
      "aria-hidden": title ? undefined : true,
      role: title ? "img" : undefined,
      focusable: false,
      className: cn("inline-block shrink-0", className),
      ...rest,
    } as SVGProps<SVGSVGElement>,
    title,
  };
}

export function WhatsAppIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg}>
      {title ? <title>{title}</title> : null}
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38a9.9 9.9 0 0 0 4.74 1.21h.01c5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm0 18.15h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.2 8.2 0 0 1-1.26-4.38c0-4.54 3.7-8.24 8.25-8.24 2.2 0 4.27.86 5.82 2.42a8.18 8.18 0 0 1 2.41 5.83c0 4.54-3.7 8.23-8.23 8.23Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.81-.23-.08-.39-.12-.56.12-.17.25-.64.81-.78.97-.14.17-.29.19-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.23-1.47-1.38-1.72-.14-.25-.02-.38.11-.51.11-.11.25-.29.37-.43.12-.14.17-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.17 0-.43.06-.66.31-.22.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.17 1.75 2.67 4.23 3.74.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.47-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.1-.22-.16-.47-.28Z" />
    </svg>
  );
}

export function InstagramIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg} fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
      {title ? <title>{title}</title> : null}
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="0.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function YouTubeIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg}>
      {title ? <title>{title}</title> : null}
      <path d="M23.5 6.2a3 3 0 0 0-2.12-2.13C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.52A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.12 2.13c1.88.52 9.38.52 9.38.52s7.5 0 9.38-.52a3 3 0 0 0 2.12-2.13A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.2 3.6-6.2 3.6Z" />
    </svg>
  );
}

export function TikTokIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg}>
      {title ? <title>{title}</title> : null}
      <path d="M16.6 2h-3.2v13.1a2.55 2.55 0 1 1-2.55-2.55c.27 0 .53.04.77.12V9.4a5.75 5.75 0 1 0 4.98 5.7V8.06a6.9 6.9 0 0 0 4.05 1.3V6.16A3.98 3.98 0 0 1 16.6 2Z" />
    </svg>
  );
}

export function FacebookIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg}>
      {title ? <title>{title}</title> : null}
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.52 1.49-3.91 3.77-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94Z" />
    </svg>
  );
}

export function XIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg}>
      {title ? <title>{title}</title> : null}
      <path d="M17.53 3h3.06l-6.69 7.64L21.75 21h-6.16l-4.82-6.3L5.25 21H2.19l7.15-8.17L2.25 3h6.31l4.36 5.76L17.53 3Zm-1.07 16.17h1.7L7.62 4.74H5.8l10.66 14.43Z" />
    </svg>
  );
}

export function LinkedInIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg}>
      {title ? <title>{title}</title> : null}
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12ZM7.12 20.45H3.56V9h3.56v11.45Z" />
    </svg>
  );
}

export function PhoneIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {title ? <title>{title}</title> : null}
      <path d="M21.5 16.9v2.6a1.8 1.8 0 0 1-2 1.8 17.8 17.8 0 0 1-7.75-2.76 17.5 17.5 0 0 1-5.4-5.4A17.8 17.8 0 0 1 3.6 5.4a1.8 1.8 0 0 1 1.8-2h2.6a1.8 1.8 0 0 1 1.8 1.55c.11.86.32 1.7.62 2.5a1.8 1.8 0 0 1-.4 1.9L8.9 10.5a14.4 14.4 0 0 0 5.4 5.4l1.15-1.15a1.8 1.8 0 0 1 1.9-.4c.8.3 1.64.51 2.5.62a1.8 1.8 0 0 1 1.65 1.93Z" />
    </svg>
  );
}

export function MailIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {title ? <title>{title}</title> : null}
      <rect x="2.75" y="4.75" width="18.5" height="14.5" rx="2" />
      <path d="m3.5 6.5 8.5 6.25L20.5 6.5" />
    </svg>
  );
}

export function LocationIcon(props: IconProps) {
  const { svg, title } = base(props);
  return (
    <svg {...svg} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {title ? <title>{title}</title> : null}
      <path d="M19.5 10.2c0 5.6-7.5 11.3-7.5 11.3s-7.5-5.7-7.5-11.3a7.5 7.5 0 0 1 15 0Z" />
      <circle cx="12" cy="10.2" r="2.6" />
    </svg>
  );
}

/** Pick a social brand icon from a CMS label or URL. */
export function SocialIcon({ label, href, className }: { label?: string; href?: string; className?: string }) {
  const key = ((label ?? "") + " " + (href ?? "")).toLowerCase();
  if (key.includes("instagram")) return <InstagramIcon className={className} />;
  if (key.includes("tiktok")) return <TikTokIcon className={className} />;
  if (key.includes("youtube") || key.includes("youtu.be")) return <YouTubeIcon className={className} />;
  if (key.includes("facebook") || key.includes("fb.com")) return <FacebookIcon className={className} />;
  if (key.includes("linkedin")) return <LinkedInIcon className={className} />;
  if (key.includes("whatsapp") || key.includes("wa.me")) return <WhatsAppIcon className={className} />;
  if (key.includes("twitter") || key.includes("x.com") || /(^|\s)x(\s|$)/.test(key)) return <XIcon className={className} />;
  return null;
}

/**
 * M-Pesa mark: green rounded tile with a white phone and a coin.
 * variant="badge" renders a small green pill reading "M-PESA".
 */
export function MpesaIcon({ variant = "mark", className, title }: { variant?: "mark" | "badge"; className?: string; title?: string }) {
  if (variant === "badge") {
    return (
      <span
        className={cn(
          "inline-flex h-5 items-center rounded-[4px] bg-[#16A34A] px-1.5 text-[10px] font-extrabold italic leading-none tracking-tight text-white",
          className,
        )}
        aria-hidden={title ? undefined : true}
      >
        M-PESA
      </span>
    );
  }
  return (
    <svg
      viewBox="0 0 24 24"
      width="1em"
      height="1em"
      aria-hidden={title ? undefined : true}
      role={title ? "img" : undefined}
      focusable={false}
      className={cn("inline-block shrink-0", className)}
    >
      {title ? <title>{title}</title> : null}
      <rect x="1.5" y="1.5" width="21" height="21" rx="5" fill="#16A34A" />
      <rect x="7" y="4.75" width="8.2" height="14.5" rx="1.6" fill="#fff" />
      <rect x="8.1" y="6.4" width="6" height="9.6" rx="0.5" fill="#16A34A" />
      <circle cx="11.1" cy="17.7" r="0.75" fill="#16A34A" />
      <circle cx="16.6" cy="15.6" r="3.4" fill="#4BB543" stroke="#fff" strokeWidth="1.1" />
      <path d="M16.6 13.9v3.4M15.6 14.6h1.5a.75.75 0 0 1 0 1.5h-1a.75.75 0 0 0 0 1.5h1.5" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Small circular TechantMedia lens logo. */
export function TechantLogo({ className, alt = "TechantMedia logo" }: { className?: string; alt?: string }) {
  return (
    <img
      src="/brand/techantmedia-logo.png"
      alt={alt}
      width={512}
      height={512}
      decoding="async"
      className={cn("shrink-0 rounded-full object-contain", className)}
    />
  );
}

/** TMP FILMS_KE videography signature wordmark (dark-theme version). */
export function TmpFilmsSignature({ className, alt = "TMP FILMS_KE" }: { className?: string; alt?: string }) {
  return (
    <img
      src="/brand/tmp-films-ke-dark.png"
      alt={alt}
      width={686}
      height={108}
      decoding="async"
      className={cn("w-auto object-contain", className)}
    />
  );
}
