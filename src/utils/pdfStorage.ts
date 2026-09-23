import { get, set, del } from 'idb-keyval';
import { Stroke } from '../types';

const PDF_DATA_PREFIX = 'wb-pdf-data-';
const PDF_META_PREFIX = 'wb-pdf-meta-';

export interface PdfDocumentMetadata {
  id: string;
  filename: string;
  totalPages: number;
  pageDimensions: Array<{ width: number; height: number }>;
}

/**
 * Save the PDF binary and its structural metadata to IndexedDB
 */
export async function savePdfDocument(
  docId: string, 
  arrayBuffer: ArrayBuffer, 
  metadata: PdfDocumentMetadata
): Promise<void> {
  await set(`${PDF_DATA_PREFIX}${docId}`, arrayBuffer);
  await set(`${PDF_META_PREFIX}${docId}`, metadata);
}

/**
 * Load the PDF binary and metadata from IndexedDB
 */
export async function loadPdfDocument(
  docId: string
): Promise<{ data: ArrayBuffer; metadata: PdfDocumentMetadata } | null> {
  const data = await get<ArrayBuffer>(`${PDF_DATA_PREFIX}${docId}`);
  const metadata = await get<PdfDocumentMetadata>(`${PDF_META_PREFIX}${docId}`);
  
  if (data && metadata) {
    return { data, metadata };
  }
  return null;
}

/**
 * Delete a stored PDF from IndexedDB
 */
export async function deletePdfDocument(docId: string): Promise<void> {
  await del(`${PDF_DATA_PREFIX}${docId}`);
  await del(`${PDF_META_PREFIX}${docId}`);
}

/**
 * Serialize the whiteboard strokes into a JSON string payload for PDF embedding.
 */
export function serializeAnnotationsForPdf(strokes: Stroke[]): string {
  try {
    return JSON.stringify(strokes);
  } catch (error) {
    console.error('Failed to serialize strokes for PDF embedding', error);
    return '[]';
  }
}

/**
 * Deserialize the whiteboard strokes from a JSON string payload embedded in a PDF.
 */
export function deserializeAnnotationsFromPdf(payload: string): Stroke[] | null {
  try {
    const strokes = JSON.parse(payload);
    if (Array.isArray(strokes)) {
      return strokes as Stroke[];
    }
    return null;
  } catch (error) {
    console.error('Failed to deserialize strokes from PDF embedding', error);
    return null;
  }
}
