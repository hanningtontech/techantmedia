import { Link } from "wouter";
import { Images } from "lucide-react";
import { useFirebaseAuth, isClient } from "@/contexts/FirebaseAuthContext";
import { cn } from "@/lib/utils";

type Props = {
  variant?: "banner" | "compact";
  className?: string;
};

export function ClientAccountPromo({ variant = "banner", className }: Props) {
  const { user, profile } = useFirebaseAuth();
  const clientSignedIn = !!user && isClient(profile);

  if (variant === "compact") {
    return (
      <div
        className={cn(
          "flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#111114] px-4 py-3",
          className,
        )}
      >
        <p className="text-sm text-zinc-300">
          {clientSignedIn
            ? "Your private session gallery is ready."
            : "Shot with us? Sign in or create a free client account to access My Gallery."}
        </p>
        <Link
          href={clientSignedIn ? "/photography/my-gallery" : "/photography/account"}
          className="shrink-0 rounded-md bg-white px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-zinc-200 sm:text-sm"
        >
          {clientSignedIn ? "My Gallery" : "Client account"}
        </Link>
      </div>
    );
  }

  return (
    <section className={cn("border-y border-white/10 bg-[#111114]", className)}>
      <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-5 px-4 py-10 sm:flex-row sm:items-center sm:px-6 lg:px-8">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-white/15 bg-[#0b0b0d] text-zinc-200">
            <Images className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-500">Client Portal</p>
            <h2 className="mt-1 text-lg font-semibold text-white">Your session photos</h2>
            <p className="mt-1 max-w-xl text-sm text-zinc-400">
              {clientSignedIn
                ? "Open My Gallery to view proofs, confirm M-Pesa payment, and download your HD photos."
                : "Create a free client account to access My Gallery — preview your shots and download in full resolution after payment."}
            </p>
          </div>
        </div>
        <Link
          href={clientSignedIn ? "/photography/my-gallery" : "/photography/account"}
          className="inline-flex min-h-[42px] shrink-0 items-center rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
        >
          {clientSignedIn ? "Open My Gallery" : "Client Login / Sign Up"}
        </Link>
      </div>
    </section>
  );
}
