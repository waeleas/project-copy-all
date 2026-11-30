type ServiceTrip = { car_plate: string | null; service_type?: { name: string } | null };

export function carReportServices(trips: ServiceTrip[]) {
  const services = new Map<string, Set<string>>();
  for (const trip of trips) {
    const plate = trip.car_plate?.trim();
    if (!plate) continue;
    const names = services.get(plate) ?? new Set<string>();
    names.add(trip.service_type?.name.trim() || "غير محدد");
    services.set(plate, names);
  }
  return new Map([...services].map(([plate, names]) => [plate, [...names].sort().join("، ")]));
}
