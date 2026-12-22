/** Login rate-limit: IP + tenant slug + login. Body `preHandler` da bo‘ladi. */
export function loginRateLimitKey(
  ip: string,
  body: { slug?: unknown; login?: unknown } | null | undefined
): string {
  const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
  const login = typeof body?.login === "string" ? body.login.trim().toLowerCase() : "";
  return `${ip}|${slug}|${login}`;
}
