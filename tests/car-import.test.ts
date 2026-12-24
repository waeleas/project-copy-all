import { describe, expect, test } from "bun:test";
import { handheldConflictSummary, splitHandheldConflicts } from "../src/lib/car-import";

describe("rental car import handheld codes", () => {
  test("a code repeated inside the sheet keeps the first car and skips the rest", () => {
    const rows = [
      { row: { plate: "A", handheld_code: "H1" } },
      { row: { plate: "B", handheld_code: "H1" } },
      { row: { plate: "C", handheld_code: "H2" } },
      { row: { plate: "D", handheld_code: null } },
      { row: { plate: "E", handheld_code: "" } },
    ];
    const { accepted, conflicts } = splitHandheldConflicts(rows, []);
    expect(accepted.map((a) => a.row.plate)).toEqual(["A", "C", "D", "E"]);
    expect(conflicts).toEqual([{ plate: "B", handheld_code: "H1" }]);
  });
  test("a code owned by another saved car is skipped, but re-uploading the same car is accepted", () => {
    const existing = [{ id: "car-1", handheld_code: "H1" }];
    const { accepted, conflicts } = splitHandheldConflicts([
      { row: { plate: "A", handheld_code: "H1" }, existingId: "car-1" },
      { row: { plate: "Z", handheld_code: " H1 " } },
    ], existing);
    expect(accepted.map((a) => a.row.plate)).toEqual(["A"]);
    expect(conflicts).toEqual([{ plate: "Z", handheld_code: "H1" }]);
    expect(handheldConflictSummary(conflicts)).toContain("Z (كود H1)");
    expect(handheldConflictSummary([])).toBe("");
  });
});
