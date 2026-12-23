import { useEffect, useMemo, useState } from "react";
import { Download, ExternalLink, FileText, Printer, ReceiptText } from "lucide-react";
import {
  formatKes,
  isInvoiceReceipt,
  subscribeClientCustomPackages,
  subscribeClientInvoices,
  type CustomPackageDoc,
  type CustomPackageStatus,
  type InvoiceDoc,
  type InvoiceStatus,
} from "@/lib/tech-media/studioBilling";
import { exportCustomPackagePng, exportInvoicePng, printInvoiceDocument } from "@/lib/tech-media/studioBillingExport";
import { MPESA_PAYMENT } from "@/lib/tech-media/studioSubmissions";
import { MpesaIcon } from "@/components/tech-media/BrandIcons";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  uid: string;
  email: string | null | undefined;
  onPayInvoice: (inv: InvoiceDoc) => void;
};

const INVOICE_LABEL: Partial<Record<InvoiceStatus, string>> = {
  sent: "Sent",
  partial: "Partly paid",
  paid: "Paid receipt",
  overdue: "Overdue",
};

const QUOTE_LABEL: Partial<Record<CustomPackageStatus, string>> = {
  sent: "Sent",
  accepted: "Accepted",
  invoiced: "Invoiced",
  declined: "Declined",
};

function invoiceBadgeClass(inv: InvoiceDoc): string {
  if (isInvoiceReceipt(inv)) return "bg-emerald-500/20 text-emerald-300";
  if (inv.status === "overdue") return "bg-red-500/20 text-red-300";
  if (inv.status === "partial") return "bg-amber-500/20 text-amber-300";
  return "bg-sky-500/20 text-sky-300";
}

const actionBtn =
  "inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#0B0F17] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#D4A853]/40 hover:text-white";

export function ClientBillingSection({ uid, email, onPayInvoice }: Props) {
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [quotes, setQuotes] = useState<CustomPackageDoc[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [loadingQuotes, setLoadingQuotes] = useState(true);

  useEffect(() => {
    setLoadingInvoices(true);
    setLoadingQuotes(true);
    const unsubInv = subscribeClientInvoices(
      uid,
      email,
      (items) => {
        setInvoices(items);
        setLoadingInvoices(false);
      },
      () => setLoadingInvoices(false),
    );
    const unsubQuotes = subscribeClientCustomPackages(
      uid,
      email,
      (items) => {
        setQuotes(items);
        setLoadingQuotes(false);
      },
      () => setLoadingQuotes(false),
    );
    return () => {
      unsubInv();
      unsubQuotes();
    };
  }, [uid, email]);

  // Clients only see documents the studio has shared (no internal drafts / cancelled).
  const visibleInvoices = useMemo(
    () => invoices.filter((i) => i.status !== "draft" && i.status !== "cancelled"),
    [invoices],
  );
  const visibleQuotes = useMemo(() => quotes.filter((q) => q.status !== "draft"), [quotes]);

  const downloadInvoice = async (inv: InvoiceDoc) => {
    try {
      await exportInvoicePng(inv);
    } catch {
      toast.error("Could not prepare the PNG. Please try again.");
    }
  };

  const downloadQuote = async (pkg: CustomPackageDoc) => {
    try {
      await exportCustomPackagePng(pkg);
    } catch {
      toast.error("Could not prepare the PNG. Please try again.");
    }
  };

  return (
    <div className="space-y-8">
      {/* Invoices & Receipts */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <ReceiptText className="h-4 w-4 text-[#D4A853]" />
          <h2 className="text-base font-semibold text-[#F5F3EE] sm:text-lg">My Invoices & Receipts</h2>
          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] tabular-nums text-slate-300">
            {visibleInvoices.length}
          </span>
        </div>

        {loadingInvoices ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-6 text-center text-sm text-slate-400">
            Loading your invoices…
          </div>
        ) : visibleInvoices.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-6 text-center text-sm text-slate-400">
            No invoices shared with your account yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {visibleInvoices.map((inv) => {
              const receipt = isInvoiceReceipt(inv);
              const canPay = !receipt && inv.balanceDue > 0;
              return (
                <article
                  key={inv.id}
                  className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#161B26] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#D4A853]">{inv.invoiceNumber}</span>
                        <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", invoiceBadgeClass(inv))}>
                          {receipt ? "Paid receipt" : (INVOICE_LABEL[inv.status] ?? inv.status)}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#F5F3EE] sm:text-base">{inv.projectTitle}</h3>
                      <p className="text-xs text-slate-400">
                        Issued {inv.issueDate || "—"}
                        {!receipt && inv.dueDate ? " · Due " + inv.dueDate : ""}
                      </p>
                    </div>
                    <div className="text-right tabular-nums">
                      <p className="text-base font-bold text-[#F5F3EE]">{formatKes(inv.total)}</p>
                      <p className={cn("text-xs font-semibold", receipt ? "text-emerald-400" : "text-[#F3D491]")}>
                        {receipt ? "Paid in full" : "Balance " + formatKes(inv.balanceDue)}
                      </p>
                    </div>
                  </div>

                  {inv.items.length > 0 ? (
                    <ul className="divide-y divide-white/[0.06] rounded-xl bg-[#0B0F17] px-3 text-xs">
                      {inv.items.map((it, idx) => (
                        <li key={idx} className="flex items-center justify-between gap-3 py-2">
                          <span className="min-w-0 truncate text-slate-300">
                            {it.description}
                            {it.quantity > 1 ? " × " + it.quantity : ""}
                          </span>
                          <span className="shrink-0 tabular-nums text-slate-200">{formatKes(it.quantity * it.unitPrice)}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400 tabular-nums">
                    <span>
                      Paid: <span className="font-semibold text-emerald-400">{formatKes(inv.amountPaid)}</span>
                    </span>
                    <span>
                      Balance due: <span className="font-semibold text-[#F3D491]">{formatKes(receipt ? 0 : inv.balanceDue)}</span>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
                    <button type="button" onClick={() => void downloadInvoice(inv)} className={actionBtn}>
                      <Download className="h-3.5 w-3.5 text-[#D4A853]" /> Download PNG
                    </button>
                    <button type="button" onClick={() => printInvoiceDocument(inv)} className={actionBtn}>
                      <Printer className="h-3.5 w-3.5" /> Download / Print PDF
                    </button>
                    <a href={"/invoice/" + inv.id} target="_blank" rel="noreferrer" className={actionBtn}>
                      <ExternalLink className="h-3.5 w-3.5" /> Open full view
                    </a>
                    {canPay ? (
                      <button
                        type="button"
                        onClick={() => onPayInvoice(inv)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/35 hover:bg-emerald-500/25"
                      >
                        <MpesaIcon className="text-[16px]" /> Pay via M-Pesa
                      </button>
                    ) : null}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Custom packages / quotes */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-[#D4A853]" />
          <h2 className="text-base font-semibold text-[#F5F3EE] sm:text-lg">My Custom Packages & Quotes</h2>
          <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[11px] tabular-nums text-slate-300">
            {visibleQuotes.length}
          </span>
        </div>

        {loadingQuotes ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-6 text-center text-sm text-slate-400">
            Loading your quotes…
          </div>
        ) : visibleQuotes.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-6 text-center text-sm text-slate-400">
            No custom package quotes shared with your account yet.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {visibleQuotes.map((pkg) => (
              <article key={pkg.id} className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#161B26] p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#D4A853]">{pkg.quoteNumber}</span>
                      <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">
                        {QUOTE_LABEL[pkg.status] ?? pkg.status}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#F5F3EE] sm:text-base">{pkg.title}</h3>
                    <p className="text-xs text-slate-400">
                      {[pkg.eventDate ? "Event " + pkg.eventDate : "", pkg.validUntil ? "Valid until " + pkg.validUntil : ""]
                        .filter(Boolean)
                        .join(" · ") || pkg.category}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-base font-bold text-[#F3D491]">{formatKes(pkg.total)}</p>
                    <p className="text-[11px] text-slate-400">
                      Deposit ({pkg.depositPercent}%): {formatKes(pkg.depositAmount)}
                    </p>
                  </div>
                </div>

                {pkg.deliverables.length > 0 ? (
                  <ul className="space-y-1 rounded-xl bg-[#0B0F17] p-3 text-xs text-slate-300">
                    {pkg.deliverables.map((d, i) => (
                      <li key={i}>✦ {d}</li>
                    ))}
                  </ul>
                ) : null}

                <div className="flex flex-wrap gap-2 border-t border-white/[0.07] pt-3">
                  <button type="button" onClick={() => void downloadQuote(pkg)} className={actionBtn}>
                    <Download className="h-3.5 w-3.5 text-[#D4A853]" /> Download PNG
                  </button>
                  {pkg.depositAmount > 0 ? (
                    <span className="inline-flex min-h-[40px] items-center text-[11px] text-slate-400">
                      Deposit via M-Pesa Till {MPESA_PAYMENT.tillNumber} · {MPESA_PAYMENT.businessName}
                    </span>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
