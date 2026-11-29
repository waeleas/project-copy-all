import { describe, it, expect } from "vitest";
import { autoManagerForTechnician, filterLookupItems } from "../src/lib/technician-manager";

const links = [
  { technician_id: "t1", manager_id: "m1" },
  { technician_id: "t2", manager_id: "m1" },
  { technician_id: "t2", manager_id: "m2" },
];

describe("autoManagerForTechnician", () => {
  it("يعيد المدير الوحيد عندما يكون للفني مدير واحد", () => {
    expect(autoManagerForTechnician("t1", links)).toBe("m1");
  });

  it("يعيد null عندما يكون للفني أكثر من مدير (تُترك الخانة فارغة)", () => {
    expect(autoManagerForTechnician("t2", links)).toBeNull();
  });

  it("يعيد null عندما لا يوجد مدير مرتبط بالفني", () => {
    expect(autoManagerForTechnician("t3", links)).toBeNull();
  });

  it("يعيد null عند اختيار لا يوجد أو عدم اختيار فني", () => {
    expect(autoManagerForTechnician("__none__", links)).toBeNull();
    expect(autoManagerForTechnician("", links)).toBeNull();
    expect(autoManagerForTechnician(null, links)).toBeNull();
  });

  it("يتجاهل الروابط المكررة لنفس المدير", () => {
    const dup = [
      { technician_id: "t1", manager_id: "m1" },
      { technician_id: "t1", manager_id: "m1" },
    ];
    expect(autoManagerForTechnician("t1", dup)).toBe("m1");
  });

  it("يعيد null عند غياب قائمة الروابط", () => {
    expect(autoManagerForTechnician("t1", null)).toBeNull();
  });
});

describe("filterLookupItems", () => {
  const items = [
    { id: "t1", name: "أحمد محمد علي", sap_number: "50004443" },
    { id: "t2", name: "محمد أحمد", sap_number: "12345678" },
    { id: "t3", name: "مدير بلا رقم", sap_number: null },
  ];

  it("يرشح بالاسم أثناء الكتابة", () => {
    expect(filterLookupItems(items, "أحمد").map((item) => item.id)).toEqual(["t1", "t2"]);
  });

  it("يرشح برقم SAP ويقبل الأرقام العربية", () => {
    expect(filterLookupItems(items, "٥٠٠٠٤٤٤٣").map((item) => item.id)).toEqual(["t1"]);
  });

  it("يتجاهل فرق المسافات في الاسم", () => {
    expect(filterLookupItems(items, "أحمدمحمد").map((item) => item.id)).toEqual(["t1"]);
  });

  it("يعيد كل السجلات عندما يكون البحث فارغًا", () => {
    expect(filterLookupItems(items, " ")).toHaveLength(3);
    expect(filterLookupItems(null, "أحمد")).toEqual([]);
  });
});
