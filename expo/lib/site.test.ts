import { expect, test } from "bun:test";

import { base64ToBytes, isSiteUrl, safeFileName } from "./site";

test("only the trip program opens inside the app", () => {
  expect(isSiteUrl("https://project-copy-all.lovable.app/trips/new")).toBe(true);
  expect(isSiteUrl("https://example.com/")).toBe(false);
  expect(isSiteUrl("https://project-copy-all.lovable.app.evil.com/")).toBe(false);
  expect(isSiteUrl("tel:0100")).toBe(false);
});

test("file names keep Arabic and lose path characters", () => {
  expect(safeFileName("تقرير/الرحلات.xlsx")).toBe("تقرير_الرحلات.xlsx");
  expect(safeFileName("")).toBe("file");
});

test("base64 decodes to the original bytes", () => {
  expect(Array.from(base64ToBytes("AQID"))).toEqual([1, 2, 3]);
  expect(Array.from(base64ToBytes("AQIDBA=="))).toEqual([1, 2, 3, 4]);
  expect(Array.from(base64ToBytes("AQIDBAU="))).toEqual([1, 2, 3, 4, 5]);
});
