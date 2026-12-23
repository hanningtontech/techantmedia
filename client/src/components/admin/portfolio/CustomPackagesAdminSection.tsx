import { useEffect, useMemo, useState } from "react";
import {
  Download,
  FileCheck2,
  Pencil,
  Plus,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { AdminPage } from "@/components/admin/shared/AdminPage";
import { AdminField } from "@/components/admin/shared/AdminField";
import { BillingClientAccountPicker } from "@/components/admin/portfolio/BillingClientAccountPicker";
import {
  addDaysIsoDate,
  buildCustomPackageWhatsAppUrl,
  computeCustomPackageTotals,
  CUSTOM_PACKAGE_CATEGORIES,
  deleteCustomPackage,
  formatKes,
  generateInvoiceNumber,
  generateQuoteNumber,
  parsePriceStringToNumber,
  saveCustomPackage,
  saveInvoice,
  subscribeCustomPackages,
  todayIsoDate,
  type BillingPrefillDraft,
  type CustomPackageAddon,
  type CustomPackageDoc,
  type CustomPackageInput,
  type CustomPackageStatus,
  type InvoiceLineItem,
} from "@/lib/tech-media/studioBilling";
import { exportCustomPackagePng } from "@/lib/tech-media/studioBillingExport";
import type { SiteContent } from "@/lib/portfolio/portfolioTypes";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

type Props = {
  draft: SiteContent;
  prefill?: BillingPrefillDraft | null;
  onClearPrefill?: () => void;
  onOpenInvoices?: () => void;
};

const STATUS_BADGE: Record<CustomPackageStatus, string> = {
  draft: "bg-slate-500/20 text-slate-300",
  sent: "bg-sky-500/20 text-sky-300",
  accepted: "bg-emerald-500/20 text-emerald-300",
  invoiced: "bg-[#D4A853]/20 text-[#F3D491]",
  declined: "bg-red-500/20 text-red-300",
};

function emptyForm(count: number): CustomPackageInput {
  return {
    quoteNumber: generateQuoteNumber(count),
    title: "",
    category: "Wedding",
    clientName: "",
    clientPhone: "",
    clientEmail: "",
    clientUid: "",
    eventDate: "",
    location: "",
    validUntil: addDaysIsoDate(14),
    deliverables: [""],
    addons: [],
    basePrice: 0,
    discount: 0,
    total: 0,
    depositPercent: 50,
    depositAmount: 0,
    notes: "",
    status: "draft",
  };
}

export function CustomPackagesAdminSection({
  draft,
  prefill,
  onClearPrefill,
  onOpenInvoices,
}: Props) {
  const [packages, setPackages] = useState<CustomPackageDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | CustomPackageStatus>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CustomPackageInput>(() => emptyForm(0));

  useEffect(() => {
    const unsub = subscribeCustomPackages(
      (items) => {
        setPackages(items);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, []);

  // Apply prefill when handed off from Studio Inbox
  useEffect(() => {
    if (!prefill) return;
    setEditingId(null);
    setForm({
      ...emptyForm(packages.length),
      clientName: prefill.clientName ?? "",
      clientPhone: prefill.clientPhone ?? "",
      clientEmail: prefill.clientEmail ?? "",
      title: prefill.title ?? "",
      category: prefill.category ?? "Custom",
      eventDate: prefill.eventDate ?? "",
      location: prefill.location ?? "",
      basePrice: prefill.basePrice ?? 0,
      deliverables: prefill.deliverables && prefill.deliverables.length > 0 ? prefill.deliverables : [""],
      notes: prefill.notes ?? "",
      sourceBriefId: prefill.sourceBriefId,
    });
    setShowForm(true);
    onClearPrefill?.();
  }, [prefill, onClearPrefill, packages.length]);

  const { total, depositAmount } = useMemo(
    () => computeCustomPackageTotals(form.basePrice, form.addons, form.discount, form.depositPercent),
    [form.basePrice, form.addons, form.discount, form.depositPercent],
  );

  const rateCardPresets = useMemo(() => {
    const list: { key: string; label: string; groupLabel: string; price: number; deliverables: string[] }[] = [];
    for (const g of draft.rateCardGroups ?? []) {
      for (const p of g.packages ?? []) {
        const deliverables = [...(p.features ?? []), ...(p.includes ?? [])].filter(Boolean);
        list.push({
          key: g.id + "::" + p.id,
          label: g.label + " — " + p.name + " (" + p.price + ")",
          groupLabel: g.label,
          price: parsePriceStringToNumber(p.price),
          deliverables,
        });
      }
    }
    return list;
  }, [draft.rateCardGroups]);

  const openNewForm = () => {
    setEditingId(null);
    setForm(emptyForm(packages.length));
    setShowForm(true);
  };

  const openEditForm = (pkg: CustomPackageDoc) => {
    setEditingId(pkg.id);
    setForm({
      quoteNumber: pkg.quoteNumber,
      title: pkg.title,
      category: pkg.category,
      clientName: pkg.clientName,
      clientPhone: pkg.clientPhone,
      clientEmail: pkg.clientEmail,
      clientUid: pkg.clientUid ?? "",
      eventDate: pkg.eventDate,
      location: pkg.location,
      validUntil: pkg.validUntil,
      deliverables: pkg.deliverables.length > 0 ? [...pkg.deliverables] : [""],
      addons: pkg.addons ? pkg.addons.map((a) => ({ ...a })) : [],
      basePrice: pkg.basePrice,
      discount: pkg.discount,
      total: pkg.total,
      depositPercent: pkg.depositPercent,
      depositAmount: pkg.depositAmount,
      notes: pkg.notes,
      status: pkg.status,
      linkedInvoiceId: pkg.linkedInvoiceId,
      sourceBriefId: pkg.sourceBriefId,
    });
    setShowForm(true);
  };

  const applyPreset = (key: string) => {
    const preset = rateCardPresets.find((p) => p.key === key);
    if (!preset) return;
    setForm((f) => ({
      ...f,
      title: f.title || preset.label.split("(")[0].trim(),
      category: CUSTOM_PACKAGE_CATEGORIES.includes(preset.groupLabel as (typeof CUSTOM_PACKAGE_CATEGORIES)[number])
        ? preset.groupLabel
        : f.category,
      basePrice: preset.price,
      deliverables: preset.deliverables.length > 0 ? [...preset.deliverables] : [""],
    }));
    toast.success("Cloned preset deliverables and base price.");
  };

  const handleSave = async () => {
    if (!form.title.trim()) {
      toast.error("Please enter a package title.");
      return;
    }
    if (!form.clientName.trim()) {
      toast.error("Please enter the client name.");
      return;
    }
    setSaving(true);
    try {
      const payload: CustomPackageInput = {
        ...form,
        title: form.title.trim(),
        clientName: form.clientName.trim(),
        deliverables: form.deliverables.map((d) => d.trim()).filter(Boolean),
        addons: form.addons.filter((a) => a.label.trim().length > 0),
        total,
        depositAmount,
      };
      await saveCustomPackage(payload, editingId ?? undefined);
      toast.success(editingId ? "Custom package updated." : "Custom package saved.");
      setShowForm(false);
      setEditingId(null);
    } catch {
      toast.error("Could not save custom package.");
    } finally {
      setSaving(false);
    }
  };

  const handleConvertToInvoice = async (pkg: CustomPackageDoc) => {
    try {
      const items: InvoiceLineItem[] = [
        { description: pkg.title, quantity: 1, unitPrice: pkg.basePrice },
        ...pkg.addons
          .filter((a) => a.label.trim())
          .map((a) => ({ description: "Add-on: " + a.label, quantity: 1, unitPrice: a.price })),
      ];
      const subtotal = items.reduce((s, it) => s + it.quantity * it.unitPrice, 0);
      const invTotal = Math.max(0, subtotal - (pkg.discount || 0));
      const invId = await saveInvoice({
        invoiceNumber: generateInvoiceNumber(Math.floor(Date.now() / 1000) % 900),
        documentType: "invoice",
        clientName: pkg.clientName,
        clientPhone: pkg.clientPhone,
        clientEmail: pkg.clientEmail,
        clientUid: pkg.clientUid ?? "",
        projectTitle: pkg.title,
        issueDate: todayIsoDate(),
        dueDate: addDaysIsoDate(7),
        items,
        subtotal,
        discount: pkg.discount || 0,
        tax: 0,
        total: invTotal,
        amountPaid: 0,
        balanceDue: invTotal,
        payments: [],
        notes: pkg.notes || "Converted from custom quote " + pkg.quoteNumber,
        status: "sent",
        sourcePackageId: pkg.id,
        sourceBriefId: pkg.sourceBriefId,
      });
      await saveCustomPackage(
        {
          quoteNumber: pkg.quoteNumber,
          title: pkg.title,
          category: pkg.category,
          clientName: pkg.clientName,
          clientPhone: pkg.clientPhone,
          clientEmail: pkg.clientEmail,
          clientUid: pkg.clientUid ?? "",
          eventDate: pkg.eventDate,
          location: pkg.location,
          validUntil: pkg.validUntil,
          deliverables: pkg.deliverables,
          addons: pkg.addons,
          basePrice: pkg.basePrice,
          discount: pkg.discount,
          total: pkg.total,
          depositPercent: pkg.depositPercent,
          depositAmount: pkg.depositAmount,
          notes: pkg.notes,
          status: "invoiced",
          linkedInvoiceId: invId,
          sourceBriefId: pkg.sourceBriefId,
        },
        pkg.id,
      );
      toast.success("Converted to invoice! Opening Invoices & Receipts.");
      onOpenInvoices?.();
    } catch {
      toast.error("Could not convert custom package to invoice.");
    }
  };

  const handleDelete = async (pkg: CustomPackageDoc) => {
    if (!window.confirm("Delete custom package " + pkg.quoteNumber + "?")) return;
    try {
      await deleteCustomPackage(pkg.id);
      toast.success("Custom package deleted.");
    } catch {
      toast.error("Could not delete custom package.");
    }
  };

  const filtered = useMemo(
    () => (filter === "all" ? packages : packages.filter((p) => p.status === filter)),
    [packages, filter],
  );

  return (
    <AdminPage
      title="Custom Packages"
      description="Build bespoke client quotes, export branded PNG quote cards, share on WhatsApp, and convert to invoices in 1 click."
      width="wide"
      actions={
        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#D4A853] px-3.5 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#e0b869]"
        >
          <Plus className="h-4 w-4" />
          New Custom Package
        </button>
      }
    >
      {/* Builder Form */}
      {showForm ? (
        <section className="rounded-2xl border border-[#D4A853]/35 bg-[#161B26] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[#F5F3EE]">
                {editingId ? "Edit Custom Package" : "Build Custom Package"}
              </h3>
              <p className="text-xs text-slate-400">Clone a standard rate card or build from scratch.</p>
            </div>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-white"
              aria-label="Close builder"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {!editingId && rateCardPresets.length > 0 ? (
            <div className="rounded-xl border border-white/[0.08] bg-[#0B0F17] p-3">
              <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[#D4A853]">
                <Sparkles className="h-3.5 w-3.5" />
                Quick Start: Clone from existing Rate Card
              </label>
              <select
                className="admin-input"
                defaultValue=""
                onChange={(e) => {
                  if (e.target.value) applyPreset(e.target.value);
                }}
              >
                <option value="">Start blank or select a package to clone…</option>
                {rateCardPresets.map((p) => (
                  <option key={p.key} value={p.key}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <AdminField label="Quote Number">
              <input
                className="admin-input"
                value={form.quoteNumber}
                onChange={(e) => setForm({ ...form, quoteNumber: e.target.value })}
              />
            </AdminField>
            <AdminField label="Category">
              <select
                className="admin-input"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CUSTOM_PACKAGE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </AdminField>
            <AdminField label="Status">
              <select
                className="admin-input"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as CustomPackageStatus })}
              >
                <option value="draft">Draft</option>
                <option value="sent">Sent</option>
                <option value="accepted">Accepted</option>
                <option value="invoiced">Invoiced</option>
                <option value="declined">Declined</option>
              </select>
            </AdminField>
          </div>

          <AdminField label="Package Title">
            <input
              className="admin-input"
              placeholder="e.g. Custom Wedding + Drone + Highlight Film"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </AdminField>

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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <AdminField label="Event / Shoot Date">
              <input
                className="admin-input"
                type="date"
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
              />
            </AdminField>
            <AdminField label="Location">
              <input
                className="admin-input"
                placeholder="e.g. Karen, Nairobi"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </AdminField>
            <AdminField label="Quote Valid Until">
              <input
                className="admin-input"
                type="date"
                value={form.validUntil}
                onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
              />
            </AdminField>
          </div>

          {/* Deliverables */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="admin-field-label">Deliverables / What is included</span>
              <button
                type="button"
                onClick={() => setForm({ ...form, deliverables: [...form.deliverables, ""] })}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D4A853]/35 bg-[#D4A853]/10 px-2.5 py-1 text-xs font-medium text-[#F3D491]"
              >
                <Plus className="h-3.5 w-3.5" /> Add deliverable
              </button>
            </div>
            {form.deliverables.map((item, idx) => (
              <div key={idx} className="flex gap-2">
                <input
                  className="admin-input flex-1"
                  placeholder="e.g. Full day coverage (2 photographers + 1 videographer)"
                  value={item}
                  onChange={(e) => {
                    const next = [...form.deliverables];
                    next[idx] = e.target.value;
                    setForm({ ...form, deliverables: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      deliverables: form.deliverables.filter((_, j) => j !== idx),
                    })
                  }
                  className="shrink-0 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 text-red-300 hover:bg-red-500/20"
                  aria-label="Remove deliverable"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Add-ons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="admin-field-label">Optional Add-ons</span>
              <button
                type="button"
                onClick={() => setForm({ ...form, addons: [...form.addons, { label: "", price: 0 }] })}
                className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#0B0F17] px-2.5 py-1 text-xs font-medium text-slate-200"
              >
                <Plus className="h-3.5 w-3.5" /> Add extra
              </button>
            </div>
            {form.addons.map((addon, idx) => (
              <div key={idx} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_150px_42px]">
                <input
                  className="admin-input"
                  placeholder="e.g. Drone aerial coverage"
                  value={addon.label}
                  onChange={(e) => {
                    const next: CustomPackageAddon[] = [...form.addons];
                    next[idx] = { ...next[idx], label: e.target.value };
                    setForm({ ...form, addons: next });
                  }}
                />
                <input
                  className="admin-input"
                  type="number"
                  min={0}
                  placeholder="KSH"
                  value={addon.price || ""}
                  onChange={(e) => {
                    const next: CustomPackageAddon[] = [...form.addons];
                    next[idx] = { ...next[idx], price: Number(e.target.value) || 0 };
                    setForm({ ...form, addons: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, addons: form.addons.filter((_, j) => j !== idx) })}
                  className="flex items-center justify-center rounded-lg border border-red-500/30 bg-red-500/10 text-red-300"
                  aria-label="Remove addon"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Pricing row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <AdminField label="Base Price (KSH)">
              <input
                className="admin-input"
                type="number"
                min={0}
                value={form.basePrice || ""}
                onChange={(e) => setForm({ ...form, basePrice: Number(e.target.value) || 0 })}
              />
            </AdminField>
            <AdminField label="Discount (KSH)">
              <input
                className="admin-input"
                type="number"
                min={0}
                value={form.discount || ""}
                onChange={(e) => setForm({ ...form, discount: Number(e.target.value) || 0 })}
              />
            </AdminField>
            <AdminField label="Booking Deposit (%)">
              <input
                className="admin-input"
                type="number"
                min={0}
                max={100}
                value={form.depositPercent}
                onChange={(e) => setForm({ ...form, depositPercent: Number(e.target.value) || 0 })}
              />
            </AdminField>
          </div>

          <AdminField label="Notes / Terms">
            <textarea
              className="admin-input"
              placeholder="Turnaround time, travel notes, or payment terms…"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </AdminField>

          {/* Live totals footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4A853]/30 bg-[#0B0F17] p-4">
            <div className="space-y-0.5">
              <p className="text-xs text-slate-400">
                Total Quote: <span className="text-lg font-bold text-[#F3D491]">{formatKes(total)}</span>
              </p>
              <p className="text-xs text-slate-400">
                Deposit ({form.depositPercent}%): <span className="font-semibold text-slate-200">{formatKes(depositAmount)}</span>
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl border border-white/15 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="rounded-xl bg-[#D4A853] px-4 py-2 text-xs font-semibold text-[#0A0D12] hover:bg-[#e0b869] disabled:opacity-50"
              >
                {saving ? "Saving…" : editingId ? "Save Changes" : "Save Custom Package"}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      {/* Filter pills */}
      <div className="flex flex-wrap gap-1.5">
        {(["all", "draft", "sent", "accepted", "invoiced", "declined"] as const).map((st) => (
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
            {st}
          </button>
        ))}
      </div>

      {/* Saved Custom Packages List */}
      {loading ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center text-sm text-slate-400">
          Loading custom packages…
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#161B26] p-8 text-center space-y-2">
          <p className="text-sm font-medium text-[#F5F3EE]">No custom packages yet</p>
          <p className="text-xs text-slate-400">
            Click "New Custom Package" to craft a bespoke quote or clone an existing rate card.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {filtered.map((pkg) => (
            <article
              key={pkg.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#161B26] p-4 space-y-3"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#D4A853]">{pkg.quoteNumber}</span>
                      <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", STATUS_BADGE[pkg.status])}>
                        {pkg.status}
                      </span>
                      <span className="rounded-full bg-[#3B4A6B]/40 px-2 py-0.5 text-[10px] text-slate-200">
                        {pkg.category}
                      </span>
                      {pkg.clientUid || pkg.clientEmailNormalized ? (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Client account linked
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1 text-sm sm:text-base font-bold text-[#F5F3EE]">{pkg.title}</h3>
                    <p className="text-xs text-slate-400">
                      {pkg.clientName}
                      {pkg.clientPhone ? " · " + pkg.clientPhone : ""}
                      {pkg.eventDate ? " · " + pkg.eventDate : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-base sm:text-lg font-bold text-[#F3D491] tabular-nums">{formatKes(pkg.total)}</p>
                    <p className="text-[11px] text-slate-400">Deposit: {formatKes(pkg.depositAmount)}</p>
                  </div>
                </div>

                {pkg.deliverables.length > 0 ? (
                  <ul className="space-y-1 rounded-xl bg-[#0B0F17] p-3 text-xs text-slate-300">
                    {pkg.deliverables.slice(0, 4).map((d, i) => (
                      <li key={i} className="truncate">
                        ✦ {d}
                      </li>
                    ))}
                    {pkg.deliverables.length > 4 ? (
                      <li className="text-[11px] text-slate-500">+{pkg.deliverables.length - 4} more deliverables</li>
                    ) : null}
                  </ul>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-t border-white/[0.07] pt-3">
                <button
                  type="button"
                  onClick={() => openEditForm(pkg)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => void exportCustomPackagePng(pkg)}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:border-[#D4A853]/40"
                >
                  <Download className="h-3.5 w-3.5 text-[#D4A853]" /> PNG
                </button>
                <a
                  href={buildCustomPackageWhatsAppUrl(pkg)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
                >
                  <Send className="h-3.5 w-3.5" /> WhatsApp
                </a>
                <button
                  type="button"
                  onClick={() => void handleConvertToInvoice(pkg)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#D4A853]/15 px-2.5 py-1.5 text-xs font-semibold text-[#F3D491] ring-1 ring-[#D4A853]/35 hover:bg-[#D4A853]/25"
                >
                  <FileCheck2 className="h-3.5 w-3.5" /> Convert to Invoice
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(pkg)}
                  className="ml-auto rounded-lg p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                  aria-label="Delete quote"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </AdminPage>
  );
}
