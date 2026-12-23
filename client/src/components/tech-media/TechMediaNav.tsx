import { useState } from "react";
import { Link, useLocation } from "wouter";
import { Bookmark, ChevronDown, Menu, MessageCircle, X } from "lucide-react";
import { BrandMark } from "@/components/tech-media/BrandMark";
import { TechantLogo } from "@/components/tech-media/BrandIcons";
import { TalkToUsDialog } from "@/components/tech-media/photography/TalkToUsDialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useFirebaseAuth, isClient } from "@/contexts/FirebaseAuthContext";
import { useInspoOptional } from "@/contexts/InspoContext";
import { useSiteContent } from "@/contexts/SiteContentContext";
import { useXaiPortfolioPublicEnabled } from "@/hooks/useXaiPortfolioPublicEnabled";
import { OFF_PAGE_NAV_LINKS, SECONDARY_SERVICE_NAV_LINKS } from "@/lib/site/offPagesNav";
import { isPhotographyMediaPath } from "@/lib/tech-media/routes";
import { cn } from "@/lib/utils";

const MAIN_LINKS = [
  { href: "/", label: "Work" },
  { href: "/inspos", label: "Inspos", showInspoCount: true },
  { href: "/contact", label: "Plan a Shoot" },
  { href: "/?panel=payments", label: "Payments", panelMatch: "payments" },
  { href: "/portfolio", label: "Video Portfolio", xaiOnly: true },
] as const;

const navLinkClass = (active: boolean) =>
  cn(
    "inline-flex shrink-0 items-center gap-1.5 px-2.5 py-2 text-sm font-medium transition-colors whitespace-nowrap",
    active ? "text-white" : "text-zinc-400 hover:text-white",
  );

/** Secondary / off-page links live inside the desktop "More" menu so the top bar never overflows. */
const MORE_LINKS = [...SECONDARY_SERVICE_NAV_LINKS, ...OFF_PAGE_NAV_LINKS];

const isLinkActive = (loc: string, href: string) => loc === href || loc.startsWith(`${href}/`);

export function TechMediaNav() {
  const [loc, setLocation] = useLocation();
  const [open, setOpen] = useState(false);
  const [talkOpen, setTalkOpen] = useState(false);
  const { content } = useSiteContent();
  const { brand } = content;
  const { user, profile } = useFirebaseAuth();
  const inspo = useInspoOptional();
  const clientSignedIn = !!user && isClient(profile);
  const xaiPortfolioEnabled = useXaiPortfolioPublicEnabled();
  const onPhotography = isPhotographyMediaPath(loc);

  const mainLinks = MAIN_LINKS.filter((l) => !("xaiOnly" in l && l.xaiOnly) || xaiPortfolioEnabled);
  const inspoCount = inspo?.count ?? 0;
  const moreActive = MORE_LINKS.some((l) => isLinkActive(loc, l.href));

  return (
    <>
      <header className="tech-media-nav sticky top-0 z-50 border-b border-white/10 bg-[#0b0b0d]/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 tm-page-x">
          <Link href="/" className="group flex min-w-0 shrink-0 items-center gap-2.5 max-w-[56%] sm:max-w-none">
            {onPhotography ? (
              <TechantLogo className="h-9 w-9" alt={`${brand.name} logo`} />
            ) : (
              <BrandMark
                logoUrl={brand.logoUrl}
                initials={brand.navInitials}
                className="h-8 w-8 shrink-0 text-xs"
                imgClassName="h-8 w-8"
                alt={`${brand.name} logo`}
              />
            )}
            <span className="truncate text-sm font-semibold tracking-tight text-white sm:text-base">
              {brand.name}
            </span>
          </Link>

          <nav
            className="hidden min-w-0 flex-1 items-center gap-1 overflow-hidden pl-2 lg:flex"
            aria-label="Main"
          >
            {mainLinks.map((l) => {
              const isPayments = "panelMatch" in l && l.panelMatch === "payments";
              const active = isPayments
                ? false
                : l.href === "/"
                  ? loc === "/" || loc === "/photography" || loc.startsWith("/photography/gallery")
                  : loc === l.href || loc.startsWith(`${l.href}/`);
              const hasCount = "showInspoCount" in l && l.showInspoCount && inspoCount > 0;
              return (
                <Link key={l.href} href={l.href} className={navLinkClass(active)}>
                  <span>{l.label}</span>
                  {hasCount ? (
                    <span className="rounded bg-white/15 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-white">
                      {inspoCount}
                    </span>
                  ) : null}
                </Link>
              );
            })}

            <DropdownMenu modal={false}>
              <DropdownMenuTrigger
                className={cn(
                  "group ml-1 inline-flex shrink-0 items-center gap-1 rounded-md px-2.5 py-2 text-sm font-medium whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/30 data-[state=open]:text-white",
                  moreActive ? "text-white" : "text-zinc-400 hover:text-white",
                )}
                aria-label="More pages"
              >
                More
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-data-[state=open]:rotate-180" aria-hidden />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="start"
                sideOffset={8}
                className="z-50 min-w-[13rem] rounded-lg border-white/10 bg-[#0b0b0d] p-1.5 text-zinc-200 shadow-xl shadow-black/50"
              >
                {MORE_LINKS.map((l) => {
                  const active = isLinkActive(loc, l.href);
                  return (
                    <DropdownMenuItem
                      key={l.href}
                      asChild
                      className={cn(
                        "cursor-pointer rounded-md px-3 py-2 text-sm focus:bg-white/10 focus:text-white",
                        active ? "bg-white/5 text-white" : "text-zinc-300",
                      )}
                    >
                      <Link href={l.href} aria-current={active ? "page" : undefined}>
                        {l.label}
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </nav>

          <div className="hidden shrink-0 items-center gap-2 lg:ml-auto lg:flex">
            <button
              type="button"
              onClick={() => setTalkOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md border border-white/15 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:bg-white/5 hover:text-white lg:text-sm"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden />
              Talk to us
            </button>
            {onPhotography ? (
              <Link
                href={clientSignedIn ? "/photography/my-gallery" : "/photography/account"}
                className="inline-flex min-h-[38px] items-center rounded-md bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 lg:text-sm"
              >
                {clientSignedIn ? "My Gallery" : "Client Login"}
              </Link>
            ) : (
              <Link
                href="/contact"
                className="inline-flex min-h-[38px] items-center rounded-md bg-white px-4 py-1.5 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 lg:text-sm"
              >
                Plan a shoot
              </Link>
            )}
          </div>

          <div className="ml-auto flex items-center gap-1.5 lg:hidden">
            {inspoCount > 0 ? (
              <Link
                href="/inspos"
                className="inline-flex min-h-[40px] items-center gap-1 rounded-md border border-white/15 px-2.5 text-xs font-medium text-zinc-200"
                aria-label={`View ${inspoCount} saved Inspos`}
              >
                <Bookmark className="h-3.5 w-3.5 fill-current" />
                {inspoCount}
              </Link>
            ) : null}
            <button
              type="button"
              onClick={() => setTalkOpen(true)}
              className="inline-flex min-h-[40px] items-center rounded-md border border-white/15 px-3 text-xs font-medium text-zinc-200"
            >
              Talk
            </button>
            <button
              type="button"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md p-2 text-zinc-300 hover:bg-white/5"
              onClick={() => setOpen((o) => !o)}
              aria-label="Toggle menu"
              aria-expanded={open}
            >
              {open ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </div>

        {open ? (
          <div className="border-t border-white/10 bg-[#0b0b0d] lg:hidden">
            <nav className="flex flex-col gap-0.5 p-4" aria-label="Mobile">
              {mainLinks.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[44px] items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/5"
                >
                  <span>{l.label}</span>
                  {"showInspoCount" in l && l.showInspoCount && inspoCount > 0 ? (
                    <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-semibold text-white">
                      {inspoCount}
                    </span>
                  ) : null}
                </Link>
              ))}
              {onPhotography ? (
                <Link
                  href={clientSignedIn ? "/photography/my-gallery" : "/photography/account"}
                  onClick={() => setOpen(false)}
                  className="mt-1 flex min-h-[44px] items-center justify-center rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950"
                >
                  {clientSignedIn ? "Open My Gallery" : "Client Login / Sign Up"}
                </Link>
              ) : null}
              <p className="mt-4 px-3 text-[11px] font-medium uppercase tracking-[0.18em] text-zinc-500">
                More services
              </p>
              {SECONDARY_SERVICE_NAV_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[42px] items-center rounded-md px-3 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                >
                  {l.label}
                </Link>
              ))}
              {OFF_PAGE_NAV_LINKS.map((l) => (
                <Link
                  key={l.href}
                  href={l.href}
                  onClick={() => setOpen(false)}
                  className="flex min-h-[42px] items-center rounded-md px-3 py-2 text-sm text-zinc-400 hover:bg-white/5 hover:text-zinc-200"
                >
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>
        ) : null}
      </header>

      <TalkToUsDialog
        open={talkOpen}
        onOpenChange={setTalkOpen}
        onOpenPayments={() => setLocation("/?panel=payments")}
      />
    </>
  );
}
