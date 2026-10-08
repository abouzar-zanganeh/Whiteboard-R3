import { useState, useEffect } from 'react';
import { loadPdfDocument } from '../utils/pdfStorage';
import { pdfjsLib } from '../utils/pdfWorker';
import { extractPdfOutline, type PdfOutlineItem } from '../utils/pdfOutline';
import { extractPdfAudioAttachments, type PdfAudioAttachment } from '../utils/pdfAudio';
import type { PDFDocumentProxy } from 'pdfjs-dist';

interface CachedPdf {
  pdfDoc: PDFDocumentProxy;
  pageDimensions: Array<{ width: number; height: number }>;
  outline: PdfOutlineItem[];
  audioAttachments: PdfAudioAttachment[];
  timestamp: number;
}

const pdfMemoryCache = new Map<string, CachedPdf>();
const MAX_CACHE_SIZE = 3;

function updateCache(id: string, data: Omit<CachedPdf, 'timestamp'>) {
  if (pdfMemoryCache.has(id)) {
    pdfMemoryCache.delete(id);
  } else if (pdfMemoryCache.size >= MAX_CACHE_SIZE) {
    // Evict oldest (Map maintains insertion order, so first item is oldest)
    const firstKey = pdfMemoryCache.keys().next().value;
    if (firstKey) {
      const oldDoc = pdfMemoryCache.get(firstKey);
      (oldDoc?.pdfDoc as any)?.destroy?.(); // Properly clean up PDF.js memory
      pdfMemoryCache.delete(firstKey);
    }
  }
  
  pdfMemoryCache.set(id, { ...data, timestamp: Date.now() });
}

export function removePdfFromCache(id: string) {
  const cached = pdfMemoryCache.get(id);
  if (cached) {
    (cached.pdfDoc as any)?.destroy?.();
    pdfMemoryCache.delete(id);
  }
}

export function usePdfDocument(pdfDocId: string | undefined) {
  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(() => {
    if (!pdfDocId) return null;
    const cached = pdfMemoryCache.get(pdfDocId);
    return cached ? cached.pdfDoc : null;
  });
  const [loading, setLoading] = useState(() => {
    if (!pdfDocId) return false;
    return !pdfMemoryCache.has(pdfDocId);
  });
  const [progress, setProgress] = useState(() => {
    if (!pdfDocId) return 0;
    return pdfMemoryCache.has(pdfDocId) ? 100 : 0;
  });
  const [error, setError] = useState<string | null>(null);
  const [pageDimensions, setPageDimensions] = useState<Array<{ width: number; height: number }>>(() => {
    if (!pdfDocId) return [];
    const cached = pdfMemoryCache.get(pdfDocId);
    return cached ? cached.pageDimensions : [];
  });
  const [outline, setOutline] = useState<PdfOutlineItem[]>(() => {
    if (!pdfDocId) return [];
    const cached = pdfMemoryCache.get(pdfDocId);
    return cached ? cached.outline : [];
  });
  const [audioAttachments, setAudioAttachments] = useState<PdfAudioAttachment[]>(() => {
    if (!pdfDocId) return [];
    const cached = pdfMemoryCache.get(pdfDocId);
    return cached ? cached.audioAttachments : [];
  });

  useEffect(() => {
    if (!pdfDocId) {
      setPdfDoc(null);
      setPageDimensions([]);
      setOutline([]);
      setAudioAttachments([]);
      setProgress(0);
      return;
    }

    // Check memory cache first for instant load
    const cached = pdfMemoryCache.get(pdfDocId);
    if (cached) {
      // Update its position in the LRU cache to mark as recently used
      pdfMemoryCache.delete(pdfDocId);
      pdfMemoryCache.set(pdfDocId, { ...cached, timestamp: Date.now() });
      
      setPdfDoc(cached.pdfDoc);
      setPageDimensions(cached.pageDimensions);
      setOutline(cached.outline);
      setAudioAttachments(cached.audioAttachments);
      setLoading(false);
      setProgress(100);
      setError(null);
      return;
    }

    let isCancelled = false;
    setLoading(true);
    setProgress(5);
    setError(null);

    const load = async () => {
      try {
        const docData = await loadPdfDocument(pdfDocId);
        if (!docData) throw new Error('PDF document not found in storage');

        if (isCancelled) return;
        setProgress(15);

        // Make a clone for PDF.js web worker since transferring to worker can detach the ArrayBuffer
        const workerData = docData.data.slice(0);
        const rawBytesForExtractor = docData.data.slice(0);

        // Load PDF via PDF.js with complete decoding resources (WASM OpenJPEG/JBIG2, CMaps, standard fonts)
        const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
        const loadingTask = pdfjsLib.getDocument({
          data: workerData,
          cMapUrl: `${baseUrl}/pdfjs/cmaps/`,
          cMapPacked: true,
          standardFontDataUrl: `${baseUrl}/pdfjs/standard_fonts/`,
          wasmUrl: `${baseUrl}/pdfjs/wasm/`,
          verbosity: 0,
        });
        
        loadingTask.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
          if (!isCancelled && total > 0) {
            const ratio = loaded / total;
            const dynamicProgress = Math.min(45, Math.round(15 + ratio * 30));
            setProgress((prev) => Math.max(prev, dynamicProgress));
          }
        };

        const doc = await loadingTask.promise;

        if (isCancelled) {
          (doc as any)?.destroy?.();
          return;
        }

        setProgress(45);

        // Extract dimensions for all pages to layout the continuous scroll view
        const dims: Array<{ width: number; height: number }> = [];
        const numPages = doc.numPages;
        for (let i = 1; i <= numPages; i++) {
          const page = await doc.getPage(i);
          const viewport = page.getViewport({ scale: 1.0 });
          dims.push({ width: viewport.width, height: viewport.height });
          if (!isCancelled) {
            const pageProgress = Math.min(85, Math.round(45 + (i / numPages) * 40));
            setProgress((prev) => Math.max(prev, pageProgress));
          }
        }

        if (isCancelled) {
          (doc as any)?.destroy?.();
          return;
        }

        setProgress(88);

        // Extract document outline/bookmarks
        const docOutline = await extractPdfOutline(doc);

        if (isCancelled) {
          (doc as any)?.destroy?.();
          return;
        }

        setProgress(94);

        // Extract embedded audio attachments (with fallback raw arrayBuffer for deep stream extraction)
        const attachments = await extractPdfAudioAttachments(doc, rawBytesForExtractor);

        if (isCancelled) {
          (doc as any)?.destroy?.();
          return;
        }

        setProgress(100);

        // Store in global cache
        updateCache(pdfDocId, {
          pdfDoc: doc,
          pageDimensions: dims,
          outline: docOutline,
          audioAttachments: attachments
        });

        setPdfDoc(doc);
        setPageDimensions(dims);
        setOutline(docOutline);
        setAudioAttachments(attachments);
      } catch (err) {
        if (!isCancelled) {
          console.error("Failed to load PDF doc:", err);
          setError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!isCancelled) setLoading(false);
      }
    };

    load();

    return () => {
      isCancelled = true;
    };
  }, [pdfDocId]);

  return { pdfDoc, loading, progress, error, pageDimensions, outline, audioAttachments };
}
