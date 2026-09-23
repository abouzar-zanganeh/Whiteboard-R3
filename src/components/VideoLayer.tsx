import React, { useEffect, useState, useRef, forwardRef } from 'react';

export interface VideoLayerProps {
  src: string;
  panX: number;
  panY: number;
  scale: number;
  videoWidth: number;
  videoHeight: number;
  transformRef?: React.RefObject<HTMLDivElement>;
  onLoadedMetadata?: (info: {
    videoWidth: number;
    videoHeight: number;
    duration: number;
    aspectRatio: number;
  }) => void;
  onTimeUpdate?: (currentTime: number, duration: number) => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onError?: (err: string) => void;
}

export const VideoLayer = forwardRef<HTMLVideoElement, VideoLayerProps>(({
  src,
  panX,
  panY,
  scale,
  videoWidth,
  videoHeight,
  transformRef,
  onLoadedMetadata,
  onTimeUpdate,
  onPlayStateChange,
  onError,
}, ref) => {
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Reset loading status when src changes
  useEffect(() => {
    setIsLoading(true);
    setLoadError(null);
  }, [src]);

  return (
    <div
      className="absolute inset-0 pointer-events-none overflow-hidden select-none z-0"
      style={{
        backgroundColor: '#0F0F11',
      }}
    >
      {/* Background cinematic vignette backdrop */}
      <div className="absolute inset-0 bg-radial from-transparent to-black/60 pointer-events-none" />

      {/* Video element transformed in world space with fixed aspect ratio */}
      <div
        ref={transformRef}
        className="absolute top-0 left-0 origin-top-left pointer-events-none"
        style={{
          transform: `translate(${panX}px, ${panY}px) scale(${scale})`,
          width: videoWidth > 0 ? `${videoWidth}px` : '100%',
          height: videoHeight > 0 ? `${videoHeight}px` : '100%',
          willChange: 'transform',
        }}
      >
        <video
          ref={ref}
          data-video-player="true"
          src={src}
          playsInline
          crossOrigin="anonymous"
          preload="auto"
          className="w-full h-full object-contain pointer-events-none shadow-2xl rounded-sm"
          style={{
            display: loadError ? 'none' : 'block',
          }}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            const w = v.videoWidth || 1920;
            const h = v.videoHeight || 1080;
            const duration = v.duration || 0;
            const aspect = w / h;
            setIsLoading(false);
            onLoadedMetadata?.({
              videoWidth: w,
              videoHeight: h,
              duration,
              aspectRatio: aspect,
            });
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            onTimeUpdate?.(v.currentTime, v.duration || 0);
          }}
          onPlay={() => onPlayStateChange?.(true)}
          onPause={() => onPlayStateChange?.(false)}
          onEnded={() => onPlayStateChange?.(false)}
          onWaiting={() => setIsLoading(true)}
          onCanPlay={() => setIsLoading(false)}
          onError={() => {
            setIsLoading(false);
            const msg = 'Failed to load video. Please verify the file format or remote URL.';
            setLoadError(msg);
            onError?.(msg);
          }}
        />
      </div>

      {/* Loading or Error Overlay */}
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 text-center z-10 pointer-events-auto">
          <div className="bg-red-950/80 border border-red-500/40 text-red-200 px-6 py-4 rounded-xl max-w-md backdrop-blur-md shadow-2xl text-sm">
            <p className="font-semibold mb-1">Video Playback Error</p>
            <p className="text-red-300/90 text-xs">{loadError}</p>
          </div>
        </div>
      )}

      {isLoading && !loadError && (
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-white/80 text-xs pointer-events-none animate-pulse">
          <div className="w-2.5 h-2.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          <span>Buffering video...</span>
        </div>
      )}
    </div>
  );
});

VideoLayer.displayName = 'VideoLayer';
export default React.memo(VideoLayer);
