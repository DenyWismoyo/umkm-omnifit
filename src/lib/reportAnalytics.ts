import * as XLSX from "xlsx";
import { Expense, Product, ShopProfile, Transaction } from "@/types";

export interface TopProductStat {
  productId: string;
  name: string;
  qty: number;
  revenue: number;
  profit: number;
}

export function buildDailyTrendChart(validTransactions: Transaction[]) {
  const dailyMap: Record<string, { date: string; omzet: number; laba: number }> = {};
  validTransactions.forEach((t) => {
    const day = t.date ? t.date.slice(0, 10) : "N/A";
    if (!dailyMap[day]) dailyMap[day] = { date: day, omzet: 0, laba: 0 };
    dailyMap[day].omzet += t.totalAmount || 0;
    dailyMap[day].laba += t.grossProfit || 0;
  });
  return Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
}

export function buildPeakHourChart(validTransactions: Transaction[]) {
  const hours = Array.from({ length: 24 }, (_, h) => ({
    hour: `${String(h).padStart(2, "0")}:00`,
    transaksi: 0,
    omzet: 0,
  }));
  validTransactions.forEach((t) => {
    const h = new Date(t.date).getHours();
    if (hours[h]) {
      hours[h].transaksi += 1;
      hours[h].omzet += t.totalAmount || 0;
    }
  });
  return hours.filter((h) => h.transaksi > 0);
}

export function buildPaymentMethodBreakdown(validTransactions: Transaction[]) {
  const map: Record<string, number> = { cash: 0, qris: 0, transfer: 0, debt: 0 };
  validTransactions.forEach((t) => {
    if (map[t.paymentMethod] !== undefined) {
      map[t.paymentMethod] += t.totalAmount || 0;
    }
  });
  return [
    { name: "Tunai", value: map.cash, color: "#10b981" },
    { name: "QRIS", value: map.qris, color: "#06b6d4" },
    { name: "Transfer", value: map.transfer, color: "#3b82f6" },
    { name: "Kasbon", value: map.debt, color: "#f59e0b" },
  ].filter((item) => item.value > 0);
}

export function buildProductPerformance(
  validTransactions: Transaction[],
  products: Product[]
): { topProducts: TopProductStat[]; deadStockProducts: Product[] } {
  const map = new Map<string, TopProductStat>();
  const soldIds = new Set<string>();

  validTransactions.forEach((t) => {
    (t.items || []).forEach((it) => {
      if (it.productId) soldIds.add(it.productId);
      const key = it.productId || it.productName;
      const cur = map.get(key) || {
        productId: it.productId,
        name: it.productName,
        qty: 0,
        revenue: 0,
        profit: 0,
      };
      const itemCost = (it.costPrice || 0) * (it.quantity || 0);
      cur.qty += it.quantity || 0;
      cur.revenue += it.subtotal || 0;
      cur.profit += (it.subtotal || 0) - itemCost;
      map.set(key, cur);
    });
  });

  const topProducts = Array.from(map.values())
    .sort((a, b) => b.qty - a.qty)
    .slice(0, 15);
  const deadStockProducts = products
    .filter((p) => !soldIds.has(p.id) && p.stock > 0)
    .slice(0, 20);

  return { topProducts, deadStockProducts };
}

export function exportReportExcel(params: {
  shopProfile: ShopProfile | null;
  startDate: string;
  endDate: string;
  validTransactions: Transaction[];
  filteredTransactions: Transaction[];
  filteredExpenses: Expense[];
  topProducts: TopProductStat[];
  totalRevenue: number;
  totalCost: number;
  totalGrossProfit: number;
  totalExpense: number;
  totalNetProfit: number;
}) {
  const {
    shopProfile,
    startDate,
    endDate,
    validTransactions,
    filteredTransactions,
    filteredExpenses,
    topProducts,
    totalRevenue,
    totalCost,
    totalGrossProfit,
    totalExpense,
    totalNetProfit,
  } = params;

  const wb = XLSX.utils.book_new();

  const summarySheet = XLSX.utils.json_to_sheet([
    { Metrik: "Nama Toko", Nilai: shopProfile?.shopName || "POS UMKM" },
    { Metrik: "Periode", Nilai: `${startDate} s/d ${endDate}` },
    { Metrik: "Total Transaksi Valid", Nilai: validTransactions.length },
    { Metrik: "Total Omzet (Rp)", Nilai: totalRevenue },
    { Metrik: "Total HPP / Modal (Rp)", Nilai: totalCost },
    { Metrik: "Laba Kotor (Rp)", Nilai: totalGrossProfit },
    { Metrik: "Total Pengeluaran Operasional (Rp)", Nilai: totalExpense },
    { Metrik: "Laba Bersih Akhir (Rp)", Nilai: totalNetProfit },
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, "Ringkasan Laba Rugi");

  const trxSheet = XLSX.utils.json_to_sheet(
    filteredTransactions.map((t) => ({
      "No Faktur": t.invoiceNumber,
      Status: t.status === "cancelled" ? "VOID" : t.status.toUpperCase(),
      Tanggal: new Date(t.date).toLocaleString("id-ID"),
      Kasir: t.cashierName || shopProfile?.ownerName || "Admin",
      Pelanggan: t.customerName || "Umum",
      Metode: t.paymentMethod.toUpperCase(),
      Item: t.itemCount,
      Subtotal: t.subtotal,
      Diskon: t.discount,
      Pajak: t.taxAmount,
      "Total Omzet": t.totalAmount,
      "Modal (HPP)": t.totalCost,
      "Laba Kotor": t.grossProfit,
      "Alasan Void": t.voidReason || "",
    }))
  );
  XLSX.utils.book_append_sheet(wb, trxSheet, "Transaksi");

  const expSheet = XLSX.utils.json_to_sheet(
    filteredExpenses.map((e) => ({
      Tanggal: new Date(e.date).toLocaleDateString("id-ID"),
      Kategori: e.category,
      Keterangan: e.description,
      Nominal: e.amount,
      Metode: e.paymentMethod || "cash",
    }))
  );
  XLSX.utils.book_append_sheet(wb, expSheet, "Pengeluaran");

  const topSheet = XLSX.utils.json_to_sheet(
    topProducts.map((p, i) => ({
      Peringkat: i + 1,
      "Nama Produk": p.name,
      "Terjual (Unit)": p.qty,
      "Total Omzet": p.revenue,
      "Estimasi Laba": p.profit,
    }))
  );
  XLSX.utils.book_append_sheet(wb, topSheet, "Produk Terlaris");

  XLSX.writeFile(
    wb,
    `Laporan_Lengkap_${(shopProfile?.shopName || "POS_UMKM").replace(/\s+/g, "_")}_${startDate}_${endDate}.xlsx`
  );
}

export function exportReportCsv(
  filteredTransactions: Transaction[],
  startDate: string,
  endDate: string
): boolean {
  if (filteredTransactions.length === 0) return false;
  const headers = [
    "No Faktur",
    "Status",
    "Tanggal",
    "Jumlah Item",
    "Metode",
    "Pelanggan",
    "Total Omzet",
    "HPP",
    "Laba Kotor",
  ];
  const rows = filteredTransactions.map((t) => [
    `"${t.invoiceNumber}"`,
    `"${t.status === "cancelled" ? "VOID" : "VALID"}"`,
    `"${new Date(t.date).toLocaleString("id-ID")}"`,
    t.itemCount,
    `"${t.paymentMethod.toUpperCase()}"`,
    `"${t.customerName || "Umum"}"`,
    t.totalAmount,
    t.totalCost,
    t.grossProfit,
  ]);
  const csvContent =
    "data:text/csv;charset=utf-8," +
    [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
  const link = document.createElement("a");
  link.setAttribute("href", encodeURI(csvContent));
  link.setAttribute("download", `Laporan_POS_${startDate}_${endDate}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
