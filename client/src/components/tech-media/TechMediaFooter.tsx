import { Link, useLocation } from "wouter";
import { useSiteContent } from "@/contexts/SiteContentContext";
import { isPhotographyMediaPath, RATE_CARDS_PAGE_HREF } from "@/lib/tech-media/routes";
import { isRateCardsEnabled } from "@/lib/tech-media/rateCardsEnabled";
import { GENERAL_FOOTER, PHOTOGRAPHY_FOOTER, telHref } from "@/lib/tech-media/footerConfig";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import type { SiteSocialLink } from "@/lib/portfolio/portfolioTypes";
import { useXaiPortfolioPublicEnabled } from "@/hooks/useXaiPortfolioPublicEnabled";
import { trackWhatsAppClick } from "@/lib/analytics/adTracking";
import {
  MailIcon,
  MpesaIcon,
  PhoneIcon,
  SocialIcon,
  TechantLogo,
  TmpFilmsSignature,
  WhatsAppIcon,
} from "@/components/tech-media/BrandIcons";

function resolvePhotoSocials(cmsSocials: SiteSocialLink[]): SiteSocialLink[] {
  const byLabel = new Map(cmsSocials.map((s) => [s.label.toLowerCase(), s]));
  return PHOTOGRAPHY_FOOTER.socialOrder
    .map((label) => {
      const fromCms = byLabel.get(label.toLowerCase());
      if (fromCms?.href) return fromCms;
      return PHOTOGRAPHY_FOOTER.defaultSocials.find((d) => d.label === label);
    })
    .filter((s): s is SiteSocialLink => Boolean(s && s.href && s.href !== "#"));
}

const headingClass = "text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500";
const linkClass = "text-sm text-zinc-400 transition-colors hover:text-white";

function waHref(raw: string): string | null {
  const n = normalizeWhatsAppNumber(raw);
  if (!n) return null;
  const digits = n.startsWith("0") ? `254${n.slice(1)}` : n;
  return `https://wa.me/${digits}`;
}

function PhotographyMediaFooter({
  brandName,
  brandTagline,
  brandPhone,
  whatsappNumber,
  cmsSocials,
  rateCardsEnabled,
}: {
  brandName: string;
  brandTagline: string;
  brandPhone: string;
  whatsappNumber: string;
  cmsSocials: SiteSocialLink[];
  rateCardsEnabled: boolean;
}) {
  const socials = resolvePhotoSocials(cmsSocials);
  const phone = PHOTOGRAPHY_FOOTER.phones[0] || brandPhone;
  const email = PHOTOGRAPHY_FOOTER.emails[0];
  const wa = waHref(whatsappNumber || brandPhone || phone);

  return (
    <footer className="tech-media-footer border-t border-white/10 bg-[#0b0b0d]">
      <div className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pb-8 md:pb-8 lg:px-8 lg:pt-20">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Link href="/" className="inline-flex items-center gap-3 text-lg font-semibold tracking-tight text-white hover:text-zinc-200">
              <TechantLogo className="h-11 w-11" />
              {brandName}
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-zinc-400">
              {brandTagline?.trim() || "Photography & videography in Nairobi, Kenya."}
            </p>
            <div className="mt-3 flex items-center">
              <TmpFilmsSignature className="h-4" />
            </div>
            {socials.length ? (
              <ul className="mt-6 flex flex-wrap gap-2">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={s.label}
                      title={s.label}
                      className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#161B26] text-[18px] text-zinc-300 transition-colors hover:border-[#D4A853]/50 hover:text-[#D4A853]"
                    >
                      <SocialIcon label={s.label} href={s.href} />
                      <span className="sr-only">{s.label}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          <nav className="lg:col-span-3" aria-label="Studio">
            <p className={headingClass}>Studio</p>
            <ul className="mt-4 space-y-3">
              <li><Link href="/" className={linkClass}>Photography</Link></li>
              <li><Link href="/inspos" className={linkClass}>Inspos</Link></li>
              {rateCardsEnabled ? (
                <li><Link href={RATE_CARDS_PAGE_HREF} className={linkClass}>Packages</Link></li>
              ) : null}
              <li><Link href="/photography/my-gallery" className={linkClass}>Client Gallery</Link></li>
              <li><Link href="/contact" className={linkClass}>Book a Shoot</Link></li>
            </ul>
          </nav>

          <div className="lg:col-span-4">
            <p className={headingClass}>Contact</p>
            <ul className="mt-4 space-y-3">
              {phone ? (
                <li>
                  <a href={telHref(phone)} className={`inline-flex items-center gap-2.5 ${linkClass}`}>
                    <PhoneIcon className="text-[15px] text-zinc-500" />
                    {phone}
                  </a>
                </li>
              ) : null}
              {email ? (
                <li>
                  <a href={`mailto:${email}`} className={`inline-flex items-center gap-2.5 ${linkClass}`}>
                    <MailIcon className="text-[15px] text-zinc-500" />
                    {email}
                  </a>
                </li>
              ) : null}
              {wa ? (
                <li>
                  <a href={wa} target="_blank" rel="noopener noreferrer" onClick={() => trackWhatsAppClick("footer")} className={`inline-flex items-center gap-2.5 ${linkClass}`}>
                    <WhatsAppIcon className="text-[16px] text-[#25D366]" />
                    WhatsApp us
                  </a>
                </li>
              ) : null}
              <li>
                <Link href="/?panel=payments" className={`inline-flex items-center gap-2.5 ${linkClass}`}>
                  <MpesaIcon className="text-[18px]" />
                  <span>
                    M-Pesa Till <span className="tabular-nums text-zinc-200">{MPESA_PAYMENT.tillNumber}</span> · {MPESA_PAYMENT.businessName}
                  </span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} {brandName}</span>
          <Link href="/privacy" className="text-zinc-500 transition-colors hover:text-white">
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  );
}

function GeneralFooter() {
  const { content } = useSiteContent();
  const { brand } = content;
  const xaiPortfolioEnabled = useXaiPortfolioPublicEnabled();

  return (
    <footer className="tech-media-footer border-t border-white/10 bg-[#0b0b0d]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-5">
            <Link href="/" className="text-lg font-semibold tracking-tight text-white hover:text-zinc-200">
              {brand.name}
            </Link>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-zinc-400">{brand.tagline}</p>
          </div>
          <nav className="lg:col-span-3" aria-label="Pages">
            <p className={headingClass}>Explore</p>
            <ul className="mt-4 space-y-3">
              <li><Link href="/" className={linkClass}>Photography</Link></li>
              <li><Link href="/development" className={linkClass}>Development</Link></li>
              <li><Link href="/tutoring" className={linkClass}>NCLEX Tutoring</Link></li>
              {xaiPortfolioEnabled ? <li><Link href="/portfolio" className={linkClass}>Video Portfolio</Link></li> : null}
            </ul>
          </nav>
          <div className="lg:col-span-4">
            <p className={headingClass}>Contact</p>
            <ul className="mt-4 space-y-3">
              <li><a href={telHref(GENERAL_FOOTER.phone)} className={linkClass}>{GENERAL_FOOTER.phone}</a></li>
              <li><a href={`mailto:${GENERAL_FOOTER.email}`} className={linkClass}>{GENERAL_FOOTER.email}</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-zinc-500">
          <span>© {new Date().getFullYear()} {brand.name}</span>
          <Link href="/privacy" className="text-zinc-500 transition-colors hover:text-white">
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  );
}

export function TechMediaFooter() {
  const [loc] = useLocation();
  const { content } = useSiteContent();
  const { brand, photographySettings } = content;
  const rateCardsEnabled = isRateCardsEnabled(photographySettings);

  if (isPhotographyMediaPath(loc)) {
    return (
      <PhotographyMediaFooter
        brandName={brand.name}
        brandTagline={brand.tagline}
        brandPhone={brand.phone}
        whatsappNumber={photographySettings.whatsappNumber}
        cmsSocials={brand.socials}
        rateCardsEnabled={rateCardsEnabled}
      />
    );
  }

  return <GeneralFooter />;
}
