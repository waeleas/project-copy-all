import { describe, expect, test } from "bun:test";
import { routeConflictSummary, splitRouteCodeConflicts } from "../src/lib/car-import";

describe("rental car import route codes", () => {
  test("the same handheld code on two lines is accepted; a repeated route code is skipped", () => {
    const rows = [
      { row: { plate: "A", handheld_code: "7038", route_code: "RFCA191" } },
      { row: { plate: "A", handheld_code: "7038", route_code: "RFCA193" } },
      { row: { plate: "B", handheld_code: "7040", route_code: "RFCA191" } },
      { row: { plate: "C", handheld_code: "7041", route_code: null } },
    ];
    const { accepted, conflicts } = splitRouteCodeConflicts(rows, []);
    expect(accepted.map((a) => a.row.route_code)).toEqual(["RFCA191", "RFCA193", null]);
    expect(conflicts).toEqual([{ plate: "B", route_code: "RFCA191" }]);
  });
  test("a route code owned by another saved car is skipped, but re-uploading the same line updates it once", () => {
    const existing = [{ id: "car-1", route_code: "RFCA191" }];
    const { accepted, conflicts } = splitRouteCodeConflicts([
      { row: { plate: "A", route_code: "RFCA191" }, existingId: "car-1" },
      { row: { plate: "A", route_code: " RFCA191 " }, existingId: "car-1" },
      { row: { plate: "Z", route_code: "RFCA191" }, existingId: "car-9" },
    ], existing);
    expect(accepted.length).toBe(1);
    expect(conflicts.map((c) => c.plate)).toEqual(["A", "Z"]);
    expect(routeConflictSummary(conflicts)).toContain("Z (كود الخط RFCA191)");
    expect(routeConflictSummary([])).toBe("");
  });
});
