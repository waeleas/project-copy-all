// قواعد تقارير الكيلومترات: نوع السيارة (شركة/إيجار) وعدد أيام العمل بتوقيت الجهاز.
export type CarTypeFilter = "all" | "company" | "rental";

type CarMaster = { plate: string | null; type?: string | null };
type TypedTrip = { car_plate: string | null; car_type?: string | null };
type DatedTrip = { car_plate: string | null; start_at: string | null };

export function normalizeCarType(value: unknown): "company" | "rental" {
  return value === "rental" ? "rental" : "company";
}

export function parseCarTypeFilter(value: unknown): CarTypeFilter {
  return value === "company" || value === "rental" ? value : "all";
}

/** نوع السيارة من بياناتها المسجلة أولًا، ثم من الرحلة إن لم تكن مسجلة. */
export function filterTripsByCarType<T extends TypedTrip>(trips: T[], cars: CarMaster[], filter: CarTypeFilter): T[] {
  if (filter === "all") return trips;
  const typeByPlate = new Map<string, string | null | undefined>();
  for (const car of cars) {
    const plate = String(car.plate ?? "").trim();
    if (plate) typeByPlate.set(plate, car.type);
  }
  return trips.filter((trip) => {
    const plate = String(trip.car_plate ?? "").trim();
    const type = typeByPlate.has(plate) ? typeByPlate.get(plate) : trip.car_type;
    return normalizeCarType(type) === filter;
  });
}

/** يعيد دالة تحوّل الوقت إلى يوم (YYYY-MM-DD) حسب المنطقة الزمنية للجهاز؛ UTC عند منطقة غير صالحة. */
export function localDayKeyFor(timeZone: string | null | undefined): (iso: string | null | undefined) => string | null {
  let formatter: Intl.DateTimeFormat;
  try {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "UTC", year: "numeric", month: "2-digit", day: "2-digit" });
  } catch {
    formatter = new Intl.DateTimeFormat("en-CA", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit" });
  }
  return (iso) => {
    if (!iso) return null;
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return null;
    return formatter.format(date);
  };
}

/** عدد الأيام المختلفة التي عملت فيها كل سيارة خلال الفترة. */
export function carWorkDays(trips: DatedTrip[], timeZone: string | null | undefined): Map<string, number> {
  const dayKey = localDayKeyFor(timeZone);
  const days = new Map<string, Set<string>>();
  for (const trip of trips) {
    const plate = String(trip.car_plate ?? "").trim();
    const day = dayKey(trip.start_at);
    if (!plate || !day) continue;
    const set = days.get(plate) ?? new Set<string>();
    set.add(day);
    days.set(plate, set);
  }
  return new Map([...days].map(([plate, set]) => [plate, set.size]));
}
