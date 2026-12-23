/** Full rate card tab on the photography page. */
export const RATE_CARDS_PAGE_HREF = "/photography?panel=rates";

/** Navigate to the rate card page (use with wouter `navigate`). */
export function goToRateCardsPage(navigate: (to: string) => void): void {
  navigate(RATE_CARDS_PAGE_HREF);
}

/** Deep link to one rate-card category (and optionally one package) on the packages tab. */
export function rateCardGroupHref(groupId: string, packageIdOrName?: string): string {
  const q = new URLSearchParams({ panel: "rates", group: groupId });
  if (packageIdOrName) q.set("package", packageIdOrName);
  return `/photography?${q.toString()}`;
}

/** Photography / videography storefront paths (rate card, packages, gallery). */
export function isPhotographyMediaPath(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/photography" ||
    pathname.startsWith("/photography/") ||
    pathname === "/inspos" ||
    pathname.startsWith("/inspos/")
  );
}
