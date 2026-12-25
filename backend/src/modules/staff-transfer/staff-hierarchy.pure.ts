/** Xodim ierarxiyasi: bevosita rahbar va yuqoriga zanjir (sof funksiyalar). */

export type HierarchyUser = {
  id: number;
  role: string;
  manager_user_id: number | null;
  supervisor_user_id: number | null;
  is_active: boolean;
};

export type ManagerAssignmentError = "SELF" | "CYCLE" | "NOT_FOUND" | "INACTIVE";

const MAX_CHAIN = 20;

/** Bevosita rahbar: `manager_user_id`; agentda bo'sh bo'lsa — mavjud `supervisor_user_id`. */
export function directManagerId(user: HierarchyUser): number | null {
  if (user.manager_user_id != null) return user.manager_user_id;
  if (user.role === "agent" && user.supervisor_user_id != null) return user.supervisor_user_id;
  return null;
}

/** Pastdan yuqoriga zanjir (bevosita rahbar birinchi). Nofaol rahbar tashlanadi, aylana uziladi. */
export function buildManagerChain(userId: number, users: readonly HierarchyUser[]): number[] {
  const byId = new Map(users.map((x) => [x.id, x]));
  const seen = new Set<number>([userId]);
  const chain: number[] = [];
  let current = byId.get(userId);
  for (let depth = 0; current && depth < MAX_CHAIN; depth++) {
    const nextId = directManagerId(current);
    if (nextId == null || seen.has(nextId)) break;
    seen.add(nextId);
    const next = byId.get(nextId);
    if (!next) break;
    if (next.is_active) chain.push(nextId);
    current = next;
  }
  return chain;
}

/** `managerId` ni `userId` ga rahbar qilish mumkinmi; `null` — tozalash, har doim mumkin. */
export function validateManagerAssignment(
  userId: number,
  managerId: number | null,
  users: readonly HierarchyUser[]
): ManagerAssignmentError | null {
  if (managerId == null) return null;
  if (managerId === userId) return "SELF";
  const byId = new Map(users.map((x) => [x.id, x]));
  const manager = byId.get(managerId);
  if (!manager) return "NOT_FOUND";
  if (!manager.is_active) return "INACTIVE";
  // Rahbarning yuqori zanjirida xodimning o'zi bo'lsa — aylana.
  let current: HierarchyUser | undefined = manager;
  const seen = new Set<number>();
  for (let depth = 0; current && depth < MAX_CHAIN; depth++) {
    if (seen.has(current.id)) break;
    seen.add(current.id);
    const nextId = directManagerId(current);
    if (nextId == null) break;
    if (nextId === userId) return "CYCLE";
    current = byId.get(nextId);
  }
  return null;
}
