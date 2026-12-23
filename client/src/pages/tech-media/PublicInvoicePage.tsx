import { useEffect, useState } from "react";
import { Link, useRoute } from "wouter";
import { ArrowLeft, CheckCircle2, Copy, Download, Lock, Printer, ShieldAlert } from "lucide-react";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import {
  formatKes,
  getInvoiceById,
  isInvoiceReceipt,
  todayIsoDate,
  type InvoiceDoc,
} from "@/lib/tech-media/studioBilling";
import { exportInvoicePng, printInvoiceDocument } from "@/lib/tech-media/studioBillingExport";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";
import { toast } from "sonner";

const DEMO_INVOICE: InvoiceDoc = {
  id: "demo",
  invoiceNumber: "TM-INV-2026-DEMO",
  documentType: "invoice",
  clientName: "Sample Studio Client",
  clientPhone: "+254 700 000 000",
  clientEmail: "client@example.com",
  projectTitle: "Engagement Photography & Highlight Film",
  issueDate: todayIsoDate(),
  dueDate: todayIsoDate(),
  items: [
    { description: "Engagement Photography Coverage (Full Session)", quantity: 1, unitPrice: 30000 },
    { description: "Cinematic Highlight Film (TMP FILMS_KE)", quantity: 1, unitPrice: 20000 },
  ],
  subtotal: 50000,
  discount: 5000,
  tax: 0,
  total: 45000,
  amountPaid: 20000,
  balanceDue: 25000,
  payments: [
    { amount: 20000, method: "M-Pesa", reference: "TM26DEMO89", date: todayIsoDate(), note: "Booking deposit" },
  ],
  notes: "Thank you for choosing TechantMedia. Final cloud gallery delivers within 5 working days.",
  status: "partial",
};

export default function PublicInvoicePage() {
  const [, params] = useRoute("/invoice/:id");
  const invoiceId = params?.id ?? "";
  const [invoice, setInvoice] = useState<InvoiceDoc | null>(invoiceId === "demo" ? DEMO_INVOICE : null);
  const [loading, setLoading] = useState(invoiceId !== "demo");
  const [notFound, setNotFound] = useState(false);
  const [accessDenied, setAccessDenied] = useState(false);
  const { loading: authLoading, user, signOut } = useFirebaseAuth();
  const isDemo = invoiceId === "demo";

  useEffect(() => {
    if (!invoiceId || invoiceId === "demo") {
      setInvoice(invoiceId === "demo" ? DEMO_INVOICE : null);
      setLoading(false);
      return;
    }
    if (authLoading) return;
    if (!user) {
      setInvoice(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setNotFound(false);
    setAccessDenied(false);
    void getInvoiceById(invoiceId)
      .then((doc) => {
        if (cancelled) return;
        if (!doc) {
          setNotFound(true);
        } else {
          setInvoice(doc);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const code = err && typeof err === "object" && "code" in err ? String((err as { code?: unknown }).code) : "";
        if (code.includes("permission-denied")) {
          setAccessDenied(true);
        } else {
          setNotFound(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [invoiceId, authLoading, user]);

  const copyTill = async () => {
    try {
      await navigator.clipboard.writeText(MPESA_PAYMENT.tillNumber);
      toast.success("M-Pesa Till " + MPESA_PAYMENT.tillNumber + " copied.");
    } catch {
      toast.error("Could not copy Till number.");
    }
  };

  if (!isDemo && !authLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0D12] p-4">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#161B26] p-7 text-center shadow-2xl sm:p-8">
          <img
            src="/brand/techantmedia-logo.png"
            alt="TechantMedia"
            className="mx-auto h-12 w-12 rounded-full bg-[#0A0D12] p-1 ring-1 ring-[#D4A853]/40"
          />
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[#D4A853]/15 text-[#D4A853]">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-[#F5F3EE]">Sign in to view & download your invoice</h1>
          <p className="text-sm leading-relaxed text-slate-400">
            Invoices and receipts are private to the client account they belong to. Sign in with the account your invoice
            was issued to, then open Invoices & Quotes in My Gallery.
          </p>
          <Link
            href="/photography/account"
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-[#D4A853] px-4 py-2.5 text-sm font-semibold text-[#0A0D12] hover:bg-[#e0b869]"
          >
            Sign in to my account
          </Link>
          <Link href="/photography/my-gallery" className="block text-xs text-slate-400 hover:text-white">
            Go to My Gallery
          </Link>
        </div>
      </div>
    );
  }

  if (!isDemo && accessDenied) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0D12] p-4">
        <div className="w-full max-w-md space-y-4 rounded-2xl border border-white/10 bg-[#161B26] p-7 text-center shadow-2xl sm:p-8">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-amber-500/15 text-amber-300">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-[#F5F3EE]">This invoice belongs to another account</h1>
          <p className="text-sm leading-relaxed text-slate-400">
            You are signed in as <span className="text-slate-200">{user?.email ?? "this account"}</span>. Sign in with the
            client account this invoice was issued to, or contact TechantMedia for help.
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#D4A853] px-4 py-2.5 text-sm font-semibold text-[#0A0D12] hover:bg-[#e0b869]"
            >
              Sign out & switch account
            </button>
            <Link href="/photography/my-gallery" className="text-xs text-slate-400 hover:text-white">
              Back to My Gallery
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (loading || (!isDemo && authLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0D12] text-slate-300">
        Loading document…
      </div>
    );
  }

  if (notFound || !invoice) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0A0D12] p-4">
        <div className="max-w-md rounded-2xl border border-white/10 bg-[#161B26] p-8 text-center space-y-4">
          <img
            src="/brand/techantmedia-logo.png"
            alt="TechantMedia"
            className="mx-auto h-12 w-12 rounded-full ring-1 ring-[#D4A853]/40 bg-[#0A0D12] p-1"
          />
          <h1 className="text-xl font-bold text-[#F5F3EE]">Invoice not found</h1>
          <p className="text-sm text-slate-400">
            This invoice link may be invalid or removed. Contact TechantMedia if you need an updated copy.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D4A853] px-4 py-2.5 text-xs font-semibold text-[#0A0D12]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to TechantMedia
          </Link>
        </div>
      </div>
    );
  }

  const receipt = isInvoiceReceipt(invoice);

  return (
    <div className="min-h-screen bg-[#0A0D12] px-3 py-6 sm:px-6 sm:py-10 text-[#F5F3EE]">
      <div className="mx-auto max-w-3xl space-y-4">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/photography"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> TechantMedia Studio
          </Link>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void exportInvoicePng(invoice)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#161B26] px-3.5 py-2 text-xs font-medium text-[#F5F3EE] hover:border-[#D4A853]/50"
            >
              <Download className="h-3.5 w-3.5 text-[#D4A853]" /> Download PNG
            </button>
            <button
              type="button"
              onClick={() => printInvoiceDocument(invoice)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#e0b869]"
            >
              <Printer className="h-3.5 w-3.5" /> Download / Print PDF
            </button>
          </div>
        </div>

        {/* Main Studio Invoice / Receipt Card */}
        <div className="overflow-hidden rounded-3xl border border-white/[0.1] bg-[#10131A] shadow-2xl">
          <div className={receipt ? "h-1.5 bg-emerald-400" : "h-1.5 bg-[#D4A853]"} />

          <div className="p-5 sm:p-8 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-5">
              <div className="flex items-center gap-3.5">
                <img
                  src="/brand/techantmedia-logo.png"
                  alt="TechantMedia"
                  className="h-12 w-12 rounded-full ring-1 ring-[#D4A853]/40 bg-[#0A0D12] object-contain p-1"
                />
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-[#F5F3EE]">TechantMedia</h1>
                  <p className={receipt ? "text-xs font-bold uppercase tracking-[0.14em] text-emerald-400" : "text-xs font-bold uppercase tracking-[0.14em] text-[#D4A853]"}>
                    {receipt ? "Official Paid Receipt" : "Studio Invoice"}
                  </p>
                </div>
              </div>
              <div className="text-left sm:text-right">
                <p className="font-mono text-lg font-bold text-[#F3D491]">{invoice.invoiceNumber}</p>
                <p className="text-xs text-slate-400">
                  Issued: {invoice.issueDate || "—"}
                  {!receipt && invoice.dueDate ? " · Due: " + invoice.dueDate : ""}
                </p>
                {receipt ? (
                  <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
                    <CheckCircle2 className="h-3.5 w-3.5" /> PAID IN FULL
                  </span>
                ) : null}
              </div>
            </div>

            {/* Client & Project Grid */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/[0.07] bg-[#161B26] p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Billed To</p>
                <p className="mt-1 text-base font-bold text-[#F5F3EE]">{invoice.clientName}</p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {[invoice.clientPhone, invoice.clientEmail].filter(Boolean).join(" · ") || "—"}
                </p>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-[#161B26] p-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Project</p>
                <p className="mt-1 text-base font-semibold text-[#F5F3EE]">{invoice.projectTitle}</p>
                <p className="mt-0.5 text-xs text-slate-400 capitalize">Status: {invoice.status}</p>
              </div>
            </div>

            {/* Line Items */}
            <div className="overflow-x-auto rounded-2xl border border-white/[0.08] bg-[#161B26]">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-white/[0.08] text-[10px] uppercase tracking-[0.12em] text-[#D4A853]">
                    <th className="px-4 py-3">Description</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3 text-right">Unit Price</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {invoice.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3 font-medium text-[#F5F3EE]">{it.description}</td>
                      <td className="px-3 py-3 text-right text-slate-400 tabular-nums">{it.quantity}</td>
                      <td className="px-3 py-3 text-right text-slate-300 tabular-nums">{formatKes(it.unitPrice)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-[#F5F3EE] tabular-nums">
                        {formatKes(it.quantity * it.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="ml-auto max-w-sm rounded-2xl border border-[#D4A853]/30 bg-[#0B0F17] p-4 space-y-2 text-sm tabular-nums">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span>{formatKes(invoice.subtotal)}</span>
              </div>
              {invoice.discount > 0 ? (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount</span>
                  <span>-{formatKes(invoice.discount)}</span>
                </div>
              ) : null}
              {invoice.tax > 0 ? (
                <div className="flex justify-between text-slate-400">
                  <span>Tax</span>
                  <span>{formatKes(invoice.tax)}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-slate-200 font-semibold">
                <span>Total</span>
                <span>{formatKes(invoice.total)}</span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>Amount Paid</span>
                <span>{formatKes(invoice.amountPaid)}</span>
              </div>
              <div className="flex justify-between border-t border-white/10 pt-2 text-base font-bold">
                <span className="text-[#F5F3EE]">{receipt ? "Paid in Full" : "Balance Due"}</span>
                <span className={receipt ? "text-emerald-400" : "text-[#F3D491]"}>
                  {formatKes(receipt ? invoice.total : invoice.balanceDue)}
                </span>
              </div>
            </div>

            {/* Payment History */}
            {invoice.payments && invoice.payments.length > 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-emerald-400">Payment History</p>
                {invoice.payments.map((p, idx) => (
                  <div key={idx} className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                    <span className="text-slate-300">
                      {p.date} · {p.method} {p.reference ? "(" + p.reference + ")" : ""}
                    </span>
                    <span className="font-bold text-emerald-400 tabular-nums">{formatKes(p.amount)}</span>
                  </div>
                ))}
              </div>
            ) : null}

            {/* M-Pesa Payment Box */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D4A853]/35 bg-[#D4A853]/[0.08] p-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#D4A853]">
                  {MPESA_PAYMENT.method}
                </p>
                <p className="mt-0.5 text-base font-bold text-[#F5F3EE]">
                  Till Number: <span className="font-mono text-[#F3D491]">{MPESA_PAYMENT.tillNumber}</span> ·{" "}
                  {MPESA_PAYMENT.businessName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void copyTill()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#e0b869]"
              >
                <Copy className="h-3.5 w-3.5" /> Copy Till
              </button>
            </div>

            {invoice.notes ? (
              <p className="rounded-xl bg-[#161B26] p-3.5 text-xs text-slate-300 leading-relaxed">{invoice.notes}</p>
            ) : null}

            {/* Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs text-slate-500">
              <span>TechantMedia Studio · Nairobi, Kenya</span>
              <img src="/brand/tmp-films-ke-dark.png" alt="TMP FILMS_KE" className="h-5 object-contain opacity-90" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
