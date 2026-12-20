import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Boxes,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  PackageCheck,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  PRODUCT_CATALOG_CATEGORIES,
  PRODUCT_CATALOG_UNITS,
  ProductCatalogCategory,
  ProductCatalogItem,
  SKU_PREFIX_BY_CATEGORY,
  SPARE_PART_CATEGORIES,
  SparePartCategory,
  SparePartItem,
} from '../types/vault';
import { formatCurrencyIdr, generateNextCatalogSku } from '../utils/storage';
import {
  CatalogImportParseResult,
  CatalogImportRow,
  downloadCatalogExcelTemplate,
  exportCatalogToExcel,
  parseCatalogExcelFile,
} from '../utils/catalogExcel';
import { useI18n } from '../utils/i18n';

type CategoryTab = 'all' | ProductCatalogCategory;
type StatusFilter = 'all' | 'active' | 'inactive';

const CATEGORY_TAB_LABELS: Record<CategoryTab, string> = {
  all: 'Semua Kategori',
  'Jasa Software': 'Jasa Software',
  'Jasa Hardware': 'Jasa Hardware',
  'Jasa Service': 'Jasa Service',
  'Penjualan Hardware Tanpa Pasang': 'Penjualan Hardware Tanpa Pasang',
};

const CATEGORY_SHORT_DESC: Record<ProductCatalogCategory, string> = {
  'Jasa Software': 'Instalasi OS, konfigurasi jaringan/VPN, migrasi & setup sistem perangkat lunak.',
  'Jasa Hardware': 'Pemasangan unit, upgrade komponen PC/server, dan penataan infrastruktur kabel.',
  'Jasa Service': 'Perbaikan, preventive maintenance, kalibrasi perangkat & troubleshooting berkala.',
  'Penjualan Hardware Tanpa Pasang':
    'Penjualan unit/spare part langsung dari stok Gudang tanpa jasa instalasi.',
};

interface ProductCatalogViewProps {
  catalog: ProductCatalogItem[];
  spareParts: SparePartItem[];
  canManage: boolean;
  canSeeCost: boolean;
  onOpenWarehouseStock?: () => void;
  onSaveItem: (
    data: Omit<ProductCatalogItem, 'id' | 'createdAt' | 'updatedAt'>,
    existingId?: string,
    initialStockQty?: number
  ) => void;
  onDeleteItem: (itemId: string) => void;
  onToggleActive: (itemId: string, nextActive: boolean) => void;
  onBulkImport?: (rows: CatalogImportRow[], duplicateMode: 'skip' | 'update') => void;
}

export function ProductCatalogView({
  catalog,
  spareParts,
  canManage,
  canSeeCost,
  onOpenWarehouseStock,
  onSaveItem,
  onDeleteItem,
  onToggleActive,
  onBulkImport,
}: ProductCatalogViewProps) {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<CategoryTab>('all');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add / Edit SKU Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProductCatalogItem | null>(null);
  const [category, setCategory] = useState<ProductCatalogCategory>('Jasa Software');
  const [sku, setSku] = useState('');
  const [skuManuallyEdited, setSkuManuallyEdited] = useState(false);
  const [name, setName] = useState('');
  const [unit, setUnit] = useState<string>('Paket');
  const [costPrice, setCostPrice] = useState<number>(0);
  const [sellingPrice, setSellingPrice] = useState<number>(0);
  const [defaultTaxPercent, setDefaultTaxPercent] = useState<number>(11);
  const [warrantyMonths, setWarrantyMonths] = useState<number>(1);
  const [trackStock, setTrackStock] = useState<boolean>(false);
  const [partCategory, setPartCategory] = useState<SparePartCategory>('Komputer & Server');
  const [brandModel, setBrandModel] = useState<string>('');
  const [minStock, setMinStock] = useState<number>(2);
  const [location, setLocation] = useState<string>('Gudang Internal');
  const [initialStockQty, setInitialStockQty] = useState<number>(0);
  const [linkedSparePartId, setLinkedSparePartId] = useState<string>('');
  const [description, setDescription] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState('');

  // Quick Import from SpareParts Modal (legacy unlinked only)
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importPartId, setImportPartId] = useState('');
  const [importMarkupPercent, setImportMarkupPercent] = useState(25);
  const [importSku, setImportSku] = useState('');

  // Excel Import Modal State
  const excelInputRef = useRef<HTMLInputElement | null>(null);
  const [excelModalOpen, setExcelModalOpen] = useState(false);
  const [excelParsing, setExcelParsing] = useState(false);
  const [excelError, setExcelError] = useState('');
  const [excelResult, setExcelResult] = useState<CatalogImportParseResult | null>(null);
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'update'>('update');
  const [importNotice, setImportNotice] = useState('');

  const sparePartMap = useMemo(
    () => new Map(spareParts.map((sp) => [sp.id, sp])),
    [spareParts]
  );

  const countsByCategory = useMemo(() => {
    const counts: Record<ProductCatalogCategory, number> = {
      'Jasa Software': 0,
      'Jasa Hardware': 0,
      'Jasa Service': 0,
      'Penjualan Hardware Tanpa Pasang': 0,
    };
    for (const item of catalog) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, [catalog]);

  const activeTotalCount = useMemo(
    () => catalog.filter((item) => item.isActive).length,
    [catalog]
  );

  const unlinkedSpareParts = useMemo(() => {
    const linkedIds = new Set(
      catalog
        .filter((c) => c.category === 'Penjualan Hardware Tanpa Pasang' && c.linkedSparePartId)
        .map((c) => c.linkedSparePartId as string)
    );
    return spareParts.filter((sp) => !linkedIds.has(sp.id));
  }, [catalog, spareParts]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (activeTab !== 'all' && item.category !== activeTab) return false;
      if (statusFilter === 'active' && !item.isActive) return false;
      if (statusFilter === 'inactive' && item.isActive) return false;
      if (q) {
        const linkedPart = item.linkedSparePartId
          ? sparePartMap.get(item.linkedSparePartId)
          : undefined;
        const hay = [
          item.sku,
          item.name,
          item.category,
          item.unit,
          item.description,
          linkedPart?.partCode ?? '',
          linkedPart?.name ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, activeTab, statusFilter, search, sparePartMap]);

  const openCreateModal = (presetCategory?: ProductCatalogCategory) => {
    const targetCategory: ProductCatalogCategory =
      presetCategory ?? (activeTab !== 'all' ? activeTab : 'Jasa Software');
    const isHardwareSale = targetCategory === 'Penjualan Hardware Tanpa Pasang';
    setEditingItem(null);
    setCategory(targetCategory);
    setSku(generateNextCatalogSku(catalog, targetCategory));
    setSkuManuallyEdited(false);
    setName('');
    setUnit(isHardwareSale ? 'Unit' : 'Paket');
    setCostPrice(0);
    setSellingPrice(0);
    setDefaultTaxPercent(11);
    setWarrantyMonths(isHardwareSale ? 12 : 1);
    setTrackStock(isHardwareSale);
    setPartCategory('Komputer & Server');
    setBrandModel('');
    setMinStock(2);
    setLocation('Gudang Internal');
    setInitialStockQty(0);
    setLinkedSparePartId('');
    setDescription('');
    setIsActive(true);
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item: ProductCatalogItem) => {
    const linkedPart = item.linkedSparePartId ? sparePartMap.get(item.linkedSparePartId) : undefined;
    setEditingItem(item);
    setCategory(item.category);
    setSku(item.sku);
    setSkuManuallyEdited(true);
    setName(item.name);
    setUnit(item.unit || 'Paket');
    setCostPrice(item.costPrice);
    setSellingPrice(item.sellingPrice);
    setDefaultTaxPercent(item.defaultTaxPercent);
    setWarrantyMonths(item.warrantyMonths);
    setTrackStock(
      Boolean(item.trackStock) ||
        Boolean(linkedPart) ||
        item.category === 'Penjualan Hardware Tanpa Pasang'
    );
    setPartCategory(item.partCategory ?? linkedPart?.category ?? 'Komputer & Server');
    setBrandModel(item.brandModel ?? linkedPart?.brandModel ?? '');
    setMinStock(item.minStock ?? linkedPart?.minStock ?? 2);
    setLocation(item.location ?? linkedPart?.location ?? 'Gudang Internal');
    setInitialStockQty(linkedPart?.stockQty ?? 0);
    setLinkedSparePartId(item.linkedSparePartId ?? '');
    setDescription(item.description);
    setIsActive(item.isActive);
    setFormError('');
    setModalOpen(true);
  };

  const handleCategoryChangeInModal = (nextCat: ProductCatalogCategory) => {
    setCategory(nextCat);
    if (!editingItem && !skuManuallyEdited) {
      setSku(generateNextCatalogSku(catalog, nextCat));
    }
    if (nextCat === 'Penjualan Hardware Tanpa Pasang') {
      setTrackStock(true);
      if (!editingItem && unit === 'Paket') setUnit('Unit');
    } else if (nextCat === 'Jasa Software') {
      setTrackStock(false);
      setLinkedSparePartId('');
    }
  };

  const handleSyncFromSparePart = (partId: string) => {
    const sp = sparePartMap.get(partId);
    if (!sp) return;
    setName((prev) => (prev.trim() ? prev : sp.name));
    setUnit(sp.unit || 'Unit');
    setCostPrice(sp.unitPrice);
    setSellingPrice((prev) => (prev > 0 ? prev : Math.round((sp.unitPrice * 1.25) / 1000) * 1000));
    setWarrantyMonths(sp.supplierWarrantyMonths || 12);
    setPartCategory(sp.category);
    setBrandModel(sp.brandModel);
    setMinStock(sp.minStock);
    setLocation(sp.location || 'Gudang Internal');
    setTrackStock(true);
    setDescription((prev) =>
      prev.trim()
        ? prev
        : `Penjualan unit ${sp.name} (${sp.brandModel || sp.partCode}) dari stok Gudang tanpa jasa pemasangan.`
    );
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanSku = sku.trim().toUpperCase();
    const cleanName = name.trim();
    if (!cleanSku) {
      setFormError('Kode SKU wajib diisi.');
      return;
    }
    if (!cleanName) {
      setFormError('Nama produk atau layanan wajib diisi.');
      return;
    }
    const duplicate = catalog.find(
      (item) =>
        item.id !== editingItem?.id &&
        item.sku.trim().toUpperCase() === cleanSku
    );
    if (duplicate) {
      setFormError(`Kode SKU "${cleanSku}" sudah digunakan oleh "${duplicate.name}".`);
      return;
    }

    const shouldTrackStock =
      category === 'Penjualan Hardware Tanpa Pasang' ||
      (category !== 'Jasa Software' && trackStock);

    onSaveItem(
      {
        sku: cleanSku,
        name: cleanName,
        category,
        unit: unit.trim() || 'Paket',
        costPrice: Math.max(0, Number(costPrice) || 0),
        sellingPrice: Math.max(0, Number(sellingPrice) || 0),
        defaultTaxPercent: Math.max(0, Number(defaultTaxPercent) || 0),
        warrantyMonths: Math.max(0, Math.round(Number(warrantyMonths) || 0)),
        trackStock: shouldTrackStock,
        partCategory: shouldTrackStock ? partCategory : undefined,
        brandModel: shouldTrackStock ? brandModel.trim() : undefined,
        minStock: shouldTrackStock ? Math.max(0, Math.round(Number(minStock) || 0)) : undefined,
        location: shouldTrackStock ? location.trim() || 'Gudang Internal' : undefined,
        linkedSparePartId: shouldTrackStock && linkedSparePartId ? linkedSparePartId : null,
        description: description.trim(),
        isActive,
      },
      editingItem?.id,
      !editingItem && shouldTrackStock && !linkedSparePartId
        ? Math.max(0, Math.round(Number(initialStockQty) || 0))
        : undefined
    );
    setModalOpen(false);
  };

  const openQuickImportModal = () => {
    const first = unlinkedSpareParts[0];
    setImportPartId(first?.id ?? '');
    setImportMarkupPercent(25);
    setImportSku(generateNextCatalogSku(catalog, 'Penjualan Hardware Tanpa Pasang'));
    setImportModalOpen(true);
  };

  const handleConfirmQuickImport = (e: React.FormEvent) => {
    e.preventDefault();
    const sp = sparePartMap.get(importPartId);
    if (!sp) return;
    const cleanSku =
      importSku.trim().toUpperCase() ||
      generateNextCatalogSku(catalog, 'Penjualan Hardware Tanpa Pasang');
    const suggestedSell =
      Math.round((sp.unitPrice * (1 + Math.max(0, importMarkupPercent) / 100)) / 1000) * 1000;

    onSaveItem({
      sku: cleanSku,
      name: `${sp.name} (Unit Only)`,
      category: 'Penjualan Hardware Tanpa Pasang',
      unit: sp.unit || 'Unit',
      costPrice: sp.unitPrice,
      sellingPrice: suggestedSell > 0 ? suggestedSell : sp.unitPrice,
      defaultTaxPercent: 11,
      warrantyMonths: sp.supplierWarrantyMonths || 12,
      linkedSparePartId: sp.id,
      description: `Penjualan langsung unit ${sp.name}${sp.brandModel ? ` · ${sp.brandModel}` : ''} dari stok Gudang tanpa jasa pasang.`,
      isActive: true,
    });
    setImportModalOpen(false);
  };

  const modalMarginRp = sellingPrice - costPrice;
  const modalMarginPct =
    sellingPrice > 0 ? Math.round((modalMarginRp / sellingPrice) * 100) : 0;

  const openExcelImportModal = () => {
    setExcelError('');
    setExcelResult(null);
    setDuplicateMode('update');
    setExcelModalOpen(true);
  };

  const handleExcelFileChange = async (file: File | null | undefined) => {
    if (!file) return;
    setExcelParsing(true);
    setExcelError('');
    setExcelResult(null);
    try {
      const parsed = await parseCatalogExcelFile(file, catalog);
      setExcelResult(parsed);
    } catch (err) {
      setExcelError(
        err instanceof Error
          ? err.message
          : t('Gagal membaca file Excel.', 'Failed to read Excel file.')
      );
    } finally {
      setExcelParsing(false);
    }
  };

  const handleConfirmExcelImport = () => {
    if (!excelResult) return;
    const eligibleRows = excelResult.rows.filter(
      (r) => r.status === 'create' || (duplicateMode === 'update' && r.status === 'update')
    );
    if (eligibleRows.length === 0) return;

    if (onBulkImport) {
      onBulkImport(eligibleRows, duplicateMode);
    } else {
      for (const r of eligibleRows) {
        onSaveItem(
          {
            sku: r.sku,
            name: r.name,
            category: r.category,
            unit: r.unit,
            costPrice: r.costPrice,
            sellingPrice: r.sellingPrice,
            defaultTaxPercent: r.defaultTaxPercent,
            warrantyMonths: r.warrantyMonths,
            trackStock: r.trackStock,
            partCategory: r.partCategory,
            brandModel: r.brandModel,
            minStock: r.minStock,
            location: r.location,
            linkedSparePartId: null,
            description: r.description,
            isActive: r.isActive,
          },
          r.status === 'update' ? r.existingId : undefined,
          r.status === 'create' && r.trackStock ? r.initialStockQty : undefined
        );
      }
    }

    const created = eligibleRows.filter((r) => r.status === 'create').length;
    const updated = eligibleRows.filter((r) => r.status === 'update').length;
    setImportNotice(
      t(
        `Import selesai: ${created} SKU baru ditambahkan${updated > 0 ? `, ${updated} SKU diperbarui` : ''}.`,
        `Import complete: ${created} new SKU(s) added${updated > 0 ? `, ${updated} updated` : ''}.`
      )
    );
    setExcelModalOpen(false);
    setExcelResult(null);
  };

  const eligibleImportCount = useMemo(() => {
    if (!excelResult) return 0;
    return excelResult.rows.filter(
      (r) => r.status === 'create' || (duplicateMode === 'update' && r.status === 'update')
    ).length;
  }, [excelResult, duplicateMode]);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-[1440px] space-y-5 p-5 sm:p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Inventory &amp; Stok · Master Data SKU Tunggal
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Master Katalog Produk, Layanan &amp; SKU
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Satu pintu master data untuk Jasa Software, Jasa Hardware, Jasa Service, dan Hardware Tanpa Pasang. Item bertipe stok otomatis terdaftar ke Stok Gudang serta dipakai pada Barang Masuk, Barang Keluar, Quotation, Invoice, dan BAIT.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void downloadCatalogExcelTemplate()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Download className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Template Excel', 'Excel Template')}
            </button>
            <button
              type="button"
              onClick={() => void exportCatalogToExcel(catalog, spareParts, canSeeCost)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              {t('Ekspor Excel', 'Export Excel')}
            </button>
            {canManage && (
              <button
                type="button"
                onClick={openExcelImportModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Upload className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                {t('Import Excel', 'Import Excel')}
              </button>
            )}
            {onOpenWarehouseStock && (
              <button
                type="button"
                onClick={onOpenWarehouseStock}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <Boxes className="h-4 w-4 text-brand-600 dark:text-brand-400" />
                {t('Lihat Stok Gudang', 'Warehouse Stock')}
              </button>
            )}
            {canManage && unlinkedSpareParts.length > 0 && (
              <button
                type="button"
                onClick={openQuickImportModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                {t('Tautkan Stok Legacy', 'Link Legacy Stock')}
                <span className="font-mono text-[11px] font-semibold text-brand-700 tabular-nums dark:text-brand-400">
                  ({unlinkedSpareParts.length})
                </span>
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 transition-colors hover:bg-brand-600 whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4" />
                {t('Tambah Produk / Jasa SKU', 'Add Product / Service SKU')}
              </button>
            )}
          </div>
        </div>

        {importNotice && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{importNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setImportNotice('')}
              aria-label={t('Tutup notifikasi', 'Dismiss notice')}
              className="rounded-lg p-1 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Total SKU Aktif</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                {activeTotalCount}
              </span>
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                / {catalog.length} terdaftar
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Jasa Software &amp; Hardware
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                {countsByCategory['Jasa Software'] + countsByCategory['Jasa Hardware']}
              </span>
              <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                {countsByCategory['Jasa Software']} SW · {countsByCategory['Jasa Hardware']} HW
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">Jasa Service</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">
                {countsByCategory['Jasa Service']}
              </span>
              <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                SKT-SVC-*
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Hardware Tanpa Pasang
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                {countsByCategory['Penjualan Hardware Tanpa Pasang']}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Tautan stok gudang
              </span>
            </div>
          </div>
        </div>

        {/* Category Tabs & Search Filter Bar */}
        <div className="space-y-3 rounded-2xl border border-zinc-200/90 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {(['all', ...PRODUCT_CATALOG_CATEGORIES] as CategoryTab[]).map((tab) => {
              const active = activeTab === tab;
              const count = tab === 'all' ? catalog.length : countsByCategory[tab];
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveTab(tab)}
                  className={`inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-zinc-950 font-semibold text-white dark:bg-brand-500 dark:text-zinc-950'
                      : 'border border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-zinc-950/60 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span>{CATEGORY_TAB_LABELS[tab]}</span>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      active
                        ? 'text-brand-300 dark:text-zinc-900'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode SKU (SKT-SW / SKT-HW / SKT-SVC / SKT-SALE), nama produk, atau deskripsi..."
                className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50/70 pr-3 pl-9 text-sm text-zinc-900 placeholder-zinc-400 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-100"
              />
            </div>
            <div className="md:col-span-4">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                aria-label="Filter status aktif SKU"
                className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/60 dark:text-zinc-200"
              >
                <option value="all">Semua Status ({catalog.length})</option>
                <option value="active">Hanya SKU Aktif ({activeTotalCount})</option>
                <option value="inactive">
                  Nonaktif / Arsip ({catalog.length - activeTotalCount})
                </option>
              </select>
            </div>
          </div>

          {activeTab !== 'all' && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 text-xs text-slate-600 dark:border-zinc-800 dark:text-slate-400">
              <span>{CATEGORY_SHORT_DESC[activeTab]}</span>
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                Prefix default: {SKU_PREFIX_BY_CATEGORY[activeTab]}xxx
              </span>
            </div>
          )}
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-2xl border border-zinc-200/90 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {filteredItems.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <PackageCheck className="mx-auto h-7 w-7 text-slate-500" />
              <p className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {activeTab === 'all'
                  ? 'Belum ada data produk atau layanan yang sesuai'
                  : `Belum ada SKU pada kategori ${activeTab}`}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Tambahkan kode SKU baru agar dapat dipilih otomatis di Quotation, Invoice, dan Berita Acara.
              </p>
              {canManage && (
                <button
                  type="button"
                  onClick={() => openCreateModal()}
                  className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  Tambah SKU {activeTab === 'all' ? 'Baru' : activeTab}
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-zinc-200 bg-zinc-50 text-xs font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <tr>
                    <th className="py-2.5 pl-4 pr-3">SKU</th>
                    <th className="py-2.5 pr-4">Nama Produk / Layanan</th>
                    <th className="py-2.5 pr-4">Kategori &amp; Garansi</th>
                    <th className="py-2.5 pr-4 text-right">Harga Jual</th>
                    {canSeeCost && (
                      <th className="py-2.5 pr-4 text-right">HPP &amp; Margin</th>
                    )}
                    <th className="py-2.5 pr-4">Tautan Stok Gudang</th>
                    <th className="py-2.5 pr-4">Status</th>
                    {canManage && <th className="py-2.5 pr-4 text-right">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                  {filteredItems.map((item) => {
                    const linkedPart = item.linkedSparePartId
                      ? sparePartMap.get(item.linkedSparePartId)
                      : undefined;
                    const marginRp = item.sellingPrice - item.costPrice;
                    const marginPct =
                      item.sellingPrice > 0
                        ? Math.round((marginRp / item.sellingPrice) * 100)
                        : 0;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-zinc-50 dark:hover:bg-zinc-800/40 ${
                          !item.isActive ? 'opacity-60' : ''
                        }`}
                      >
                        <td className="py-2.5 pl-4 pr-3 align-top">
                          <span className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-brand-300">
                            {item.sku}
                          </span>
                        </td>
                        <td className="max-w-md py-2.5 pr-4 align-top">
                          <div className="font-medium text-zinc-900 dark:text-zinc-100">
                            {item.name}
                          </div>
                          {item.description && (
                            <div className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                              {item.description}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 align-top text-xs">
                          <div className="font-medium text-zinc-800 dark:text-zinc-200">
                            {item.category}
                          </div>
                          <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                            Satuan: {item.unit}
                            {item.warrantyMonths > 0
                              ? ` · Garansi ${item.warrantyMonths} bln`
                              : ' · Non-garansi'}
                          </div>
                        </td>
                        <td className="py-2.5 pr-4 text-right align-top">
                          <div className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {formatCurrencyIdr(item.sellingPrice)}
                          </div>
                          <div className="mt-0.5 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            / {item.unit} · PPN {item.defaultTaxPercent}%
                          </div>
                        </td>
                        {canSeeCost && (
                          <td className="py-2.5 pr-4 text-right align-top">
                            <div className="font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
                              {formatCurrencyIdr(item.costPrice)}
                            </div>
                            <div
                              className={`mt-0.5 font-mono text-[11px] font-medium tabular-nums ${
                                marginRp >= 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-600 dark:text-red-400'
                              }`}
                            >
                              {marginRp >= 0 ? '+' : ''}
                              {formatCurrencyIdr(marginRp)} ({marginPct}%)
                            </div>
                          </td>
                        )}
                        <td className="py-2.5 pr-4 align-top text-xs">
                          {linkedPart ? (
                            <div>
                              <div className="font-medium text-zinc-800 dark:text-zinc-200">
                                {linkedPart.location || 'Gudang Internal'}
                              </div>
                              <div
                                className={`mt-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                                  linkedPart.stockQty <= 0
                                    ? 'text-red-600 dark:text-red-400'
                                    : linkedPart.stockQty <= linkedPart.minStock
                                      ? 'text-amber-700 dark:text-amber-400'
                                      : 'text-emerald-700 dark:text-emerald-400'
                                }`}
                              >
                                Stok: {linkedPart.stockQty} {linkedPart.unit}
                              </div>
                            </div>
                          ) : item.trackStock || item.category === 'Penjualan Hardware Tanpa Pasang' ? (
                            <span className="text-amber-700 dark:text-amber-400">
                              Siap stok saat transaksi
                            </span>
                          ) : (
                            <span className="text-slate-500 dark:text-zinc-500">
                              Layanan Jasa (Non-stok)
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 align-top text-xs">
                          {canManage ? (
                            <button
                              type="button"
                              onClick={() => onToggleActive(item.id, !item.isActive)}
                              title="Klik untuk aktif/nonaktifkan SKU"
                              className={`text-xs font-semibold hover:underline whitespace-nowrap ${
                                item.isActive
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            >
                              {item.isActive ? 'Aktif' : 'Nonaktif'}
                            </button>
                          ) : (
                            <span
                              className={`text-xs font-semibold ${
                                item.isActive
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-zinc-400'
                              }`}
                            >
                              {item.isActive ? 'Aktif' : 'Nonaktif'}
                            </span>
                          )}
                        </td>
                        {canManage && (
                          <td className="py-2.5 pr-4 text-right align-top">
                            {confirmDeleteId === item.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteItem(item.id);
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
                                  onClick={() => openEditModal(item)}
                                  title="Edit item katalog SKU"
                                  aria-label="Edit item katalog SKU"
                                  className="rounded-lg p-1.5 text-slate-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  title="Hapus item katalog SKU"
                                  aria-label="Hapus item katalog SKU"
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

      {/* Modal Tambah / Edit SKU */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  {editingItem ? `Edit SKU · ${editingItem.sku}` : 'Tambah Produk / Layanan SKU'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Kode SKU diisi otomatis sesuai prefix kategori dan tetap dapat disesuaikan secara manual.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup modal"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-4 p-5">
              {formError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Kategori Produk / Layanan *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      handleCategoryChangeInModal(e.target.value as ProductCatalogCategory)
                    }
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  >
                    {PRODUCT_CATALOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Kode SKU *
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setSku(generateNextCatalogSku(catalog, category));
                        setSkuManuallyEdited(false);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                    >
                      <RefreshCw className="h-3 w-3" />
                      Auto SKU
                    </button>
                  </div>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => {
                      setSku(e.target.value.toUpperCase());
                      setSkuManuallyEdited(true);
                    }}
                    placeholder={SKU_PREFIX_BY_CATEGORY[category] + '001'}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm font-semibold text-zinc-900 uppercase focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
              </div>

              {category !== 'Jasa Software' && (
                <div className="space-y-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                      <input
                        type="checkbox"
                        checked={category === 'Penjualan Hardware Tanpa Pasang' ? true : trackStock}
                        disabled={category === 'Penjualan Hardware Tanpa Pasang'}
                        onChange={(e) => setTrackStock(e.target.checked)}
                        className="h-4 w-4 rounded border-zinc-300 accent-brand-500"
                      />
                      Kelola Stok Fisik di Gudang (Sinkron ke Menu Stok Gudang)
                    </label>
                    {editingItem && linkedSparePartId && sparePartMap.get(linkedSparePartId) && (
                      <span className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        Stok Saat Ini: {sparePartMap.get(linkedSparePartId)!.stockQty}{' '}
                        {sparePartMap.get(linkedSparePartId)!.unit}
                      </span>
                    )}
                  </div>

                  {(category === 'Penjualan Hardware Tanpa Pasang' || trackStock) && (
                    <>
                      {unlinkedSpareParts.length > 0 && !editingItem && (
                        <div>
                          <div className="mb-1 flex items-center justify-between">
                            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                              Tautkan ke Stok Gudang Legacy (Opsional)
                            </span>
                            {linkedSparePartId && (
                              <button
                                type="button"
                                onClick={() => handleSyncFromSparePart(linkedSparePartId)}
                                className="text-[11px] font-medium text-brand-700 hover:underline dark:text-brand-400"
                              >
                                Salin Data Stok
                              </button>
                            )}
                          </div>
                          <select
                            value={linkedSparePartId}
                            onChange={(e) => {
                              const nextId = e.target.value;
                              setLinkedSparePartId(nextId);
                              if (nextId) handleSyncFromSparePart(nextId);
                            }}
                            className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            <option value="">-- Buat Item Stok Gudang Baru Otomatis --</option>
                            {unlinkedSpareParts.map((sp) => (
                              <option key={sp.id} value={sp.id}>
                                [{sp.partCode}] {sp.name} · Stok: {sp.stockQty} {sp.unit}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                            Kategori Komponen Gudang
                          </label>
                          <select
                            value={partCategory}
                            onChange={(e) => setPartCategory(e.target.value as SparePartCategory)}
                            className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            {SPARE_PART_CATEGORIES.map((pc) => (
                              <option key={pc} value={pc}>
                                {pc}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                            Merek / Tipe Kompatibel
                          </label>
                          <input
                            type="text"
                            value={brandModel}
                            onChange={(e) => setBrandModel(e.target.value)}
                            placeholder="Samsung / Kingston / HP / MikroTik"
                            className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                            Lokasi Rak Gudang
                          </label>
                          <input
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            placeholder="Gudang Internal · Rak A2"
                            className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                              Batas Min. Stok
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={minStock}
                              onChange={(e) => setMinStock(Number(e.target.value) || 0)}
                              className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                          {!editingItem && !linkedSparePartId && (
                            <div>
                              <label className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                                Stok Awal
                              </label>
                              <input
                                type="number"
                                min={0}
                                value={initialStockQty}
                                onChange={(e) => setInitialStockQty(Number(e.target.value) || 0)}
                                className="h-9 w-full rounded-xl border border-zinc-200 bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Nama Produk / Layanan *
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Contoh: Setup OS & Hardening Workstation"
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Satuan
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  >
                    {PRODUCT_CATALOG_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                    {!PRODUCT_CATALOG_UNITS.includes(
                      unit as (typeof PRODUCT_CATALOG_UNITS)[number]
                    ) && (
                      <option value={unit}>{unit}</option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Harga Modal / HPP (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={costPrice}
                    onChange={(e) => setCostPrice(Number(e.target.value) || 0)}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Harga Jual Standar (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={sellingPrice}
                    onChange={(e) => setSellingPrice(Number(e.target.value) || 0)}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm font-semibold tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Default PPN (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={defaultTaxPercent}
                    onChange={(e) => setDefaultTaxPercent(Number(e.target.value) || 0)}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Garansi (Bulan)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={warrantyMonths}
                    onChange={(e) => setWarrantyMonths(Number(e.target.value) || 0)}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-zinc-50 px-3.5 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                <span className="text-slate-600 dark:text-slate-400">
                  Estimasi Margin Kotor per {unit || 'Unit'}:
                </span>
                <span
                  className={`font-mono font-semibold tabular-nums ${
                    modalMarginRp >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-600 dark:text-red-400'
                  }`}
                >
                  {modalMarginRp >= 0 ? '+' : ''}
                  {formatCurrencyIdr(modalMarginRp)} ({modalMarginPct}%)
                </span>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Deskripsi / Ruang Lingkup Standar
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Rincian pekerjaan, SLA layanan, atau spesifikasi unit yang otomatis muncul saat SKU dipilih di Quotation/Invoice."
                  className="w-full rounded-xl border border-zinc-200 bg-white p-3 text-sm text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 accent-brand-500"
                />
                SKU Aktif (Tampilkan pada pilihan Quotation, Invoice, dan Berita Acara)
              </label>

              <div className="flex items-center justify-end gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-xl border border-zinc-200 px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Check className="h-4 w-4" />
                  {editingItem ? 'Simpan Perubahan SKU' : 'Simpan SKU Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Buat SKU Cepat dari Stok Gudang */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  Buat SKU Penjualan dari Stok Gudang
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  Otomatis membuat item kategori Penjualan Hardware Tanpa Pasang yang tertaut ke stok fisik Gudang.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmQuickImport} className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Pilih Master Part Gudang *
                </label>
                <select
                  value={importPartId}
                  onChange={(e) => setImportPartId(e.target.value)}
                  className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 text-xs text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                >
                  {unlinkedSpareParts.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      [{sp.partCode}] {sp.name} · Stok: {sp.stockQty} {sp.unit} · Modal{' '}
                      {formatCurrencyIdr(sp.unitPrice)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Kode SKU Penjualan
                  </label>
                  <input
                    type="text"
                    value={importSku}
                    onChange={(e) => setImportSku(e.target.value.toUpperCase())}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 font-mono text-sm font-semibold text-zinc-900 uppercase focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Markup Harga Jual (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={importMarkupPercent}
                    onChange={(e) => setImportMarkupPercent(Number(e.target.value) || 0)}
                    className="h-10 w-full rounded-xl border border-zinc-200 bg-white px-3 font-mono text-sm tabular-nums text-zinc-900 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950/70 dark:text-zinc-100"
                  />
                </div>
              </div>

              {importPartId && sparePartMap.get(importPartId) && (
                <div className="rounded-xl border border-zinc-200/80 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Harga Modal Gudang:</span>
                    <span className="font-mono font-medium tabular-nums">
                      {formatCurrencyIdr(sparePartMap.get(importPartId)!.unitPrice)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">
                      Estimasi Harga Jual:
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-brand-700 dark:text-brand-400">
                      {formatCurrencyIdr(
                        Math.round(
                          (sparePartMap.get(importPartId)!.unitPrice *
                            (1 + Math.max(0, importMarkupPercent) / 100)) /
                            1000
                        ) * 1000
                      )}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="h-9 rounded-xl border border-zinc-200 px-3.5 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
                >
                  <Check className="h-4 w-4" />
                  Buat SKU Penjualan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Import Excel Master Katalog SKU */}
      {excelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 p-4 backdrop-blur-[1px]">
          <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
                  {t('Import Master Katalog SKU dari Excel / CSV', 'Import Master SKU Catalog from Excel / CSV')}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'Unggah file .xlsx, .xls, atau .csv sesuai template. Kode SKU kosong akan dibuat otomatis sesuai kategori.',
                    'Upload an .xlsx, .xls, or .csv file matching the template. Empty SKU codes will be auto-generated by category.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExcelModalOpen(false)}
                aria-label={t('Tutup modal', 'Close modal')}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-5">
              {/* Upload Bar */}
              <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-700 dark:bg-zinc-950/50">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                    {excelResult
                      ? `${excelResult.fileName} · ${t('Sheet', 'Sheet')}: ${excelResult.sheetName}`
                      : t('Pilih file template yang sudah diisi', 'Select your filled template file')}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {t(
                      'Format didukung: .xlsx, .xls, .csv (maks 5 MB). Kolom wajib: Nama Produk / Layanan dan Kategori.',
                      'Supported formats: .xlsx, .xls, .csv (max 5 MB). Required columns: Product/Service Name and Category.'
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void downloadCatalogExcelTemplate()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    {t('Unduh Template', 'Download Template')}
                  </button>
                  <input
                    ref={excelInputRef}
                    type="file"
                    accept=".xlsx,.csv"
                    className="hidden"
                    onChange={(e) => {
                      void handleExcelFileChange(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    disabled={excelParsing}
                    onClick={() => excelInputRef.current?.click()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {excelParsing
                      ? t('Membaca...', 'Parsing...')
                      : excelResult
                        ? t('Ganti File', 'Replace File')
                        : t('Pilih File Excel', 'Choose Excel File')}
                  </button>
                </div>
              </div>

              {excelError && (
                <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{excelError}</span>
                </div>
              )}

              {excelResult && (
                <>
                  {/* Summary & Duplicate Policy */}
                  <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-950/40">
                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <span className="font-medium text-emerald-700 tabular-nums dark:text-emerald-400">
                        {t('SKU Baru:', 'New SKUs:')} <strong>{excelResult.createCount}</strong>
                      </span>
                      <span className="font-medium text-amber-700 tabular-nums dark:text-amber-400">
                        {t('Duplikat / Update:', 'Duplicates / Update:')} <strong>{excelResult.updateCount}</strong>
                      </span>
                      <span className="font-medium text-red-600 tabular-nums dark:text-red-400">
                        {t('Error:', 'Errors:')} <strong>{excelResult.errorCount}</strong>
                      </span>
                    </div>

                    {excelResult.updateCount > 0 && (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="text-slate-600 dark:text-slate-400">
                          {t('Jika SKU sudah ada:', 'If SKU exists:')}
                        </span>
                        <select
                          value={duplicateMode}
                          onChange={(e) => setDuplicateMode(e.target.value as 'skip' | 'update')}
                          className="h-8 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 text-xs font-medium text-zinc-800 focus:border-brand-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
                        >
                          <option value="update">{t('Perbarui data SKU', 'Update existing SKU')}</option>
                          <option value="skip">{t('Lewati SKU duplikat', 'Skip duplicate SKU')}</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {/* Preview Table */}
                  <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
                    <div className="max-h-[42vh] overflow-auto">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="sticky top-0 z-10 border-b border-zinc-200 bg-zinc-50 font-medium text-slate-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400">
                          <tr>
                            <th className="py-2 pl-3 pr-2">#</th>
                            <th className="py-2 pr-3">{t('Status', 'Status')}</th>
                            <th className="py-2 pr-3">SKU</th>
                            <th className="py-2 pr-3">{t('Nama Produk / Layanan', 'Product / Service Name')}</th>
                            <th className="py-2 pr-3">{t('Kategori', 'Category')}</th>
                            <th className="py-2 pr-3 text-right">{t('Harga Jual', 'Sell Price')}</th>
                            <th className="py-2 pr-3">{t('Stok', 'Stock')}</th>
                            <th className="py-2 pr-3">{t('Keterangan Validasi', 'Validation Note')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                          {excelResult.rows.map((r) => {
                            const skipped = r.status === 'update' && duplicateMode === 'skip';
                            return (
                              <tr
                                key={`${r.rowNumber}-${r.sku}`}
                                className={
                                  r.status === 'error'
                                    ? 'bg-red-50/60 dark:bg-red-950/20'
                                    : skipped
                                      ? 'opacity-50'
                                      : ''
                                }
                              >
                                <td className="py-2 pl-3 pr-2 font-mono tabular-nums text-slate-500">
                                  {r.rowNumber}
                                </td>
                                <td className="py-2 pr-3 whitespace-nowrap font-semibold">
                                  {r.status === 'error' ? (
                                    <span className="text-red-600 dark:text-red-400">Error</span>
                                  ) : r.status === 'update' ? (
                                    <span className="text-amber-700 dark:text-amber-400">
                                      {skipped ? t('Dilewati', 'Skipped') : t('Update', 'Update')}
                                    </span>
                                  ) : (
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      {t('Baru', 'New')}
                                    </span>
                                  )}
                                </td>
                                <td className="py-2 pr-3 font-mono whitespace-nowrap text-zinc-800 dark:text-brand-300">
                                  {r.sku}
                                  {r.skuAutoGenerated && (
                                    <span className="ml-1 text-[10px] text-slate-500">(auto)</span>
                                  )}
                                </td>
                                <td className="max-w-[220px] truncate py-2 pr-3 font-medium text-zinc-900 dark:text-zinc-100">
                                  {r.name || '—'}
                                </td>
                                <td className="py-2 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                                  {r.category}
                                </td>
                                <td className="py-2 pr-3 text-right font-mono tabular-nums text-zinc-800 dark:text-zinc-200">
                                  {formatCurrencyIdr(r.sellingPrice)}
                                </td>
                                <td className="py-2 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-400">
                                  {r.trackStock
                                    ? `${r.initialStockQty} ${r.unit} (${t('min', 'min')} ${r.minStock})`
                                    : t('Non-stok', 'Non-stock')}
                                </td>
                                <td className="py-2 pr-3 text-[11px]">
                                  {r.errors.length > 0 ? (
                                    <span className="text-red-600 dark:text-red-400">
                                      {r.errors.join(' ')}
                                    </span>
                                  ) : r.status === 'update' ? (
                                    <span className="text-amber-700 dark:text-amber-400">
                                      {skipped
                                        ? t('Tidak diubah', 'Unchanged')
                                        : t('Memperbarui SKU terdaftar', 'Will update existing SKU')}
                                    </span>
                                  ) : (
                                    <span className="text-emerald-700 dark:text-emerald-400">
                                      {t('Siap diimpor', 'Ready to import')}
                                    </span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50/70 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/40">
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {excelResult
                  ? t(
                      `${eligibleImportCount} baris valid akan diproses${excelResult.errorCount > 0 ? ` (${excelResult.errorCount} baris error diabaikan)` : ''}.`,
                      `${eligibleImportCount} valid row(s) will be processed${excelResult.errorCount > 0 ? ` (${excelResult.errorCount} error row(s) ignored)` : ''}.`
                    )
                  : t('Belum ada file yang dipilih.', 'No file selected yet.')}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExcelModalOpen(false)}
                  className="h-9 rounded-xl border border-zinc-200 bg-white px-3.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300"
                >
                  {t('Batal', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled={!excelResult || eligibleImportCount === 0}
                  onClick={handleConfirmExcelImport}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Check className="h-4 w-4" />
                  {t(`Import ${eligibleImportCount} SKU`, `Import ${eligibleImportCount} SKU`)}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
