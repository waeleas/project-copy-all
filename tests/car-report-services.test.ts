import { expect, test } from "bun:test";
import { carReportServices } from "../src/lib/car-report-services";

test("lists all worked services without duplicates", () => {
  const names = ["خدمة ما بعد البيع", "نقل عاملين", "مكتبية وساعات", "نقل عاملين"];
  expect(carReportServices(names.map((name) => ({ car_plate: "8926", service_type: { name } }))).get("8926"))
    .toBe([...new Set(names)].sort().join("، "));
});
test("keeps cars separate and lists only the supplied period/service trips", () => {
  expect([...carReportServices([
    { car_plate: " 8926 ", service_type: { name: "نقل عاملين" } },
    { car_plate: "1234", service_type: { name: "مكتبية وساعات" } },
  ])]).toEqual([["8926", "نقل عاملين"], ["1234", "مكتبية وساعات"]]);
});
test("marks missing services without guessing", () => {
  expect(carReportServices([{ car_plate: "8926", service_type: null }]).get("8926")).toBe("غير محدد");
});
