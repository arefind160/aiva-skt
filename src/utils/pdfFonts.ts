import { jsPDF } from 'jspdf';
import carlitoRegularUrl from '@expo-google-fonts/carlito/400Regular/Carlito_400Regular.ttf?url';
import carlitoBoldUrl from '@expo-google-fonts/carlito/700Bold/Carlito_700Bold.ttf?url';
import carlitoItalicUrl from '@expo-google-fonts/carlito/400Regular_Italic/Carlito_400Regular_Italic.ttf?url';
import carlitoBoldItalicUrl from '@expo-google-fonts/carlito/700Bold_Italic/Carlito_700Bold_Italic.ttf?url';
import blackHanSansRegularUrl from '@expo-google-fonts/black-han-sans/400Regular/BlackHanSans_400Regular.ttf?url';

export type DocumentPdfFontFamily = 'calibri' | 'helvetica';
export type DocumentDisplayFontFamily = 'blackhansans' | DocumentPdfFontFamily;

interface LoadedCalibriFaces {
  regular: string;
  bold: string;
  italic: string;
  bolditalic: string;
  blackHanSans: string | null;
}

let cachedFacesPromise: Promise<LoadedCalibriFaces | null> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(String.fromCharCode(...bytes.subarray(i, i + chunkSize)));
  }
  return btoa(parts.join(''));
}

async function fetchFontAsBase64(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Gagal memuat font dokumen (${response.status})`);
  }
  const buffer = await response.arrayBuffer();
  return arrayBufferToBase64(buffer);
}

function loadCalibriFaces(): Promise<LoadedCalibriFaces | null> {
  if (cachedFacesPromise) return cachedFacesPromise;

  cachedFacesPromise = (async () => {
    if (typeof window === 'undefined' || typeof fetch === 'undefined') {
      return null;
    }
    try {
      const [regular, bold, italic, bolditalic, blackHanSans] = await Promise.all([
        fetchFontAsBase64(carlitoRegularUrl),
        fetchFontAsBase64(carlitoBoldUrl),
        fetchFontAsBase64(carlitoItalicUrl),
        fetchFontAsBase64(carlitoBoldItalicUrl),
        fetchFontAsBase64(blackHanSansRegularUrl).catch(() => null),
      ]);
      return { regular, bold, italic, bolditalic, blackHanSans };
    } catch {
      return null;
    }
  })();

  return cachedFacesPromise;
}

/**
 * Registers Calibri-compatible TrueType font faces (Normal, Bold, Italic, BoldItalic)
 * and Black Han Sans display font into the given jsPDF instance.
 */
export async function ensureDocumentCalibriFont(doc: jsPDF): Promise<DocumentPdfFontFamily> {
  const existingList = doc.getFontList() as Record<string, string[] | undefined>;
  if (existingList?.calibri?.includes('normal')) {
    return 'calibri';
  }

  const faces = await loadCalibriFaces();
  if (!faces) {
    return 'helvetica';
  }

  try {
    doc.addFileToVFS('Calibri-Regular.ttf', faces.regular);
    doc.addFont('Calibri-Regular.ttf', 'calibri', 'normal');

    doc.addFileToVFS('Calibri-Bold.ttf', faces.bold);
    doc.addFont('Calibri-Bold.ttf', 'calibri', 'bold');

    doc.addFileToVFS('Calibri-Italic.ttf', faces.italic);
    doc.addFont('Calibri-Italic.ttf', 'calibri', 'italic');

    doc.addFileToVFS('Calibri-BoldItalic.ttf', faces.bolditalic);
    doc.addFont('Calibri-BoldItalic.ttf', 'calibri', 'bolditalic');

    if (faces.blackHanSans) {
      doc.addFileToVFS('BlackHanSans-Regular.ttf', faces.blackHanSans);
      doc.addFont('BlackHanSans-Regular.ttf', 'blackhansans', 'normal');
    }

    doc.setFont('calibri', 'normal');
    return 'calibri';
  } catch {
    return 'helvetica';
  }
}

export function getDocFont(doc: jsPDF): DocumentPdfFontFamily {
  const list = doc.getFontList() as Record<string, string[] | undefined>;
  return list?.calibri?.includes('normal') ? 'calibri' : 'helvetica';
}

export function getDocDisplayFont(doc: jsPDF): DocumentDisplayFontFamily {
  const list = doc.getFontList() as Record<string, string[] | undefined>;
  if (list?.blackhansans?.includes('normal')) {
    return 'blackhansans';
  }
  return getDocFont(doc);
}
