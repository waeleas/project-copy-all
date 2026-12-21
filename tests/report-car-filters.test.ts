import { describe, expect, it } from "bun:test";
import { carWorkDays, filterTripsByCarType, parseCarTypeFilter } from "../src/lib/report-car-filters";

const cars = [
  { plate: "111", type: "company" },
  { plate: "222", type: "rental" },
];
const trips = [
  { car_plate: "111", car_type: "company" },
  { car_plate: " 222 ", car_type: "company" },
  { car_plate: "333", car_type: "rental" },
  { car_plate: "444", car_type: null },
];

describe("report car type filter", () => {
  it("keeps every trip when no type is chosen", () => {
    expect(filterTripsByCarType(trips, cars, "all")).toHaveLength(4);
  });
  it("rental keeps rental cars, using the registered car type first", () => {
    expect(filterTripsByCarType(trips, cars, "rental").map((t) => t.car_plate.trim())).toEqual(["222", "333"]);
  });
  it("company keeps company cars and cars with no recorded type", () => {
    expect(filterTripsByCarType(trips, cars, "company").map((t) => t.car_plate)).toEqual(["111", "444"]);
  });
  it("treats an unknown filter value as all", () => {
    expect(parseCarTypeFilter("x")).toBe("all");
    expect(parseCarTypeFilter("rental")).toBe("rental");
  });
});

describe("car work days", () => {
  it("counts distinct device-local days per car", () => {
    const days = carWorkDays(
      [
        { car_plate: "111", start_at: "2026-12-01T06:00:00Z" },
        { car_plate: "111", start_at: "2026-12-01T15:00:00Z" },
        // 22:30 UTC = 00:30 next day in Cairo
        { car_plate: "111", start_at: "2026-12-01T22:30:00Z" },
        { car_plate: "222", start_at: "2026-12-05T08:00:00Z" },
        { car_plate: "222", start_at: null },
      ],
      "Africa/Cairo",
    );
    expect(days.get("111")).toBe(2);
    expect(days.get("222")).toBe(1);
  });
  it("falls back to UTC days for an invalid time zone", () => {
    const days = carWorkDays([{ car_plate: "111", start_at: "2026-12-01T22:30:00Z" }], "Not/AZone");
    expect(days.get("111")).toBe(1);
  });
});
