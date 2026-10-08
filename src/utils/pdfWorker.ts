import * as pdfjsLib from 'pdfjs-dist';
// Vite handles this automatically
// @ts-ignore
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';

// Set up the worker for PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export const PDFJS_WASM_URL = '/pdfjs/wasm/';
export const PDFJS_CMAPS_URL = '/pdfjs/cmaps/';
export const PDFJS_FONTS_URL = '/pdfjs/standard_fonts/';

export { pdfjsLib };
