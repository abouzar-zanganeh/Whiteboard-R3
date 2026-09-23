import { v4 as uuidv4 } from 'uuid';
import { saveVideoDocument, isVideoFile } from './videoStorage';

/**
 * Ingest a local video file, store it in IndexedDB, and dispatch the wb-open-video event
 */
export async function ingestVideoFile(file: File): Promise<string> {
  if (!isVideoFile(file.name) && !file.type.startsWith('video/')) {
    throw new Error('Not a supported video file');
  }

  const docId = uuidv4();
  const mimeType = file.type || 'video/mp4';

  await saveVideoDocument(docId, file, {
    id: docId,
    filename: file.name,
    mimeType,
    createdAt: Date.now(),
  });

  // Fire event to open in App.tsx
  window.dispatchEvent(
    new CustomEvent('wb-open-video', {
      detail: {
        videoDocId: docId,
        filename: file.name,
        tabId: docId,
      },
    })
  );

  return docId;
}

/**
 * Open a remote video from a direct URL and dispatch the wb-open-video event
 */
export function ingestVideoUrl(url: string, customTitle?: string): string {
  const docId = uuidv4();
  const inferredTitle =
    customTitle ||
    url.split('/').pop()?.split('#')[0].split('?')[0] ||
    'Remote Video';

  window.dispatchEvent(
    new CustomEvent('wb-open-video', {
      detail: {
        videoUrl: url,
        filename: inferredTitle,
        tabId: docId,
      },
    })
  );

  return docId;
}
