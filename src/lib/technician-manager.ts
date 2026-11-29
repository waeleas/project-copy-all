/**
 * منطق اختيار المدير تلقائيًا عند اختيار الفني (متلقي الخدمة).
 * Pure وقابل للاختبار بدون الوصول لقاعدة البيانات.
 */

export interface TechnicianManagerLink {
  technician_id: string;
  manager_id: string;
}

export interface LookupItem {
  id: string;
  name?: string | null;
  sap_number?: string | number | null;
}

function normalizeLookupText(value: unknown): string {
  return String(value ?? "")
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** بحث فوري بالاسم أو رقم SAP، مع تجاهل فرق المسافات والأرقام العربية والإنجليزية. */
export function filterLookupItems<T extends LookupItem>(
  items: T[] | null | undefined,
  query: string
): T[] {
  const list = items ?? [];
  const normalizedQuery = normalizeLookupText(query);
  if (!normalizedQuery) return list;
  const compactQuery = normalizedQuery.replace(/\s+/g, "");
  return list.filter((item) => {
    const name = normalizeLookupText(item.name);
    const sap = normalizeLookupText(item.sap_number);
    return name.includes(normalizedQuery)
      || sap.includes(normalizedQuery)
      || name.replace(/\s+/g, "").includes(compactQuery)
      || sap.replace(/\s+/g, "").includes(compactQuery);
  });
}

/**
 * يعيد معرف المدير الوحيد المرتبط بالفني، أو null إذا لم يوجد مدير
 * أو وُجد أكثر من مدير (عندها تُترك الخانة فارغة للإدخال اليدوي).
 */
export function autoManagerForTechnician(
  technicianId: string | null | undefined,
  links: TechnicianManagerLink[] | null | undefined
): string | null {
  if (!technicianId || technicianId === "__none__" || !links) return null;
  const managerIds = [
    ...new Set(
      links.filter((l) => l.technician_id === technicianId).map((l) => l.manager_id)
    ),
  ];
  return managerIds.length === 1 ? (managerIds[0] ?? null) : null;
}
