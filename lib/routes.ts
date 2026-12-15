/** Routes the portfolio actually serves. Anything else is the blue-screen lock. */
export function isPortfolioRoute(pathname: string | null | undefined) {
  if (!pathname) return true;

  const path =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;

  return path === "/" || path === "/resume";
}
