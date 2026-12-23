import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const accentRing = {
  gold: "border-[#D4A853]/35 data-[state=open]:bg-[#D4A853]/[0.08] data-[state=open]:text-[#F3D491]",
  orange: "border-[#D4A853]/35 data-[state=open]:bg-[#D4A853]/[0.08] data-[state=open]:text-[#F3D491]",
  teal: "border-teal-400/35 data-[state=open]:bg-teal-400/[0.08] data-[state=open]:text-teal-200",
  violet: "border-violet-400/35 data-[state=open]:bg-violet-400/[0.08] data-[state=open]:text-violet-200",
  slate: "border-[#3B4A6B]/50 data-[state=open]:bg-[#3B4A6B]/20 data-[state=open]:text-[#F5F3EE]",
};

type Accent = keyof typeof accentRing;

type Props = {
  title: string;
  description?: string;
  accent?: Accent;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
};

export function AdminSection({ title, description, accent = "gold", defaultOpen = true, className, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className={cn(
        "rounded-2xl border border-white/[0.09] bg-[#161B26] shadow-[0_10px_28px_-18px_rgba(0,0,0,0.75)] overflow-hidden",
        className,
      )}
    >
      <CollapsibleTrigger
        className={cn(
          "flex w-full min-w-0 items-start justify-between gap-3 px-4 py-3.5 text-left transition-colors sm:px-5",
          "hover:bg-white/[0.03] border-b border-transparent data-[state=open]:border-white/[0.08]",
          accentRing[accent],
        )}
      >
        <div className="min-w-0 flex-1 admin-prose">
          <p className="font-semibold text-[#F5F3EE]">{title}</p>
          {description ? <p className="mt-0.5 text-xs sm:text-sm text-slate-400 leading-relaxed">{description}</p> : null}
        </div>
        <ChevronDown
          className={cn("mt-0.5 h-5 w-5 shrink-0 text-[#D4A853] transition-transform duration-200", open && "rotate-180")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-4 pb-5 pt-4 sm:px-5 space-y-4 min-w-0">{children}</CollapsibleContent>
    </Collapsible>
  );
}
