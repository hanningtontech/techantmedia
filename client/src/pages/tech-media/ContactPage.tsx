import { useEffect, useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Bookmark, CheckCircle2, MessageCircle, Plus, Send, X } from "lucide-react";
import { TechMediaLayout } from "@/components/tech-media/TechMediaLayout";
import { PaymentDetailsPanel } from "@/components/tech-media/photography/PaymentDetailsPanel";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { useInspo } from "@/contexts/InspoContext";
import { useSiteContent } from "@/contexts/SiteContentContext";
import {
  BUDGET_RANGES,
  INSPO_NOTE_STORAGE_KEY,
  MPESA_PAYMENT,
  SHOOT_TYPES,
  submitShootBrief,
} from "@/lib/tech-media/studioSubmissions";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import { toast } from "sonner";
import { trackShootBriefLead, trackWhatsAppClick } from "@/lib/analytics/adTracking";
import { LocationIcon, MailIcon, MpesaIcon, PhoneIcon, SocialIcon, WhatsAppIcon } from "@/components/tech-media/BrandIcons";
import { PHOTOGRAPHY_FOOTER } from "@/lib/tech-media/footerConfig";

/** Pull a KES amount out of a package price label such as "KES 25,000". */
type BriefChannel = "admin" | "whatsapp";

function parseKesAmount(price: string | undefined): number | undefined {
  if (!price) return undefined;
  const digits = price.replace(/[^\d]/g, "");
  const n = digits ? Number(digits) : NaN;
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

function readPackagePrefill(): { label: string; shootType: string; pkg: string; group: string; price: string } | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search);
  const pkg = q.get("package")?.trim();
  if (!pkg) return null;
  const group = q.get("group")?.trim() || "";
  const price = q.get("price")?.trim() || "";
  const label = [group, pkg].filter(Boolean).join(" — ") + (price ? ` (${price})` : "");
  const hay = `${group} ${pkg}`.toLowerCase();
  const shootType =
    SHOOT_TYPES.find((t) => hay.includes(t.toLowerCase().split(" ")[0]!)) ??
    (/video/.test(hay) ? "Videography" : /grad/.test(hay) ? "Graduation" : /brand|commercial|corporate/.test(hay) ? "Brand / Commercial" : "Other");
  return { label, shootType, pkg, group, price };
}

export default function ContactPage() {
  const { user, profile } = useFirebaseAuth();
  const { content } = useSiteContent();
  const { brand, photographySettings } = content;
  const studioSocials = PHOTOGRAPHY_FOOTER.socialOrder
    .map((label) => {
      const fromCms = brand.socials.find((s) => s.label.toLowerCase() === label.toLowerCase());
      if (fromCms?.href) return fromCms;
      return PHOTOGRAPHY_FOOTER.defaultSocials.find((d) => d.label === label);
    })
    .filter((s): s is { label: string; href: string } => Boolean(s && s.href && s.href !== "#"));
  const inspo = useInspo();

  const [packagePrefill, setPackagePrefill] = useState(() => readPackagePrefill());
  const [shootType, setShootType] = useState<string>(() => {
    if (packagePrefill?.shootType) return packagePrefill.shootType;
    const fromQuery = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("shoot")?.trim().toLowerCase() : "";
    const match = fromQuery ? SHOOT_TYPES.find((t) => t.toLowerCase() === fromQuery || t.toLowerCase().startsWith(fromQuery)) : undefined;
    return match ?? SHOOT_TYPES[1];
  });
  const [preferredDate, setPreferredDate] = useState("");
  const [location, setLocation] = useState("");
  const [budgetRange, setBudgetRange] = useState<string>(BUDGET_RANGES[1]);
  const [idea, setIdea] = useState(() =>
    packagePrefill ? `I'm interested in the ${packagePrefill.label} package.\n\n` : "",
  );
  const [inspoNote, setInspoNote] = useState("");
  const [name, setName] = useState(profile?.name || profile?.username || "");
  const [contact, setContact] = useState(user?.email || "");
  const [submitting, setSubmitting] = useState<BriefChannel | null>(null);
  const [submittedBrief, setSubmittedBrief] = useState<{
    channel: BriefChannel;
    whatsappUrl: string | null;
    inspoUrl: string;
    savedToAdmin: boolean;
  } | null>(null);

  useEffect(() => {
    try {
      const savedNote = localStorage.getItem(INSPO_NOTE_STORAGE_KEY);
      if (savedNote) setInspoNote(savedNote);
    } catch {
      // ignore storage read errors
    }
  }, []);

  const whatsappNumber =
    normalizeWhatsAppNumber(photographySettings.whatsappNumber) ||
    normalizeWhatsAppNumber(brand.phone);

  const buildBriefWhatsAppUrl = (shareUrl: string) => {
    if (!whatsappNumber) return null;
    const lines = [
      `Hi ${brand.name}, I'd like to plan a ${shootType} shoot.`,
      `Name: ${name.trim()}`,
      `Contact: ${contact.trim()}`,
    ];
    if (preferredDate.trim()) lines.push(`Preferred Date: ${preferredDate.trim()}`);
    if (location.trim()) lines.push(`Location: ${location.trim()}`);
    if (budgetRange) lines.push(`Budget: ${budgetRange}`);
    if (idea.trim()) lines.push(`Shoot Idea: ${idea.trim()}`);
    if (inspoNote.trim()) lines.push(`Inspo Note: ${inspoNote.trim()}`);
    if (shareUrl) lines.push(`Saved Inspos (${inspo.count}): ${shareUrl}`);
    return buildWhatsAppUrl(whatsappNumber, lines.join("\n"));
  };

  /**
   * Both choices save the brief to TechantMedia Admin first, so no inquiry is lost.
   * "whatsapp" then opens WhatsApp (in the tab opened by the tap) with the brief prefilled.
   */
  const submitBrief = async (channel: BriefChannel) => {
    if (submitting) return;
    if (!name.trim() || !contact.trim() || !idea.trim()) {
      toast.error("Please fill in your name, contact info, and shoot idea.");
      return;
    }

    // Open the WhatsApp tab synchronously on the tap so mobile browsers don't block it.
    let waWindow: Window | null = null;
    if (channel === "whatsapp") {
      try {
        waWindow = window.open("", "_blank");
        if (waWindow) waWindow.opener = null;
      } catch {
        waWindow = null;
      }
    }

    setSubmitting(channel);
    try {
      let shareUrl = "";
      if (inspo.count > 0) {
        try {
          shareUrl = await inspo.publishShare({
            clientName: name.trim(),
            note: inspoNote.trim() || undefined,
          });
        } catch {
          // non-blocking if offline or API unavailable
        }
      }

      const result = await submitShootBrief({
        name,
        contact,
        shootType,
        preferredDate,
        location,
        budgetRange,
        idea,
        inspoNote,
        inspoPhotos: inspo.photos.map((p) => ({ id: p.id, src: p.src, alt: p.alt })),
        inspoShareUrl: shareUrl,
        userId: user?.uid ?? null,
      });

      trackShootBriefLead({
        serviceType: shootType,
        packageTitle: packagePrefill?.label,
        valueKes: parseKesAmount(packagePrefill?.price),
      });

      const whatsappUrl = buildBriefWhatsAppUrl(shareUrl);
      setSubmittedBrief({
        channel,
        whatsappUrl,
        inspoUrl: shareUrl,
        savedToAdmin: result.savedToFirestore,
      });

      if (channel === "whatsapp" && whatsappUrl) {
        trackWhatsAppClick("contact_brief_continue_whatsapp");
        if (waWindow && !waWindow.closed) {
          waWindow.location.href = whatsappUrl;
        } else {
          window.location.href = whatsappUrl;
        }
        toast.success(
          result.savedToFirestore
            ? "Brief saved with TechantMedia Admin. Opening WhatsApp…"
            : "Opening WhatsApp with your brief…",
        );
      } else {
        if (waWindow && !waWindow.closed) waWindow.close();
        toast.success(
          result.savedToFirestore
            ? "Your shoot brief has been sent to TechantMedia Admin."
            : "Your shoot brief could not be saved online. Please send it on WhatsApp.",
        );
      }
    } catch (err) {
      if (waWindow && !waWindow.closed) waWindow.close();
      throw err;
    } finally {
      setSubmitting(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitBrief("admin");
  };

  return (
    <TechMediaLayout>
      <div className="bg-[#0A0D12]">
        <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Left column: Guided Shoot Brief Builder */}
            <div className="lg:col-span-8">
              {submittedBrief ? (
                <div className="rounded-xl border border-white/10 bg-[#161B26] p-6 shadow-[0_18px_40px_rgba(0,0,0,0.45)] sm:p-8">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
                    <div>
                      <h2 className="text-xl font-semibold text-white">
                        {submittedBrief.channel === "whatsapp"
                          ? "Your brief is ready on WhatsApp"
                          : submittedBrief.savedToAdmin
                            ? "Sent to TechantMedia Admin"
                            : "We couldn't save your brief online"}
                      </h2>
                      <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                        Thank you, {name}.{" "}
                        {submittedBrief.savedToAdmin ? (
                          <>
                            TechantMedia Admin has received your {shootType.toLowerCase()} brief
                            {inspo.count > 0 ? ` along with ${inspo.count} saved inspo${inspo.count === 1 ? "" : "s"}` : ""}.
                          </>
                        ) : (
                          <>Your {shootType.toLowerCase()} brief could not be saved to TechantMedia Admin right now.</>
                        )}{" "}
                        {submittedBrief.whatsappUrl
                          ? submittedBrief.channel === "whatsapp"
                            ? "If WhatsApp didn't open, tap Continue on WhatsApp below. Your details are already filled in."
                            : "For the fastest reply, you can also continue the conversation on WhatsApp with your details filled in."
                          : null}
                      </p>

                      <div className="mt-6 flex flex-wrap gap-3">
                        {submittedBrief.whatsappUrl ? (
                          <a
                            href={submittedBrief.whatsappUrl}
                            target="_blank"
                            onClick={() => trackWhatsAppClick("contact_brief_submitted")}
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-2 rounded-md bg-emerald-600/90 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                          >
                            <MessageCircle className="h-4 w-4" />
                            Continue on WhatsApp
                          </a>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => setSubmittedBrief(null)}
                          className="inline-flex min-h-[44px] items-center rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
                        >
                          Edit brief
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSubmit(e)}
                  className="overflow-hidden rounded-xl border border-white/10 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
                >
                  <span className="block h-1 w-full bg-[#3B4A6B]" aria-hidden />
                  <div className="space-y-7 p-5 sm:p-8">
                  {packagePrefill ? (
                    <div className="relative overflow-hidden rounded-lg border border-[#D4A853]/35 bg-[#131722] py-4 pl-5 pr-4 shadow-[0_10px_24px_rgba(0,0,0,0.35)]">
                      <span className="absolute inset-y-0 left-0 w-1 bg-[#D4A853]" aria-hidden />
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A853]">Selected package</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <p className="text-base font-bold text-[#F5F3EE] sm:text-lg">{packagePrefill.pkg}</p>
                            {packagePrefill.group ? (
                              <span className="rounded-full border border-white/10 bg-[#1C2333] px-2.5 py-0.5 text-xs font-medium text-zinc-200">
                                {packagePrefill.group}
                              </span>
                            ) : null}
                            {packagePrefill.price ? (
                              <span className="rounded-full border border-[#D4A853]/35 bg-[#D4A853]/10 px-2.5 py-0.5 text-xs font-semibold text-[#D4A853] tabular-nums">
                                {packagePrefill.price}
                              </span>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 text-xs font-medium">
                          <Link href="/photography?panel=rates" className="text-zinc-300 underline-offset-4 hover:text-[#D4A853] hover:underline">
                            Change package
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setPackagePrefill(null);
                              const url = new URL(window.location.href);
                              ["package", "group", "price"].forEach((k) => url.searchParams.delete(k));
                              window.history.replaceState({}, "", `${url.pathname}${url.search}`);
                            }}
                            className="text-zinc-400 underline-offset-4 hover:text-white hover:underline"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Step 1: Shoot Type */}
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4A853]">
                      01 · Shoot Type
                    </label>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {SHOOT_TYPES.map((type) => {
                        const active = shootType === type;
                        return (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setShootType(type)}
                            className={
                              active
                                ? "min-h-[40px] rounded-md bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0E1117] shadow-[0_4px_12px_rgba(212,168,83,0.25)] sm:text-sm"
                                : "min-h-[40px] rounded-md border border-white/10 bg-[#1C2333] px-3.5 py-2 text-xs font-medium text-zinc-200 shadow-[0_2px_6px_rgba(0,0,0,0.3)] transition hover:border-[#D4A853]/50 hover:text-white sm:text-sm"
                            }
                          >
                            {type}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Logistics */}
                  <div className="border-t border-white/10 pt-6">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#D4A853]">02 · Event & Vision</p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <label htmlFor="brief-date" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                        Preferred date
                      </label>
                      <input
                        id="brief-date"
                        type="date"
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="brief-location" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                        Location / Studio
                      </label>
                      <input
                        id="brief-location"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="e.g. Nairobi CBD / Outdoor"
                        className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="brief-budget" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                        Budget range
                      </label>
                      <select
                        id="brief-budget"
                        value={budgetRange}
                        onChange={(e) => setBudgetRange(e.target.value)}
                        className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3 py-2.5 text-sm text-white focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                      >
                        {BUDGET_RANGES.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Step 3: Describe Idea */}
                  <div className="mt-4 space-y-1.5">
                    <label htmlFor="brief-idea" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                      Describe your shoot idea
                    </label>
                    <textarea
                      id="brief-idea"
                      required
                      rows={4}
                      value={idea}
                      onChange={(e) => setIdea(e.target.value)}
                      placeholder="Share the mood, outfits, number of people, key moments you want captured, or any special requests..."
                      className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                    />
                  </div>
                  </div>

                  {/* Step 4: Saved Inspos */}
                  <div className="rounded-xl border border-white/10 bg-[#0E121B] p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Bookmark className="h-4 w-4 text-zinc-400" />
                        <span className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-300">
                          04 · Attached Inspos ({inspo.count})
                        </span>
                      </div>
                      <Link
                        href="/inspos"
                        className="inline-flex items-center gap-1 text-xs font-medium text-zinc-300 underline underline-offset-4 hover:text-white"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {inspo.count > 0 ? "Add or edit inspos" : "Browse studio inspos"}
                      </Link>
                    </div>

                    {inspo.count > 0 ? (
                      <>
                        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                          {inspo.photos.map((photo) => (
                            <div
                              key={photo.id}
                              className="relative h-20 w-20 shrink-0 overflow-hidden rounded border border-white/10 bg-zinc-900"
                            >
                              <img
                                src={photo.src}
                                alt={photo.alt}
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                              <button
                                type="button"
                                onClick={() => inspo.remove(photo.id)}
                                className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/75 text-white hover:bg-black"
                                aria-label="Remove inspo"
                              >
                                <X className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                        <input
                          value={inspoNote}
                          onChange={(e) => {
                            setInspoNote(e.target.value);
                            try {
                              localStorage.setItem(INSPO_NOTE_STORAGE_KEY, e.target.value);
                            } catch {
                              // ignore
                            }
                          }}
                          placeholder="What do you like about these inspos? (lighting, poses, colors...)"
                          className="mt-3 w-full rounded-md border border-white/15 bg-[#0B0F17] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                        />
                      </>
                    ) : (
                      <p className="mt-2 text-xs text-zinc-500">
                        Optional: bookmark photos from our gallery or Inspos page and they will automatically attach here.
                      </p>
                    )}
                  </div>

                  {/* Step 5: Contact info */}
                  <div className="border-t border-white/10 pt-6">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#D4A853]">03 · Your Details</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label htmlFor="brief-name" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                        Your name
                      </label>
                      <input
                        id="brief-name"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full name"
                        className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="brief-contact" className="text-xs font-medium uppercase tracking-[0.14em] text-zinc-400">
                        Phone / WhatsApp or Email
                      </label>
                      <input
                        id="brief-contact"
                        required
                        value={contact}
                        onChange={(e) => setContact(e.target.value)}
                        placeholder="07XX XXX XXX or email"
                        className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                      />
                    </div>
                  </div>
                  </div>

                  <div className="border-t border-white/10 pt-6">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#D4A853]">
                      How would you like to send it?
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-zinc-400">
                      Continue the conversation on WhatsApp, or send your brief to TechantMedia Admin. Either way, your
                      brief is saved with TechantMedia Admin.
                    </p>
                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                      <button
                        type="submit"
                        disabled={submitting !== null}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-[#D4A853] px-6 py-3 text-sm font-semibold text-[#0E1117] shadow-[0_8px_20px_rgba(212,168,83,0.22)] transition hover:bg-[#E0B866] disabled:opacity-50 sm:w-auto"
                      >
                        <Send className="h-4 w-4" />
                        {submitting === "admin" ? "Sending to TechantMedia Admin..." : "Send to TechantMedia Admin"}
                      </button>
                      {whatsappNumber ? (
                        <button
                          type="button"
                          disabled={submitting !== null}
                          onClick={() => void submitBrief("whatsapp")}
                          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-md bg-emerald-600/90 px-6 py-3 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(5,150,105,0.25)] transition hover:bg-emerald-500 disabled:opacity-50 sm:w-auto"
                        >
                          <WhatsAppIcon className="text-[18px]" />
                          {submitting === "whatsapp" ? "Opening WhatsApp..." : "Continue on WhatsApp"}
                        </button>
                      ) : null}
                    </div>
                  </div>
                  </div>
                </form>
              )}
            </div>
            {/* Right column: Studio contact + M-Pesa */}
            <aside className="space-y-5 lg:col-span-4">
              <div className="overflow-hidden rounded-xl border border-white/10 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
                <span className="block h-1 w-full bg-[#3B4A6B]" aria-hidden />
                <div className="p-5 sm:p-6">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">Plan a Shoot</p>
                  <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#F5F3EE] sm:text-3xl">
                    Describe your shoot
                  </h1>
                  <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
                    Tell us what you are planning, attach your saved studio inspos, and we will reply with availability and a clear quote.
                  </p>

                  <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-zinc-400">Direct studio contact</p>
                  <div className="mt-3 divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0E121B]">
                    {brand.phone ? (
                      <a
                        href={`tel:${brand.phone.replace(/\s/g, "")}`}
                        className="flex items-center gap-3 px-3.5 py-3 text-sm text-zinc-200 transition hover:text-[#D4A853]"
                      >
                        <PhoneIcon className="text-[16px] text-[#D4A853]" />
                        {brand.phone}
                      </a>
                    ) : null}
                    {brand.email ? (
                      <a
                        href={`mailto:${brand.email}`}
                        className="flex items-center gap-3 px-3.5 py-3 text-sm text-zinc-200 transition hover:text-[#D4A853]"
                      >
                        <MailIcon className="text-[16px] text-[#D4A853]" />
                        <span className="truncate">{brand.email}</span>
                      </a>
                    ) : null}
                    <p className="flex items-center gap-3 px-3.5 py-3 text-sm text-zinc-400">
                      <LocationIcon className="text-[16px] text-[#D4A853]" />
                      Nairobi, Kenya · Available for travel
                    </p>
                  </div>
                  {whatsappNumber ? (
                    <a
                      href={buildWhatsAppUrl(whatsappNumber, `Hi ${brand.name}, I'd like to talk about planning a shoot.`) ?? undefined}
                      target="_blank"
                      onClick={() => trackWhatsAppClick("contact_sidebar")}
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md bg-emerald-600/90 px-4 py-2.5 text-sm font-semibold text-white shadow-[0_6px_16px_rgba(5,150,105,0.25)] transition hover:bg-emerald-500"
                    >
                      <WhatsAppIcon className="text-[18px]" />
                      Chat on WhatsApp
                    </a>
                  ) : null}
                  {studioSocials.length ? (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Follow</span>
                      {studioSocials.map((s) => (
                        <a
                          key={s.label}
                          href={s.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={s.label}
                          title={s.label}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#0E121B] text-[16px] text-zinc-300 transition hover:border-[#D4A853]/50 hover:text-[#D4A853]"
                        >
                          <SocialIcon label={s.label} href={s.href} />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="overflow-hidden rounded-xl border border-[#D4A853]/25 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.45)]">
                <span className="block h-1 w-full bg-[#D4A853]" aria-hidden />
                <div className="p-5 sm:p-6">
                  <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A853]">
                    <MpesaIcon className="text-[18px]" />
                    M-Pesa Deposit Till
                  </p>
                  <div className="mt-3 rounded-lg border border-[#D4A853]/30 bg-[#0E121B] px-4 py-3">
                    <p className="font-mono text-2xl font-bold tracking-wider text-[#F5F3EE] tabular-nums">
                      {MPESA_PAYMENT.tillNumber}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400">
                      Buy Goods · {MPESA_PAYMENT.businessName}
                    </p>
                  </div>
                  <a
                    href="#mpesa-payment"
                    className="mt-3 inline-flex text-sm font-medium text-zinc-300 underline-offset-4 transition hover:text-[#D4A853] hover:underline"
                  >
                    Pay deposit & submit confirmation ↓
                  </a>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* M-Pesa Deposit & Payment Confirmation */}
        <section id="mpesa-payment" className="scroll-mt-24 border-t border-white/10 bg-[#0A0D12]">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
            <div className="mb-8 max-w-2xl">
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">
                Booking Deposit & Payments
              </p>
              <h2 className="mt-1.5 text-2xl font-semibold tracking-tight text-white">
                Ready to lock your date?
              </h2>
              <p className="mt-1.5 text-sm text-zinc-400">
                Send your deposit via Lipa na M-Pesa Buy Goods Till {MPESA_PAYMENT.tillNumber} ({MPESA_PAYMENT.businessName}) and submit your receipt below.
              </p>
            </div>
            <PaymentDetailsPanel defaultPurpose="Booking Deposit" defaultName={name} />
          </div>
        </section>
      </div>
    </TechMediaLayout>
  );
}
