import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  PenTool,
  QrCode,
  Save,
  Search,
  ShieldCheck,
  Stamp,
  Trash2,
  Upload,
} from 'lucide-react';
import { AuthUser } from '../types/auth';
import {
  CompanySignatureConfig,
  SignatureRenderMode,
  VaultData,
} from '../types/vault';
import { isAnyClientRole, canSeePayroll } from '../utils/rbac';
import {
  compressSignaturePngToDataUrl,
  generateQrDataUrl,
} from '../utils/signatureHelpers';
import {
  postAuditEvent as sendAuditEvent,
  verifyDocumentByNumber,
  VerifiedDocumentRecord,
} from '../utils/authClient';
import { SignaturePadModal } from './SignaturePadModal';

/* ============================================================================
 * 1. PENGATURAN TTD RESMI & STEMPEL PERUSAHAAN (sys_signatures — Admin Only)
 * ========================================================================== */
export function CompanySignatureSettingsView({
  config,
  onSaveConfig,
}: {
  config: CompanySignatureConfig;
  onSaveConfig: (next: CompanySignatureConfig) => void;
}) {
  const [draft, setDraft] = useState<CompanySignatureConfig>(config);
  const [directorPadOpen, setDirectorPadOpen] = useState(false);
  const [stripStampBg, setStripStampBg] = useState(false);
  const [sampleQr, setSampleQr] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  useEffect(() => {
    generateQrDataUrl(
      `PT. SKT GLOBAL INDONESIA\nContoh Verifikasi QR Resmi\nPenanda Tangan: ${draft.directorName}`,
      140
    ).then(setSampleQr);
  }, [draft.directorName]);

  const handleUploadStamp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    try {
      const dataUrl = await compressSignaturePngToDataUrl(file, {
        maxWidth: 420,
        maxHeight: 420,
        removeWhiteBackground: stripStampBg,
      });
      setDraft((prev) => ({
        ...prev,
        companyStampDataUrl: dataUrl,
        useCustomStamp: true,
      }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat gambar stempel.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const next: CompanySignatureConfig = {
      ...draft,
      updatedAt: new Date().toISOString(),
    };
    onSaveConfig(next);
    sendAuditEvent({
      action: 'UPDATE',
      module: 'TTD Digital & Dokumen',
      targetLabel: `Konfigurasi TTD & Stempel (${next.renderMode})`,
      detail: `Memperbarui konfigurasi TTD Direktur (${next.directorName}), mode PDF "${next.renderMode}", dan penanda tangan default dokumen.`,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 3000);
  };

  const docLabels: { key: keyof CompanySignatureConfig['defaultSigners']; label: string }[] = [
    { key: 'INV', label: 'Invoice & Kwitansi (INV)' },
    { key: 'QTN', label: 'Penawaran Harga (QTN)' },
    { key: 'PR', label: 'Purchase Request (PR)' },
    { key: 'BAST', label: 'Serah Terima Unit (BAST)' },
    { key: 'BAIT', label: 'Berita Acara Pekerjaan (BAIT)' },
    { key: 'MSP', label: 'Kontrak Managed Service (MSP)' },
    { key: 'SPK', label: 'SPK Pihak Ketiga (SPK)' },
    { key: 'SLIP', label: 'Slip Gaji HRIS (SLIP)' },
  ];

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <form onSubmit={handleSave} className="mx-auto max-w-5xl space-y-5 p-5 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="text-xs text-slate-600 dark:text-slate-400">
              Sistem &amp; Keamanan · Legalitas Dokumen PDF
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
              Tanda Tangan Digital, Stempel &amp; QR Resmi
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kelola TTD PNG Direktur/Otorisator, Stempel PT. SKT Global Indonesia, serta format pengesahan seluruh PDF.
            </p>
          </div>
          <button
            type="submit"
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
          >
            <Save className="h-4 w-4" />
            Simpan Pengaturan Resmi
          </button>
        </div>

        {savedBanner && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Pengaturan TTD Digital, Stempel &amp; QR berhasil disimpan ke seluruh generator PDF.
          </div>
        )}

        {errorMsg && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {errorMsg}
          </div>
        )}

        {/* Display Mode Selection */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Mode Pengesahan pada Dokumen PDF SKT
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Menentukan bagaimana area pengesahan PT. SKT Global Indonesia ditampilkan pada Invoice, Quotation, BAIT, BAST, MSP, SPK, PR, dan Slip Gaji.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
            {(
              [
                {
                  id: 'png_stamp' as SignatureRenderMode,
                  title: 'TTD PNG + Stempel Saja',
                  desc: 'Menampilkan gambar TTD transparan & stempel perusahaan tanpa QR.',
                },
                {
                  id: 'qr_only' as SignatureRenderMode,
                  title: 'QR Verifikasi Digital Saja',
                  desc: 'Mengganti TTD manual dengan QR Code autentikasi dokumen SKT.',
                },
                {
                  id: 'both' as SignatureRenderMode,
                  title: 'Hybrid (TTD + Stempel + QR)',
                  desc: 'Direkomendasikan: TTD resmi, stempel, dan QR Code verifikasi berdampingan.',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft((p) => ({ ...p, renderMode: opt.id }))}
                className={`rounded-xl border p-3.5 text-left transition-colors ${
                  draft.renderMode === opt.id
                    ? 'border-brand-500 bg-brand-500/5 ring-1 ring-brand-500'
                    : 'border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700'
                }`}
              >
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {opt.title}
                </div>
                <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-400">
                  {opt.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Director Signature & Stamp Upload */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <PenTool className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Tanda Tangan Resmi Pimpinan / Direktur
            </h2>
            <div className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Nama Pimpinan / Otorisator Default
                </label>
                <input
                  type="text"
                  value={draft.directorName}
                  onChange={(e) => setDraft((p) => ({ ...p, directorName: e.target.value }))}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Jabatan Resmi
                </label>
                <input
                  type="text"
                  value={draft.directorTitle}
                  onChange={(e) => setDraft((p) => ({ ...p, directorTitle: e.target.value }))}
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Gambar TTD PNG / Kanvas
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDirectorPadOpen(true)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg bg-zinc-900 px-3 text-[11px] font-semibold text-white hover:bg-zinc-800 dark:bg-brand-500 dark:text-zinc-950"
                    >
                      <PenTool className="h-3 w-3" />
                      {draft.directorSignatureDataUrl ? 'Ubah TTD' : 'Upload / Gambar TTD'}
                    </button>
                    {draft.directorSignatureDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({ ...p, directorSignatureDataUrl: '' }))
                        }
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        title="Hapus TTD"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-3 flex h-24 items-center justify-center rounded-lg border border-dashed border-zinc-300 bg-white p-2">
                  {draft.directorSignatureDataUrl ? (
                    <img
                      src={draft.directorSignatureDataUrl}
                      alt="TTD Pimpinan SKT"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="text-[11px] text-slate-400">
                      Belum ada PNG TTD — PDF menggunakan coretan vektor standar SKT
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              <Stamp className="h-4 w-4 text-brand-600 dark:text-brand-400" />
              Stempel Perusahaan &amp; Pratinjau QR
            </h2>
            <div className="mt-3 space-y-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={draft.useCustomStamp}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, useCustomStamp: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-zinc-300 text-brand-500"
                />
                Gunakan file PNG Stempel kustom (nonaktifkan untuk memakai stempel vektor resmi SKT)
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={stripStampBg}
                  onChange={(e) => setStripStampBg(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-brand-500"
                />
                Hapus latar belakang kertas putih otomatis saat mengunggah stempel
              </label>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-medium text-zinc-800 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200">
                  <Upload className="h-3.5 w-3.5 text-brand-600" />
                  Upload PNG Stempel Perusahaan
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleUploadStamp}
                    className="hidden"
                  />
                </label>
                {draft.companyStampDataUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        companyStampDataUrl: '',
                        useCustomStamp: false,
                      }))
                    }
                    className="inline-flex h-9 items-center gap-1 rounded-xl border border-red-200 px-3 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset Stempel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-3">
                  <div className="text-[10px] font-medium text-slate-500">Pratinjau Stempel</div>
                  <div className="mt-2 flex h-20 items-center justify-center">
                    {draft.useCustomStamp && draft.companyStampDataUrl ? (
                      <img
                        src={draft.companyStampDataUrl}
                        alt="Stempel SKT"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full border-2 border-zinc-700 text-center">
                        <span className="text-[7px] font-bold text-zinc-800">PT. SKT</span>
                        <span className="text-[6px] text-amber-600">GLOBAL ID</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-col items-center justify-center rounded-xl border border-zinc-200 bg-white p-3">
                  <div className="text-[10px] font-medium text-slate-500">Pratinjau QR PDF</div>
                  <div className="mt-2 flex h-20 items-center justify-center">
                    {sampleQr ? (
                      <img src={sampleQr} alt="Contoh QR Dokumen" className="h-16 w-16" />
                    ) : (
                      <QrCode className="h-10 w-10 text-zinc-400" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Default Signers per Document Type */}
        <div className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            Penanda Tangan Default per Jenis Dokumen
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Nama penanda tangan di bawah ini otomatis muncul pada cetakan PDF bila dokumen tidak mengisi penanda tangan khusus.
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {docLabels.map((item) => (
              <div key={item.key}>
                <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  {item.label}
                </label>
                <input
                  type="text"
                  value={draft.defaultSigners[item.key]}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      defaultSigners: {
                        ...p.defaultSigners,
                        [item.key]: e.target.value,
                      },
                    }))
                  }
                  className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            ))}
          </div>
        </div>
      </form>

      <SignaturePadModal
        open={directorPadOpen}
        title="Tanda Tangan Direktur / Otorisator SKT"
        subtitle="Gambar langsung di kanvas atau unggah file PNG transparan."
        defaultSignerName={draft.directorName}
        defaultSignerRole={draft.directorTitle}
        existingSignature={
          draft.directorSignatureDataUrl
            ? {
                signerName: draft.directorName,
                signerRole: draft.directorTitle,
                signedAt: draft.updatedAt,
                method: 'png',
                signatureDataUrl: draft.directorSignatureDataUrl,
                verificationCode: 'SKT-DIR-MASTER',
              }
            : null
        }
        onClose={() => setDirectorPadOpen(false)}
        onConfirm={(stamp) => {
          setDraft((p) => ({
            ...p,
            directorName: stamp.signerName,
            directorTitle: stamp.signerRole,
            directorSignatureDataUrl: stamp.signatureDataUrl,
          }));
          setDirectorPadOpen(false);
        }}
      />
    </div>
  );
}

/* ============================================================================
 * 2. VERIFIKASI KEASLIAN DOKUMEN QR (doc_verify — Internal & Client Portal)
 * ========================================================================== */
export function DocumentVerifyView({
  currentUser,
  vault,
}: {
  currentUser: AuthUser;
  vault: VaultData;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerifiedDocumentRecord | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const searchLocally = (rawQuery: string): VerifiedDocumentRecord | null => {
    const q = rawQuery.trim().toUpperCase();
    if (!q) return null;
    const isClient = isAnyClientRole(currentUser.role);
    const companyMap = new Map(vault.companies.map((c) => [c.id, c.name]));

    const matchesScope = (companyId: string | null | undefined) => {
      if (!isClient) return true;
      return Boolean(companyId && companyId === currentUser.companyId);
    };

    const extractSigners = (
      entries: [string, { signerName: string; signerRole: string; signedAt: string; method: string; verificationCode: string } | null | undefined][]
    ) =>
      entries
        .filter(([, s]) => Boolean(s))
        .map(([slot, s]) => ({
          slot,
          signerName: s!.signerName,
          signerRole: s!.signerRole,
          signedAt: s!.signedAt,
          method: s!.method,
          verificationCode: s!.verificationCode,
        }));

    for (const inv of vault.clientInvoices) {
      if (
        inv.invoiceNumber.toUpperCase() === q ||
        inv.sktSignature?.verificationCode?.toUpperCase() === q
      ) {
        if (!matchesScope(inv.companyId)) return null;
        return {
          documentType: 'Invoice Klien',
          docNumber: inv.invoiceNumber,
          title: inv.title,
          companyName: inv.companyId ? companyMap.get(inv.companyId) ?? 'Klien' : 'PT. SKT Global Indonesia',
          status: inv.status,
          issuedDate: inv.issueDate,
          signers: extractSigners([['Otorisasi SKT', inv.sktSignature]]),
        };
      }
    }

    for (const qtn of vault.clientQuotations) {
      if (
        qtn.quotationNumber.toUpperCase() === q ||
        qtn.sktSignature?.verificationCode?.toUpperCase() === q ||
        qtn.clientSignature?.verificationCode?.toUpperCase() === q
      ) {
        if (!matchesScope(qtn.companyId)) return null;
        return {
          documentType: 'Penawaran Harga (Quotation)',
          docNumber: qtn.quotationNumber,
          title: qtn.title,
          companyName: qtn.companyId ? companyMap.get(qtn.companyId) ?? 'Klien' : 'PT. SKT Global Indonesia',
          status: qtn.status,
          issuedDate: qtn.quoteDate,
          signers: extractSigners([
            ['SKT Commercial', qtn.sktSignature],
            ['Persetujuan Klien', qtn.clientSignature],
          ]),
        };
      }
    }

    for (const rpt of vault.serviceReports) {
      if (
        rpt.reportNumber.toUpperCase() === q ||
        rpt.sktSignature?.verificationCode?.toUpperCase() === q ||
        rpt.clientSignature?.verificationCode?.toUpperCase() === q
      ) {
        if (!matchesScope(rpt.companyId)) return null;
        return {
          documentType: 'Berita Acara Pekerjaan (BAIT)',
          docNumber: rpt.reportNumber,
          title: rpt.title,
          companyName: rpt.companyId ? companyMap.get(rpt.companyId) ?? 'Klien' : 'PT. SKT Global Indonesia',
          status: rpt.status,
          issuedDate: rpt.workEndDate || rpt.workStartDate,
          signers: extractSigners([
            ['Teknisi SKT', rpt.sktSignature],
            ['PIC Klien', rpt.clientSignature],
          ]),
        };
      }
    }

    for (const h of vault.deviceHandovers) {
      if (
        h.handoverNumber.toUpperCase() === q ||
        h.pickupClientSignature?.verificationCode?.toUpperCase() === q ||
        h.pickupTechSignature?.verificationCode?.toUpperCase() === q ||
        h.returnTechSignature?.verificationCode?.toUpperCase() === q ||
        h.returnClientSignature?.verificationCode?.toUpperCase() === q
      ) {
        if (!matchesScope(h.companyId)) return null;
        return {
          documentType: 'Berita Acara Serah Terima (BAST)',
          docNumber: h.handoverNumber,
          title: `${h.deviceName} (${h.brandModel || h.handoverType})`,
          companyName: h.companyId ? companyMap.get(h.companyId) ?? 'Klien' : 'PT. SKT Global Indonesia',
          status: h.status,
          issuedDate: h.handoverDate,
          signers: extractSigners([
            ['Serah Awal (Klien)', h.pickupClientSignature],
            ['Penerima Awal (Teknisi)', h.pickupTechSignature],
            ['Pengembali (Teknisi)', h.returnTechSignature],
            ['Penerima Akhir (Klien)', h.returnClientSignature],
          ]),
        };
      }
    }

    for (const mc of vault.managedServiceContracts) {
      if (
        mc.contractNumber.toUpperCase() === q ||
        mc.sktSignature?.verificationCode?.toUpperCase() === q ||
        mc.clientSignature?.verificationCode?.toUpperCase() === q
      ) {
        if (!matchesScope(mc.companyId)) return null;
        return {
          documentType: 'Kontrak Managed Service (MSP)',
          docNumber: mc.contractNumber,
          title: mc.title,
          companyName: mc.companyId ? companyMap.get(mc.companyId) ?? 'Klien' : 'PT. SKT Global Indonesia',
          status: mc.status,
          issuedDate: mc.startDate,
          signers: extractSigners([
            ['PT. SKT Global Indonesia', mc.sktSignature],
            ['Perusahaan Klien', mc.clientSignature],
          ]),
        };
      }
    }

    if (!isClient) {
      for (const pr of vault.purchaseRequests) {
        if (
          pr.prNumber.toUpperCase() === q ||
          pr.requesterSignature?.verificationCode?.toUpperCase() === q ||
          pr.adminSignature?.verificationCode?.toUpperCase() === q ||
          pr.financeSignature?.verificationCode?.toUpperCase() === q
        ) {
          return {
            documentType: 'Purchase Request (PR)',
            docNumber: pr.prNumber,
            title: pr.purpose,
            companyName: pr.companyId ? companyMap.get(pr.companyId) ?? 'Internal' : 'Internal SKT',
            status: pr.status,
            issuedDate: pr.requestDate,
            signers: extractSigners([
              ['Pemohon', pr.requesterSignature],
              ['Approval Admin', pr.adminSignature],
              ['Approval Finance', pr.financeSignature],
            ]),
          };
        }
      }

      for (const wo of vault.thirdPartyWorkOrders) {
        if (
          wo.spkNumber.toUpperCase() === q ||
          wo.sktSignature?.verificationCode?.toUpperCase() === q ||
          wo.partnerSignature?.verificationCode?.toUpperCase() === q
        ) {
          return {
            documentType: 'SPK Layanan Pihak Ketiga',
            docNumber: wo.spkNumber,
            title: wo.title,
            companyName: wo.partnerName || 'Mitra Pihak Ketiga',
            status: wo.status,
            issuedDate: wo.issueDate,
            signers: extractSigners([
              ['Pengawas SKT', wo.sktSignature],
              ['Mitra Pelaksana', wo.partnerSignature],
            ]),
          };
        }
      }

      for (const slip of vault.payrollSlips) {
        if (
          slip.slipNumber.toUpperCase() === q ||
          slip.sktSignature?.verificationCode?.toUpperCase() === q
        ) {
          if (canSeePayroll(currentUser.role) || slip.authUserId === currentUser.id) {
            return {
              documentType: 'Slip Gaji Karyawan',
              docNumber: slip.slipNumber,
              title: `${slip.employeeName} (${slip.periodMonth})`,
              companyName: 'PT. SKT Global Indonesia',
              status: slip.status,
              issuedDate: slip.periodMonth,
              signers: extractSigners([['HRD & Finance SKT', slip.sktSignature]]),
            };
          }
        }
      }
    }

    return null;
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);

    try {
      const serverRes = await verifyDocumentByNumber(cleaned);
      setResult(serverRes.document);
    } catch {
      const localMatch = searchLocally(cleaned);
      if (localMatch) {
        setResult(localMatch);
      } else {
        setErrorMsg(
          `Dokumen atau kode verifikasi "${cleaned}" tidak ditemukan atau tidak termasuk akses Anda.`
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const quickExamples = isAnyClientRole(currentUser.role)
    ? [
        vault.clientInvoices.find((i) => i.companyId === currentUser.companyId)?.invoiceNumber,
        vault.serviceReports.find((r) => r.companyId === currentUser.companyId)?.reportNumber,
        vault.deviceHandovers.find((h) => h.companyId === currentUser.companyId)?.handoverNumber,
      ].filter(Boolean)
    : [
        vault.clientInvoices[0]?.invoiceNumber,
        vault.serviceReports[0]?.reportNumber,
        vault.deviceHandovers[0]?.handoverNumber,
        vault.thirdPartyWorkOrders[0]?.spkNumber,
      ].filter(Boolean);

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50 dark:bg-zinc-950">
      <div className="mx-auto max-w-4xl space-y-5 p-5 sm:p-6 lg:p-8">
        <div>
          <div className="text-xs text-slate-600 dark:text-slate-400">
            Keamanan Dokumen Digital · PT. SKT Global Indonesia
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Verifikasi Keaslian Dokumen &amp; QR
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Masukkan nomor dokumen resmi (INV, QTN, BAIT, BAST, MSP, SPK, PR) atau kode verifikasi QR (<code className="font-mono text-xs">SKT-VER-...</code>) untuk mengecek validitas dan riwayat tanda tangan.
          </p>
        </div>

        <form
          onSubmit={handleVerify}
          className="rounded-2xl border border-zinc-200/90 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Contoh: INV-26120001-SKT, BAST-26120001-SKT, atau SKT-VER-..."
                className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 pr-3 pl-10 font-mono text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand-500 px-5 text-xs font-semibold text-zinc-950 hover:bg-brand-600 disabled:opacity-50"
            >
              <QrCode className="h-4 w-4" />
              {loading ? 'Memeriksa...' : 'Verifikasi Dokumen'}
            </button>
          </div>

          {quickExamples.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <span>Contoh nomor dokumen:</span>
              {quickExamples.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => setQuery(String(ex))}
                  className="rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-0.5 font-mono text-zinc-700 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                >
                  {ex}
                </button>
              ))}
            </div>
          )}
        </form>

        {errorMsg && (
          <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <div className="font-semibold">Dokumen Tidak Terverifikasi</div>
              <p className="mt-0.5">{errorMsg}</p>
            </div>
          </div>
        )}

        {result && (
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 dark:border-emerald-900/60 dark:bg-zinc-900">
            <div className="flex items-start gap-3 border-b border-zinc-100 pb-4 dark:border-zinc-800">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                  Dokumen Terdaftar &amp; Sah · {result.documentType}
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  {result.docNumber}
                </div>
                <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                  {result.title}
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div>
                <div className="text-slate-500">Entitas / Klien</div>
                <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  {result.companyName}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Tanggal Terbit</div>
                <div className="mt-0.5 font-mono font-semibold text-zinc-900 dark:text-zinc-100">
                  {result.issuedDate || '-'}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Status Dokumen</div>
                <div className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
                  {result.status}
                </div>
              </div>
            </div>

            <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Jejak Tanda Tangan Digital
              </div>
              {result.signers.length === 0 ? (
                <div className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-slate-400">
                  Dokumen terdaftar resmi di sistem SKT dengan otorisasi QR standar perusahaan (belum ada TTD personal tambahan).
                </div>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {result.signers.map((sig, idx) => (
                    <div
                      key={`${sig.slot}-${idx}`}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-950/60"
                    >
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                        {sig.signerName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {sig.slot} · {sig.signerRole}
                      </div>
                      <div className="mt-1.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                        Kode: {sig.verificationCode}
                      </div>
                      <div className="text-[11px] text-slate-500 tabular-nums">
                        Waktu TTD: {sig.signedAt ? sig.signedAt.slice(0, 16).replace('T', ' ') : '-'} ({sig.method.toUpperCase()})
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
