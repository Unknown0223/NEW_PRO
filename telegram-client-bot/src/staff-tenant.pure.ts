/** Bot faqat o‘z `BOT_TENANT_SLUG` xodimini qabul qiladi. */
export function staffTenantMatchesBot(
  userSlug: string | null | undefined,
  botSlug: string
): boolean {
  const a = (userSlug ?? "").trim().toLowerCase();
  const b = botSlug.trim().toLowerCase();
  return a.length > 0 && b.length > 0 && a === b;
}
