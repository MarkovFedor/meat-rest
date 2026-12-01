/** Shared base for both a domain root and a GitHub Pages repository subdirectory. */
export function appPath(path = ""): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\/+/, "")}`;
}
export function isAnalyticsPath(pathname: string): boolean {
  return (
    pathname.replace(/\/index\.html$/, "").replace(/\/+$/, "") ===
    appPath("analytics").replace(/\/+$/, "")
  );
}
