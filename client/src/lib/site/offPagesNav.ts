/** Other services kept out of the photography-first primary navigation (still public). */
export const SECONDARY_SERVICE_NAV_LINKS = [
  { href: "/development", label: "Development" },
  { href: "/tutoring", label: "NCLEX Tutoring" },
] as const;

/** Direct-access pages not listed in the primary site navigation group. */
export const OFF_PAGE_NAV_LINKS = [
  { href: "/game", label: "Block game (play)" },
  { href: "/extraction", label: "Data extraction" },
  { href: "/simulation", label: "Block game simulation" },
  { href: "/livestream", label: "Livestream" },
] as const;
