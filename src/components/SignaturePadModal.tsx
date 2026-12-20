import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eraser,
  PenTool,
  Trash2,
  Undo2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { DigitalSignatureStamp, SignatureMethod } from '../types/vault';
import {
  compressSignaturePngToDataUrl,
  createDigitalSignatureStamp,
} from '../utils/signatureHelpers';

interface SignaturePadModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  defaultSignerName?: string;
  defaultSignerRole?: string;
  docNumber?: string;
  existingSignature?: DigitalSignatureStamp | null;
  profileSignatureDataUrl?: string;
  onClose: () => void;
  onConfirm: (stamp: DigitalSignatureStamp) => void;
}

export function SignaturePadModal({
  open,
  title,
  subtitle,
  defaultSignerName = '',
  defaultSignerRole = '',
  docNumber = '',
  existingSignature,
  profileSignatureDataUrl,
  onClose,
  onConfirm,
}: SignaturePadModalProps) {
  const [tab, setTab] = useState<'canvas' | 'png'>('canvas');
  const [signerName, setSignerName] = useState(
    existingSignature?.signerName || defaultSignerName
  );
  const [signerRole, setSignerRole] = useState(
    existingSignature?.signerRole || defaultSignerRole
  );
  const [inkColor, setInkColor] = useState<'#111827' | '#1e3a8a'>('#111827');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.6);
  const [hasStroke, setHasStroke] = useState(false);
  const [uploadedPng, setUploadedPng] = useState<string>(
    existingSignature?.method === 'png' ? existingSignature.signatureDataUrl : ''
  );
  const [stripWhiteBg, setStripWhiteBg] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<ImageData[]>([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setSignerName(existingSignature?.signerName || defaultSignerName);
    setSignerRole(existingSignature?.signerRole || defaultSignerRole);
    setUploadedPng(
      existingSignature?.method === 'png' ? existingSignature.signatureDataUrl : ''
    );
    setErrorMsg(null);
    setHasStroke(false);
    strokesRef.current = [];
    if (existingSignature?.method === 'png') {
      setTab('png');
    } else {
      setTab('canvas');
    }
  }, [open, existingSignature, defaultSignerName, defaultSignerRole]);

  useEffect(() => {
    if (!open || tab !== 'canvas') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // If existing canvas signature exists, draw it as starting state
    if (existingSignature?.signatureDataUrl && existingSignature.method === 'canvas') {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const ratio = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
        const dw = img.naturalWidth * ratio;
        const dh = img.naturalHeight * ratio;
        ctx.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
        setHasStroke(true);
      };
      img.src = existingSignature.signatureDataUrl;
    }
  }, [open, tab, existingSignature]);

  if (!open) return null;

  const getPointerCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.setPointerCapture(e.pointerId);
    strokesRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height));
    if (strokesRef.current.length > 25) strokesRef.current.shift();

    const pt = getPointerCoords(e);
    isDrawingRef.current = true;
    lastPointRef.current = pt;

    ctx.beginPath();
    ctx.arc(pt.x, pt.y, strokeWidth / 2, 0, Math.PI * 2);
    ctx.fillStyle = inkColor;
    ctx.fill();
    setHasStroke(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pt = getPointerCoords(e);
    const prev = lastPointRef.current ?? pt;

    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pt.x, pt.y);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    lastPointRef.current = pt;
  };

  const handlePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleUndo = () => {
    const canvas = canvasRef.current;
    if (!canvas || strokesRef.current.length === 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const prev = strokesRef.current.pop();
    if (prev) {
      ctx.putImageData(prev, 0, 0);
      if (strokesRef.current.length === 0) {
        // Check if canvas still has any opaque pixels
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
        let anyInk = false;
        for (let i = 3; i < data.length; i += 4) {
          if (data[i] > 10) {
            anyInk = true;
            break;
          }
        }
        setHasStroke(anyInk);
      }
    }
  };

  const handleClearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokesRef.current = [];
    setHasStroke(false);
  };

  const handleUploadPng = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const dataUrl = await compressSignaturePngToDataUrl(file, {
        maxWidth: 600,
        maxHeight: 240,
        removeWhiteBackground: stripWhiteBg,
      });
      setUploadedPng(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat PNG tanda tangan.');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyProfileSig = () => {
    if (!profileSignatureDataUrl) return;
    setUploadedPng(profileSignatureDataUrl);
    setTab('png');
    setErrorMsg(null);
  };

  const handleSave = () => {
    if (!signerName.trim()) {
      setErrorMsg('Nama penanda tangan wajib diisi.');
      return;
    }

    let finalDataUrl = '';
    let method: SignatureMethod = 'canvas';

    if (tab === 'canvas') {
      const canvas = canvasRef.current;
      if (!canvas || !hasStroke) {
        setErrorMsg('Silakan bubuhkan tanda tangan pada area kanvas atau pilih tab Upload PNG.');
        return;
      }
      finalDataUrl = canvas.toDataURL('image/png');
      method = 'canvas';
    } else {
      if (!uploadedPng) {
        setErrorMsg('Silakan unggah file PNG tanda tangan terlebih dahulu.');
        return;
      }
      finalDataUrl = uploadedPng;
      method = 'png';
    }

    onConfirm(
      createDigitalSignatureStamp({
        signerName,
        signerRole: signerRole || 'Penanda Tangan',
        method,
        signatureDataUrl: finalDataUrl,
        docNumber,
      })
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{title}</h3>
            {subtitle && (
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela tanda tangan"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Nama Lengkap Penanda Tangan *
              </label>
              <input
                type="text"
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Nama lengkap..."
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Jabatan / Peran
              </label>
              <input
                type="text"
                value={signerRole}
                onChange={(e) => setSignerRole(e.target.value)}
                placeholder="Contoh: IT Manager / Teknisi SKT"
                className="h-9 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs text-zinc-900 focus:border-brand-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Mode Tabs + Profile Shortcut */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-zinc-200 bg-zinc-100 p-1 dark:border-zinc-800 dark:bg-zinc-950">
              <button
                type="button"
                onClick={() => setTab('canvas')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'canvas'
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                Gambar TTD
              </button>
              <button
                type="button"
                onClick={() => setTab('png')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  tab === 'png'
                    ? 'bg-white text-zinc-900 shadow-xs dark:bg-zinc-800 dark:text-zinc-50'
                    : 'text-slate-600 hover:text-zinc-900 dark:text-slate-400'
                }`}
              >
                <Upload className="h-3.5 w-3.5" />
                Upload PNG
              </button>
            </div>

            {profileSignatureDataUrl && (
              <button
                type="button"
                onClick={handleApplyProfileSig}
                className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-brand-500/40 bg-brand-500/10 px-3 text-xs font-semibold text-brand-700 hover:bg-brand-500/20 dark:text-brand-400"
              >
                <UserCheck className="h-3.5 w-3.5" />
                Gunakan TTD Profil Saya
              </button>
            )}
          </div>

          {tab === 'canvas' ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-slate-600 dark:text-slate-400">Tinta:</span>
                  <button
                    type="button"
                    onClick={() => setInkColor('#111827')}
                    className={`h-6 rounded-lg border px-2 text-[11px] font-medium ${
                      inkColor === '#111827'
                        ? 'border-zinc-900 bg-zinc-900 text-white'
                        : 'border-zinc-200 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    Hitam
                  </button>
                  <button
                    type="button"
                    onClick={() => setInkColor('#1e3a8a')}
                    className={`h-6 rounded-lg border px-2 text-[11px] font-medium ${
                      inkColor === '#1e3a8a'
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-zinc-200 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    Biru
                  </button>
                  <select
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    aria-label="Ketebalan garis"
                    className="h-6 rounded-lg border border-zinc-200 bg-white px-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    <option value={2}>Tipis</option>
                    <option value={2.6}>Standar</option>
                    <option value={3.8}>Tebal</option>
                  </select>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <Undo2 className="h-3 w-3" />
                    Undo
                  </button>
                  <button
                    type="button"
                    onClick={handleClearCanvas}
                    className="inline-flex h-7 items-center gap-1 rounded-lg border border-zinc-200 px-2.5 text-[11px] font-medium text-red-600 hover:bg-red-50 dark:border-zinc-700 dark:hover:bg-red-950/30"
                  >
                    <Eraser className="h-3 w-3" />
                    Hapus
                  </button>
                </div>
              </div>

              <div className="relative overflow-hidden rounded-xl border border-dashed border-zinc-300 bg-white dark:border-zinc-700">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={200}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={handlePointerUp}
                  style={{ touchAction: 'none' }}
                  className="h-44 w-full cursor-crosshair bg-white"
                />
                {!hasStroke && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-zinc-400">
                    Goreskan tanda tangan di area ini menggunakan mouse / jari / stylus
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={stripWhiteBg}
                  onChange={(e) => setStripWhiteBg(e.target.checked)}
                  className="h-4 w-4 rounded border-zinc-300 text-brand-500"
                />
                Hapus otomatis latar belakang kertas putih (jadikan transparan) saat upload
              </label>

              <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-zinc-50 px-4 py-6 text-center transition-colors hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-950/60">
                <Upload className="h-6 w-6 text-brand-600 dark:text-brand-400" />
                <span className="mt-2 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {busy ? 'Memproses gambar...' : 'Pilih File PNG / JPG Tanda Tangan'}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  Disarankan PNG transparan latar belakang (maks 5 MB, otomatis dikompresi)
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleUploadPng}
                  className="hidden"
                />
              </label>

              {uploadedPng && (
                <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-950">
                  <div className="flex items-center gap-3">
                    <div className="flex h-16 w-36 items-center justify-center rounded-lg border border-zinc-200 bg-zinc-50 p-1">
                      <img
                        src={uploadedPng}
                        alt="Pratinjau TTD"
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="text-xs">
                      <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Gambar TTD siap digunakan
                      </div>
                      <div className="text-[11px] text-slate-500">Format PNG terkompresi</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUploadedPng('')}
                    className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                    title="Hapus gambar"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl border border-zinc-200 bg-white px-4 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-500 px-4 text-xs font-semibold text-zinc-950 hover:bg-brand-600"
          >
            <CheckCircle2 className="h-4 w-4" />
            Simpan Tanda Tangan
          </button>
        </div>
      </div>
    </div>
  );
}

interface SignatureCaptureFieldProps {
  label: string;
  signerNameHint?: string;
  signerRoleHint?: string;
  docNumber?: string;
  value?: DigitalSignatureStamp | null;
  profileSignatureDataUrl?: string;
  onChange: (stamp: DigitalSignatureStamp | null) => void;
}

export function SignatureCaptureField({
  label,
  signerNameHint = '',
  signerRoleHint = '',
  docNumber = '',
  value,
  profileSignatureDataUrl,
  onChange,
}: SignatureCaptureFieldProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-950/50">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">{label}</div>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-[11px] font-medium text-red-600 hover:underline dark:text-red-400"
          >
            Hapus TTD
          </button>
        )}
      </div>

      {value ? (
        <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-12 w-24 shrink-0 items-center justify-center rounded border border-zinc-200 bg-white p-1">
              <img
                src={value.signatureDataUrl}
                alt={`TTD ${value.signerName}`}
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="min-w-0 text-xs">
              <div className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                {value.signerName}
              </div>
              <div className="truncate text-[11px] text-slate-500">
                {value.signerRole} · {value.verificationCode}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="shrink-0 rounded-lg border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300"
          >
            Ubah
          </button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-medium text-zinc-800 hover:border-brand-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
          >
            <PenTool className="h-3.5 w-3.5 text-brand-600 dark:text-brand-400" />
            Tanda Tangani (Kanvas / PNG)
          </button>
          {profileSignatureDataUrl && signerNameHint && (
            <button
              type="button"
              onClick={() =>
                onChange(
                  createDigitalSignatureStamp({
                    signerName: signerNameHint,
                    signerRole: signerRoleHint || 'Staf SKT',
                    method: 'png',
                    signatureDataUrl: profileSignatureDataUrl,
                    docNumber,
                  })
                )
              }
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-brand-500/40 bg-brand-500/10 px-2.5 text-[11px] font-semibold text-brand-700 hover:bg-brand-500/20 dark:text-brand-400"
            >
              <UserCheck className="h-3.5 w-3.5" />
              Pakai TTD Profil
            </button>
          )}
        </div>
      )}

      <SignaturePadModal
        open={modalOpen}
        title={label}
        subtitle="Bubuhkan tanda tangan digital atau unggah PNG transparan untuk dokumen resmi."
        defaultSignerName={signerNameHint}
        defaultSignerRole={signerRoleHint}
        docNumber={docNumber}
        existingSignature={value}
        profileSignatureDataUrl={profileSignatureDataUrl}
        onClose={() => setModalOpen(false)}
        onConfirm={(stamp) => {
          onChange(stamp);
          setModalOpen(false);
        }}
      />
    </div>
  );
}
