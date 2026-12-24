import { describe, expect, test } from "bun:test";
import { requiresTripDirection, tripDirectionLabel } from "../src/lib/trip-direction";

describe("attendance / departure for rental worker transport", () => {
  test("only rental worker-transport trips need attendance or departure", () => {
    expect(requiresTripDirection("rental", "نقل العاملين")).toBe(true);
    expect(requiresTripDirection("rental", "نقل عاملين")).toBe(true);
    expect(requiresTripDirection("company", "نقل العاملين")).toBe(false);
    expect(requiresTripDirection("rental", "خدمة ما بعد البيع")).toBe(false);
    expect(requiresTripDirection("rental", null)).toBe(false);
  });
  test("labels", () => {
    expect(tripDirectionLabel("attendance")).toBe("حضور");
    expect(tripDirectionLabel("departure")).toBe("انصراف");
    expect(tripDirectionLabel(null)).toBe("");
  });
});
