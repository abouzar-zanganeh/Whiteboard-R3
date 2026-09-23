import { Stroke } from '../types';
import { renderShape } from './renderer';

export interface CompositeExportOptions {
  video: HTMLVideoElement;
  strokes: Stroke[];
  filename?: string;
  isDark?: boolean;
  onSuccess?: () => void;
  onError?: (err: Error) => void;
}

/**
 * Composite the current video frame with all whiteboard drawings and trigger a PNG download.
 */
export async function exportVideoFrameComposite({
  video,
  strokes,
  filename = 'video-annotation.png',
  isDark = false,
  onSuccess,
  onError,
}: CompositeExportOptions): Promise<void> {
  try {
    const width = video.videoWidth || 1920;
    const height = video.videoHeight || 1080;

    const offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = width;
    offscreenCanvas.height = height;
    const ctx = offscreenCanvas.getContext('2d');

    if (!ctx) {
      throw new Error('Failed to get 2D canvas rendering context');
    }

    // 1. Draw the current video frame
    try {
      ctx.drawImage(video, 0, 0, width, height);
    } catch (e: any) {
      if (e.name === 'SecurityError') {
        throw new Error(
          'Remote video server does not permit image export (CORS header missing). Local video files can be exported without restriction.'
        );
      }
      throw e;
    }

    // 2. Render strokes over the video
    ctx.save();
    for (const s of strokes) {
      renderShape(ctx, s, isDark);
    }
    ctx.restore();

    // 3. Export as Blob and trigger download
    offscreenCanvas.toBlob((blob) => {
      if (!blob) {
        onError?.(new Error('Failed to create image blob'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      onSuccess?.();
    }, 'image/png', 0.95);
  } catch (err: any) {
    console.error('Failed to export video composite:', err);
    onError?.(err);
  }
}
