/**
 * Routes that use the classic portfolio chrome (loader, nav, cursor, overlays).
 * The home page ("/") is the editor redesign and renders without it.
 */
export function isPortfolioRoute(pathname: string | null | undefined) {
  if (!pathname) return true;

  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  return path === "/classic" || path === "/resume";
}
