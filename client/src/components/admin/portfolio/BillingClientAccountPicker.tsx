import { useEffect, useState } from "react";
import { UserCheck, Users } from "lucide-react";
import { AdminField } from "@/components/admin/shared/AdminField";
import {
  listBillingClientAccounts,
  normalizeClientEmail,
  type BillingClientAccount,
} from "@/lib/tech-media/studioBilling";

type Props = {
  clientUid?: string;
  clientEmail: string;
  onAssign: (account: BillingClientAccount | null) => void;
};

/** Admin selector that links a custom package or invoice to a registered client account. */
export function BillingClientAccountPicker({ clientUid, clientEmail, onAssign }: Props) {
  const [accounts, setAccounts] = useState<BillingClientAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listBillingClientAccounts()
      .then((rows) => {
        if (!cancelled) setAccounts(rows);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const normalized = normalizeClientEmail(clientEmail);
  const linked =
    (clientUid ? accounts.find((a) => a.uid === clientUid) : undefined) ??
    (normalized ? accounts.find((a) => normalizeClientEmail(a.email) === normalized) : undefined);
  const selectedValue = clientUid && accounts.some((a) => a.uid === clientUid) ? clientUid : "";

  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#0B0F17] p-3">
      <AdminField label="Assign to client account">
        <select
          className="admin-input"
          value={selectedValue}
          disabled={loading || failed}
          onChange={(e) => {
            const account = accounts.find((a) => a.uid === e.target.value) ?? null;
            onAssign(account);
          }}
        >
          <option value="">
            {loading
              ? "Loading client accounts…"
              : failed
                ? "Could not load client accounts"
                : accounts.length === 0
                  ? "No registered client accounts yet"
                  : "Not linked — enter client details manually"}
          </option>
          {accounts.map((a) => (
            <option key={a.uid} value={a.uid}>
              {(a.name || a.username || "Client") + (a.email ? " · " + a.email : "")}
            </option>
          ))}
        </select>
      </AdminField>
      <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-slate-400">
        {linked ? (
          <>
            <UserCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span>
              Linked to <span className="text-emerald-300">{linked.name || linked.username || linked.email}</span>. It
              appears in their My Gallery account, where they can view and download it.
            </span>
          </>
        ) : normalized ? (
          <>
            <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4A853]" />
            <span>
              Any signed-in client whose account email is <span className="text-slate-200">{normalized}</span> will see
              this in their account.
            </span>
          </>
        ) : (
          <>
            <Users className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span>Pick a registered client, or enter their account email so they can access it after signing in.</span>
          </>
        )}
      </p>
    </div>
  );
}
