/** كود الهاند هيلد فريد لكل سيارة؛ هذه الدالة تفصل صفوف الشيت التي يتكرر فيها الكود بدل إفشال الرفع كله. */
export type CarImportRow = { plate: string; handheld_code?: string | null };
export type ExistingHandheld = { id: string; handheld_code: string | null };
export type HandheldConflict = { plate: string; handheld_code: string };

const norm = (v: unknown) => String(v ?? "").trim();

export function splitHandheldConflicts<T extends CarImportRow>(
  rows: { row: T; existingId?: string }[],
  existing: ExistingHandheld[],
) {
  // صاحب كل كود: معرف السيارة المسجلة، أو مفتاح الصف الجديد
  const owner = new Map<string, string>();
  for (const car of existing) {
    const code = norm(car.handheld_code);
    if (code) owner.set(code, car.id);
  }
  const accepted: { row: T; existingId?: string }[] = [];
  const conflicts: HandheldConflict[] = [];
  rows.forEach((item, index) => {
    const code = norm(item.row.handheld_code);
    if (!code) { accepted.push(item); return; }
    const key = item.existingId ?? `new:${index}`;
    const current = owner.get(code);
    if (current && current !== key) {
      conflicts.push({ plate: norm(item.row.plate), handheld_code: code });
      return;
    }
    owner.set(code, key);
    accepted.push(item);
  });
  return { accepted, conflicts };
}

export function handheldConflictSummary(conflicts: HandheldConflict[], limit = 5) {
  if (!conflicts.length) return "";
  const shown = conflicts.slice(0, limit).map((c) => `${c.plate} (كود ${c.handheld_code})`).join("، ");
  const more = conflicts.length > limit ? ` و${conflicts.length - limit} أخرى` : "";
  return `تم تخطي ${conflicts.length} صف لأن كود الهاند هيلد مكرر: ${shown}${more}`;
}
