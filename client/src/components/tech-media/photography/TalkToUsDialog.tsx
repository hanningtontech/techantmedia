import { useState, type FormEvent } from "react";
import { Link } from "wouter";
import { Check, CheckCircle2, Copy, Mail, MessageCircle, Phone, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { useSiteContent } from "@/contexts/SiteContentContext";
import { MPESA_PAYMENT, submitStudioInquiry } from "@/lib/tech-media/studioSubmissions";
import { PHOTOGRAPHY_FOOTER } from "@/lib/tech-media/footerConfig";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import { toast } from "sonner";
import { trackQuickNoteLead, trackWhatsAppClick } from "@/lib/analytics/adTracking";
import { MpesaIcon, SocialIcon, WhatsAppIcon } from "@/components/tech-media/BrandIcons";

type NoteChannel = "admin" | "whatsapp";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenPayments?: () => void;
};

export function TalkToUsDialog({ open, onOpenChange, onOpenPayments }: Props) {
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

  const [name, setName] = useState(profile?.name || profile?.username || "");
  const [contact, setContact] = useState(user?.email || "");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState<NoteChannel | null>(null);
  const [sent, setSent] = useState<{ channel: NoteChannel; savedToAdmin: boolean } | null>(null);
  const [copiedField, setCopiedField] = useState<"phone" | "email" | "till" | null>(null);

  const whatsappNumber =
    normalizeWhatsAppNumber(photographySettings.whatsappNumber) ||
    normalizeWhatsAppNumber(brand.phone);

  const directWhatsAppUrl = whatsappNumber
    ? buildWhatsAppUrl(
        whatsappNumber,
        `Hi ${brand.name}, I'd love to talk about booking a photography session.`,
      )
    : "";

  const copyValue = async (val: string, field: "phone" | "email" | "till", label: string) => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedField(field);
      toast.success(`${label} copied.`);
      window.setTimeout(() => setCopiedField(null), 1800);
    } catch {
      toast.error(`${label}: ${val}`);
    }
  };

  /**
   * Both choices save the note to TechantMedia Admin first, so no inquiry is lost.
   * "whatsapp" then opens WhatsApp (in the tab opened by the tap) with the note prefilled.
   */
  const sendNote = async (channel: NoteChannel) => {
    if (sending) return;
    if (!name.trim() || !message.trim()) {
      toast.error("Please enter your name and message.");
      return;
    }
    let waWindow: Window | null = null;
    if (channel === "whatsapp") {
      try {
        waWindow = window.open("", "_blank");
        if (waWindow) waWindow.opener = null;
      } catch {
        waWindow = null;
      }
    }
    setSending(channel);
    try {
      const result = await submitStudioInquiry({
        name,
        contact,
        message,
        source: "talk-to-us-dialog",
        userId: user?.uid ?? null,
      });
      trackQuickNoteLead();
      setSent({ channel, savedToAdmin: result.savedToFirestore });

      const noteWhatsAppUrl = whatsappNumber
        ? buildWhatsAppUrl(
            whatsappNumber,
            `Hi ${brand.name}, I'm ${name.trim()}.${contact.trim() ? ` My contact: ${contact.trim()}.` : ""} ${message.trim()}`,
          )
        : "";
      if (channel === "whatsapp" && noteWhatsAppUrl) {
        trackWhatsAppClick("talk_to_us_note_continue_whatsapp");
        if (waWindow && !waWindow.closed) {
          waWindow.location.href = noteWhatsAppUrl;
        } else {
          window.location.href = noteWhatsAppUrl;
        }
        toast.success(
          result.savedToFirestore
            ? "Note saved with TechantMedia Admin. Opening WhatsApp…"
            : "Opening WhatsApp with your note…",
        );
      } else {
        if (waWindow && !waWindow.closed) waWindow.close();
        toast.success(
          result.savedToFirestore
            ? "Message sent to TechantMedia Admin."
            : "Your message could not be saved online. Please send it on WhatsApp.",
        );
      }
    } catch (err) {
      if (waWindow && !waWindow.closed) waWindow.close();
      throw err;
    } finally {
      setSending(null);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendNote("admin");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        overlayClassName="z-[95]"
        className="z-[100] max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain border-white/15 bg-[#111114] p-5 text-zinc-100 max-sm:top-[4.5rem] max-sm:max-h-[calc(100dvh-9rem)] max-sm:translate-y-0 sm:max-h-[min(88dvh,680px)] sm:max-w-lg sm:p-6"
      >
        <DialogHeader>
          <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-400">
            Direct Studio Contact
          </p>
          <DialogTitle className="text-xl font-semibold tracking-tight text-white">
            Talk to {brand.name}
          </DialogTitle>
          <DialogDescription className="text-sm text-zinc-400">
            Message us on WhatsApp, leave a quick note right here, or copy our studio details.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-2 space-y-5">
          {/* Instant direct actions */}
          <div className="grid gap-2.5 sm:grid-cols-2">
            {directWhatsAppUrl ? (
              <a
                href={directWhatsAppUrl}
                target="_blank"
                onClick={() => trackWhatsAppClick("talk_to_us_dialog")}
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
              >
                <WhatsAppIcon className="text-[18px] text-[#16A34A]" />
                Chat on WhatsApp
              </a>
            ) : null}
            <Link
              href="/contact"
              onClick={() => onOpenChange(false)}
              className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-white/20 px-4 py-2.5 text-sm font-medium text-zinc-100 transition hover:bg-white/5"
            >
              Describe your shoot
            </Link>
          </div>

          {studioSocials.length ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-zinc-500">Follow</span>
              {studioSocials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={s.label}
                  title={s.label}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#0b0b0d] text-[16px] text-zinc-300 transition hover:border-[#D4A853]/50 hover:text-[#D4A853]"
                >
                  <SocialIcon label={s.label} href={s.href} />
                </a>
              ))}
            </div>
          ) : null}

          {/* Quick copy details */}
          <div className="divide-y divide-white/10 rounded-md border border-white/10 bg-[#0b0b0d]">
            {brand.phone ? (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <span className="flex items-center gap-2 text-zinc-300">
                  <Phone className="h-3.5 w-3.5 text-zinc-500" />
                  {brand.phone}
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue(brand.phone, "phone", "Phone number")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
                >
                  {copiedField === "phone" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedField === "phone" ? "Copied" : "Copy"}
                </button>
              </div>
            ) : null}
            {brand.email ? (
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <span className="flex min-w-0 items-center gap-2 text-zinc-300">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <span className="truncate">{brand.email}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void copyValue(brand.email, "email", "Email")}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
                >
                  {copiedField === "email" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedField === "email" ? "Copied" : "Copy"}
                </button>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
              <span className="flex items-center gap-2 text-zinc-300">
                <MpesaIcon className="text-[16px]" />
                <span>
                  M-Pesa Till <strong className="font-mono text-white">{MPESA_PAYMENT.tillNumber}</strong> · {MPESA_PAYMENT.businessName}
                </span>
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void copyValue(MPESA_PAYMENT.tillNumber, "till", "Till number")}
                  className="inline-flex items-center gap-1 text-xs font-medium text-zinc-400 hover:text-white"
                >
                  {copiedField === "till" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedField === "till" ? "Copied" : "Copy"}
                </button>
                {onOpenPayments ? (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenChange(false);
                      onOpenPayments();
                    }}
                    className="text-xs font-medium text-zinc-200 underline underline-offset-4 hover:text-white"
                  >
                    Pay
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          {/* Quick in-site message form */}
          <div className="border-t border-white/10 pt-4">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-zinc-400">
              Send a quick note
            </p>
            {sent ? (
              <div className="mt-3 rounded-md border border-white/15 bg-[#0b0b0d] p-4">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div className="text-sm">
                    <p className="font-medium text-white">
                      {sent.channel === "whatsapp"
                        ? "Your note is ready on WhatsApp."
                        : sent.savedToAdmin
                          ? "Sent to TechantMedia Admin."
                          : "We couldn't save your note online."}
                    </p>
                    <p className="mt-1 text-zinc-400">
                      {sent.savedToAdmin
                        ? "TechantMedia Admin has received your note and we'll get back to you shortly."
                        : "Please continue on WhatsApp so your message reaches us."}
                      {sent.channel === "whatsapp" && whatsappNumber
                        ? " If WhatsApp didn't open, tap Continue on WhatsApp below."
                        : ""}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {whatsappNumber ? (
                        <a
                          href={buildWhatsAppUrl(
                            whatsappNumber,
                            `Hi ${brand.name}, I'm ${name}. ${message}`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => trackWhatsAppClick("talk_to_us_note_sent")}
                          className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Continue on WhatsApp
                        </a>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => {
                          setSent(null);
                          setMessage("");
                        }}
                        className="rounded-md border border-white/15 px-3 py-1.5 text-xs text-zinc-300 hover:bg-white/5"
                      >
                        Send another
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-md border border-white/15 bg-[#0b0b0d] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                  <input
                    required
                    value={contact}
                    onChange={(e) => setContact(e.target.value)}
                    placeholder="Phone or email"
                    className="w-full rounded-md border border-white/15 bg-[#0b0b0d] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                  />
                </div>
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Ask about availability, studio rates, or your shoot idea..."
                  className="w-full rounded-md border border-white/15 bg-[#0b0b0d] px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none"
                />
                <div className="grid gap-2 sm:grid-cols-2">
                  <button
                    type="submit"
                    disabled={sending !== null}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md border border-white/20 bg-white/10 px-4 py-2 text-sm font-medium text-white transition hover:bg-white/15 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sending === "admin" ? "Sending..." : "Send to TechantMedia Admin"}
                  </button>
                  {whatsappNumber ? (
                    <button
                      type="button"
                      disabled={sending !== null}
                      onClick={() => void sendNote("whatsapp")}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-md bg-emerald-600/90 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <WhatsAppIcon className="text-[16px]" />
                      {sending === "whatsapp" ? "Opening WhatsApp..." : "Continue on WhatsApp"}
                    </button>
                  ) : null}
                </div>
              </form>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
