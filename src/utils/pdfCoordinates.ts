export const PDF_PAGE_GAP = 24;
export const PDF_X_OFFSET = 100;

export interface PageLayout {
  pageIndex: number;
  y: number;
  width: number;
  height: number;
}

export function computePageLayouts(dimensions: Array<{ width: number; height: number }>): PageLayout[] {
  let currentY = PDF_PAGE_GAP;
  return dimensions.map((dim, i) => {
    const layout = {
      pageIndex: i + 1,
      y: currentY,
      width: dim.width,
      height: dim.height,
    };
    currentY += dim.height + PDF_PAGE_GAP;
    return layout;
  });
}

export function worldToPage(worldX: number, worldY: number, layouts: PageLayout[]): { pageIndex: number; x: number; y: number } | null {
  for (const layout of layouts) {
    if (
      worldY >= layout.y && 
      worldY <= layout.y + layout.height &&
      worldX >= PDF_X_OFFSET &&
      worldX <= PDF_X_OFFSET + layout.width
    ) {
      return {
        pageIndex: layout.pageIndex,
        x: worldX - PDF_X_OFFSET,
        y: worldY - layout.y,
      };
    }
  }
  return null;
}

export function pageToWorld(pageIndex: number, pageX: number, pageY: number, layouts: PageLayout[]): { x: number; y: number } | null {
  const layout = layouts.find(l => l.pageIndex === pageIndex);
  if (!layout) return null;
  return {
    x: PDF_X_OFFSET + pageX,
    y: layout.y + pageY,
  };
}
