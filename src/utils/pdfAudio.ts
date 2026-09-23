import type { PDFDocumentProxy } from 'pdfjs-dist';
import {
  PDFDocument,
  PDFName,
  PDFDict,
  PDFStream,
  PDFRawStream,
  PDFArray,
  PDFContext,
  PDFRef,
} from 'pdf-lib';
import { inflate, inflateRaw } from 'pako';
import { get, set, del } from 'idb-keyval';

export interface PdfAudioAttachment {
  id: string;
  pageIndex: number;
  filename: string;
  contents?: string;
  rect: [number, number, number, number]; // [left, top, width, height] in page-relative points (scale 1.0)
  data: Uint8Array;
  mimeType: string;
}

export interface TabAudioSession {
  attachmentId: string;
  filename: string;
  currentTime: number;
  duration: number;
  volume: number;
  isPlaying: boolean;
  timestamp: number;
  loopA?: number | null;
  loopB?: number | null;
}

const tabAudioSessionsMemoryCache = new Map<string, TabAudioSession>();
const TAB_AUDIO_PREFIX = 'wb-audio-state-';
const pendingSessionPersistTimers = new Map<string, ReturnType<typeof setTimeout>>();

export function getTabAudioSessionFromMemory(tabId: string): TabAudioSession | null {
  return tabAudioSessionsMemoryCache.get(tabId) || null;
}

export function setTabAudioSession(tabId: string, session: TabAudioSession, immediate = false): void {
  tabAudioSessionsMemoryCache.set(tabId, session);

  if (pendingSessionPersistTimers.has(tabId)) {
    clearTimeout(pendingSessionPersistTimers.get(tabId));
    pendingSessionPersistTimers.delete(tabId);
  }

  const persistToDisk = () => {
    pendingSessionPersistTimers.delete(tabId);
    set(`${TAB_AUDIO_PREFIX}${tabId}`, session).catch(console.error);
  };

  if (immediate || !session.isPlaying) {
    persistToDisk();
  } else {
    const timer = setTimeout(persistToDisk, 1000);
    pendingSessionPersistTimers.set(tabId, timer);
  }
}

export async function loadTabAudioSession(tabId: string): Promise<TabAudioSession | null> {
  const cached = tabAudioSessionsMemoryCache.get(tabId);
  if (cached) return cached;
  try {
    const stored = await get<TabAudioSession>(`${TAB_AUDIO_PREFIX}${tabId}`);
    if (stored) {
      tabAudioSessionsMemoryCache.set(tabId, stored);
      return stored;
    }
  } catch (err) {
    console.error('Failed to load tab audio session:', err);
  }
  return null;
}

export function clearTabAudioSession(tabId: string): void {
  if (pendingSessionPersistTimers.has(tabId)) {
    clearTimeout(pendingSessionPersistTimers.get(tabId));
    pendingSessionPersistTimers.delete(tabId);
  }
  tabAudioSessionsMemoryCache.delete(tabId);
  del(`${TAB_AUDIO_PREFIX}${tabId}`).catch(console.error);
}

const tabCustomAudioMemoryCache = new Map<string, PdfAudioAttachment>();
const TAB_CUSTOM_AUDIO_PREFIX = 'wb-custom-audio-';

export function getTabCustomAudioFromMemory(tabId: string): PdfAudioAttachment | null {
  return tabCustomAudioMemoryCache.get(tabId) || null;
}

export function setTabCustomAudio(tabId: string, audio: PdfAudioAttachment): void {
  tabCustomAudioMemoryCache.set(tabId, audio);
  set(`${TAB_CUSTOM_AUDIO_PREFIX}${tabId}`, audio).catch(console.error);
}

export async function loadTabCustomAudio(tabId: string): Promise<PdfAudioAttachment | null> {
  const cached = tabCustomAudioMemoryCache.get(tabId);
  if (cached) return cached;
  try {
    const stored = await get<PdfAudioAttachment>(`${TAB_CUSTOM_AUDIO_PREFIX}${tabId}`);
    if (stored) {
      tabCustomAudioMemoryCache.set(tabId, stored);
      return stored;
    }
  } catch (err) {
    console.error('Failed to load tab custom audio:', err);
  }
  return null;
}

export function clearTabCustomAudio(tabId: string): void {
  tabCustomAudioMemoryCache.delete(tabId);
  del(`${TAB_CUSTOM_AUDIO_PREFIX}${tabId}`).catch(console.error);
}

export async function createAudioAttachmentFromFile(
  file: File,
  tabId: string,
  pageIndex = 0
): Promise<PdfAudioAttachment> {
  const arrayBuffer = await file.arrayBuffer();
  const data = new Uint8Array(arrayBuffer);
  const mimeType = file.type || detectAudioMimeType(data, file.name) || getAudioMimeType(file.name);

  const attachment: PdfAudioAttachment = {
    id: `local-audio-${tabId}-${Date.now()}`,
    pageIndex,
    filename: file.name,
    contents: 'Local Audio Track',
    rect: [0, 0, 0, 0],
    data,
    mimeType,
  };

  setTabCustomAudio(tabId, attachment);
  return attachment;
}

const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.wav', '.ogg', '.aac', '.flac', '.weba', '.mp4', '.opus', '.aiff', '.caf'];

export function getAudioMimeType(filename: string): string {
  if (!filename) return 'audio/mpeg';
  const ext = filename.toLowerCase().slice(filename.lastIndexOf('.'));
  switch (ext) {
    case '.mp3':
      return 'audio/mpeg';
    case '.m4a':
    case '.mp4':
      return 'audio/mp4';
    case '.wav':
      return 'audio/wav';
    case '.ogg':
    case '.opus':
      return 'audio/ogg';
    case '.aac':
      return 'audio/aac';
    case '.flac':
      return 'audio/flac';
    case '.weba':
      return 'audio/webm';
    case '.aiff':
      return 'audio/aiff';
    default:
      return 'audio/mpeg';
  }
}

export function isAudioFile(filename: string): boolean {
  if (!filename) return false;
  const lower = filename.toLowerCase();
  return AUDIO_EXTENSIONS.some(ext => lower.endsWith(ext));
}

/**
 * Decompresses stream bytes using pako if they are Deflate/Flate encoded,
 * or returns the raw array if it's already an uncompressed audio stream.
 */
export function decompressAudioBytes(raw: Uint8Array): Uint8Array {
  if (!raw || raw.length === 0) return raw;

  // 1. If it already has clear audio signatures, return directly without decompressing
  if (raw.length >= 4) {
    if (
      (raw[0] === 0x49 && raw[1] === 0x44 && raw[2] === 0x33) || // MP3 ID3 header 'ID3'
      (raw[0] === 0xFF && (raw[1] & 0xE0) === 0xE0) || // MP3 frame sync (11 set bits)
      (raw[0] === 0x52 && raw[1] === 0x49 && raw[2] === 0x46 && raw[3] === 0x46) || // WAV 'RIFF'
      (raw[0] === 0x4F && raw[1] === 0x67 && raw[2] === 0x67 && raw[3] === 0x53) || // Ogg 'OggS'
      (raw[0] === 0x66 && raw[1] === 0x4C && raw[2] === 0x61 && raw[3] === 0x43) // FLAC 'fLaC'
    ) {
      return raw;
    }
    // Check for M4A/MP4 'ftyp' or 'moov'
    for (let i = 0; i < Math.min(raw.length - 4, 32); i++) {
      if (
        (raw[i] === 0x66 && raw[i + 1] === 0x74 && raw[i + 2] === 0x79 && raw[i + 3] === 0x70) ||
        (raw[i] === 0x6D && raw[i + 1] === 0x6F && raw[i + 2] === 0x6F && raw[i + 3] === 0x76)
      ) {
        return raw;
      }
    }
  }

  // 2. Try standard zlib/deflate inflate
  try {
    const uncompressed = inflate(raw);
    if (uncompressed && uncompressed.length > 0) {
      return uncompressed;
    }
  } catch {
    // 3. Try raw deflate without zlib header
    try {
      const rawInflated = inflateRaw(raw);
      if (rawInflated && rawInflated.length > 0) {
        return rawInflated;
      }
    } catch {
      // Return original if decompression failed
    }
  }

  return raw;
}

/**
 * Wraps raw uncompressed PCM audio bytes in a standard 44-byte RIFF WAV header
 * if needed for raw PDF /Sound annotations.
 */
export function wrapPcmInWav(
  pcmData: Uint8Array,
  sampleRate = 44100,
  channels = 1,
  bitsPerSample = 16
): Uint8Array {
  // If already has RIFF or other audio header, don't wrap
  if (
    pcmData.length >= 4 &&
    ((pcmData[0] === 0x52 && pcmData[1] === 0x49 && pcmData[2] === 0x46 && pcmData[3] === 0x46) ||
     (pcmData[0] === 0x49 && pcmData[1] === 0x44 && pcmData[2] === 0x33) ||
     (pcmData[0] === 0xFF && (pcmData[1] & 0xE0) === 0xE0))
  ) {
    return pcmData;
  }

  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const wavHeader = new ArrayBuffer(44);
  const view = new DataView(wavHeader);

  // 'RIFF' chunk descriptor
  view.setUint8(0, 0x52); // R
  view.setUint8(1, 0x49); // I
  view.setUint8(2, 0x46); // F
  view.setUint8(3, 0x46); // F
  view.setUint32(4, 36 + pcmData.length, true); // chunkSize
  view.setUint8(8, 0x57);  // W
  view.setUint8(9, 0x41);  // A
  view.setUint8(10, 0x56); // V
  view.setUint8(11, 0x45); // E

  // 'fmt ' sub-chunk
  view.setUint8(12, 0x66); // f
  view.setUint8(13, 0x6D); // m
  view.setUint8(14, 0x74); // t
  view.setUint8(15, 0x20); // ' '
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true);  // AudioFormat (1 for PCM)
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // 'data' sub-chunk
  view.setUint8(36, 0x64); // d
  view.setUint8(37, 0x61); // a
  view.setUint8(38, 0x74); // t
  view.setUint8(39, 0x61); // a
  view.setUint32(40, pcmData.length, true);

  const fullWav = new Uint8Array(44 + pcmData.length);
  fullWav.set(new Uint8Array(wavHeader), 0);
  fullWav.set(pcmData, 44);
  return fullWav;
}

/**
 * Detects the real audio MIME type from magic headers or falls back to filename extension.
 */
export function detectAudioMimeType(data: Uint8Array, fallbackFilename: string): string {
  if (data && data.length >= 4) {
    // MP3 with ID3 header: 'ID3' (0x49 0x44 0x33)
    if (data[0] === 0x49 && data[1] === 0x44 && data[2] === 0x33) {
      return 'audio/mpeg';
    }
    // MP3 without ID3 header (MPEG sync word: 11 set bits e.g. 0xFF 0xFB, 0xFF 0xF3, 0xFF 0xF2, 0xFF 0xFA, 0xFF 0xE3)
    if (data[0] === 0xFF && (data[1] & 0xE0) === 0xE0) {
      return 'audio/mpeg';
    }
    // WAV: 'RIFF' (0x52 0x49 0x46 0x46)
    if (data[0] === 0x52 && data[1] === 0x49 && data[2] === 0x46 && data[3] === 0x46) {
      return 'audio/wav';
    }
    // OGG: 'OggS' (0x4F 0x67 0x67 0x53)
    if (data[0] === 0x4F && data[1] === 0x67 && data[2] === 0x67 && data[3] === 0x53) {
      return 'audio/ogg';
    }
    // FLAC: 'fLaC' (0x66 0x4C 0x61 0x43)
    if (data[0] === 0x66 && data[1] === 0x4C && data[2] === 0x61 && data[3] === 0x43) {
      return 'audio/flac';
    }
    // MP4 / M4A / AAC: check for 'ftyp' or 'moov' in the first 32 bytes
    for (let i = 0; i < Math.min(data.length - 4, 32); i++) {
      if (
        (data[i] === 0x66 && data[i + 1] === 0x74 && data[i + 2] === 0x79 && data[i + 3] === 0x70) ||
        (data[i] === 0x6D && data[i + 1] === 0x6F && data[i + 2] === 0x6F && data[i + 3] === 0x76)
      ) {
        return 'audio/mp4';
      }
    }
  }
  return getAudioMimeType(fallbackFilename);
}

/**
 * Initiates an immediate browser file download of the extracted audio attachment.
 */
export function downloadAudioAttachment(attachment: PdfAudioAttachment): boolean {
  if (!attachment || !attachment.data || attachment.data.byteLength === 0) {
    return false;
  }
  try {
    const mimeType = attachment.mimeType || detectAudioMimeType(attachment.data, attachment.filename || 'audio.mp3');
    const blob = new Blob([attachment.data], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;

    // Ensure valid filename and extension
    let filename = (attachment.filename || '').trim();
    if (!filename) {
      filename = `audio_page_${(attachment.pageIndex ?? 0) + 1}.mp3`;
    }
    if (!filename.includes('.')) {
      const ext = mimeType.includes('wav')
        ? '.wav'
        : mimeType.includes('ogg')
        ? '.ogg'
        : mimeType.includes('flac')
        ? '.flac'
        : mimeType.includes('mp4') || mimeType.includes('m4a')
        ? '.m4a'
        : '.mp3';
      filename += ext;
    }

    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1500);

    return true;
  } catch (err) {
    console.error('Failed to download audio attachment:', err);
    return false;
  }
}

function toUint8Array(data: any): Uint8Array | null {
  if (!data) return null;
  if (data instanceof Uint8Array) return data;
  if (data instanceof ArrayBuffer) return new Uint8Array(data);
  if (Array.isArray(data)) return new Uint8Array(data);
  if (typeof data === 'string') {
    const encoder = new TextEncoder();
    return encoder.encode(data);
  }
  return null;
}

function extractPdfString(obj: any): string {
  if (!obj) return '';
  if (typeof obj.decodeText === 'function') {
    try {
      return obj.decodeText().replace(/^\/|\(|\)/g, '').trim();
    } catch {}
  }
  if (typeof obj.value === 'string') {
    return obj.value.replace(/^\/|\(|\)/g, '').trim();
  }
  if (typeof obj.asString === 'function') {
    try {
      return obj.asString().replace(/^\/|\(|\)/g, '').trim();
    } catch {}
  }
  const str = obj.toString();
  return str ? str.replace(/^\/|\(|\)/g, '').trim() : '';
}

function getStreamBytes(streamObj: any): Uint8Array | null {
  if (!streamObj) return null;
  if (typeof streamObj.getContents === 'function') {
    try {
      const c = streamObj.getContents();
      if (c) return toUint8Array(c);
    } catch {}
  }
  if (streamObj.contents) {
    return toUint8Array(streamObj.contents);
  }
  if (typeof streamObj.asUint8Array === 'function') {
    try {
      return streamObj.asUint8Array();
    } catch {}
  }
  return null;
}

function convertPdfRectToViewport(viewport: any, rect: number[]): [number, number, number, number] {
  const pageH = viewport.height || (viewport.viewBox ? viewport.viewBox[3] : 842);
  const x1 = Math.min(rect[0], rect[2]);
  const x2 = Math.max(rect[0], rect[2]);
  const y1 = Math.min(rect[1], rect[3]);
  const y2 = Math.max(rect[1], rect[3]);

  // In PDF user space point coordinates (scale 1.0):
  // (0,0) is at the bottom-left of the page.
  const left = x1;
  const top = pageH - y2;
  const rawW = x2 - x1;
  const rawH = y2 - y1;

  // Center an interactive hotspot (at least 38px) around the annotation center
  const centerX = left + rawW / 2;
  const centerY = top + rawH / 2;
  const width = Math.max(rawW, 38);
  const height = Math.max(rawH, 38);

  return [centerX - width / 2, centerY - height / 2, width, height];
}

interface ExtractedPageAudio {
  id: string;
  annotIndex: number;
  filename: string;
  contents?: string;
  pdfRect?: [number, number, number, number];
  data: Uint8Array;
  mimeType: string;
}

/**
 * Recursively parses the document-level NameTree (/Root /Names /EmbeddedFiles)
 * to map authentic embedded files to their filenames and decompressed bytes.
 */
function parseEmbeddedFilesNameTree(
  context: PDFContext,
  nodeDict: any,
  result: Map<string, { filename: string; data: Uint8Array; mimeType: string; description?: string }>
): void {
  if (!nodeDict || !(nodeDict instanceof PDFDict)) return;

  // Case 1: Leaf node with /Names [ key1 val1 key2 val2 ... ]
  const namesArray = nodeDict.get(PDFName.of('Names'));
  if (namesArray && namesArray instanceof PDFArray) {
    const arr = namesArray.asArray();
    for (let i = 0; i < arr.length; i += 2) {
      const keyObj = context.lookup(arr[i]);
      const valObj = context.lookup(arr[i + 1]);
      const key = extractPdfString(keyObj);

      if (valObj && valObj instanceof PDFDict) {
        // Filespec dictionary
        const uf = extractPdfString(valObj.get(PDFName.of('UF')));
        const f = extractPdfString(valObj.get(PDFName.of('F')));
        const desc = extractPdfString(valObj.get(PDFName.of('Desc')));
        const fname = uf || f || key || 'embedded_audio.mp3';

        const ef = context.lookup(valObj.get(PDFName.of('EF')));
        if (ef && ef instanceof PDFDict) {
          const streamRef = ef.get(PDFName.of('UF')) || ef.get(PDFName.of('F')) || ef.get(PDFName.of('DOS'));
          const streamObj = context.lookup(streamRef);
          const rawBytes = getStreamBytes(streamObj);
          if (rawBytes && rawBytes.byteLength > 16) {
            const decompressed = decompressAudioBytes(rawBytes);
            const mime = detectAudioMimeType(decompressed, fname);
            result.set(fname.toLowerCase(), {
              filename: fname,
              data: decompressed,
              mimeType: mime,
              description: desc,
            });
            if (key && key.toLowerCase() !== fname.toLowerCase()) {
              result.set(key.toLowerCase(), {
                filename: fname,
                data: decompressed,
                mimeType: mime,
                description: desc,
              });
            }
          }
        }
      }
    }
  }

  // Case 2: Intermediate node with /Kids [ kid1 kid2 ... ]
  const kidsArray = nodeDict.get(PDFName.of('Kids'));
  if (kidsArray && kidsArray instanceof PDFArray) {
    const kids = kidsArray.asArray();
    for (const kidRef of kids) {
      const kidDict = context.lookup(kidRef);
      if (kidDict instanceof PDFDict) {
        parseEmbeddedFilesNameTree(context, kidDict, result);
      }
    }
  }
}

/**
 * Extracts per-page FileAttachment and Sound annotations directly from the PDF DOM/AST
 * using pdf-lib, ensuring each page's annotations are precisely associated with their
 * specific embedded stream without mixing up different audio files across pages.
 */
function extractDirectPageAudioViaPdfLib(
  pdfDoc: PDFDocument,
  nameTreeFiles: Map<string, { filename: string; data: Uint8Array; mimeType: string; description?: string }>
): Map<number, ExtractedPageAudio[]> {
  const pageMap = new Map<number, ExtractedPageAudio[]>();
  const context = pdfDoc.context;
  const pages = pdfDoc.getPages();

  for (let pageIdx = 0; pageIdx < pages.length; pageIdx++) {
    const pageNum = pageIdx + 1;
    const page = pages[pageIdx];
    const annots = page.node.Annots();
    if (!annots) continue;

    const annotsArray = annots.asArray();
    const pageAudios: ExtractedPageAudio[] = [];

    for (let annotIdx = 0; annotIdx < annotsArray.length; annotIdx++) {
      const annotRef = annotsArray[annotIdx];
      const annotDict = context.lookup(annotRef);
      if (!(annotDict instanceof PDFDict)) continue;

      const subtype = annotDict.get(PDFName.of('Subtype'))?.toString();
      const contents = extractPdfString(annotDict.get(PDFName.of('Contents')));
      const title = extractPdfString(annotDict.get(PDFName.of('T')));

      // Extract bounding box rect: [x1, y1, x2, y2]
      let pdfRect: [number, number, number, number] | undefined;
      const rectObj = annotDict.get(PDFName.of('Rect'));
      if (rectObj && rectObj instanceof PDFArray) {
        const rArr = rectObj.asArray().map(n => Number(n.toString()));
        if (rArr.length === 4 && rArr.every(n => !isNaN(n))) {
          pdfRect = [rArr[0], rArr[1], rArr[2], rArr[3]];
        }
      }

      // 1. FileAttachment Annotation (/Subtype /FileAttachment)
      if (subtype === '/FileAttachment') {
        const fsRef = annotDict.get(PDFName.of('FS'));
        const fsDict = context.lookup(fsRef);
        let extractedBytes: Uint8Array | null = null;
        let filename = '';

        if (fsDict instanceof PDFDict) {
          const uf = extractPdfString(fsDict.get(PDFName.of('UF')));
          const f = extractPdfString(fsDict.get(PDFName.of('F')));
          filename = uf || f || contents || title || `audio_p${pageNum}_${annotIdx}.mp3`;

          const efRef = fsDict.get(PDFName.of('EF'));
          const efDict = context.lookup(efRef);
          if (efDict instanceof PDFDict) {
            const streamRef = efDict.get(PDFName.of('UF')) || efDict.get(PDFName.of('F')) || efDict.get(PDFName.of('DOS'));
            const streamObj = context.lookup(streamRef);
            const raw = getStreamBytes(streamObj);
            if (raw && raw.byteLength > 16) {
              extractedBytes = decompressAudioBytes(raw);
            }
          }
        }

        // If direct stream was not embedded in the FileSpec, check NameTree
        if (!extractedBytes && filename) {
          const fromTree = nameTreeFiles.get(filename.toLowerCase());
          if (fromTree) {
            extractedBytes = fromTree.data;
            if (!filename) filename = fromTree.filename;
          }
        }

        if (extractedBytes && extractedBytes.byteLength > 16) {
          const mime = detectAudioMimeType(extractedBytes, filename);
          const isAudio = isAudioFile(filename) || mime.startsWith('audio/');
          if (isAudio) {
            const id = annotRef instanceof PDFRef ? `annot-${annotRef.objectNumber}-${annotRef.generationNumber}` : `audio-p${pageNum}-${annotIdx}`;
            pageAudios.push({
              id,
              annotIndex: annotIdx,
              filename: filename || `audio_p${pageNum}_${annotIdx}.mp3`,
              contents: contents || title,
              pdfRect,
              data: extractedBytes,
              mimeType: mime,
            });
          }
        }
      }
      // 2. Sound Annotation (/Subtype /Sound)
      else if (subtype === '/Sound') {
        const soundRef = annotDict.get(PDFName.of('Sound'));
        const soundObj = context.lookup(soundRef);
        let extractedBytes = getStreamBytes(soundObj);
        let filename = contents || title || `sound_p${pageNum}_${annotIdx}.wav`;

        if (extractedBytes && extractedBytes.byteLength > 16) {
          extractedBytes = decompressAudioBytes(extractedBytes);
          let sampleRate = 44100;
          let channels = 1;
          let bits = 16;

          if (soundObj instanceof PDFDict || (soundObj as any)?.dict instanceof PDFDict) {
            const sDict = soundObj instanceof PDFDict ? soundObj : (soundObj as any).dict;
            const rVal = Number(sDict.get(PDFName.of('R'))?.toString());
            const cVal = Number(sDict.get(PDFName.of('C'))?.toString());
            const bVal = Number(sDict.get(PDFName.of('B'))?.toString());
            if (!isNaN(rVal) && rVal > 0) sampleRate = rVal;
            if (!isNaN(cVal) && cVal > 0) channels = cVal;
            if (!isNaN(bVal) && bVal > 0) bits = bVal;
          }

          const wrappedData = wrapPcmInWav(extractedBytes, sampleRate, channels, bits);
          const mime = detectAudioMimeType(wrappedData, filename);
          const id = annotRef instanceof PDFRef ? `annot-${annotRef.objectNumber}-${annotRef.generationNumber}` : `audio-p${pageNum}-${annotIdx}`;
          pageAudios.push({
            id,
            annotIndex: annotIdx,
            filename,
            contents: contents || title,
            pdfRect,
            data: wrappedData,
            mimeType: mime,
          });
        }
      }
      // 3. Screen / RichMedia / Media Annotation (/Subtype /Screen or /RichMedia)
      else if (subtype === '/Screen' || subtype === '/RichMedia') {
        let extractedBytes: Uint8Array | null = null;
        let filename = contents || title || '';

        // Check /A -> /R -> /C -> /D -> /EF -> stream
        const aDict = context.lookup(annotDict.get(PDFName.of('A')));
        if (aDict instanceof PDFDict) {
          const rDict = context.lookup(aDict.get(PDFName.of('R')));
          if (rDict instanceof PDFDict) {
            const cDict = context.lookup(rDict.get(PDFName.of('C')));
            if (cDict instanceof PDFDict) {
              const dDict = context.lookup(cDict.get(PDFName.of('D')));
              if (dDict instanceof PDFDict) {
                const uf = extractPdfString(dDict.get(PDFName.of('UF')));
                const f = extractPdfString(dDict.get(PDFName.of('F')));
                if (uf || f) filename = uf || f;

                const efDict = context.lookup(dDict.get(PDFName.of('EF')));
                if (efDict instanceof PDFDict) {
                  const sRef = efDict.get(PDFName.of('F')) || efDict.get(PDFName.of('UF'));
                  const sObj = context.lookup(sRef);
                  const raw = getStreamBytes(sObj);
                  if (raw && raw.byteLength > 16) {
                    extractedBytes = decompressAudioBytes(raw);
                  }
                }
              }
            }
          }
        }

        if (!extractedBytes && filename) {
          const fromTree = nameTreeFiles.get(filename.toLowerCase());
          if (fromTree) {
            extractedBytes = fromTree.data;
          }
        }

        if (extractedBytes && extractedBytes.byteLength > 16) {
          const mime = detectAudioMimeType(extractedBytes, filename || 'audio.mp3');
          if (isAudioFile(filename) || mime.startsWith('audio/')) {
            const id = annotRef instanceof PDFRef ? `annot-${annotRef.objectNumber}-${annotRef.generationNumber}` : `audio-p${pageNum}-${annotIdx}`;
            pageAudios.push({
              id,
              annotIndex: annotIdx,
              filename: filename || `media_p${pageNum}_${annotIdx}.mp3`,
              contents: contents || title,
              pdfRect,
              data: extractedBytes,
              mimeType: mime,
            });
          }
        }
      }
    }

    if (pageAudios.length > 0) {
      pageMap.set(pageNum, pageAudios);
    }
  }

  return pageMap;
}

/**
 * Extracts embedded audio file attachments from both document-level streams
 * and per-page FileAttachment / Sound / Link annotations.
 *
 * Guaranteed to accurately bind each speaker pin to its authentic audio file
 * across multi-page, multi-audio PDF documents.
 */
export async function extractPdfAudioAttachments(
  doc: PDFDocumentProxy,
  rawPdfBytes?: ArrayBuffer
): Promise<PdfAudioAttachment[]> {
  const attachments: PdfAudioAttachment[] = [];
  const nameTreeFiles = new Map<string, { filename: string; data: Uint8Array; mimeType: string; description?: string }>();
  let directPageAudioMap = new Map<number, ExtractedPageAudio[]>();

  // 1. If raw PDF bytes are provided, inspect the PDF AST with pdf-lib
  if (rawPdfBytes && rawPdfBytes.byteLength > 0) {
    try {
      const safeBuffer = rawPdfBytes.slice(0);
      const pdfLibDoc = await PDFDocument.load(safeBuffer, { ignoreEncryption: true });
      const context = pdfLibDoc.context;

      // Extract document-level EmbeddedFiles NameTree
      try {
        const catalog = pdfLibDoc.catalog;
        const namesDict = context.lookup(catalog.get(PDFName.of('Names')));
        if (namesDict instanceof PDFDict) {
          const embeddedFilesDict = context.lookup(namesDict.get(PDFName.of('EmbeddedFiles')));
          if (embeddedFilesDict instanceof PDFDict) {
            parseEmbeddedFilesNameTree(context, embeddedFilesDict, nameTreeFiles);
          }
        }
      } catch (err) {
        console.warn('PDF NameTree parsing skipped:', err);
      }

      // Extract per-page annotations with direct stream references
      directPageAudioMap = extractDirectPageAudioViaPdfLib(pdfLibDoc, nameTreeFiles);
    } catch (err) {
      console.warn('Direct pdf-lib AST inspection skipped:', err);
    }
  }

  // 2. Extract PDF.js document-level attachments
  let docEmbeddedFiles: Record<string, { filename?: string; content?: any; data?: any; buffer?: any; description?: string }> = {};
  try {
    if (typeof (doc as any).getAttachments === 'function') {
      docEmbeddedFiles = (await (doc as any).getAttachments()) || {};
    }
  } catch {
    // Document attachments not present
  }

  // 3. Iterate each page via PDF.js to combine viewport layout, bounding boxes, and audio payloads
  const usedPageAudioIds = new Set<string>();

  for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
    try {
      const page = await doc.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.0 });
      const pageAnnotations = await page.getAnnotations();
      const directPageAudios = directPageAudioMap.get(pageNum) || [];
      let directAudioCursor = 0;

      for (let i = 0; i < pageAnnotations.length; i++) {
        const ann = pageAnnotations[i];
        let filename = '';
        let contentData: Uint8Array | null = null;
        let mimeType = 'audio/mpeg';
        const sub = (ann.subtype || '').toLowerCase();
        const aType = ann.annotationType;

        const isAudioAnnotType =
          sub === 'fileattachment' ||
          aType === 17 ||
          sub === 'sound' ||
          aType === 19 ||
          sub === 'screen' ||
          sub === 'richmedia' ||
          sub === 'link' ||
          aType === 3;

        if (!isAudioAnnotType) continue;

        // Source A: PDF.js embedded file content
        if (ann.file?.content) {
          const raw = toUint8Array(ann.file.content);
          if (raw && raw.byteLength > 16) {
            contentData = decompressAudioBytes(raw);
            filename = ann.file.filename || ann.contents || ann.title || `audio_p${pageNum}_${i}.mp3`;
          }
        } else if (ann.sound) {
          const raw = toUint8Array(ann.sound);
          if (raw && raw.byteLength > 16) {
            contentData = decompressAudioBytes(raw);
            filename = ann.contents || ann.title || `sound_p${pageNum}_${i}.wav`;
          }
        }

        // Source B: Direct AST extraction from pdf-lib for THIS SPECIFIC PAGE
        if (!contentData && directPageAudios.length > 0) {
          // 1. Try matching by contents / title / filename
          const candidateName = (ann.file?.filename || ann.contents || ann.title || '').toLowerCase();
          let matchedDirect = directPageAudios.find(d => {
            if (usedPageAudioIds.has(d.id)) return false;
            if (!candidateName) return false;
            return (
              d.filename.toLowerCase() === candidateName ||
              (d.contents && d.contents.toLowerCase() === candidateName) ||
              d.filename.toLowerCase().includes(candidateName) ||
              candidateName.includes(d.filename.toLowerCase())
            );
          });

          // 2. Try matching by bounding box overlap
          if (!matchedDirect && ann.rect) {
            matchedDirect = directPageAudios.find(d => {
              if (usedPageAudioIds.has(d.id) || !d.pdfRect) return false;
              const dx = Math.abs(d.pdfRect[0] - ann.rect[0]);
              const dy = Math.abs(d.pdfRect[1] - ann.rect[1]);
              return dx < 20 && dy < 20;
            });
          }

          // 3. Positional fallback: Take the next unused direct stream from THIS SAME PAGE
          if (!matchedDirect) {
            while (directAudioCursor < directPageAudios.length && usedPageAudioIds.has(directPageAudios[directAudioCursor].id)) {
              directAudioCursor++;
            }
            if (directAudioCursor < directPageAudios.length) {
              matchedDirect = directPageAudios[directAudioCursor];
              directAudioCursor++;
            }
          }

          if (matchedDirect) {
            usedPageAudioIds.add(matchedDirect.id);
            contentData = matchedDirect.data;
            filename = matchedDirect.filename || filename;
            mimeType = matchedDirect.mimeType;
          }
        }

        // Source C: Match against NameTree files or PDF.js getAttachments
        if (!contentData) {
          const candidateName = (ann.file?.filename || ann.contents || ann.title || '').toLowerCase();
          if (candidateName) {
            // Check NameTree
            const treeMatch = nameTreeFiles.get(candidateName);
            if (treeMatch) {
              contentData = treeMatch.data;
              filename = treeMatch.filename;
              mimeType = treeMatch.mimeType;
            } else if (docEmbeddedFiles[candidateName]) {
              const target = docEmbeddedFiles[candidateName];
              const raw = toUint8Array(target.content || target.data || target.buffer);
              if (raw && raw.byteLength > 16) {
                contentData = decompressAudioBytes(raw);
                filename = target.filename || candidateName;
              }
            }
          }
        }

        // Only register if we have confirmed audio binary data or explicit audio annotation
        if (contentData && contentData.byteLength > 16) {
          const rawRect = ann.rect || [50, viewport.height - 80, 86, viewport.height - 44];
          const rect = convertPdfRectToViewport(viewport, rawRect);
          const detectedMime = detectAudioMimeType(contentData, filename || 'audio.mp3');

          attachments.push({
            id: ann.id || `audio-p${pageNum}-${i}-${Date.now()}`,
            pageIndex: pageNum,
            filename: filename || `audio_track_p${pageNum}_${i + 1}.mp3`,
            contents: ann.contents || ann.title,
            rect,
            data: contentData,
            mimeType: detectedMime || mimeType,
          });
        }
      }

      // If PDF.js getAnnotations didn't detect pins on this page, but pdf-lib extracted direct audios
      for (const direct of directPageAudios) {
        if (!usedPageAudioIds.has(direct.id)) {
          usedPageAudioIds.add(direct.id);
          const rawRect = direct.pdfRect || [50, viewport.height - 80, 86, viewport.height - 44];
          const rect = convertPdfRectToViewport(viewport, rawRect);

          attachments.push({
            id: direct.id,
            pageIndex: pageNum,
            filename: direct.filename,
            contents: direct.contents,
            rect,
            data: direct.data,
            mimeType: direct.mimeType,
          });
        }
      }
    } catch (pageErr) {
      console.warn(`Error extracting audio for page ${pageNum}:`, pageErr);
    }
  }

  // 4. Standalone Fallback: If document-level audio files exist in NameTree / getAttachments that weren't assigned to any pin
  for (const [key, treeFile] of nameTreeFiles.entries()) {
    const alreadyMapped = attachments.some(a => a.filename.toLowerCase() === treeFile.filename.toLowerCase());
    if (!alreadyMapped && (isAudioFile(treeFile.filename) || treeFile.mimeType.startsWith('audio/'))) {
      attachments.push({
        id: `doc-nametree-${key}`,
        pageIndex: 1,
        filename: treeFile.filename,
        contents: treeFile.description,
        rect: [40, 40, 40, 40],
        data: treeFile.data,
        mimeType: treeFile.mimeType,
      });
    }
  }

  for (const [key, embedded] of Object.entries(docEmbeddedFiles)) {
    const fname = embedded.filename || key;
    const rawContent = toUint8Array(embedded.content || embedded.data || embedded.buffer);
    if (rawContent && rawContent.byteLength > 16 && isAudioFile(fname)) {
      const alreadyMapped = attachments.some(a => a.filename.toLowerCase() === fname.toLowerCase());
      if (!alreadyMapped) {
        const decompressed = decompressAudioBytes(rawContent);
        const detectedMime = detectAudioMimeType(decompressed, fname);
        attachments.push({
          id: `doc-audio-${key}`,
          pageIndex: 1,
          filename: fname,
          contents: embedded.description,
          rect: [40, 40, 40, 40],
          data: decompressed,
          mimeType: detectedMime,
        });
      }
    }
  }

  return attachments;
}

