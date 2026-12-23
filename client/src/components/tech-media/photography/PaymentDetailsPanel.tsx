import { useState, type FormEvent } from "react";
import { Check, CheckCircle2, Copy, MessageCircle, Smartphone } from "lucide-react";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { useSiteContent } from "@/contexts/SiteContentContext";
import {
  MPESA_PAYMENT,
  PAYMENT_PURPOSES,
  submitPaymentConfirmation,
  type PaymentPurpose,
} from "@/lib/tech-media/studioSubmissions";
import { buildWhatsAppUrl, normalizeWhatsAppNumber } from "@/lib/tech-media/whatsapp";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { MpesaIcon } from "@/components/tech-media/BrandIcons";

type Props = {
  defaultPurpose?: PaymentPurpose;
  defaultName?: string;
  defaultAmount?: string;
  compact?: boolean;
  className?: string;
};

export function PaymentDetailsPanel({
  defaultPurpose = "Booking Deposit",
  defaultName = "",
  defaultAmount = "",
  compact = false,
  className,
}: Props) {
  const { user, profile } = useFirebaseAuth();
  const { content } = useSiteContent();
  const { brand, photographySettings } = content;

  const [copied, setCopied] = useState(false);
  const [name, setName] = useState(defaultName || profile?.name || profile?.username || "");
  const [phone, setPhone] = useState("");
  const [amount, setAmount] = useState(defaultAmount);
  const [mpesaCode, setMpesaCode] = useState("");
  const [purpose, setPurpose] = useState<PaymentPurpose>(defaultPurpose);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<{
    code: string;
    amountKes: number;
    purpose: PaymentPurpose;
    savedToFirestore: boolean;
  } | null>(null);

  const whatsappNumber =
    normalizeWhatsAppNumber(photographySettings.whatsappNumber) ||
    normalizeWhatsAppNumber(brand.phone);

  const handleCopyTill = async () => {
    try {
      await navigator.clipboard.writeText(MPESA_PAYMENT.tillNumber);
      setCopied(true);
      toast.success("Till number copied.");
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Till number: " + MPESA_PAYMENT.tillNumber);
    }
  };

  const buildReceiptWhatsAppUrl = (code: string, amountKes: number, selectedPurpose: PaymentPurpose) => {
    if (!whatsappNumber) return null;
    const lines = [
      `Hi ${MPESA_PAYMENT.businessName}, I have sent an M-Pesa payment to Till ${MPESA_PAYMENT.tillNumber}.`,
      `Name: ${name.trim() || "Client"}`,
      `Phone: ${phone.trim()}`,
      `Amount: KES ${amountKes.toLocaleString()}`,
      `M-Pesa Code: ${code}`,
      `Purpose: ${selectedPurpose}`,
    ];
    if (notes.trim()) lines.push(`Note: ${notes.trim()}`);
    return buildWhatsAppUrl(whatsappNumber, lines.join("\n"));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanCode = mpesaCode.trim().toUpperCase();
    const numericAmount = Number(amount.replace(/[^0-9.]/g, ""));
    if (!name.trim()) {
      toast.error("Please enter your name.");
      return;
    }
    if (!phone.trim()) {
      toast.error("Please enter the phone number used to pay.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      toast.error("Please enter a valid amount in KES.");
      return;
    }
    if (cleanCode.length < 4) {
      toast.error("Please enter your M-Pesa receipt code.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitPaymentConfirmation({
        name,
        phone,
        amountKes: numericAmount,
        mpesaCode: cleanCode,
        purpose,
        notes,
        userId: user?.uid ?? null,
      });
      setSubmitted({
        code: cleanCode,
        amountKes: numericAmount,
        purpose,
        savedToFirestore: res.savedToFirestore,
      });
      toast.success("Payment confirmation recorded.");
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappReceiptHref = submitted
    ? buildReceiptWhatsAppUrl(submitted.code, submitted.amountKes, submitted.purpose)
    : null;

  return (
    <div className={cn("grid gap-8 lg:grid-cols-12", compact && "gap-6 lg:grid-cols-1", className)}>
      {/* Left: M-Pesa Till Details & Instructions */}
      <div className={cn("overflow-hidden rounded-xl border border-[#D4A853]/25 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.45)]", !compact && "lg:col-span-5")}>
        <span className="block h-1 w-full bg-[#D4A853]" aria-hidden />
        <div className="p-6 sm:p-7">
        <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#D4A853]">
          <MpesaIcon className="text-[18px]" />
          M-Pesa Payment Details
        </p>
        <h3 className="mt-2 text-xl font-semibold tracking-tight text-white">
          Lipa na M-Pesa — Buy Goods
        </h3>
        <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
          Pay booking deposits, shoot balances, gallery unlocks, or media storage directly to our studio till.
        </p>

        <div className="mt-6 rounded-lg border border-[#D4A853]/30 bg-[#0E121B] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">Till Number</p>
              <p className="mt-1 font-mono text-2xl font-semibold tracking-wider text-white sm:text-3xl">
                {MPESA_PAYMENT.tillNumber}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyTill()}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-md bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0E1117] shadow-[0_4px_12px_rgba(212,168,83,0.25)] transition hover:bg-[#E0B866]"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy Till"}
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-sm">
            <span className="text-zinc-400">Business Name</span>
            <span className="font-medium text-zinc-100">{MPESA_PAYMENT.businessName}</span>
          </div>
        </div>

        <ol className="mt-6 space-y-2.5 text-sm text-zinc-300">
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#D4A853]">01</span>
            <span>Open M-Pesa on your phone and choose <strong className="font-medium text-white">Lipa na M-Pesa</strong>.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#D4A853]">02</span>
            <span>Select <strong className="font-medium text-white">Buy Goods and Services</strong>.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#D4A853]">03</span>
            <span>Enter Till Number <strong className="font-mono font-medium text-white">{MPESA_PAYMENT.tillNumber}</strong> and confirm <strong className="font-medium text-white">{MPESA_PAYMENT.businessName}</strong>.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-semibold text-[#D4A853]">04</span>
            <span>Complete payment and submit your M-Pesa receipt code using the form {compact ? "below" : "next to this card"}.</span>
          </li>
        </ol>
        </div>
      </div>

      {/* Right: Submit Payment Confirmation */}
      <div className={cn("overflow-hidden rounded-xl border border-white/10 bg-[#161B26] shadow-[0_18px_40px_rgba(0,0,0,0.45)]", !compact && "lg:col-span-7")}>
        <span className="block h-1 w-full bg-[#3B4A6B]" aria-hidden />
        <div className="p-6 sm:p-7">
        <div className="flex items-center gap-2 text-zinc-400">
          <Smartphone className="h-4 w-4" aria-hidden />
          <p className="text-[11px] font-medium uppercase tracking-[0.2em]">Confirm Payment</p>
        </div>
        <h3 className="mt-2 text-xl font-semibold tracking-tight text-white">
          Submit payment confirmation
        </h3>
        <p className="mt-1 text-sm text-zinc-400">
          Share your M-Pesa code so we can match your booking or unlock your gallery promptly.
        </p>

        {submitted ? (
          <div className="mt-6 rounded-lg border border-white/10 bg-[#0E121B] p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div className="min-w-0">
                <p className="font-medium text-white">Confirmation received</p>
                <p className="mt-1 text-sm text-zinc-400">
                  Receipt <span className="font-mono text-zinc-200">{submitted.code}</span> for{" "}
                  <span className="text-zinc-200">KES {submitted.amountKes.toLocaleString()}</span> ({submitted.purpose}) has been logged.
                </p>
                <div className="mt-4 flex flex-wrap gap-2.5">
                  {whatsappReceiptHref ? (
                    <a
                      href={whatsappReceiptHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-2 rounded-md bg-emerald-600/90 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-500"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Send receipt on WhatsApp
                    </a>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(null);
                      setMpesaCode("");
                    }}
                    className="inline-flex min-h-[42px] items-center rounded-md border border-white/15 px-4 py-2 text-sm font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
                  >
                    Submit another
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-zinc-400" htmlFor="pay-name">
                  Full name
                </label>
                <input
                  id="pay-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Jane Mwangi"
                  className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-zinc-400" htmlFor="pay-phone">
                  M-Pesa phone number
                </label>
                <input
                  id="pay-phone"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="07XX XXX XXX"
                  className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-zinc-400" htmlFor="pay-amount">
                  Amount (KES)
                </label>
                <input
                  id="pay-amount"
                  required
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="5000"
                  className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-zinc-400" htmlFor="pay-code">
                  M-Pesa receipt code
                </label>
                <input
                  id="pay-code"
                  required
                  value={mpesaCode}
                  onChange={(e) => setMpesaCode(e.target.value.toUpperCase())}
                  placeholder="QK74X9Y2Z1"
                  className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wider text-zinc-400" htmlFor="pay-purpose">
                  Purpose
                </label>
                <select
                  id="pay-purpose"
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as PaymentPurpose)}
                  className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3 py-2.5 text-sm text-white focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
                >
                  {PAYMENT_PURPOSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium uppercase tracking-wider text-zinc-400" htmlFor="pay-notes">
                Optional note (shoot date or gallery name)
              </label>
              <input
                id="pay-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Graduation shoot on 15 Jan"
                className="w-full rounded-md border border-white/15 bg-[#0B0F17] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-[#D4A853] focus:outline-none focus:ring-1 focus:ring-[#D4A853]/30"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[44px] items-center justify-center rounded-md bg-[#D4A853] px-5 py-2.5 text-sm font-semibold text-[#0E1117] shadow-[0_8px_20px_rgba(212,168,83,0.22)] transition hover:bg-[#E0B866] disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit confirmation"}
              </button>
              {whatsappNumber ? (
                <a
                  href={buildWhatsAppUrl(
                    whatsappNumber,
                    `Hi ${MPESA_PAYMENT.businessName}, I'd like to confirm a payment to Till ${MPESA_PAYMENT.tillNumber}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-md border border-white/15 px-4 py-2.5 text-sm font-medium text-zinc-300 transition hover:bg-white/5 hover:text-white"
                >
                  <MessageCircle className="h-4 w-4" />
                  Need help on WhatsApp?
                </a>
              ) : null}
            </div>
          </form>
        )}
        </div>
      </div>
    </div>
  );
}
