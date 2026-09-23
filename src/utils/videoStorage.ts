import { get, set, del } from 'idb-keyval';
import { Stroke } from '../types';

const VIDEO_DATA_PREFIX = 'wb-video-data-';
const VIDEO_META_PREFIX = 'wb-video-meta-';
const VIDEO_BOOKMARKS_PREFIX = 'wb-video-bookmarks-';

export interface VideoMetadata {
  id: string;
  filename: string;
  url?: string;
  mimeType?: string;
  duration?: number;
  width?: number;
  height?: number;
  aspectRatio?: number;
  createdAt: number;
}

export interface KeyframeBookmark {
  id: string;
  timestamp: number;
  label?: string;
  createdAt: number;
  strokeCount?: number;
}

// Memory cache for blob object URLs to avoid repeated disk reads and prevent memory leaks
const objectUrlCache = new Map<string, string>();

/**
 * Save video binary data (Blob or ArrayBuffer) and metadata to IndexedDB
 */
export async function saveVideoDocument(
  docId: string,
  blobOrBuffer: Blob | ArrayBuffer,
  metadata: VideoMetadata
): Promise<void> {
  await set(`${VIDEO_DATA_PREFIX}${docId}`, blobOrBuffer);
  await set(`${VIDEO_META_PREFIX}${docId}`, metadata);
}

/**
 * Load video binary and metadata from IndexedDB, returning a playable Object URL
 */
export async function loadVideoDocument(
  docId: string
): Promise<{ objectUrl: string; metadata: VideoMetadata } | null> {
  // Check memory cache first
  if (objectUrlCache.has(docId)) {
    const cachedUrl = objectUrlCache.get(docId)!;
    const metadata = await get<VideoMetadata>(`${VIDEO_META_PREFIX}${docId}`);
    if (metadata) {
      return { objectUrl: cachedUrl, metadata };
    }
  }

  const data = await get<Blob | ArrayBuffer>(`${VIDEO_DATA_PREFIX}${docId}`);
  const metadata = await get<VideoMetadata>(`${VIDEO_META_PREFIX}${docId}`);

  if (data && metadata) {
    let blob: Blob;
    if (data instanceof Blob) {
      blob = data;
    } else {
      blob = new Blob([data], { type: metadata.mimeType || 'video/mp4' });
    }

    const objectUrl = URL.createObjectURL(blob);
    objectUrlCache.set(docId, objectUrl);
    return { objectUrl, metadata };
  }

  return null;
}

/**
 * Revoke and clean up an active video Object URL
 */
export function cleanupVideoObjectUrl(docId: string): void {
  if (objectUrlCache.has(docId)) {
    const url = objectUrlCache.get(docId);
    if (url) {
      URL.revokeObjectURL(url);
    }
    objectUrlCache.delete(docId);
  }
}

/**
 * Delete a stored video and associated metadata from IndexedDB
 */
export async function deleteVideoDocument(docId: string): Promise<void> {
  cleanupVideoObjectUrl(docId);
  await del(`${VIDEO_DATA_PREFIX}${docId}`);
  await del(`${VIDEO_META_PREFIX}${docId}`);
  await del(`${VIDEO_BOOKMARKS_PREFIX}${docId}`);
}

/**
 * Save keyframe bookmarks for a video tab
 */
export async function saveKeyframeBookmarks(
  tabId: string,
  bookmarks: KeyframeBookmark[]
): Promise<void> {
  await set(`${VIDEO_BOOKMARKS_PREFIX}${tabId}`, bookmarks);
}

/**
 * Load keyframe bookmarks for a video tab
 */
export async function loadKeyframeBookmarks(
  tabId: string
): Promise<KeyframeBookmark[]> {
  const bookmarks = await get<KeyframeBookmark[]>(`${VIDEO_BOOKMARKS_PREFIX}${tabId}`);
  return bookmarks || [];
}

/**
 * Check if a filename or MIME type is a supported video format
 */
export function isVideoFile(filenameOrType: string): boolean {
  const lower = filenameOrType.toLowerCase();
  return (
    lower.startsWith('video/') ||
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.m4v') ||
    lower.endsWith('.mkv') ||
    lower.endsWith('.ogv')
  );
}
