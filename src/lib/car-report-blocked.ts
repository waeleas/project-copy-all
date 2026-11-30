export type CarBlockFlag = { plate: string | null; blocked?: boolean | null };

// لوحات السيارات الممنوعة من التسجيل — تُستبعد من تقرير السيارات
export function blockedCarPlates(cars: CarBlockFlag[]): Set<string> {
  const plates = new Set<string>();
  for (const car of cars) {
    if (!car.blocked) continue;
    const plate = String(car.plate ?? "").trim();
    if (plate) plates.add(plate);
  }
  return plates;
}
