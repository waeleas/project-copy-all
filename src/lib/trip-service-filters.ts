export type ServiceTrip = { service_type_id?: string | null };

/** يقبل خدمة واحدة أو عدة خدمات؛ "all" أو قائمة فارغة تعني كل الخدمات. */
export function filterTripsByService<T extends ServiceTrip>(trips: T[], serviceId: string | string[]) {
  const ids = Array.isArray(serviceId) ? serviceId : serviceId === "all" ? [] : [serviceId];
  if (!ids.length) return trips;
  const wanted = new Set(ids);
  return trips.filter((trip) => !!trip.service_type_id && wanted.has(trip.service_type_id));
}

/** الضغط على خدمة يضيفها للاختيار، والضغط عليها مرة أخرى يزيلها. */
export function toggleServiceFilter(selected: string[], serviceId: string) {
  return selected.includes(serviceId) ? selected.filter((id) => id !== serviceId) : [...selected, serviceId];
}

export function countTripsByService(trips: ServiceTrip[]) {
  const counts: Record<string, number> = {};
  for (const trip of trips) {
    if (trip.service_type_id) counts[trip.service_type_id] = (counts[trip.service_type_id] ?? 0) + 1;
  }
  return counts;
}
