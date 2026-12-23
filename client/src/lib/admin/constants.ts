/** Primary owner — Google or email link only (no password on admin login). */
export const SUPER_ADMIN_EMAIL = "hanningtonkuria5@gmail.com";

export type AdminNavId =
  | "studio.overview"
  | "site.brand"
  | "site.home"
  | "offpages.extraction"
  | "offpages.livestream"
  | "offpages.blockGame"
  | "dev.projects"
  | "dev.skills"
  | "dev.story"
  | "xai.header"
  | "xai.links"
  | "xai.skills"
  | "xai.caseStudies"
  | "photo.hero"
  | "photo.categories"
  | "photo.categoryNew"
  | "photo.photos"
  | "photo.inspos"
  | "photo.video"
  | "photo.rates"
  | "photo.booking"
  | "photo.contracts"
  | "photo.clients"
  | "photo.clientGallery"
  | "photo.inbox"
  | "photo.customPackages"
  | "photo.invoices"
  | "tutor.overview"
  | "settings.admins";

export type AdminNavIconKey =
  | "home"
  | "images"
  | "folder"
  | "folderPlus"
  | "sparkles"
  | "film"
  | "heart"
  | "inbox"
  | "imageDown"
  | "users"
  | "fileSignature"
  | "receipt"
  | "filePlus"
  | "receiptText"
  | "calendarCheck"
  | "palette"
  | "layoutGrid"
  | "shieldCheck"
  | "bookOpen"
  | "code"
  | "wrench"
  | "userSquare"
  | "link"
  | "cpu"
  | "clapperboard"
  | "graduationCap"
  | "database"
  | "radio"
  | "gamepad";

export type AdminNavItem = {
  id: AdminNavId;
  label: string;
  shortLabel?: string;
  icon: AdminNavIconKey;
  keywords?: string[];
};

export type AdminNavGroup = {
  id: string;
  label: string;
  accent: "gold" | "orange" | "teal" | "violet" | "slate";
  defaultOpen?: boolean;
  items: AdminNavItem[];
};

export const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    id: "hub",
    label: "Studio Hub",
    accent: "gold",
    defaultOpen: true,
    items: [
      {
        id: "studio.overview",
        label: "Overview",
        shortLabel: "Hub",
        icon: "home",
        keywords: ["dashboard", "home", "stats", "shortcuts", "summary"],
      },
    ],
  },
  {
    id: "media",
    label: "Portfolio & Media",
    accent: "gold",
    defaultOpen: true,
    items: [
      {
        id: "photo.photos",
        label: "Gallery photos",
        shortLabel: "Photos",
        icon: "images",
        keywords: ["upload", "pictures", "portfolio", "shoot"],
      },
      {
        id: "photo.categories",
        label: "Categories",
        icon: "folder",
        keywords: ["albums", "collections", "wedding", "portraits"],
      },
      {
        id: "photo.categoryNew",
        label: "Add category",
        icon: "folderPlus",
        keywords: ["new category", "create album"],
      },
      {
        id: "photo.hero",
        label: "Hero slideshow",
        icon: "sparkles",
        keywords: ["banner", "slides", "cover", "top"],
      },
      {
        id: "photo.video",
        label: "Videography",
        shortLabel: "Video",
        icon: "film",
        keywords: ["tmp films", "reels", "youtube", "films"],
      },
      {
        id: "photo.inspos",
        label: "Client inspos",
        icon: "heart",
        keywords: ["moodboard", "inspiration", "saved"],
      },
    ],
  },
  {
    id: "clients",
    label: "Clients & Delivery",
    accent: "teal",
    defaultOpen: true,
    items: [
      {
        id: "photo.inbox",
        label: "Studio inbox",
        shortLabel: "Inbox",
        icon: "inbox",
        keywords: ["briefs", "inquiries", "mpesa", "payments", "messages", "leads"],
      },
      {
        id: "photo.invoices",
        label: "Invoices & receipts",
        shortLabel: "Invoices",
        icon: "receiptText",
        keywords: ["invoice", "receipt", "billing", "mpesa", "payment", "balance"],
      },
      {
        id: "photo.clientGallery",
        label: "Client galleries",
        shortLabel: "Galleries",
        icon: "imageDown",
        keywords: ["delivery", "downloads", "proofing", "unlock"],
      },
      {
        id: "photo.clients",
        label: "Client accounts",
        icon: "users",
        keywords: ["access", "login", "customers"],
      },
      {
        id: "photo.contracts",
        label: "Contracts & releases",
        icon: "fileSignature",
        keywords: ["agreements", "signed", "legal"],
      },
    ],
  },
  {
    id: "pricing",
    label: "Packages & Pricing",
    accent: "gold",
    defaultOpen: true,
    items: [
      {
        id: "photo.rates",
        label: "Rate cards & packages",
        shortLabel: "Packages",
        icon: "receipt",
        keywords: ["prices", "poster", "png", "tiers", "cost", "ksh"],
      },
      {
        id: "photo.customPackages",
        label: "Custom packages",
        shortLabel: "Custom",
        icon: "filePlus",
        keywords: ["quote", "bespoke", "custom", "proposal", "package"],
      },
      {
        id: "photo.booking",
        label: "Booking & process",
        icon: "calendarCheck",
        keywords: ["schedule", "steps", "whatsapp"],
      },
    ],
  },
  {
    id: "site",
    label: "Site & Brand",
    accent: "slate",
    defaultOpen: false,
    items: [
      {
        id: "site.brand",
        label: "Brand & contact",
        icon: "palette",
        keywords: ["logo", "phone", "email", "socials", "whatsapp", "instagram"],
      },
      {
        id: "site.home",
        label: "Home page cards",
        icon: "layoutGrid",
        keywords: ["landing", "services", "cards"],
      },
      {
        id: "settings.admins",
        label: "Admin accounts",
        icon: "shieldCheck",
        keywords: ["permissions", "team", "roles", "users"],
      },
    ],
  },
  {
    id: "other",
    label: "Other Services",
    accent: "violet",
    defaultOpen: false,
    items: [
      {
        id: "dev.story",
        label: "Dev · Page & story",
        icon: "bookOpen",
        keywords: ["development", "bio", "cv"],
      },
      {
        id: "dev.projects",
        label: "Dev · Projects",
        icon: "code",
        keywords: ["software", "apps", "portfolio"],
      },
      {
        id: "dev.skills",
        label: "Dev · Skills",
        icon: "wrench",
        keywords: ["tech stack", "languages"],
      },
      {
        id: "xai.header",
        label: "xAI · Profile & CV",
        icon: "userSquare",
        keywords: ["video portfolio", "resume"],
      },
      {
        id: "xai.links",
        label: "xAI · Links",
        icon: "link",
      },
      {
        id: "xai.skills",
        label: "xAI · Skills",
        icon: "cpu",
      },
      {
        id: "xai.caseStudies",
        label: "xAI · Case studies",
        icon: "clapperboard",
      },
      {
        id: "tutor.overview",
        label: "NCLEX tutoring",
        icon: "graduationCap",
        keywords: ["students", "quizzes", "tutor"],
      },
      {
        id: "offpages.extraction",
        label: "Data extraction",
        icon: "database",
      },
      {
        id: "offpages.livestream",
        label: "Livestream countdown",
        icon: "radio",
      },
      {
        id: "offpages.blockGame",
        label: "Block game",
        icon: "gamepad",
      },
    ],
  },
];

export const ALL_ADMIN_NAV_IDS: AdminNavId[] = ADMIN_NAV_GROUPS.flatMap((g) => g.items.map((i) => i.id));

export function isAdminNavId(value: string | null | undefined): value is AdminNavId {
  if (!value) return false;
  return ALL_ADMIN_NAV_IDS.includes(value as AdminNavId);
}

export function isSuperAdminEmail(email: string | null | undefined): boolean {
  return (email ?? "").trim().toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();
}

export function adminNavLabel(id: AdminNavId): string {
  for (const g of ADMIN_NAV_GROUPS) {
    const item = g.items.find((i) => i.id === id);
    if (item) return item.label;
  }
  return "Admin";
}

export function adminNavGroupFor(id: AdminNavId): AdminNavGroup | undefined {
  return ADMIN_NAV_GROUPS.find((g) => g.items.some((i) => i.id === id));
}
