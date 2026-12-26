/** Login cookie / JWT siz ochiladigan token sahifalar. */
export function isPublicCapabilityPath(pathname: string): boolean {
  return (
    pathname === "/face-bridge" ||
    pathname.startsWith("/face-bridge/") ||
    pathname === "/res-report" ||
    pathname.startsWith("/res-report/")
  );
}
