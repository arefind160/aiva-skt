import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  ClipboardCheck,
  FileSpreadsheet,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
} from 'lucide-react';
import {
  CompanyEntity,
  PartInboundLog,
  PartReplacementLog,
  ProductCatalogItem,
  SPARE_PART_CATEGORIES,
  SparePartCategory,
  SparePartItem,
  StockOpnameRecord,
  SupplierEntity,
  VaultEntry,
} from '../types/vault';
import { useI18n } from '../utils/i18n';
import { formatCurrencyIdr } from '../utils/storage';
import { exportCsvRows } from '../utils/accountingHelpers';
import { InlineClientFilter } from './InlineClientFilter';

function getWarrantyStatusInfo(expiryDate: string): {
  label: string;
  state: 'none' | 'expired' | 'expiring' | 'active';
  toneClass: string;
  daysLeft: number | null;
} {
  if (!expiryDate) {
    return {
      label: 'Tanpa garansi',
      state: 'none',
      toneClass: 'text-slate-500 dark:text-zinc-500',
      daysLeft: null,
    };
  }
  const target = new Date(`${expiryDate}T00:00:00`).getTime();
  if (Number.isNaN(target)) {
    return {
      label: expiryDate,
      state: 'active',
      toneClass: 'text-slate-600 dark:text-slate-400',
      daysLeft: null,
    };
  }
  const days = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
  if (days < 0) {
    return {
      label: `Habis ${Math.abs(days)} hr lalu`,
      state: 'expired',
      toneClass: 'text-red-600 dark:text-red-400',
      daysLeft: days,
    };
  }
  if (days <= 30) {
    return {
      label: `Sisa ${days} hari`,
      state: 'expiring',
      toneClass: 'text-amber-700 dark:text-amber-400',
      daysLeft: days,
    };
  }
  return {
    label: `Aktif (${days} hr)`,
    state: 'active',
    toneClass: 'text-emerald-700 dark:text-emerald-400',
    daysLeft: days,
  };
}

/* ============================================================================
 * 1. STOK GUDANG & PERSEDIAAN FISIK (inv_stock)
 * ========================================================================== */
export function InventoryStockView({
  parts,
  productCatalog = [],
  canEdit = true,
  canRecordInbound = true,
  canRecordOutbound = true,
  onOpenCatalog,
  onEditPart,
  onDeletePart,
  onAddPartInbound,
  onAddPartOutbound,
  onOpenReorder,
}: {
  parts: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  canEdit?: boolean;
  canRecordInbound?: boolean;
  canRecordOutbound?: boolean;
  onOpenCatalog?: () => void;
  onEditPart: (part: SparePartItem) => void;
  onDeletePart: (partId: string) => void;
  onAddPartInbound: (partId?: string) => void;
  onAddPartOutbound: (partId?: string) => void;
  onOpenReorder?: () => void;
}) {
  const { t } = useI18n();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<SparePartCategory | 'all'>('all');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const catalogByPartId = useMemo(() => {
    const map = new Map<string, ProductCatalogItem>();
    for (const item of productCatalog) {
      if (item.linkedSparePartId && !map.has(item.linkedSparePartId)) {
        map.set(item.linkedSparePartId, item);
      }
    }
    return map;
  }, [productCatalog]);

  const filteredParts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return parts.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (onlyLowStock && p.stockQty > p.minStock) return false;
      if (q) {
        const linkedSku = catalogByPartId.get(p.id)?.sku ?? '';
        const hay = [
          linkedSku,
          p.partCode,
          p.name,
          p.brandModel,
          p.location,
          p.category,
          p.supplierName,
          p.supplierInvoice,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [parts, categoryFilter, onlyLowStock, search, catalogByPartId]);

  const totalUnits = parts.reduce((acc, p) => acc + p.stockQty, 0);
  const totalValue = parts.reduce((acc, p) => acc + p.stockQty * p.unitPrice, 0);
  const lowStockCount = parts.filter((p) => p.stockQty <= p.minStock).length;

  const handleExportCsv = () => {
    const headers = [
      'Kode Part',
      'SKU Katalog',
      'Nama Barang',
      'Kategori',
      'Merek / Model',
      'Stok Fisik',
      'Stok Min',
      'Satuan',
      'Lokasi Rak',
      'Harga Beli Satuan',
      'Total Nilai Stok',
      'Supplier',
      'No. Invoice Supplier',
      'Berakhir Garansi',
    ];
    const rows = filteredParts.map((p) => [
      p.partCode,
      catalogByPartId.get(p.id)?.sku ?? '',
      p.name,
      p.category,
      p.brandModel,
      p.stockQty,
      p.minStock,
      p.unit,
      p.location,
      p.unitPrice,
      p.stockQty * p.unitPrice,
      p.supplierName,
      p.supplierInvoice,
      p.supplierWarrantyExpiry,
    ]);
    exportCsvRows(`stok-inventaris-${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              {t('Inventory & Stok · Pemantauan Stok Fisik Gudang', 'Inventory & Stock · Warehouse Tracking')}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              {t('Stok Gudang & Persediaan Fisik', 'Warehouse Stock & Spare Parts')}
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {t(
                'Pantau saldo fisik gudang, batas stok minimum, dan lokasi rak. Pembuatan data master produk & kode SKU dilakukan terpusat di Master Katalog SKU.',
                'Monitor physical stock balances, minimum reorder thresholds, and rack locations. Manage SKU master definitions centrally in the Product Catalog.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor CSV', 'Export CSV')}
            </button>
            {onOpenCatalog && (
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <PackageCheck className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                {t('Master Katalog SKU', 'Master SKU Catalog')}
              </button>
            )}
            {canRecordInbound && (
              <button
                type="button"
                onClick={() => onAddPartInbound()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <ArrowDownLeft className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                Barang Masuk
              </button>
            )}
            {canRecordOutbound && (
              <button
                type="button"
                onClick={() => onAddPartOutbound()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap"
              >
                <ArrowUpRight className="h-4 w-4" />
                Keluar &amp; Ganti Part
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total SKU Terdaftar</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {parts.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Stok Fisik</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {totalUnits}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Nilai Modal Stok Gudang</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(totalValue)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-400">SKU Di Bawah Minimum</span>
              {lowStockCount > 0 && onOpenReorder && (
                <button
                  type="button"
                  onClick={onOpenReorder}
                  className="text-xs font-medium text-amber-700 hover:underline dark:text-amber-400"
                >
                  Restock →
                </button>
              )}
            </div>
            <div
              className={`mt-1.5 text-2xl font-semibold tabular-nums ${
                lowStockCount > 0
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {lowStockCount}
            </div>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode SKU, nama komponen, merek, supplier, lokasi rak..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as SparePartCategory | 'all')}
                aria-label="Filter kategori spare part"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Kategori Komponen</option>
                {SPARE_PART_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center md:col-span-3">
              <button
                type="button"
                onClick={() => setOnlyLowStock((v) => !v)}
                className={`h-10 w-full rounded-xl border px-3 text-xs font-medium transition-colors ${
                  onlyLowStock
                    ? 'border-amber-500 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/40 dark:text-amber-300'
                    : 'border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200'
                }`}
              >
                {onlyLowStock ? 'Menampilkan Stok Menipis' : 'Filter Stok Menipis'}
              </button>
            </div>
          </div>
        </div>

        {/* Stock Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filteredParts.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Boxes className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada data stok gudang yang sesuai
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tambahkan produk hardware melalui Master Katalog SKU atau catat Barang Masuk.
              </p>
              {onOpenCatalog && (
                <button
                  type="button"
                  onClick={onOpenCatalog}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <PackageCheck className="h-4 w-4" />
                  Buka Master Katalog SKU
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Produk &amp; Kode SKU</th>
                    <th className="py-3 pr-4">Lokasi &amp; Supplier</th>
                    <th className="py-3 pr-4">Stok Gudang</th>
                    <th className="py-3 pr-4 text-right">Nilai Modal Stok</th>
                    {canEdit && <th className="py-3 pr-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filteredParts.map((part) => {
                    const isOut = part.stockQty <= 0;
                    const isLow = part.stockQty <= part.minStock;
                    const linkedCatalog = catalogByPartId.get(part.id);

                    return (
                      <tr key={part.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3.5 pl-4 pr-4">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {part.name}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
                            <span className="font-mono font-semibold text-zinc-800 dark:text-brand-300">
                              {linkedCatalog?.sku || part.partCode}
                            </span>
                            {linkedCatalog?.sku && part.partCode && linkedCatalog.sku !== part.partCode && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono text-[11px]">{part.partCode}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{part.category}</span>
                            {part.brandModel && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{part.brandModel}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-xs">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {part.location || 'Gudang Internal'}
                          </div>
                          <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                            {part.supplierName || 'Supplier belum dicatat'}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="flex items-baseline gap-1">
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                isOut
                                  ? 'text-red-600 dark:text-red-400'
                                  : isLow
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-zinc-900 dark:text-zinc-100'
                              }`}
                            >
                              {part.stockQty}
                            </span>
                            <span className="text-xs text-slate-600 dark:text-slate-400">
                              {part.unit}
                            </span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                            <span className="tabular-nums">Min. {part.minStock} {part.unit}</span>
                            {isOut ? (
                              <span className="font-medium text-red-600 dark:text-red-400"> · Habis</span>
                            ) : isLow ? (
                              <span className="font-medium text-amber-700 dark:text-amber-400"> · Menipis</span>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 text-right">
                          <div className="text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(part.stockQty * part.unitPrice)}
                          </div>
                          <div className="mt-0.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                            @ {formatCurrencyIdr(part.unitPrice)} / {part.unit}
                          </div>
                        </td>
                        {canEdit && (
                          <td className="py-3.5 pr-4 text-right">
                            {confirmDeleteId === part.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeletePart(part.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditPart(part)}
                                  title="Edit master spare part"
                                  aria-label="Edit master spare part"
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(part.id)}
                                  title="Hapus master spare part"
                                  aria-label="Hapus master spare part"
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 2. BARANG MASUK / PEMBELIAN DARI SUPPLIER (inv_inbound)
 * ========================================================================== */
export function InventoryInboundView({
  inboundLogs,
  productCatalog = [],
  canEdit = true,
  onAddPartInbound,
  onDeleteInboundLog,
}: {
  inboundLogs: PartInboundLog[];
  productCatalog?: ProductCatalogItem[];
  canEdit?: boolean;
  onAddPartInbound: (partId?: string) => void;
  onDeleteInboundLog: (logId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const catalogByPartId = useMemo(() => {
    const map = new Map<string, ProductCatalogItem>();
    for (const item of productCatalog) {
      if (item.linkedSparePartId && !map.has(item.linkedSparePartId)) {
        map.set(item.linkedSparePartId, item);
      }
    }
    return map;
  }, [productCatalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return inboundLogs;
    return inboundLogs.filter((log) => {
      const resolvedSku = log.sku || catalogByPartId.get(log.partId)?.sku || '';
      return [
        resolvedSku,
        log.partCode,
        log.partName,
        log.supplierName,
        log.supplierContact,
        log.invoiceNo,
        log.notes,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [inboundLogs, search, catalogByPartId]);

  const totalQtyIn = filtered.reduce((acc, l) => acc + l.qty, 0);
  const totalSpend = filtered.reduce((acc, l) => acc + l.qty * l.unitPrice, 0);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Inventory &amp; Stok · Penerimaan Barang</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} Transaksi</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalQtyIn} Unit Masuk</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">Total Modal Beli {formatCurrencyIdr(totalSpend)}</span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Barang Masuk &amp; Pembelian Supplier
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Riwayat penerimaan spare part ke gudang internal lengkap dengan data supplier, nomor invoice, biaya modal beli, dan garansi dari supplier.
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => onAddPartInbound()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <ArrowDownLeft className="h-4 w-4" />
              Catat Barang Masuk
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Transaksi Masuk</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {filtered.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Unit Masuk Gudang</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              +{totalQtyIn}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Biaya Modal Beli</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {formatCurrencyIdr(totalSpend)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative max-w-lg">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama part, kode SKU, nama supplier, atau nomor invoice..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ArrowDownLeft className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada riwayat pembelian / part masuk dari supplier
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onAddPartInbound()}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Plus className="h-4 w-4" />
                  Catat Barang Masuk
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Tanggal &amp; Invoice</th>
                    <th className="py-3 pr-4">Komponen &amp; Qty Masuk</th>
                    <th className="py-3 pr-4">Data Supplier</th>
                    <th className="py-3 pr-4">Garansi Supplier</th>
                    <th className="py-3 pr-4 text-right">Harga Modal / Unit</th>
                    <th className="py-3 pr-4 text-right">Total Modal Beli</th>
                    {canEdit && <th className="py-3 pr-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filtered.map((log) => {
                    const warrantyStatus = getWarrantyStatusInfo(log.supplierWarrantyExpiry);
                    const displaySku = log.sku || catalogByPartId.get(log.partId)?.sku || log.partCode;
                    return (
                      <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pl-4 pr-4 text-xs">
                          <div className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                            {log.purchaseDate || '—'}
                          </div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {log.invoiceNo || 'Tanpa No. Invoice'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {log.partName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 font-mono text-xs">
                            <span className="font-semibold text-zinc-700 dark:text-brand-300">
                              {displaySku}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                              +{log.qty} masuk
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {log.supplierName || '—'}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {log.supplierContact || log.notes || '—'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                            {log.supplierWarrantyMonths > 0
                              ? `${log.supplierWarrantyMonths} bln · s.d. ${log.supplierWarrantyExpiry || '—'}`
                              : 'Non-garansi'}
                          </div>
                          <div className={`text-xs font-medium ${warrantyStatus.toneClass}`}>
                            {warrantyStatus.label}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                          {formatCurrencyIdr(log.unitPrice)}
                        </td>
                        <td className="py-3 pr-4 text-right text-xs font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(log.qty * log.unitPrice)}
                        </td>
                        {canEdit && (
                          <td className="py-3 pr-4 text-right">
                            {confirmDeleteId === log.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteInboundLog(log.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(log.id)}
                                title="Hapus riwayat barang masuk"
                                className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 3. BARANG KELUAR & LOG PERGANTIAN PART KLIEN (inv_outbound)
 * ========================================================================== */
export function InventoryOutboundView({
  replacementLogs,
  spareParts = [],
  productCatalog = [],
  companies,
  entries,
  activeCompanyId,
  onChangeActiveCompany,
  canEdit = true,
  onAddPartOutbound,
  onEditReplacementLog,
  onDeleteReplacementLog,
  onViewAsset,
}: {
  replacementLogs: PartReplacementLog[];
  spareParts?: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  companies: CompanyEntity[];
  entries: VaultEntry[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
  canEdit?: boolean;
  onAddPartOutbound: (partId?: string) => void;
  onEditReplacementLog: (log: PartReplacementLog) => void;
  onDeleteReplacementLog: (logId: string) => void;
  onViewAsset?: (entry: VaultEntry) => void;
}) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);
  const entryMap = useMemo(() => new Map(entries.map((e) => [e.id, e])), [entries]);
  const partCostMap = useMemo(() => new Map(spareParts.map((p) => [p.id, p.unitPrice])), [spareParts]);
  const catalogByPartId = useMemo(() => {
    const map = new Map<string, ProductCatalogItem>();
    for (const item of productCatalog) {
      if (item.linkedSparePartId && !map.has(item.linkedSparePartId)) {
        map.set(item.linkedSparePartId, item);
      }
    }
    return map;
  }, [productCatalog]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return replacementLogs.filter((log) => {
      if (activeCompanyId !== 'all' && log.companyId !== activeCompanyId) return false;
      if (!q) return true;
      const clientName = log.companyId ? companyMap.get(log.companyId) ?? '' : '';
      const linkedAssetName = log.assetEntryId ? entryMap.get(log.assetEntryId)?.name ?? '' : '';
      const resolvedSku = log.sku || catalogByPartId.get(log.partId)?.sku || '';
      return [
        resolvedSku,
        log.partCode,
        log.partName,
        log.partSerialNumber,
        log.assetLabel,
        log.invoiceNumber ?? '',
        log.installedBy,
        log.installationNotes,
        clientName,
        linkedAssetName,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [replacementLogs, activeCompanyId, companyMap, entryMap, search, catalogByPartId]);

  const activeClientName =
    activeCompanyId === 'all' ? null : companyMap.get(activeCompanyId) ?? 'Klien Terpilih';
  const totalQtyOut = filtered.reduce((acc, l) => acc + l.qty, 0);
  const totalCostOut = filtered.reduce(
    (acc, l) => acc + l.qty * (l.costPrice ?? partCostMap.get(l.partId) ?? 0),
    0
  );
  const totalSalesOut = filtered.reduce((acc, l) => acc + l.qty * (l.sellingPrice ?? 0), 0);
  const totalMarginOut = totalSalesOut - totalCostOut;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Inventory &amp; Stok · Pengeluaran &amp; Pemasangan</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{filtered.length} Log Pergantian</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{totalQtyOut} Unit Terpasang</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Total Harga Jual {formatCurrencyIdr(totalSalesOut)}
              </span>
              {activeClientName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-brand-700 dark:text-brand-400">
                    Klien: {activeClientName}
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Barang Keluar &amp; Log Pergantian Part Klien
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Catatan pengeluaran stok gudang ke perangkat aset klien lengkap dengan perhitungan harga jual manual, modal HPP, serta garansi part dan pemasangan.
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={() => onAddPartOutbound()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <ArrowUpRight className="h-4 w-4" />
              Keluarkan &amp; Ganti Part
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Log Pergantian Part</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {filtered.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Unit Keluar</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {totalQtyOut}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Modal Keluar (HPP)</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
              {formatCurrencyIdr(totalCostOut)}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total Harga Jual Klien</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(totalSalesOut)}
            </div>
            <div
              className={`mt-0.5 text-xs tabular-nums ${
                totalMarginOut >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              Margin {totalMarginOut > 0 ? '+' : ''}
              {formatCurrencyIdr(totalMarginOut)}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1 max-w-lg">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari perusahaan klien, perangkat aset, komponen, S/N, atau teknisi..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <InlineClientFilter
              companies={companies}
              value={activeCompanyId}
              onChange={onChangeActiveCompany}
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ArrowUpRight className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada riwayat pengeluaran atau pergantian part untuk klien
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => onAddPartOutbound()}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Plus className="h-4 w-4" />
                  Catat Pengeluaran &amp; Pergantian Part
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Tanggal Ganti</th>
                    <th className="py-3 pr-4">Perusahaan Klien &amp; Aset</th>
                    <th className="py-3 pr-4">Komponen &amp; S/N Part</th>
                    <th className="py-3 pr-4 text-right">Harga Jual &amp; Modal</th>
                    <th className="py-3 pr-4">Garansi Part</th>
                    <th className="py-3 pr-4">Pemasangan &amp; Garansi Pasang</th>
                    {canEdit && <th className="py-3 pr-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filtered.map((log) => {
                    const clientName = log.companyId
                      ? companyMap.get(log.companyId) ?? 'Klien Terhapus'
                      : 'Umum / Internal';
                    const linkedAsset = log.assetEntryId ? entryMap.get(log.assetEntryId) : undefined;
                    const partWarranty = getWarrantyStatusInfo(log.partWarrantyExpiry);
                    const installWarranty = getWarrantyStatusInfo(log.installWarrantyExpiry);
                    const unitCost = log.costPrice ?? partCostMap.get(log.partId) ?? 0;
                    const unitSell = log.sellingPrice ?? 0;
                    const totalCost = log.qty * unitCost;
                    const totalSell = log.qty * unitSell;

                    return (
                      <tr key={log.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pl-4 pr-4 text-xs">
                          <div className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                            {log.replacementDate || '—'}
                          </div>
                          <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                            -{log.qty} keluar
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {clientName}
                          </div>
                          <div className="mt-0.5 text-zinc-600 dark:text-zinc-300">
                            {linkedAsset && onViewAsset ? (
                              <button
                                type="button"
                                onClick={() => onViewAsset(linkedAsset)}
                                className="text-left text-brand-700 hover:underline dark:text-brand-400"
                              >
                                {log.assetLabel || linkedAsset.name}
                              </button>
                            ) : (
                              <span>
                                {log.assetLabel || 'Perangkat Klien'}
                                {log.invoiceNumber ? (
                                  <span className="ml-1.5 font-mono text-[11px] font-medium text-brand-700 dark:text-brand-400">
                                    ({log.invoiceNumber})
                                  </span>
                                ) : null}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {log.partName}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-zinc-700 dark:text-brand-300">
                              {log.sku || catalogByPartId.get(log.partId)?.sku || log.partCode}
                            </span>
                            {log.partSerialNumber && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>S/N: {log.partSerialNumber}</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right text-xs">
                          <div className="font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                            {formatCurrencyIdr(totalSell)}
                          </div>
                          <div className="mt-0.5 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                            @ {formatCurrencyIdr(unitSell)} · Modal {formatCurrencyIdr(totalCost)}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                            {log.partWarrantyMonths > 0
                              ? `${log.partWarrantyMonths} bln · s.d. ${log.partWarrantyExpiry || '—'}`
                              : 'Tanpa garansi part'}
                          </div>
                          <div className={`text-xs font-medium ${partWarranty.toneClass}`}>
                            {partWarranty.label}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {log.installedBy || 'Teknisi Internal'}
                            {log.installationDate ? (
                              <span className="ml-1.5 font-mono text-xs font-normal text-slate-600 dark:text-slate-400">
                                ({log.installationDate})
                              </span>
                            ) : null}
                          </div>
                          <div className="mt-0.5 text-xs">
                            <span className="font-mono text-zinc-600 dark:text-zinc-300">
                              {log.installWarrantyMonths > 0
                                ? `Garansi pasang ${log.installWarrantyMonths} bln (s.d. ${log.installWarrantyExpiry || '—'})`
                                : 'Tanpa garansi pasang'}
                            </span>
                            {log.installWarrantyExpiry && (
                              <span className={`ml-1.5 font-medium ${installWarranty.toneClass}`}>
                                · {installWarranty.label}
                              </span>
                            )}
                          </div>
                          {log.installationNotes && (
                            <div className="mt-0.5 line-clamp-1 text-xs text-slate-600 dark:text-slate-400">
                              {log.installationNotes}
                            </div>
                          )}
                        </td>
                        {canEdit && (
                          <td className="py-3 pr-4 text-right">
                            {confirmDeleteId === log.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteReplacementLog(log.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                                >
                                  Hapus
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                                >
                                  Batal
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => onEditReplacementLog(log)}
                                  title="Edit log pergantian part"
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(log.id)}
                                  title="Hapus log pergantian"
                                  className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 4. PERINGATAN STOK & PERENCANAAN RESTOCK (inv_reorder)
 * ========================================================================== */
export function InventoryReorderView({
  parts,
  productCatalog = [],
  canEdit = true,
  canRecordInbound = true,
  onAddPartInbound,
  onEditPart,
}: {
  parts: SparePartItem[];
  productCatalog?: ProductCatalogItem[];
  canEdit?: boolean;
  canRecordInbound?: boolean;
  onAddPartInbound: (partId: string) => void;
  onEditPart: (part: SparePartItem) => void;
}) {
  const [filterMode, setFilterMode] = useState<'critical' | 'approaching' | 'all'>('critical');

  const catalogByPartId = useMemo(() => {
    const map = new Map<string, ProductCatalogItem>();
    for (const item of productCatalog) {
      if (item.linkedSparePartId && !map.has(item.linkedSparePartId)) {
        map.set(item.linkedSparePartId, item);
      }
    }
    return map;
  }, [productCatalog]);

  const categorized = useMemo(() => {
    const outOfStock = parts.filter((p) => p.stockQty === 0);
    const belowMin = parts.filter((p) => p.stockQty > 0 && p.stockQty <= p.minStock);
    const approaching = parts.filter(
      (p) => p.stockQty > p.minStock && p.stockQty <= p.minStock + 2
    );
    return { outOfStock, belowMin, approaching };
  }, [parts]);

  const rows = useMemo(() => {
    const list =
      filterMode === 'critical'
        ? parts.filter((p) => p.stockQty <= p.minStock)
        : filterMode === 'approaching'
          ? parts.filter((p) => p.stockQty <= p.minStock + 2)
          : parts;
    return [...list].sort((a, b) => a.stockQty - a.minStock - (b.stockQty - b.minStock));
  }, [parts, filterMode]);

  const estimatedTotalRestockCost = rows.reduce((acc, p) => {
    const targetStock = Math.max(p.minStock * 2, p.minStock + 2);
    const orderQty = Math.max(0, targetStock - p.stockQty);
    return acc + orderQty * p.unitPrice;
  }, 0);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Inventory &amp; Stok · Perencanaan Pembelian Ulang
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Peringatan Stok Minimum &amp; Restock
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Daftar komponen yang habis, menyentuh batas minimum, atau mendekati ambang restock beserta estimasi biaya order ulang ke supplier.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Stok Habis (0 Unit)</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-red-600 dark:text-red-400">
              {categorized.outOfStock.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Di Bawah / Sama Min.</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {categorized.belowMin.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Mendekati Batas Min.</div>
            <div className="mt-1.5 text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
              {categorized.approaching.length}
            </div>
          </div>
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Estimasi Modal Restock</div>
            <div className="mt-1.5 text-xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
              {formatCurrencyIdr(estimatedTotalRestockCost)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-950/80">
            <button
              type="button"
              onClick={() => setFilterMode('critical')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                filterMode === 'critical'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
              }`}
            >
              Perlu Restock Segera ({categorized.outOfStock.length + categorized.belowMin.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('approaching')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                filterMode === 'approaching'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
              }`}
            >
              Termasuk Mendekati Min. ({categorized.outOfStock.length + categorized.belowMin.length + categorized.approaching.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                filterMode === 'all'
                  ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-100'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400'
              }`}
            >
              Semua SKU ({parts.length})
            </button>
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {rows.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <AlertTriangle className="mx-auto h-7 w-7 text-emerald-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Seluruh stok berada di atas batas minimum aman
              </p>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                Tidak ada komponen yang membutuhkan pembelian mendesak saat ini.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Komponen &amp; SKU</th>
                    <th className="py-3 pr-4">Status Stok</th>
                    <th className="py-3 pr-4">Saran Order</th>
                    <th className="py-3 pr-4">Supplier Rekomendasi</th>
                    <th className="py-3 pr-4 text-right">Estimasi Modal Beli</th>
                    {(canEdit || canRecordInbound) && <th className="py-3 pr-4 text-right">Tindakan</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {rows.map((part) => {
                    const targetStock = Math.max(part.minStock * 2, part.minStock + 2);
                    const recommendedQty = Math.max(0, targetStock - part.stockQty);
                    const estCost = recommendedQty * part.unitPrice;
                    const isEmpty = part.stockQty === 0;
                    const isLow = part.stockQty > 0 && part.stockQty <= part.minStock;

                    return (
                      <tr key={part.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pl-4 pr-4">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {part.name}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-slate-600 dark:text-slate-400">
                            <span className="font-semibold text-zinc-800 dark:text-brand-300">
                              {catalogByPartId.get(part.id)?.sku || part.partCode}
                            </span>{' '}
                            · {part.category}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-mono tabular-nums">
                            <span
                              className={`font-semibold ${
                                isEmpty
                                  ? 'text-red-600 dark:text-red-400'
                                  : isLow
                                    ? 'text-amber-700 dark:text-amber-400'
                                    : 'text-zinc-900 dark:text-zinc-100'
                              }`}
                            >
                              {part.stockQty} {part.unit}
                            </span>
                            <span className="text-slate-500"> / Min. {part.minStock}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                            {isEmpty
                              ? 'Habis total — segera order'
                              : isLow
                                ? 'Menyentuh batas minimum'
                                : part.stockQty <= part.minStock + 2
                                  ? 'Mendekati batas minimum'
                                  : 'Stok aman'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums">
                          {recommendedQty > 0 ? (
                            <span className="font-semibold text-brand-700 dark:text-brand-400">
                              +{recommendedQty} {part.unit}
                            </span>
                          ) : (
                            <span className="text-slate-500">0</span>
                          )}
                          <div className="font-sans text-xs text-slate-600 dark:text-slate-400">
                            Target stok {targetStock} {part.unit}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {part.supplierName || 'Belum ada supplier'}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {part.supplierContact || '—'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-right text-xs font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                          {formatCurrencyIdr(estCost)}
                        </td>
                        {(canEdit || canRecordInbound) && (
                          <td className="py-3 pr-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => onEditPart(part)}
                                  className="rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                                >
                                  Atur Min.
                                </button>
                              )}
                              {canRecordInbound && (
                                <button
                                  type="button"
                                  onClick={() => onAddPartInbound(part.id)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-brand-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                                >
                                  <ArrowDownLeft className="h-3.5 w-3.5" />
                                  Order Masuk
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 5. STOK OPNAME & AUDIT FISIK GUDANG (inv_opname)
 * ========================================================================== */
export function InventoryOpnameView({
  opnames,
  canEdit = true,
  onAddOpname,
  onDeleteOpname,
}: {
  opnames: StockOpnameRecord[];
  canEdit?: boolean;
  onAddOpname: () => void;
  onDeleteOpname: (opnameId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return opnames;
    return opnames.filter((o) =>
      [o.partCode, o.partName, o.auditor, o.reason, o.opnameDate].join(' ').toLowerCase().includes(q)
    );
  }, [opnames, search]);

  const matchedCount = opnames.filter((o) => o.difference === 0).length;
  const discrepancyCount = opnames.filter((o) => o.difference !== 0).length;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
              <span>Inventory &amp; Stok · Rekonsiliasi Gudang</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{opnames.length} Catatan Audit</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {matchedCount} Sesuai
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-amber-700 dark:text-amber-400">
                {discrepancyCount} Selisih
              </span>
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Stok Opname &amp; Audit Fisik
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Bandingkan stok tercatat di sistem dengan hasil hitung fisik di rak gudang. Pencatatan opname otomatis menyelaraskan jumlah stok terbaru.
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddOpname}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <ClipboardCheck className="h-4 w-4" />
              Catat Stok Opname
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative max-w-lg">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kode part, nama barang, nama auditor, atau keterangan selisih..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ClipboardCheck className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Belum ada riwayat stok opname
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={onAddOpname}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Plus className="h-4 w-4" />
                  Catat Stok Opname Pertama
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Tanggal Opname</th>
                    <th className="py-3 pr-4">Komponen &amp; SKU</th>
                    <th className="py-3 pr-4 text-right">Stok Sistem</th>
                    <th className="py-3 pr-4 text-right">Hitung Fisik</th>
                    <th className="py-3 pr-4 text-right">Selisih</th>
                    <th className="py-3 pr-4">Auditor &amp; Keterangan</th>
                    {canEdit && <th className="py-3 pr-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                      <td className="py-3 pl-4 pr-4 font-mono text-xs tabular-nums text-zinc-900 dark:text-zinc-100">
                        {item.opnameDate}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100">
                          {item.partName}
                        </div>
                        <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                          {item.partCode}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                        {item.systemQty}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {item.physicalQty}
                      </td>
                      <td className="py-3 pr-4 text-right font-mono text-xs font-semibold tabular-nums">
                        {item.difference === 0 ? (
                          <span className="text-emerald-700 dark:text-emerald-400">0 (Sesuai)</span>
                        ) : item.difference > 0 ? (
                          <span className="text-brand-700 dark:text-brand-400">
                            +{item.difference}
                          </span>
                        ) : (
                          <span className="text-red-600 dark:text-red-400">{item.difference}</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-xs">
                        <div className="font-medium text-zinc-800 dark:text-zinc-200">
                          {item.auditor || 'Tim Gudang'}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {item.reason || '—'}
                        </div>
                      </td>
                      {canEdit && (
                        <td className="py-3 pr-4 text-right">
                          {confirmDeleteId === item.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteOpname(item.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-medium text-white"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              title="Hapus catatan opname"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 6. PEMANTAUAN GARANSI PART, SUPPLIER & PEMASANGAN (inv_warranty)
 * ========================================================================== */
interface WarrantyRow {
  id: string;
  sourceType: 'supplier' | 'client_part' | 'client_install';
  sourceLabel: string;
  partName: string;
  partCode: string;
  partyName: string;
  reference: string;
  startDate: string;
  months: number;
  expiryDate: string;
}

export function InventoryWarrantyView({
  inboundLogs,
  replacementLogs,
  companies,
  activeCompanyId,
  onChangeActiveCompany,
}: {
  inboundLogs: PartInboundLog[];
  replacementLogs: PartReplacementLog[];
  companies: CompanyEntity[];
  activeCompanyId: string;
  onChangeActiveCompany?: (companyId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'supplier' | 'client_part' | 'client_install'>(
    'all'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'expiring' | 'expired' | 'active'>('all');

  const companyMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);

  const allWarrantyRows = useMemo<WarrantyRow[]>(() => {
    const list: WarrantyRow[] = [];

    for (const log of inboundLogs) {
      if (!log.supplierWarrantyExpiry && log.supplierWarrantyMonths <= 0) continue;
      list.push({
        id: `w_sup_${log.id}`,
        sourceType: 'supplier',
        sourceLabel: 'Garansi Supplier (RMA)',
        partName: log.partName,
        partCode: log.partCode,
        partyName: log.supplierName || 'Supplier',
        reference: log.invoiceNo || 'Invoice Pembelian',
        startDate: log.purchaseDate,
        months: log.supplierWarrantyMonths,
        expiryDate: log.supplierWarrantyExpiry,
      });
    }

    for (const log of replacementLogs) {
      if (activeCompanyId !== 'all' && log.companyId !== activeCompanyId) continue;
      const clientName = log.companyId ? companyMap.get(log.companyId) ?? 'Klien' : 'Umum';
      if (log.partWarrantyExpiry || log.partWarrantyMonths > 0) {
        list.push({
          id: `w_prt_${log.id}`,
          sourceType: 'client_part',
          sourceLabel: 'Garansi Part Klien',
          partName: log.partName,
          partCode: log.partCode,
          partyName: `${clientName} · ${log.assetLabel}`,
          reference: log.partSerialNumber ? `S/N: ${log.partSerialNumber}` : 'Tanpa S/N',
          startDate: log.replacementDate,
          months: log.partWarrantyMonths,
          expiryDate: log.partWarrantyExpiry,
        });
      }
      if (log.installWarrantyExpiry || log.installWarrantyMonths > 0) {
        list.push({
          id: `w_ins_${log.id}`,
          sourceType: 'client_install',
          sourceLabel: 'Garansi Pemasangan',
          partName: log.partName,
          partCode: log.partCode,
          partyName: `${clientName} · ${log.assetLabel}`,
          reference: `Teknisi: ${log.installedBy || 'Internal'}`,
          startDate: log.installationDate || log.replacementDate,
          months: log.installWarrantyMonths,
          expiryDate: log.installWarrantyExpiry,
        });
      }
    }

    return list.sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'));
  }, [inboundLogs, replacementLogs, activeCompanyId, companyMap]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allWarrantyRows.filter((row) => {
      if (typeFilter !== 'all' && row.sourceType !== typeFilter) return false;
      const info = getWarrantyStatusInfo(row.expiryDate);
      if (statusFilter !== 'all' && info.state !== statusFilter) return false;
      if (q) {
        const hay = [row.partName, row.partCode, row.partyName, row.reference, row.sourceLabel]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allWarrantyRows, typeFilter, statusFilter, search]);

  const expiringOrExpiredCount = allWarrantyRows.filter((r) => {
    const s = getWarrantyStatusInfo(r.expiryDate).state;
    return s === 'expiring' || s === 'expired';
  }).length;

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span>Inventory &amp; Stok · Klaim RMA &amp; Masa Garansi</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{allWarrantyRows.length} Polis Garansi</span>
            {expiringOrExpiredCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-amber-700 dark:text-amber-400">
                  {expiringOrExpiredCount} akan habis / berakhir
                </span>
              </>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Pemantauan Garansi Supplier, Part &amp; Pemasangan
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Pusat verifikasi masa garansi klaim supplier (RMA), garansi komponen di aset klien, dan garansi jasa pemasangan teknisi.
          </p>
        </div>

        <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200/90 bg-white p-4 sm:flex-row sm:flex-wrap sm:items-center dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari part, klien, supplier, S/N, atau nomor invoice..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
          <InlineClientFilter
            companies={companies}
            value={activeCompanyId}
            onChange={onChangeActiveCompany}
          />
          <select
            value={typeFilter}
            onChange={(e) =>
              setTypeFilter(
                e.target.value as 'all' | 'supplier' | 'client_part' | 'client_install'
              )
            }
            aria-label="Filter jenis garansi"
            className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
          >
            <option value="all">Semua Jenis Garansi</option>
            <option value="supplier">Garansi Supplier (RMA)</option>
            <option value="client_part">Garansi Part Klien</option>
            <option value="client_install">Garansi Pemasangan Teknisi</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | 'expiring' | 'expired' | 'active')
            }
            aria-label="Filter status garansi"
            className="h-10 shrink-0 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
          >
            <option value="all">Semua Status Masa Berlaku</option>
            <option value="active">Masih Aktif (&gt; 30 hr)</option>
            <option value="expiring">Segera Habis (&le; 30 hr)</option>
            <option value="expired">Sudah Berakhir</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filtered.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <ShieldCheck className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Tidak ada data garansi yang cocok dengan filter
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-3 pl-4 pr-4">Jenis Garansi</th>
                    <th className="py-3 pr-4">Komponen Spare Part</th>
                    <th className="py-3 pr-4">Supplier / Klien &amp; Aset</th>
                    <th className="py-3 pr-4">Referensi / S/N</th>
                    <th className="py-3 pr-4">Masa Garansi</th>
                    <th className="py-3 pr-4">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filtered.map((row) => {
                    const info = getWarrantyStatusInfo(row.expiryDate);
                    return (
                      <tr key={row.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40">
                        <td className="py-3 pl-4 pr-4 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                          {row.sourceLabel}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {row.partName}
                          </div>
                          <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                            {row.partCode}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs text-zinc-700 dark:text-zinc-300">
                          {row.partyName}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-zinc-600 dark:text-zinc-400">
                          {row.reference}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                          <div>{row.expiryDate || '—'}</div>
                          <div className="text-xs text-slate-600 dark:text-slate-400">
                            {row.months} bln · mulai {row.startDate || '—'}
                          </div>
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          <span className={`inline-flex items-center gap-1 font-medium ${info.toneClass}`}>
                            {info.state === 'expired' || info.state === 'expiring' ? (
                              <ShieldAlert className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5" />
                            )}
                            {info.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
 * 7. DIREKTORI SUPPLIER (inv_suppliers)
 * ========================================================================== */
export function InventorySuppliersView({
  suppliers,
  spareParts,
  inboundLogs,
  canEdit = true,
  onAddNewSupplier,
  onEditSupplier,
  onDeleteSupplier,
}: {
  suppliers: SupplierEntity[];
  spareParts: SparePartItem[];
  inboundLogs: PartInboundLog[];
  canEdit?: boolean;
  onAddNewSupplier: () => void;
  onEditSupplier: (supplier: SupplierEntity) => void;
  onDeleteSupplier: (supplierId: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return suppliers;
    return suppliers.filter((s) =>
      [s.code, s.name, s.categoryFocus, s.picName, s.phone, s.email, s.address]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [suppliers, search]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1400px] space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Inventory &amp; Stok · {suppliers.length} Distributor / Toko Terdaftar
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Direktori Supplier &amp; Distributor Spare Part
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Database distributor resmi dan toko komponen untuk mempermudah pemesanan ulang serta pengajuan klaim garansi (RMA).
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={onAddNewSupplier}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              Tambah Supplier
            </button>
          )}
        </div>

        <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="relative max-w-lg">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama supplier, kode, kategori fokus, PIC, atau kontak..."
              className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200/90 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-900">
            <Truck className="mx-auto h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Belum ada supplier terdaftar
            </p>
            {canEdit && (
              <button
                type="button"
                onClick={onAddNewSupplier}
                className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
              >
                <Plus className="h-4 w-4" />
                Tambah Supplier Pertama
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((sup) => {
              const nameNorm = sup.name.trim().toLowerCase();
              const matchedSkus = spareParts.filter(
                (p) => p.supplierName.trim().toLowerCase() === nameNorm
              ).length;
              const matchedInbound = inboundLogs.filter(
                (l) => l.supplierName.trim().toLowerCase() === nameNorm
              );
              const totalSpend = matchedInbound.reduce((acc, l) => acc + l.qty * l.unitPrice, 0);

              return (
                <div
                  key={sup.id}
                  className="flex flex-col justify-between rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                          <span className="font-mono font-medium">{sup.code || 'SUP'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{sup.categoryFocus || 'Umum'}</span>
                        </div>
                        <h2 className="mt-1 truncate text-base font-semibold text-zinc-900 dark:text-zinc-100">
                          {sup.name}
                        </h2>
                      </div>

                      {canEdit && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => onEditSupplier(sup)}
                            title="Edit supplier"
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === sup.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteSupplier(sup.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="rounded-lg bg-red-600 px-2 py-1 text-xs font-medium text-white"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-lg border border-zinc-200 px-2 py-1 text-xs text-zinc-600 dark:border-zinc-700 dark:text-zinc-300"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(sup.id)}
                              title="Hapus supplier"
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    <p className="mt-2 line-clamp-2 text-xs text-slate-600 dark:text-slate-400">
                      {sup.address || sup.notes || 'Alamat supplier belum dicatat.'}
                    </p>

                    <div className="mt-3 space-y-1 text-xs text-zinc-600 dark:text-zinc-300">
                      <div>
                        PIC Sales: <span className="font-medium">{sup.picName || '—'}</span>
                      </div>
                      <div className="font-mono text-xs text-slate-600 dark:text-slate-400">
                        {sup.phone || '—'}
                        {sup.email ? ` · ${sup.email}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-zinc-100 pt-3 text-center dark:border-zinc-800">
                    <div>
                      <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {matchedSkus}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">SKU</div>
                    </div>
                    <div>
                      <div className="text-sm font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {matchedInbound.length}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Pembelian</div>
                    </div>
                    <div>
                      <div className="truncate text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatCurrencyIdr(totalSpend)}
                      </div>
                      <div className="text-xs text-slate-600 dark:text-slate-400">Total Belanja</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
