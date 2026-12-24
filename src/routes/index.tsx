import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppShell } from "@/components/app-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, Clock, CheckCircle2, Car, Gauge, Timer, Download, Search, X } from "lucide-react";
import { formatDuration, tripDurationMs } from "@/lib/duration";
import { SapT001Export } from "@/components/sap-t001-export";
import { SapOrdersImport } from "@/components/sap-orders-import";


import { toast } from "sonner";
import { arabicError } from "@/lib/errors";
import { currentMonthRange, loadAllTripPages, tripDateBounds, tripPageRange, TRIP_PAGE_SIZE } from "@/lib/trip-list-loading";
import { tripDirectionLabel } from "@/lib/trip-direction";
import { countTripsByService, filterTripsByService, toggleServiceFilter } from "@/lib/trip-service-filters";
import { additionalRouteReportDate, tripReportDate } from "@/lib/trip-report-date";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "الرحلات — خطوط سير السيارات" },
    { name: "description", content: "متابعة رحلات خدمة ما بعد البيع ونقل العاملين وتقارير العدادات والمسارات." },
    { property: "og:title", content: "الرحلات — خطوط سير السيارات" },
    { property: "og:description", content: "متابعة رحلات الخدمة ونقل العاملين وتقارير العدادات والمسارات." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: () => <AppShell><TripsList /></AppShell>,
});

function TripsList() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const [tripNoQ, setTripNoQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [datesReady, setDatesReady] = useState(false);
  useEffect(() => {
    const month = currentMonthRange();
    setDateFrom(month.from);
    setDateTo(month.to);
    setDatesReady(true);
  }, []);
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "completed">("all");
  const [serviceFilter, setServiceFilter] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const PAGE_SIZE = TRIP_PAGE_SIZE;

  const SELECT = `
          *,
          office:offices!trips_office_id_fkey(name),
          follow_office:offices!trips_follow_office_id_fkey(name),
          manager:managers(name),
          technician:technicians(name, sap_number),
          driver:drivers(name, sap_number),
          service_type:service_types(name, pmact_type)
        `;
  // البحث النصي وفلتر نوع الخدمة يحتاجان كل الطلبات؛ غير ذلك نحمّل الصفحة المعروضة فقط
  const needsAll = !!tripNoQ.trim() || serviceFilter.length > 0;

  const { data: serviceTypes = [], error: servicesError } = useQuery({
    queryKey: ["service_types"],
    queryFn: async () => {
      const { data, error } = await supabase.from("service_types").select("id, name").order("name");
      if (error) throw error;
      return data ?? [];
    },
  });

  function applyServerFilters(q: any) {
    if (statusFilter === "open") q = q.eq("status", "open");
    if (statusFilter === "completed") q = q.neq("status", "open");
    return applyDateFilters(q);
  }

  function applyDateFilters(q: any) {
    const bounds = tripDateBounds(dateFrom, dateTo);
    if (bounds.start) q = q.gte("start_at", bounds.start);
    if (bounds.end) q = q.lte("start_at", bounds.end);
    return q;
  }

  async function fetchAllTrips() {
    return loadAllTripPages<any>(async (from, to) => {
        const { data, error } = await applyServerFilters(supabase.from("trips").select(SELECT))
          .order("start_at", { ascending: false })
          .order("id", { ascending: false })
          .range(from, to);
        if (error) throw error;
        return data ?? [];
    });
  }

  const { data: serverServiceCounts, error: serviceCountsError } = useQuery({
    queryKey: ["trips", "service-counts", statusFilter, dateFrom, dateTo, serviceTypes.map(s => s.id)],
    enabled: datesReady && !needsAll && serviceTypes.length > 0,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => Object.fromEntries(await Promise.all(serviceTypes.map(async (service) => {
      const { count, error } = await applyServerFilters(
        supabase.from("trips").select("id", { count: "exact", head: true }).eq("service_type_id", service.id),
      );
      if (error) throw error;
      return [service.id, count ?? 0];
    }))),
  });

  const { data: counts = { all: 0, open: 0, completed: 0 }, refetch: refetchCounts } = useQuery({
    queryKey: ["trips", "counts", dateFrom, dateTo],
    enabled: datesReady,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const [a, o] = await Promise.all([
        applyDateFilters(supabase.from("trips").select("id", { count: "exact", head: true })),
        applyDateFilters(supabase.from("trips").select("id", { count: "exact", head: true }).eq("status", "open")),
      ]);
      if (a.error) throw a.error;
      if (o.error) throw o.error;
      const all = a.count ?? 0, open = o.count ?? 0;
      return { all, open, completed: all - open };
    },
  });

  const { data: listData, isLoading, error: listError, refetch: refetchList } = useQuery({
    queryKey: ["trips", needsAll ? "all" : "page", statusFilter, dateFrom, dateTo, needsAll ? 0 : page],
    enabled: datesReady,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (needsAll) {
        const rows = await fetchAllTrips();
        return { rows, total: rows.length };
      }
      const { from, to } = tripPageRange(page);
      const { data, error, count } = await applyServerFilters(
        supabase.from("trips").select(SELECT, { count: "exact" }),
      )
        .order("start_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to);
      if (error) throw error;
      return { rows: data ?? [], total: count ?? 0 };
    },
  });
  const trips = listData?.rows;
  const refetch = () => { refetchList(); refetchCounts(); };


  const matchingTrips = useMemo(() => {
    if (!trips) return [];
    return trips.filter((t: any) => {
      if (statusFilter === "open" && t.status !== "open") return false;
      if (statusFilter === "completed" && t.status === "open") return false;
      if (tripNoQ.trim()) {
        const q = tripNoQ.trim().toLowerCase();
        const hay = [
          t.trip_no, t.car_code, t.car_plate, t.car_description,
          t.route_start, t.notes,
          t.office?.name, t.follow_office?.name, t.manager?.name,
          t.service_type?.name,
          t.technician?.name, t.technician?.sap_number,
          t.driver?.name, t.driver?.sap_number, t.driver_name_rental, t.driver_name, t.driver_sap,
          t.created_by_name, t.created_by_email, t.governorate_name, t.sap_order_no,
        ].map((v) => String(v ?? "").toLowerCase()).join(" | ");
        if (!hay.includes(q)) return false;
      }
      if (dateFrom) {
        if (new Date(t.start_at) < new Date(`${dateFrom}T00:00:00`)) return false;
      }
      if (dateTo) {
        const end = new Date(dateTo);
        end.setHours(23, 59, 59, 999);
        if (new Date(t.start_at) > end) return false;
      }
      return true;
    }).sort((a: any, b: any) => {
      const da = new Date(a.start_at ?? a.created_at).getTime();
      const db = new Date(b.start_at ?? b.created_at).getTime();
      return db - da;
    });
  }, [trips, tripNoQ, dateFrom, dateTo, statusFilter]);
  const filtered = useMemo(() => filterTripsByService(matchingTrips, serviceFilter), [matchingTrips, serviceFilter]);
  const serviceCounts = needsAll ? countTripsByService(matchingTrips) : serverServiceCounts;
  const allServicesCount = needsAll ? matchingTrips.length : listData?.total;

  useEffect(() => { setPage(1); }, [tripNoQ, dateFrom, dateTo, statusFilter, serviceFilter]);

  const filteredTotal = needsAll ? filtered.length : (listData?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(filteredTotal / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  useEffect(() => {
    if (listData && page > totalPages) setPage(totalPages);
  }, [listData, page, totalPages]);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const pageItems = needsAll ? filtered.slice(pageStart, pageStart + PAGE_SIZE) : filtered;

  // التصدير يحتاج كل الطلبات المطابقة، فنحمّلها عند الضغط فقط
  async function getExportTrips() {
    if (needsAll) return filtered;
    const t = toast.loading("جاري تجهيز البيانات...");
    try { return await fetchAllTrips(); } finally { toast.dismiss(t); }
  }

  function clearFilters() {
    const month = currentMonthRange();
    setTripNoQ(""); setDateFrom(month.from); setDateTo(month.to); setStatusFilter("all"); setServiceFilter([]);
  }

  // صيغة ثابتة DD/MM/YYYY — مبنية يدويًا حتى لا تتأثر بإعدادات الجهاز
  function fmtDate(v: any) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  }
  // صيغة ثابتة: يوم-اسم الشهر-سنة (مثال: 5-Oct-26) — مستقلة عن إعدادات الجهاز
  const fmtDateShort = tripReportDate;
  function fmtTime(v: any) {
    if (!v) return "";
    const d = new Date(v);
    if (isNaN(d.getTime())) return "";
    // صيغة ثابتة HH:MM:SS — مبنية يدويًا حتى لا تتأثر بإعدادات الجهاز
    const p = (n: number) => String(n).padStart(2, "0");
    return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  async function exportExcel() {
    const filtered = await getExportTrips();
    const { data: carsMaster } = await supabase.from("cars" as any).select("plate, code, acty_type");
    const actyByPlate = new Map<string, string>();
    const actyByCode = new Map<string, string>();
    ((carsMaster as any[]) ?? []).forEach((c: any) => {
      if (c.plate) actyByPlate.set(String(c.plate).trim(), c.acty_type ?? "");
      if (c.code) actyByCode.set(String(c.code).trim(), c.acty_type ?? "");
    });

    if (!filtered || filtered.length === 0) return toast.error("لا توجد بيانات للتصدير");
    const ids = filtered.map((t: any) => t.id);
    const segsAll: any[] = [];
    for (let i = 0; i < ids.length; i += 100) {
      const chunk = ids.slice(i, i + 100);
      const { data: segs, error: segErr } = await supabase
        .from("trip_segments" as any)
        .select("*")
        .in("trip_id", chunk)
        .order("sequence", { ascending: true });
      if (segErr) {
        toast.warning("تعذر تحميل بعض المسارات الإضافية؛ التقرير قد يكون ناقصًا: " + arabicError(segErr));
        break;
      }
      segsAll.push(...((segs as any[]) ?? []));
    }
    const segsByTrip: Record<string, any[]> = {};
    segsAll
      .sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0))
      .forEach((s) => {
        (segsByTrip[s.trip_id] ||= []).push(s);
      });

    type Row = Record<string, any> & { __kind: "start" | "seg" | "end" };
    const rows: Row[] = [];
    filtered.forEach((t: any) => {
      const durMs = tripDurationMs(t, Date.now());
      const totalMin = Math.floor(durMs / 60000);
      const distance = t.end_odometer != null ? t.end_odometer - t.start_odometer : null;
      const tSegs = segsByTrip[t.id] ?? [];

      const baseRow: any = {
        "رقم الطلب": t.trip_no ?? "",
        "نوع المسار": "بداية الرحلة",
        "ترتيب المسار": 0,
        "نوع السيارة": t.car_type === "rental" ? "إيجار" : "شركة",
        "الحالة": t.status === "open" ? "مفتوحة" : "مكتملة",
        "المكتب": t.office?.name ?? "",
        "نوع الخدمة": t.service_type?.name ?? "",
        "Pmact Taype": t.service_type?.pmact_type ?? "",
        "المدير المسؤول": t.manager?.name ?? "",
        "اسم متلقي الخدمة أو فنى": t.technician?.name ?? "",
        "كود ساب متلقي الخدمة أو فنى": t.technician?.sap_number ?? "",
        "اسم السائق": t.driver?.name ?? t.driver_name ?? t.driver_name_rental ?? "",
        "كود ساب السائق": t.driver?.sap_number ?? t.driver_sap ?? "",
        "كود السيارة": t.car_code ?? "",
        "رقم لوحة السيارة": t.car_plate ?? "",
        "وصف السيارة": t.car_description ?? "",
        "Acty type": actyByPlate.get(String(t.car_plate ?? "").trim()) || actyByCode.get(String(t.car_code ?? "").trim()) || "",
        "المحافظة": t.governorate_name ?? "",
        "مكتب المتابعة": t.follow_office?.name ?? "",
        "كود خط السير": t.route_code ?? "",
        "كود الجهاز": t.handheld_code ?? "",
        "حضور / انصراف": tripDirectionLabel(t.trip_direction),
        "خط السير": t.route_start ?? "",
        "قراءة العداد (كم)": t.start_odometer,
"تاريخ التسجيل": fmtDateShort(t.start_at),
        "وقت التسجيل": fmtTime(t.start_at),
        "عداد النهاية (كم)": "",
        "المسافة الكلية (كم)": "",
        "تاريخ النهاية": "",
        "وقت النهاية": "",
        "المدة (دقائق)": "",
        "المدة": "",
        "عدد المسارات الإضافية": tSegs.length,
        "منشئ الطلب": t.created_by_name ?? t.created_by_email ?? "",
        "بريد منشئ الطلب": t.created_by_email ?? "",
        "ملاحظات": "",
        "صورة العداد": t.start_photo_url ?? "",
        "تم الإنشاء": `${fmtDate(t.created_at)} ${fmtTime(t.created_at)}`.trim(),
        "آخر تحديث": t.updated_at ? `${fmtDate(t.updated_at)} ${fmtTime(t.updated_at)}`.trim() : "",
      };
      rows.push({ ...baseRow, __kind: "start" });

      tSegs.forEach((s, i) => {
        rows.push({
          ...baseRow,
          "نوع المسار": `مسار إضافي #${i + 1}`,
          "ترتيب المسار": s.sequence ?? i + 1,
          "خط السير": s.route ?? "",
          "قراءة العداد (كم)": s.odometer ?? "",
"تاريخ التسجيل": additionalRouteReportDate(t),
          "وقت التسجيل": fmtTime(s.created_at),
          "ملاحظات": s.notes ?? "",
          "صورة العداد": s.photo_url ?? "",
          "تم الإنشاء": "",
          "آخر تحديث": s.updated_at ? `${fmtDate(s.updated_at)} ${fmtTime(s.updated_at)}`.trim() : "",
          __kind: "seg",
        });
      });

      if (t.end_odometer != null) {
        rows.push({
          ...baseRow,
          "نوع المسار": "نهاية الرحلة",
          "ترتيب المسار": tSegs.length + 1,
          "قراءة العداد (كم)": t.end_odometer,
"تاريخ التسجيل": fmtDateShort(t.end_at),
          "وقت التسجيل": fmtTime(t.end_at),
          "عداد النهاية (كم)": t.end_odometer,
          "المسافة الكلية (كم)": distance ?? "",
          "تاريخ النهاية": fmtDate(t.end_at),
          "وقت النهاية": fmtTime(t.end_at),
          "المدة (دقائق)": totalMin,
          "المدة": formatDuration(durMs),
          "ملاحظات": t.notes ?? "",
          "صورة العداد": t.end_photo_url ?? "",
          "تم الإنشاء": "",
          __kind: "end",
        });
      }
    });

    if (rows.length === 0) return toast.error("لا توجد بيانات للتصدير");

    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    wb.creator = "خطوط السير";
    wb.created = new Date();
    const ws = wb.addWorksheet("الرحلات", {
      views: [{ rightToLeft: true, state: "frozen", ySplit: 3 }],
      properties: { defaultRowHeight: 20 },
    });

    const headers = Object.keys(rows[0]).filter((k) => k !== "__kind");

    // Title row
    ws.mergeCells(1, 1, 1, headers.length);
    const titleCell = ws.getCell(1, 1);
    titleCell.value = `تقرير الرحلات — ${new Date().toLocaleString("ar-EG")}`;
    titleCell.font = { name: "Calibri", size: 16, bold: true, color: { argb: "FFFFFFFF" } };
    titleCell.alignment = { horizontal: "center", vertical: "middle" };
    titleCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    ws.getRow(1).height = 32;

    // Summary row
    ws.mergeCells(2, 1, 2, headers.length);
    const openCount = filtered.filter((t: any) => t.status === "open").length;
    const doneCount = filtered.length - openCount;
    const summary = ws.getCell(2, 1);
    summary.value = `إجمالي الرحلات: ${filtered.length}   |   المفتوحة: ${openCount}   |   المكتملة: ${doneCount}`;
    summary.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FF1E3A8A" } };
    summary.alignment = { horizontal: "center", vertical: "middle" };
    summary.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFDBEAFE" } };
    ws.getRow(2).height = 22;

    // Header row
    const headerRow = ws.getRow(3);
    headers.forEach((h, i) => {
      const c = headerRow.getCell(i + 1);
      c.value = h;
      c.font = { name: "Calibri", size: 11, bold: true, color: { argb: "FFFFFFFF" } };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2563EB" } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
      c.border = {
        top: { style: "thin", color: { argb: "FF1E3A8A" } },
        bottom: { style: "medium", color: { argb: "FF1E3A8A" } },
        left: { style: "thin", color: { argb: "FF1E3A8A" } },
        right: { style: "thin", color: { argb: "FF1E3A8A" } },
      };
    });
    headerRow.height = 34;

    // Data rows
    rows.forEach((r, idx) => {
      const excelRow = ws.getRow(idx + 4);
      const isEnd = r.__kind === "end";
      const isSeg = r.__kind === "seg";
      const status = r["الحالة"];
      const zebra = idx % 2 === 0 ? "FFF8FAFC" : "FFFFFFFF";
      const kindFill = isEnd ? "FFDCFCE7" : isSeg ? "FFFEF3C7" : zebra;

      headers.forEach((h, i) => {
        const cell = excelRow.getCell(i + 1);
        cell.value = r[h] === "" || r[h] == null ? null : r[h];
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: kindFill } };
        cell.border = {
          top: { style: "hair", color: { argb: "FFCBD5E1" } },
          bottom: { style: "hair", color: { argb: "FFCBD5E1" } },
          left: { style: "hair", color: { argb: "FFCBD5E1" } },
          right: { style: "hair", color: { argb: "FFCBD5E1" } },
        };

        if (h === "الحالة") {
          const isOpen = status === "مفتوحة";
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: isOpen ? "FF92400E" : "FF166534" } };
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: isOpen ? "FFFEF3C7" : "FFDCFCE7" } };
        }
        if (h === "رقم الطلب") {
          cell.font = { name: "Consolas", size: 10, bold: true, color: { argb: "FF1E3A8A" } };
        }
        if (h === "نوع المسار") {
          cell.font = { name: "Calibri", size: 10, bold: true, color: { argb: isEnd ? "FF166534" : isSeg ? "FF92400E" : "FF1E3A8A" } };
        }
        if (typeof r[h] === "number") {
          cell.numFmt = "#,##0";
        }
      });
      excelRow.height = 22;
    });

    // Column widths
    const widths: Record<string, number> = {
      "رقم الطلب": 12,
      "نوع المسار": 16,
      "ترتيب المسار": 10,
      "نوع السيارة": 12,
      "الحالة": 12,
      "المكتب": 18,
      "نوع الخدمة": 18,
      "المدير المسؤول": 20,
      "اسم متلقي الخدمة أو فنى": 24,
      "كود ساب متلقي الخدمة أو فنى": 16,
      "اسم السائق": 22,
      "كود ساب السائق": 14,
      "كود السيارة": 12,
      "رقم لوحة السيارة": 16,
      "وصف السيارة": 22,
      "خط السير": 30,
      "قراءة العداد (كم)": 14,
      "تاريخ التسجيل": 14,
      "وقت التسجيل": 12,
      "Pmact Taype": 14,
      "Acty type": 12,
      "عداد النهاية (كم)": 14,
      "المسافة الكلية (كم)": 14,
      "تاريخ النهاية": 14,
      "وقت النهاية": 12,
      "المدة (دقائق)": 12,
      "المدة": 14,
      "منشئ الطلب": 22,
      "ملاحظات": 28,
      "تم الإنشاء": 22,
    };
    headers.forEach((h, i) => {
      ws.getColumn(i + 1).width = widths[h] ?? 18;
    });

    // AutoFilter on header row
    ws.autoFilter = {
      from: { row: 3, column: 1 },
      to: { row: 3, column: headers.length },
    };

    const buf = await wb.xlsx.writeBuffer();
    const blob = new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    a.href = url;
    a.download = `trips-${stamp}.xlsx`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("تم تصدير الملف");
  }



  const hasFilters = !!(tripNoQ || dateFrom || dateTo || statusFilter !== "all" || serviceFilter.length > 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:flex sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">الرحلات</h1>
          <p className="text-sm text-muted-foreground truncate">جميع رحلات خدمة ما بعد البيع</p>
        </div>
        <Link to="/trips/new" className="shrink-0 sm:order-last">
          <Button size="sm"><Plus className="size-4 ml-1" /> رحلة جديدة</Button>
        </Link>
        <div className="col-span-2 flex flex-wrap items-center gap-2 sm:col-auto sm:flex-nowrap">
          <SapOrdersImport onDone={() => refetch()} />
          <SapT001Export getTrips={getExportTrips} />
          <Button variant="outline" size="sm" onClick={() => exportExcel().catch(err => toast.error("تعذر تجهيز التقرير: " + arabicError(err)))}><Download className="size-4 ml-1" /> Excel</Button>
        </div>
      </div>


      <Card>
        <CardContent className="py-3 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant={statusFilter === "all" ? "default" : "outline"}
              onClick={() => setStatusFilter("all")}
            >
              الكل <Badge variant="secondary" className="ml-1">{counts.all}</Badge>
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "open" ? "default" : "outline"}
              onClick={() => setStatusFilter("open")}
              className={statusFilter === "open" ? "bg-warning text-warning-foreground hover:bg-warning/90" : ""}
            >
              <Clock className="size-3 ml-1" /> المفتوحة <Badge variant="secondary" className="ml-1">{counts.open}</Badge>
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "completed" ? "default" : "outline"}
              onClick={() => setStatusFilter("completed")}
              className={statusFilter === "completed" ? "bg-success text-success-foreground hover:bg-success/90" : ""}
            >
              <CheckCircle2 className="size-3 ml-1" /> المكتملة <Badge variant="secondary" className="ml-1">{counts.completed}</Badge>
            </Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant={serviceFilter.length === 0 ? "default" : "outline"} onClick={() => setServiceFilter([])}>
              كل الخدمات <Badge variant="secondary" className="ml-1">{isLoading ? "…" : allServicesCount ?? "…"}</Badge>
            </Button>
            {serviceTypes.map((service) => (
              <Button key={service.id} size="sm" variant={serviceFilter.includes(service.id) ? "default" : "outline"} aria-pressed={serviceFilter.includes(service.id)} onClick={() => setServiceFilter((cur) => toggleServiceFilter(cur, service.id))} className="h-auto min-h-8 max-w-full whitespace-normal text-start">
                {service.name} <Badge variant="secondary" className="ml-1 shrink-0">{needsAll && isLoading ? "…" : serviceCounts ? serviceCounts[service.id] ?? 0 : "…"}</Badge>
              </Button>
            ))}
          </div>
          {(servicesError || (!needsAll && serviceCountsError)) && <p role="alert" className="text-sm text-destructive">تعذر تحميل فلاتر الخدمات أو أعدادها: {arabicError(servicesError || serviceCountsError)}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1"><Search className="size-3" /> بحث</Label>
              <Input value={tripNoQ} onChange={(e) => setTripNoQ(e.target.value)} placeholder="ابحث برقم الطلب، اسم، كود، لوحة، مسار..." />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">من تاريخ</Label>
              <Input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} dir="ltr" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">إلى تاريخ</Label>
              <Input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} dir="ltr" />
            </div>
          </div>
          {hasFilters && (
            <div className="flex items-center justify-between text-xs text-muted-foreground pt-1">
              <span>عرض {filteredTotal} من {counts.all}</span>
              <Button size="sm" variant="ghost" onClick={clearFilters}><X className="size-3 ml-1" /> مسح الفلاتر</Button>
            </div>
          )}
        </CardContent>
      </Card>

      {isLoading && <p className="text-center py-8 text-muted-foreground">جاري التحميل...</p>}
      {listError && <p role="alert" className="text-center py-8 text-destructive">تعذر تحميل الرحلات: {arabicError(listError)}</p>}

      {!isLoading && counts.all === 0 && trips && trips.length === 0 && (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center space-y-3">
            <div className="mx-auto size-14 rounded-2xl bg-muted flex items-center justify-center">
              <Car className="size-7 text-muted-foreground" />
            </div>
            <p className="text-muted-foreground">لا توجد رحلات بعد</p>
            <Link to="/trips/new">
              <Button>ابدأ أول رحلة</Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="space-y-3">
        {pageItems.map((t: any) => (
          <Link key={t.id} to="/trips/$id" params={{ id: t.id }}>
            <Card className="hover:shadow-md transition-shadow cursor-pointer">
              <CardContent className="py-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="font-mono">#{t.trip_no}</Badge>
                      <span className="text-xs text-muted-foreground">{t.car_type === "rental" ? "إيجار" : "شركة"}</span>
                      {t.sap_order_no && (
                        <Badge className="bg-primary text-primary-foreground font-mono">
                          ساب: {t.sap_order_no}
                        </Badge>
                      )}

                    </div>
                    <div className="font-bold mt-1">{t.service_type?.name ?? "بدون نوع"}</div>
                    <div className="text-sm text-muted-foreground">{t.office?.name ?? (t.car_type === "company" ? "سيارة شركة" : "—")}</div>
                    <div className="text-sm flex items-center gap-1 mt-1">
                      <Car className="size-4 text-muted-foreground" />
                      <span className="text-muted-foreground">السيارة:</span>
                      <b>{t.car_code ?? "—"}</b>
                      <span className="text-muted-foreground">|</span>
                      <b>{t.car_plate ?? "—"}</b>
                    </div>
                  </div>
                  {t.status === "open" ? (
                    <Badge className="bg-warning text-warning-foreground"><Clock className="size-3 ml-1" /> مفتوحة</Badge>
                  ) : (
                    <Badge className="bg-success text-success-foreground"><CheckCircle2 className="size-3 ml-1" /> مكتملة</Badge>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-muted-foreground">السائق: </span>{t.driver?.name ?? t.driver_name ?? t.driver_name_rental ?? "—"}</div>
                  <div><span className="text-muted-foreground">متلقي الخدمة أو فنى: </span>{t.technician?.name ?? "—"}</div>
                  <div className="flex items-center gap-1"><Gauge className="size-4 text-muted-foreground" /> بداية: <b>{t.start_odometer}</b></div>
                  {t.end_odometer != null && (
                    <div className="flex items-center gap-1"><Gauge className="size-4 text-success" /> نهاية: <b>{t.end_odometer}</b></div>
                  )}
                  {t.end_odometer != null && (
                    <div className="flex items-center gap-1 col-span-2 bg-success/10 rounded-md px-2 py-1">
                      <Gauge className="size-4 text-success" />
                      <span className="text-muted-foreground">فرق الكيلومتر:</span>
                      <b className="text-success">{t.end_odometer - t.start_odometer} كم</b>
                    </div>
                  )}
                  <div className="flex items-center gap-1 col-span-2">
                    <Timer className="size-4 text-muted-foreground" />
                    <span className="text-muted-foreground">{t.status === "open" ? "المدة حتى الآن:" : "المدة:"}</span>
                    <b>{formatDuration(tripDurationMs(t, now))}</b>
                  </div>
                </div>
                <div className="text-xs text-muted-foreground flex justify-between">
                  <span>{new Date(t.start_at).toLocaleString("ar-EG")}</span>
                  {(t.created_by_name ?? t.created_by_email) && <span>بواسطة: {t.created_by_name ?? t.created_by_email}</span>}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      {filteredTotal > PAGE_SIZE && (
        <div className="flex items-center justify-between gap-2 pt-2">
          <div className="text-xs text-muted-foreground">
            عرض {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, filteredTotal)} من {filteredTotal}
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>السابق</Button>
            <span className="text-sm">صفحة {currentPage} / {totalPages}</span>
            <Button size="sm" variant="outline" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>التالي</Button>
          </div>
        </div>
      )}
    </div>
  );
}
