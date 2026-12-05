/** Login / JWT: faqat faol va ishdan chiqarilmagan akkaunt. */
export function isLoginAccountOpen(user: {
  is_active: boolean;
  dismissed_at: Date | string | null | undefined;
}): boolean {
  if (!user.is_active) return false;
  if (user.dismissed_at != null) return false;
  return true;
}
