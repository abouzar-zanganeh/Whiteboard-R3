import { v4 as uuidv4 } from 'uuid';
import { savePdfDocument, deserializeAnnotationsFromPdf } from './pdfStorage';
import { set } from 'idb-keyval';
import { PDFDocument } from 'pdf-lib';

/**
 * Handle a dropped or selected File object for PDF ingestion.
 * Reads the array buffer, sets up metadata, saves it to IndexedDB,
 * and fires an event to App.tsx to create the tab.
 */
export async function ingestPdfFile(file: File) {
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Not a PDF file');
  }

  const arrayBuffer = await file.arrayBuffer();
  
  const docId = uuidv4();
  
  let extractedStrokes: any[] = [];
  try {
    const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
    // Try to extract embedded whiteboard annotations stream
    // Using a custom metadata field (e.g. Creator or Keywords or a custom dictionary)
    // For now we assume we inject a JSON string into `Keywords` or Subject during export
    const keywords = pdfDoc.getKeywords();
    if (keywords && keywords.startsWith('wb-annotations:')) {
      const payload = keywords.substring('wb-annotations:'.length);
      const parsed = deserializeAnnotationsFromPdf(payload);
      if (parsed && Array.isArray(parsed)) {
        extractedStrokes = parsed;
      }
    }
  } catch (error) {
    console.error("Failed to parse PDF metadata:", error);
  }

  await savePdfDocument(docId, arrayBuffer, {
    id: docId,
    filename: file.name,
    totalPages: 1, // Placeholder until loaded
    pageDimensions: [] // Placeholder
  });
  
  if (extractedStrokes.length > 0) {
    await set(`wb-strokes-${docId}`, extractedStrokes);
  }

  // Fire event to tell App to open it
  window.dispatchEvent(new CustomEvent('wb-open-pdf', {
    detail: {
      pdfDocId: docId,
      filename: file.name,
      tabId: docId, // Pass docId so App can use it as the new Tab ID to align with strokes
    }
  }));
}
