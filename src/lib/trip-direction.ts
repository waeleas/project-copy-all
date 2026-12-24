/** رحلة نقل العاملين بسيارة إيجار يجب أن تكون حضورًا أو انصرافًا. */
export type TripDirection = "attendance" | "departure";

export const TRIP_DIRECTIONS: { value: TripDirection; label: string }[] = [
  { value: "attendance", label: "حضور" },
  { value: "departure", label: "انصراف" },
];

export function isWorkerTransportService(name?: string | null) {
  const n = (name ?? "").replace(/\s+/g, " ").trim();
  return n === "نقل عاملين" || n === "نقل العاملين";
}

export function requiresTripDirection(carType?: string | null, serviceName?: string | null) {
  return carType === "rental" && isWorkerTransportService(serviceName);
}

export function tripDirectionLabel(value?: string | null) {
  return TRIP_DIRECTIONS.find((d) => d.value === value)?.label ?? "";
}
