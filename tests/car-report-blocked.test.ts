import { expect, test } from "bun:test";
import { blockedCarPlates } from "../src/lib/car-report-blocked";

test("collects only blocked car plates, trimmed", () => {
  const plates = blockedCarPlates([
    { plate: " 295ج س ر ", blocked: true },
    { plate: "8926م ط ف", blocked: false },
    { plate: null, blocked: true },
    { plate: "7596 م د ى", blocked: true },
  ]);
  expect([...plates]).toEqual(["295ج س ر", "7596 م د ى"]);
});

test("returns an empty set when no car is blocked", () => {
  expect(blockedCarPlates([{ plate: "8926م ط ف", blocked: false }]).size).toBe(0);
});
