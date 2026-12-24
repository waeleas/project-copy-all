/** كود خط السير فريد لكل سيارة إيجار (كود الهاند هيلد قد يتكرر)؛ الصف المكرر يُفصل بدل إفشال الرفع كله. */
export type CarImportRow = { plate: string; route_code?: string | null };
export type ExistingRoute = { id: string; route_code: string | null };
export type RouteConflict = { plate: string; route_code: string };

const norm = (v: unknown) => String(v ?? "").trim();

export function splitRouteCodeConflicts<T extends CarImportRow>(
  rows: { row: T; existingId?: string }[],
  existing: ExistingRoute[],
) {
  // صاحب كل كود خط: معرف السيارة المسجلة، أو مفتاح الصف الجديد
  const owner = new Map<string, string>();
  for (const car of existing) {
    const code = norm(car.route_code);
    if (code) owner.set(code, car.id);
  }
  const seenInSheet = new Set<string>();
  const accepted: { row: T; existingId?: string }[] = [];
  const conflicts: RouteConflict[] = [];
  rows.forEach((item, index) => {
    const code = norm(item.row.route_code);
    if (!code) { accepted.push(item); return; }
    const key = item.existingId ?? `new:${index}`;
    const current = owner.get(code);
    if (seenInSheet.has(code) || (current && current !== key)) {
      conflicts.push({ plate: norm(item.row.plate), route_code: code });
      return;
    }
    seenInSheet.add(code);
    owner.set(code, key);
    accepted.push(item);
  });
  return { accepted, conflicts };
}

export function routeConflictSummary(conflicts: RouteConflict[], limit = 5) {
  if (!conflicts.length) return "";
  const shown = conflicts.slice(0, limit).map((c) => `${c.plate} (كود الخط ${c.route_code})`).join("، ");
  const more = conflicts.length > limit ? ` و${conflicts.length - limit} أخرى` : "";
  return `تم تخطي ${conflicts.length} صف لأن كود خط السير مكرر: ${shown}${more}`;
}
