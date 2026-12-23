import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Pencil,
  Plus,
  Printer,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { AdminPage } from "@/components/admin/shared/AdminPage";
import { AdminField } from "@/components/admin/shared/AdminField";
import { BillingClientAccountPicker } from "@/components/admin/portfolio/BillingClientAccountPicker";
import {
  addDaysIsoDate,
  buildInvoiceWhatsAppUrl,
  computeInvoiceTotals,
  deleteInvoice,
  formatKes,
  generateInvoiceNumber,
  isInvoiceReceipt,
  recordInvoicePayment,
  saveInvoice,
  subscribeInvoices,
  todayIsoDate,
  type BillingPrefillDraft,
  type InvoiceDoc,
  type InvoiceInput,
  type InvoiceLineItem,
  type InvoiceStatus,
  type PaymentMethod,
} from "@/lib/tech-media/studioBilling";
import { exportInvoicePng, printInvoiceDocument } from "@/lib/tech-media/studioBillingExport";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  prefill?: BillingPrefillDraft | null;
  onClearPrefill?: () => void;
};

const STATUS_BADGE: Record<InvoiceStatus, string> = {
  draft: "bg-slate-500/20 text-slate-300",
  sent: "bg-sky-500/20 text-sky-300",
  partial: "bg-amber-500/20 text-amber-300",
  paid: "bg-emerald-500/20 text-emerald-300",
  overdue: "bg-red-500/20 text-red-300",
  cancelled: "bg-zinc-600/30 text-zinc-400",
};

function emptyInvoiceForm(count: number): InvoiceInput {
  return {
    invoiceNumber: generateInvoiceNumber(count),
    documentType: "invoice",
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    clientUid: "",
    projectTitle: "",
    issueDate: todayIsoDate(),
    dueDate: addDaysIsoDate(7),
    items: [{ description: "", quantity: 1, unitPrice: 0 }],
    subtotal: 0,
    discount: 0,
    tax: 0,
    total: 0,
    amountPaid: 0,
    balanceDue: 0,
    payments: [],
    notes: "",
    status: "draft",
  };
}

export function InvoicesAdminSection({ prefill, onClearPrefill }: Props) {
  const [invoices, setInvoices] = useState<InvoiceDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | InvoiceStatus>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<InvoiceInput>(() => emptyInvoiceForm(0));

  // Record payment inline drawer state
  const [payInvoiceId, setPayInvoiceId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("M-Pesa");
  const [payRef, setPayRef] = useState("");
  const [payDate, setPayDate] = useState(todayIsoDate());
  const [payNote, setPayNote] = useState("");

  useEffect(() => {
    const unsub = subscribeInvoices(
      (items) => {
        setInvoices(items);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (!prefill) return;
    setEditingId(null);
    const items: InvoiceLineItem[] =
      prefill.items && prefill.items.length > 0
        ? prefill.items
        : [{ description: prefill.title || "Photography & Videography Coverage", quantity: 1, unitPrice: prefill.basePrice ?? 0 }];
    setForm({
      ...emptyInvoiceForm(invoices.length),
      clientName: prefill.clientName ?? "",
      clientPhone: prefill.clientPhone ?? "",
      clientEmail: prefill.clientEmail ?? "",
      projectTitle: prefill.title ?? "",
      items,
      discount: prefill.discount ?? 0,
      notes: prefill.notes ?? "",
      sourceBriefId: prefill.sourceBriefId,
      sourcePackageId: prefill.sourcePackageId,
    });
    setShowForm(true);
    onClearPrefill?.();
  }, [prefill, onClearPrefill, invoices.length]);

  const totals = useMemo(
    () => computeInvoiceTotals(form.items, form.discount, form.tax, form.payments),
    [form.items, form.discount, form.tax, form.payments],
  );

  const kpis = useMemo(() => {
    const active = invoices.filter((i) => i.status !== "cancelled");
    const billed = active.reduce((s, i) => s + (i.total || 0), 0);
    const collected = active.reduce((s, i) => s + (i.amountPaid || 0), 0);
    const outstanding = active.reduce((s, i) => s + (i.balanceDue || 0), 0);
    const paidCount = active.filter((i) => isInvoiceReceipt(i)).length;
    return { billed, collected, outstanding, paidCount };
  }, [invoices]);

  const openNewForm = () => {
    setEditingId(null);
    setForm(emptyInvoiceForm(invoices.length));
    setShowForm(true);
  };

  const openEditForm = (inv: InvoiceDoc) => {
    setEditingId(inv.id);
    setForm({
      invoiceNumber: inv.invoiceNumber,
      documentType: inv.documentType,
      clientName: inv.clientName,
      clientPhone: inv.clientPhone,
      clientEmail: inv.clientEmail,
      clientUid: inv.clientUid ?? "",
      projectTitle: inv.projectTitle,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      items: inv.items.length > 0 ? inv.items.map((it) => ({ ...it })) : [{ description: "", quantity: 1, unitPrice: 0 }],
      subtotal: inv.subtotal,
      discount: inv.discount,
      tax: inv.tax,
      total: inv.total,
      amountPaid: inv.amountPaid,
      balanceDue: inv.balanceDue,
      payments: inv.payments ? [...inv.payments] : [],
      notes: inv.notes,
      status: inv.status,
      sourceBriefId: inv.sourceBriefId,
      sourcePackageId: inv.sourcePackageId,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.clientName.trim()) {
      toast.error("Please enter the client name.");
      return;
    }
    const cleanItems = form.items.filter((it) => it.description.trim().length > 0);
    if (cleanItems.length === 0) {
      toast.error("Add at least one line item.");
      return;
    }
    setSaving(true);
    try {
      const calc = computeInvoiceTotals(cleanItems, form.discount, form.tax, form.payments);
      const nextStatus: InvoiceStatus =
        calc.balanceDue <= 0 && calc.total > 0
          ? "paid"
          : calc.amountPaid > 0 && form.status === "draft"
            ? "partial"
            : form.status;
      await saveInvoice(
        {
          ...form,
          clientName: form.clientName.trim(),
          projectTitle: form.projectTitle.trim() || cleanItems[0].description,
          items: cleanItems,
          ...calc,
          status: nextStatus,
          documentType: nextStatus === "paid" ? "receipt" : "invoice",
        },
        editingId ?? undefined,
      );
      toast.success(editingId ? "Invoice updated." : "Invoice created.");
      setShowForm(false);
      setEditingId(null);
    } catch {
      toast.error("Could not save invoice.");
    } finally {
      setSaving(false);
    }
  };

  const openPaymentDrawer = (inv: InvoiceDoc) => {
    setPayInvoiceId(inv.id);
    setPayAmount(inv.balanceDue > 0 ? inv.balanceDue : inv.total);
    setPayMethod("M-Pesa");
    setPayRef("");
    setPayDate(todayIsoDate());
    setPayNote("");
  };

  const submitPayment = async (inv: InvoiceDoc) => {
    if (!payAmount || payAmount <= 0) {
      toast.error("Enter a valid payment amount.");
      return;
    }
    try {
      await recordInvoicePayment(inv, {
        amount: payAmount,
        method: payMethod,
        reference: payRef.trim().toUpperCase(),
        date: payDate || todayIsoDate(),
        note: payNote.trim() || undefined,
      });
      toast.success("Payment recorded! Balance & receipt status updated.");
      setPayInvoiceId(null);
    } catch {
      toast.error("Could not record payment.");
    }
  };

  const copyClientLink = async (id: string) => {
    const url = window.location.origin + "/invoice/" + id;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Client link copied to clipboard.");
    } catch {
      toast.error("Could not copy link.");
    }
  };

  const handleDelete = async (inv: InvoiceDoc) => {
    if (!window.confirm("Delete invoice " + inv.invoiceNumber + "?")) return;
    try {
      await deleteInvoice(inv.id);
      toast.success("Invoice deleted.");
    } catch {
      toast.error("Could not delete invoice.");
    }
  };

  const filtered = useMemo(
    () => (filter === "all" ? invoices : invoices.filter((i) => i.status === filter)),
    [invoices, filter],
  );

  return (
    <AdminPage
      title="Invoices & Receipts"
      description="Create client invoices, log M-Pesa Till 3062432 payments, and share live invoice/receipt links or PNG/PDF copies."
      width="wide"
      actions={
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#e0b869]"
        >
          <Plus className="h-4 w-4" />
          New Invoice
        </button>
      }
    >
      {/* KPI Summary Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4">
          <p className="text-xs text-slate-400">Total Billed</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold text-[#F5F3EE] tabular-nums">{formatKes(kpis.billed)}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4">
          <p className="text-xs text-slate-400">Collected</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold text-emerald-400 tabular-nums">{formatKes(kpis.collected)}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4">
          <p className="text-xs text-slate-400">Outstanding</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold text-[#F3D491] tabular-nums">{formatKes(kpis.outstanding)}</p>
        </div>
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4">
          <p className="text-xs text-slate-400">Paid Receipts</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold text-[#F5F3EE] tabular-nums">{kpis.paidCount}</p>
        </div>
      </section>

      {/* Builder Form */}
      {showForm ? (
        <section className="rounded-2xl border border-[#D4A853]/35 bg-[#161B26] p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-sm sm:text-base font-bold text-[#F5F3EE]">
              {editingId ? "Edit Invoice" : "New Studio Invoice"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              aria-label="Close invoice form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <AdminField label="Invoice Number">
              <input
                className="admin-input"
                value={form.invoiceNumber}
                onChange={(e) => setForm({ ...form, invoiceNumber: e.target.value })}
              />
            </AdminField>
            <AdminField label="Issue Date">
              <input
                className="admin-input"
                type="date"
                value={form.issueDate}
                onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
              />
            </AdminField>
            <AdminField label="Due Date">
              <input
                className="admin-input"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              />
            </AdminField>
            <AdminField label="Status">
              <select
                className="admin-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as InvoiceStatus })}
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="partial">Partial</option>
                <option value="paid">Paid (Receipt)</option>
                <option value="overdue">Overdue</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </AdminField>
          </div>

          <BillingClientAccountPicker
            clientUid={form.clientUid}
            clientEmail={form.clientEmail}
            onAssign={(account) =>
              setForm((f) =>
                account
                  ? {
                      ...f,
                      clientUid: account.uid,
                      clientName: account.name || account.username || f.clientName,
                      clientEmail: account.email || f.clientEmail,
                      clientPhone: account.phoneNumber || f.clientPhone,
                    }
                  : { ...f, clientUid: "" },
              )
            }
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <AdminField label="Client Name">
              <input
                className="admin-input"
                placeholder="Client full name"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              />
            </AdminField>
            <AdminField label="Client Phone / WhatsApp">
              <input
                className="admin-input"
                placeholder="07xx xxx xxx"
                value={form.clientPhone}
                onChange={(e) => setForm({ ...form, clientPhone: e.target.value })}
              />
            </AdminField>
            <AdminField label="Client Email">
              <input
                className="admin-input"
                type="email"
                placeholder="client@email.com"
                value={form.clientEmail}
                onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
              />
            </AdminField>
          </div>

          <AdminField label="Project / Shoot Title">
            <input
              className="admin-input"
              placeholder="e.g. Engagement Shoot & Highlight Reel"
              value={form.projectTitle}
              onChange={(e) => setForm({ ...form, projectTitle: e.target.value })}
            />
          </AdminField>

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="admin-field-label">Line Items</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { description: "", quantity: 1, unitPrice: 0 }],
                  })
                }
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4A853]/35 bg-[#D4A853]/10 px-2.5 py-1 text-xs font-medium text-[#F3D491]"
              >
                <Plus className="h-3.5 w-3.5" /> Add item
              </button>
            </div>
            {form.items.map((it, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_80px_140px_42px]">
                <input
                  className="admin-input"
                  placeholder="Item description"
                  value={it.description}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx] = { ...next[idx], description: e.target.value };
                    setForm({ ...form, items: next });
                  }}
                />
                <input
                  className="admin-input"
                  type="number"
                  min={1}
                  placeholder="Qty"
                  value={it.quantity}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx] = { ...next[idx], quantity: Number(e.target.value) || 1 };
                    setForm({ ...form, items: next });
                  }}
                />
                <input
                  className="admin-input"
                  type="number"
                  min={0}
                  placeholder="Unit KSH"
                  value={it.unitPrice || ""}
                  onChange={(e) => {
                    const next = [...form.items];
                    next[idx] = { ...next[idx], unitPrice: Number(e.target.value) || 0 };
                    setForm({ ...form, items: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== idx) })}
                  className="flex items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-300"
                  aria-label="Remove item"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <AdminField label="Discount (KSH)">
              <input
                className="admin-input"
                type="number"
                min={0}
                value={form.discount || ""}
                onChange={(e) => setForm({ ...form, discount: Number(e.target.value) || 0 })}
              />
            </AdminField>
            <AdminField label="Tax (KSH)">
              <input
                className="admin-input"
                type="number"
                min={0}
                value={form.tax || ""}
                onChange={(e) => setForm({ ...form, tax: Number(e.target.value) || 0 })}
              />
            </AdminField>
          </div>

          <AdminField label="Notes / Payment Instructions">
            <textarea
              className="admin-input"
              placeholder="Optional notes shown on the client invoice…"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </AdminField>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4A853]/30 bg-[#0B0F17] p-4">
            <div className="space-y-0.5 text-xs text-slate-400">
              <p>
                Total: <span className="text-lg font-bold text-[#F3D491]">{formatKes(totals.total)}</span>
              </p>
              <p>
                Paid: <span className="text-emerald-400 font-semibold">{formatKes(totals.amountPaid)}</span> · Balance Due:{" "}
                <span className="text-slate-100 font-semibold">{formatKes(totals.balanceDue)}</span>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-xl bg-[#D4A853] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#e0b869] disabled:opacity-50"
              >
                {saving ? "Saving…" : editingId ? "Save Invoice" : "Create Invoice"}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "draft", "sent", "partial", "paid", "overdue"] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors",
              filter === st
                ? "bg-[#D4A853] text-[#0A0D12] font-semibold"
                : "border border-white/[0.09] bg-[#161B26] text-slate-300 hover:text-white",
            )}
          >
            {st === "paid" ? "Paid (Receipts)" : st}
          </button>
        ))}
      </div>

      {/* Invoices List */}
      {loading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
          Loading invoices…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F5F3EE]">No invoices found</p>
          <p className="text-xs text-slate-400">Create a new invoice or convert a custom package quote.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((inv) => {
            const receipt = isInvoiceReceipt(inv);
            const isRecording = payInvoiceId === inv.id;
            return (
              <article
                key={inv.id}
                className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#D4A853]">{inv.invoiceNumber}</span>
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                          STATUS_BADGE[inv.status],
                        )}
                      >
                        {receipt ? "PAID RECEIPT" : inv.status}
                      </span>
                      {inv.clientUid || inv.clientEmailNormalized ? (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Client account linked
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1 text-sm sm:text-base font-bold text-[#F5F3EE]">
                      {inv.clientName} — {inv.projectTitle}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Issued {inv.issueDate || "—"}
                      {!receipt && inv.dueDate ? " · Due " + inv.dueDate : ""}
                      {inv.clientPhone ? " · " + inv.clientPhone : ""}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="text-base sm:text-lg font-bold text-[#F5F3EE]">{formatKes(inv.total)}</p>
                    <p className={cn("text-xs font-semibold", receipt ? "text-emerald-400" : "text-[#F3D491]")}>
                      {receipt ? "Paid in Full" : "Balance: " + formatKes(inv.balanceDue)}
                    </p>
                  </div>
                </div>

                {/* Payment History Summary */}
                {inv.payments && inv.payments.length > 0 ? (
                  <div className="rounded-xl bg-[#0B0F17] px-3 py-2 text-xs space-y-1">
                    {inv.payments.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between text-slate-300">
                        <span>
                          <CheckCircle2 className="mr-1 inline h-3.5 w-3.5 text-emerald-400" />
                          {p.date} · {p.method} {p.reference ? "(" + p.reference + ")" : ""}
                        </span>
                        <span className="font-semibold text-emerald-400 tabular-nums">{formatKes(p.amount)}</span>
                      </div>
                    ))}
                  </div>
                ) : null}

                {/* Inline Record Payment Drawer */}
                {isRecording ? (
                  <div className="rounded-xl border border-emerald-500/30 bg-[#0B0F17] p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                        Record Payment (M-Pesa / Bank / Cash)
                      </p>
                      <button
                        type="button"
                        onClick={() => setPayInvoiceId(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
                      <input
                        className="admin-input"
                        type="number"
                        min={1}
                        placeholder="Amount KSH"
                        value={payAmount || ""}
                        onChange={(e) => setPayAmount(Number(e.target.value) || 0)}
                      />
                      <select
                        className="admin-input"
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                      >
                        <option value="M-Pesa">M-Pesa</option>
                        <option value="Bank">Bank</option>
                        <option value="Cash">Cash</option>
                      </select>
                      <input
                        className="admin-input"
                        placeholder="M-Pesa code / Ref"
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                      />
                      <input
                        className="admin-input"
                        type="date"
                        value={payDate}
                        onChange={(e) => setPayDate(e.target.value)}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setPayInvoiceId(null)}
                        className="rounded-lg border border-white/10 px-3 py-1.5 text-xs text-slate-300"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void submitPayment(inv)}
                        className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-[#0A0D12] hover:bg-emerald-400"
                      >
                        Save Payment
                      </button>
                    </div>
                  </div>
                ) : null}

                {/* Action Strip */}
                <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-3">
                  {!receipt ? (
                    <button
                      type="button"
                      onClick={() => openPaymentDrawer(inv)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/35 hover:bg-emerald-500/25"
                    >
                      <CreditCard className="h-3.5 w-3.5" /> Record Payment
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void copyClientLink(inv.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy Link
                  </button>
                  <a
                    href={"/invoice/" + inv.id}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> View
                  </a>
                  <button
                    type="button"
                    onClick={() => void exportInvoicePng(inv)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                  >
                    <Download className="h-3.5 w-3.5 text-[#D4A853]" /> PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => printInvoiceDocument(inv)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                  >
                    <Printer className="h-3.5 w-3.5" /> PDF / Print
                  </button>
                  <a
                    href={buildInvoiceWhatsAppUrl(inv)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                  >
                    <Send className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => openEditForm(inv)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(inv)}
                    className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                    aria-label="Delete invoice"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AdminPage>
  );
}
