import type { PDFDocumentProxy } from 'pdfjs-dist';

export interface PdfOutlineItem {
  id: string;
  title: string;
  pageNumber?: number;
  items: PdfOutlineItem[];
  bold?: boolean;
  italic?: boolean;
}

/**
 * Resolves a PDF destination (string name or explicit array) into a 1-based page number.
 */
export async function resolvePdfDestination(
  doc: PDFDocumentProxy,
  dest: unknown
): Promise<number | undefined> {
  try {
    let explicitDest: any = dest;
    if (typeof dest === 'string') {
      explicitDest = await doc.getDestination(dest);
    }

    if (Array.isArray(explicitDest) && explicitDest.length > 0) {
      const destRef = explicitDest[0];
      if (typeof destRef === 'number') {
        return destRef + 1; // 0-based to 1-based page number
      } else if (destRef && typeof destRef === 'object') {
        const pageIndex = await doc.getPageIndex(destRef);
        if (typeof pageIndex === 'number' && pageIndex >= 0) {
          return pageIndex + 1;
        }
      }
    } else if (typeof explicitDest === 'number') {
      return explicitDest + 1;
    }
  } catch (err) {
    console.warn('Could not resolve PDF outline destination:', dest, err);
  }
  return undefined;
}

/**
 * Extracts and recursively resolves the document outline (bookmarks tree) for a PDF.
 */
export async function extractPdfOutline(
  doc: PDFDocumentProxy
): Promise<PdfOutlineItem[]> {
  try {
    const rawOutline = await doc.getOutline();
    if (!rawOutline || !Array.isArray(rawOutline) || rawOutline.length === 0) {
      return [];
    }

    async function buildTree(items: any[], prefix = 'bm'): Promise<PdfOutlineItem[]> {
      const result: PdfOutlineItem[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const id = `${prefix}-${i}`;
        let pageNumber: number | undefined;
        if (item.dest) {
          pageNumber = await resolvePdfDestination(doc, item.dest);
        }
        const children =
          Array.isArray(item.items) && item.items.length > 0
            ? await buildTree(item.items, id)
            : [];

        const rawTitle = typeof item.title === 'string' ? item.title : '';
        const title = rawTitle.replace(/\0/g, '').trim() || 'Untitled Section';

        result.push({
          id,
          title,
          pageNumber,
          items: children,
          bold: !!item.bold,
          italic: !!item.italic,
        });
      }
      return result;
    }

    return await buildTree(rawOutline);
  } catch (err) {
    console.error('Failed to extract PDF outline:', err);
    return [];
  }
}
