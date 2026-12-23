import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "wouter";
import {
  BookOpen,
  CalendarCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Code2,
  Cpu,
  Database,
  ExternalLink,
  FilePlus2,
  FileSignature,
  Film,
  FolderKanban,
  FolderPlus,
  Gamepad2,
  GraduationCap,
  Heart,
  Home,
  ImageDown,
  Images,
  Inbox,
  LayoutGrid,
  Link2,
  LogOut,
  Menu,
  Palette,
  Radio,
  Receipt,
  ReceiptText,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  UserSquare2,
  Wrench,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { filterAdminNavGroups } from "@/lib/admin/adminPermissions";
import {
  ADMIN_NAV_GROUPS,
  adminNavGroupFor,
  adminNavLabel,
  type AdminNavIconKey,
  type AdminNavId,
  type AdminNavItem,
} from "@/lib/admin/constants";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { cn } from "@/lib/utils";
import "@/styles/admin-portfolio.css";

const SIDEBAR_KEY = "tm-admin-sidebar-collapsed-v2";
const GROUPS_KEY = "tm-admin-nav-groups-open-v2";

export const ADMIN_NAV_ICONS: Record<AdminNavIconKey, LucideIcon> = {
  home: Home,
  images: Images,
  folder: FolderKanban,
  folderPlus: FolderPlus,
  sparkles: Sparkles,
  film: Film,
  heart: Heart,
  inbox: Inbox,
  imageDown: ImageDown,
  users: Users,
  fileSignature: FileSignature,
  receipt: Receipt,
  filePlus: FilePlus2,
  receiptText: ReceiptText,
  calendarCheck: CalendarCheck,
  palette: Palette,
  layoutGrid: LayoutGrid,
  shieldCheck: ShieldCheck,
  bookOpen: BookOpen,
  code: Code2,
  wrench: Wrench,
  userSquare: UserSquare2,
  link: Link2,
  cpu: Cpu,
  clapperboard: Clapperboard,
  graduationCap: GraduationCap,
  database: Database,
  radio: Radio,
  gamepad: Gamepad2,
};

type Props = {
  active: AdminNavId;
  onNavigate: (id: AdminNavId) => void;
  busy: boolean;
  onDeploy: () => void;
  navBadges?: Partial<Record<AdminNavId, number>>;
  children: ReactNode;
};

export function AdminShell({ active, onNavigate, busy, onDeploy, navBadges, children }: Props) {
  const { profile, user, signOut } = useFirebaseAuth();
  const navGroups = useMemo(() => filterAdminNavGroups(profile, user?.email), [profile, user?.email]);
  const allItems = useMemo(
    () => navGroups.flatMap((g) => g.items.map((item) => ({ ...item, groupLabel: g.label, groupId: g.id }))),
    [navGroups],
  );

  const [mobileNav, setMobileNav] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(SIDEBAR_KEY) === "1";
    } catch {
      return false;
    }
  });

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(GROUPS_KEY);
      if (raw) return JSON.parse(raw) as Record<string, boolean>;
    } catch {
      /* ignore */
    }
    return Object.fromEntries(ADMIN_NAV_GROUPS.map((g) => [g.id, g.defaultOpen !== false]));
  });

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_KEY, collapsed ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    try {
      localStorage.setItem(GROUPS_KEY, JSON.stringify(openGroups));
    } catch {
      /* ignore */
    }
  }, [openGroups]);

  // Auto-open the group containing the active item so the user never loses context
  useEffect(() => {
    const activeGroup = adminNavGroupFor(active);
    if (activeGroup) {
      setOpenGroups((prev) => (prev[activeGroup.id] ? prev : { ...prev, [activeGroup.id]: true }));
    }
  }, [active]);

  // Keyboard shortcut: Ctrl+K or Cmd+K focuses quick jump search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
        requestAnimationFrame(() => searchInputRef.current?.focus());
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setSearchQuery("");
        setMobileNav(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelect = (id: AdminNavId) => {
    onNavigate(id);
    setMobileNav(false);
    setSearchOpen(false);
    setSearchQuery("");
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.groupLabel.toLowerCase().includes(q) ||
        (item.keywords ?? []).some((k) => k.toLowerCase().includes(q)),
    );
  }, [allItems, searchQuery]);

  const activeGroup = useMemo(() => navGroups.find((g) => g.items.some((i) => i.id === active)), [navGroups, active]);
  const activeLabel = adminNavLabel(active);

  // Mobile thumb-friendly bottom bar tabs (max 4 direct tabs + Menu drawer trigger)
  const mobileBottomTabs = useMemo(() => {
    const candidates: { id: AdminNavId; label: string; icon: LucideIcon; matchGroup?: string }[] = [
      { id: "studio.overview", label: "Hub", icon: Home },
      { id: "photo.photos", label: "Media", icon: Images, matchGroup: "media" },
      { id: "photo.clientGallery", label: "Clients", icon: ImageDown, matchGroup: "clients" },
      { id: "photo.rates", label: "Packages", icon: Receipt, matchGroup: "pricing" },
    ];
    return candidates.filter((c) => allItems.some((item) => item.id === c.id));
  }, [allItems]);

  const renderNavItem = (item: AdminNavItem, isCompactRail: boolean) => {
    const Icon = ADMIN_NAV_ICONS[item.icon];
    const isActive = active === item.id;
    const badge = navBadges?.[item.id];
    return (
      <li key={item.id}>
        <button
          type="button"
          title={isCompactRail ? item.label : undefined}
          onClick={() => handleSelect(item.id)}
          className={cn(
            "group relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-all min-h-[38px]",
            isCompactRail && "justify-center px-0",
            isActive
              ? "bg-[#D4A853]/[0.15] text-[#F5F3EE] ring-1 ring-[#D4A853]/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]"
              : "text-slate-400 hover:bg-white/[0.04] hover:text-[#F5F3EE]",
          )}
        >
          {isActive && !isCompactRail ? (
            <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#D4A853]" />
          ) : null}
          <Icon
            className={cn(
              "h-4 w-4 shrink-0 transition-colors",
              isActive ? "text-[#D4A853]" : "text-slate-400 group-hover:text-slate-200",
            )}
          />
          {!isCompactRail ? (
            <>
              <span className="min-w-0 flex-1 truncate">{item.label}</span>
              {typeof badge === "number" && badge > 0 ? (
                <span
                  className={cn(
                    "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
                    isActive
                      ? "bg-[#D4A853]/25 text-[#F3D491]"
                      : "bg-white/[0.06] text-slate-400 group-hover:text-slate-200",
                  )}
                >
                  {badge}
                </span>
              ) : null}
            </>
          ) : null}
        </button>
      </li>
    );
  };

  return (
    <div className="admin-portfolio-root flex min-h-screen flex-col lg:flex-row">
      {/* Desktop collapsible sidebar */}
      <aside
        className={cn(
          "hidden lg:flex lg:flex-col lg:sticky lg:top-0 lg:h-screen shrink-0 border-r border-white/[0.08] bg-[#10131A] transition-[width] duration-200 ease-out z-30",
          collapsed ? "w-[68px]" : "w-[252px]",
        )}
      >
        {/* Brand lockup */}
        <div
          className={cn(
            "flex h-14 shrink-0 items-center border-b border-white/[0.08] px-3",
            collapsed ? "justify-center" : "justify-between gap-2",
          )}
        >
          <button
            type="button"
            onClick={() => handleSelect("studio.overview")}
            className="flex min-w-0 items-center gap-2.5 text-left"
            title="TechantMedia Studio Admin"
          >
            <img
              src="/brand/techantmedia-logo.png"
              alt="TechantMedia"
              className="h-8 w-8 shrink-0 rounded-full ring-1 ring-[#D4A853]/40 bg-[#0A0D12] object-contain p-0.5"
            />
            {!collapsed ? (
              <div className="min-w-0">
                <p className="truncate text-xs font-bold tracking-wide text-[#F5F3EE]">TechantMedia</p>
                <p className="truncate text-[10px] font-medium uppercase tracking-[0.14em] text-[#D4A853]">
                  Studio Admin
                </p>
              </div>
            ) : null}
          </button>
          {!collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/[0.06] hover:text-[#F5F3EE]"
              aria-label="Collapse sidebar"
              title="Compact icon sidebar"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          ) : null}
        </div>

        {/* Nav groups */}
        <nav className="admin-sidebar-scroll flex-1 overflow-y-auto px-2 py-3 space-y-2.5" aria-label="Admin sections">
          {navGroups.map((group) => {
            const isOpen = openGroups[group.id] !== false;
            return (
              <div key={group.id}>
                {!collapsed ? (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="mb-1 flex w-full items-center justify-between gap-1 rounded-lg px-2 py-1 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500 hover:text-slate-300"
                  >
                    <span className="truncate">{group.label}</span>
                    <ChevronDown
                      className={cn("h-3.5 w-3.5 shrink-0 transition-transform duration-150", isOpen && "rotate-180")}
                    />
                  </button>
                ) : (
                  <div className="my-2 mx-2 h-px bg-white/[0.07]" />
                )}
                {(collapsed || isOpen) && (
                  <ul className="space-y-0.5">{group.items.map((item) => renderNavItem(item, collapsed))}</ul>
                )}
              </div>
            );
          })}
        </nav>

        {/* Sidebar footer: account & sign out */}
        <div className="shrink-0 border-t border-white/[0.08] p-2.5">
          {collapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCollapsed(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-white/[0.06] hover:text-[#F5F3EE]"
                aria-label="Expand sidebar"
                title="Expand sidebar"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-red-500/10 hover:text-red-300"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0F17] px-2.5 py-2 ring-1 ring-white/[0.06]">
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#F5F3EE]">
                  {profile?.email ?? user?.email ?? "Admin"}
                </p>
                <p className="text-[10px] text-slate-500">Signed in</p>
              </div>
              <button
                type="button"
                onClick={() => void signOut()}
                className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-300"
                aria-label="Sign out"
                title="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main column: sticky top utility bar + sub-nav pills + content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-[52px] lg:h-14 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#10131A]/95 px-3 sm:px-5 backdrop-blur-xl">
          {/* Left: mobile menu + breadcrumb */}
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.1] bg-[#161B26] text-slate-200 hover:border-[#D4A853]/40 lg:hidden"
              onClick={() => setMobileNav((o) => !o)}
              aria-label="Open menu"
            >
              {mobileNav ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <img
              src="/brand/techantmedia-logo.png"
              alt="TechantMedia"
              className="h-7 w-7 shrink-0 rounded-full ring-1 ring-[#D4A853]/40 bg-[#0A0D12] object-contain p-0.5 lg:hidden"
            />
            <div className="min-w-0">
              {activeGroup && active !== "studio.overview" ? (
                <p className="hidden sm:block truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4A853]/90">
                  {activeGroup.label}
                </p>
              ) : null}
              <h1 className="truncate text-sm sm:text-[15px] font-semibold text-[#F5F3EE] leading-tight">
                {activeLabel}
              </h1>
            </div>
          </div>

          {/* Right: Quick Jump Search + View Site + Deploy */}
          <div className="flex shrink-0 items-center gap-2">
            {/* Desktop Quick Jump Search */}
            <div className="relative hidden md:block w-52 lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 160)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && searchResults[0]) {
                    handleSelect(searchResults[0].id);
                  }
                }}
                placeholder="Jump to tool… (Ctrl+K)"
                className="!h-9 !min-h-0 !rounded-xl !pl-8 !pr-3 !py-1.5 !text-xs !bg-[#0B0F17] !border-white/[0.1]"
                aria-label="Jump to admin section"
              />
              {searchOpen && searchQuery.trim().length > 0 ? (
                <div className="absolute right-0 top-11 z-50 w-72 overflow-hidden rounded-xl border border-white/[0.12] bg-[#161B26] shadow-2xl">
                  {searchResults.length > 0 ? (
                    <ul className="max-h-72 overflow-y-auto py-1">
                      {searchResults.map((item) => {
                        const Icon = ADMIN_NAV_ICONS[item.icon];
                        return (
                          <li key={item.id}>
                            <button
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelect(item.id);
                              }}
                              className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs hover:bg-[#D4A853]/15"
                            >
                              <Icon className="h-3.5 w-3.5 shrink-0 text-[#D4A853]" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-medium text-[#F5F3EE]">{item.label}</p>
                                <p className="truncate text-[10px] text-slate-400">{item.groupLabel}</p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="px-3 py-3 text-xs text-slate-400">No matching admin tool.</p>
                  )}
                </div>
              ) : null}
            </div>

            <Link
              href="/"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#161B26] px-2.5 sm:px-3 text-xs font-medium text-slate-300 hover:border-white/[0.2] hover:text-[#F5F3EE]"
              title="View live website"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">View site</span>
            </Link>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#D4A853] px-3 sm:px-3.5 text-xs font-semibold text-[#0A0D12] shadow-sm transition-colors hover:bg-[#e0b869] disabled:opacity-50"
                >
                  <Rocket className="h-3.5 w-3.5 shrink-0" />
                  <span>{busy ? "Saving…" : "Deploy"}</span>
                </button>
              </AlertDialogTrigger>
              <AlertDialogContent className="border-white/10 bg-[#161B26] text-[#F5F3EE]">
                <AlertDialogHeader>
                  <AlertDialogTitle>Deploy changes to live site?</AlertDialogTitle>
                  <AlertDialogDescription className="text-slate-400">
                    This publishes your current draft to Firestore so visitors immediately see your updates.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel className="border-white/15 bg-[#0B0F17] text-slate-200 hover:bg-white/10">
                    Cancel
                  </AlertDialogCancel>
                  <AlertDialogAction
                    onClick={onDeploy}
                    className="bg-[#D4A853] text-[#0A0D12] font-semibold hover:bg-[#e0b869]"
                  >
                    Deploy now
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </header>

        {/* Compact sibling sub-navigation strip for multi-item groups */}
        {activeGroup && activeGroup.items.length > 1 ? (
          <div className="border-b border-white/[0.06] bg-[#0D1017]/90 px-3 py-2 sm:px-5">
            <div className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto">
              {activeGroup.items.map((item) => {
                const Icon = ADMIN_NAV_ICONS[item.icon];
                const isActive = active === item.id;
                const badge = navBadges?.[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition-all",
                      isActive
                        ? "bg-[#D4A853] text-[#0A0D12] font-semibold shadow-sm"
                        : "bg-[#161B26] text-slate-300 ring-1 ring-white/[0.08] hover:text-[#F5F3EE] hover:ring-white/[0.18]",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.shortLabel ?? item.label}</span>
                    {typeof badge === "number" && badge > 0 ? (
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                          isActive ? "bg-[#0A0D12]/20 text-[#0A0D12]" : "bg-white/[0.08] text-slate-300",
                        )}
                      >
                        {badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        {/* Main scrollable workspace */}
        <main className="min-w-0 flex-1">{children}</main>
      </div>

      {/* Mobile slide-over full menu drawer */}
      {mobileNav ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            aria-label="Close menu"
            onClick={() => setMobileNav(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 flex w-[300px] max-w-[86vw] flex-col border-r border-white/[0.1] bg-[#10131A] shadow-2xl">
            <div className="flex h-[52px] shrink-0 items-center justify-between border-b border-white/[0.08] px-3.5">
              <div className="flex items-center gap-2.5">
                <img
                  src="/brand/techantmedia-logo.png"
                  alt="TechantMedia"
                  className="h-7 w-7 rounded-full ring-1 ring-[#D4A853]/40 bg-[#0A0D12] object-contain p-0.5"
                />
                <div>
                  <p className="text-xs font-bold text-[#F5F3EE]">TechantMedia</p>
                  <p className="text-[10px] uppercase tracking-[0.12em] text-[#D4A853]">Studio Admin</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileNav(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"
                aria-label="Close menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Mobile drawer search */}
            <div className="shrink-0 border-b border-white/[0.07] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter menu…"
                  className="!h-9 !min-h-0 !rounded-xl !pl-8 !pr-3 !py-1.5 !text-xs !bg-[#0B0F17]"
                />
              </div>
            </div>

            {/* Drawer nav groups */}
            <nav className="admin-sidebar-scroll flex-1 overflow-y-auto px-2.5 py-3 space-y-3">
              {searchQuery.trim() ? (
                searchResults.length > 0 ? (
                  <ul className="space-y-0.5">{searchResults.map((item) => renderNavItem(item, false))}</ul>
                ) : (
                  <p className="px-2 py-4 text-xs text-slate-400">No matching section.</p>
                )
              ) : (
                navGroups.map((group) => {
                  const isOpen = openGroups[group.id] !== false;
                  return (
                    <div key={group.id}>
                      <button
                        type="button"
                        onClick={() => toggleGroup(group.id)}
                        className="mb-1 flex w-full items-center justify-between gap-1 rounded-lg px-2 py-1 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500"
                      >
                        <span>{group.label}</span>
                        <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", isOpen && "rotate-180")} />
                      </button>
                      {isOpen && (
                        <ul className="space-y-0.5">{group.items.map((item) => renderNavItem(item, false))}</ul>
                      )}
                    </div>
                  );
                })
              )}
            </nav>

            {/* Drawer footer */}
            <div className="shrink-0 border-t border-white/[0.08] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B0F17] px-3 py-2 ring-1 ring-white/[0.06]">
                <p className="truncate text-xs text-slate-300">{profile?.email ?? user?.email ?? "Admin"}</p>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-red-300 hover:bg-red-500/10"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      ) : null}

      {/* Mobile thumb-friendly fixed bottom navigation bar */}
      <nav
        aria-label="Quick admin navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.09] bg-[#10131A]/95 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div
          className="grid h-14 items-center px-1"
          style={{ gridTemplateColumns: "repeat(" + (mobileBottomTabs.length + 1) + ", minmax(0, 1fr))" }}
        >
          {mobileBottomTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              active === tab.id || (tab.matchGroup ? activeGroup?.id === tab.matchGroup : false);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelect(tab.id)}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors",
                  isActive ? "text-[#D4A853]" : "text-slate-400 hover:text-slate-200",
                )}
              >
                <Icon className={cn("h-4 w-4", isActive && "stroke-[2.25]")} />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileNav(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 py-1.5 text-[10px] font-medium transition-colors",
              mobileNav ? "text-[#D4A853]" : "text-slate-400 hover:text-slate-200",
            )}
          >
            <Menu className="h-4 w-4" />
            <span>Menu</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
