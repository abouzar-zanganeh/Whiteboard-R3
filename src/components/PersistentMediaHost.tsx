import React from 'react';
import { type MediaPlaybackManager } from '../hooks/useMediaPlaybackManager';

interface PersistentMediaHostProps {
  mediaManager: MediaPlaybackManager;
  activeTabId: string | null;
}

export function PersistentMediaHost({ mediaManager, activeTabId }: PersistentMediaHostProps) {
  const { audioSessions, videoSessions, bindAudioElement, bindVideoElement, bindVideoTransformElement } =
    mediaManager;

  return (
    <>
      {/* Persistent DOM <audio> elements for all active audio tabs (never unmounted on tab switch) */}
      {audioSessions.map((session) =>
        session.blobUrl ? (
          <audio
            key={`audio-${session.tabId}`}
            ref={(el) => bindAudioElement(session.tabId, el)}
            src={session.blobUrl}
            preload="auto"
            className="hidden"
            aria-hidden="true"
          />
        ) : null
      )}

      {/* Persistent DOM <video> layers for all open video tabs (offscreen when inactive so audio keeps playing) */}
      {videoSessions.map((session) => {
        const isActive = session.tabId === activeTabId;
        return (
          <div
            key={`video-${session.tabId}`}
            className={
              isActive
                ? 'absolute inset-0 pointer-events-none overflow-hidden select-none z-0'
                : 'fixed -left-[9999px] top-0 w-px h-px opacity-0 pointer-events-none overflow-hidden select-none'
            }
            style={isActive ? { backgroundColor: '#0F0F11' } : undefined}
            aria-hidden={!isActive}
          >
            {/* Video element transformed in world space with fixed aspect ratio (keep stable key so React never remounts <video>) */}
            <div
              key="video-transform"
              ref={(el) => bindVideoTransformElement(session.tabId, el)}
              className="absolute top-0 left-0 origin-top-left pointer-events-none"
              style={{
                width: session.videoWidth > 0 ? `${session.videoWidth}px` : '100%',
                height: session.videoHeight > 0 ? `${session.videoHeight}px` : '100%',
                willChange: 'transform',
              }}
            >
              {session.src && (
                <video
                  ref={(el) => bindVideoElement(session.tabId, el)}
                  data-video-player="true"
                  src={session.src}
                  playsInline
                  crossOrigin="anonymous"
                  preload="auto"
                  className="w-full h-full object-contain pointer-events-none shadow-2xl rounded-sm"
                  style={{
                    display: session.loadError ? 'none' : 'block',
                  }}
                />
              )}
            </div>

            {/* Background cinematic vignette backdrop (rendered after transform container so child indices stay stable) */}
            {isActive && (
              <div
                key="video-vignette"
                className="absolute inset-0 bg-radial from-transparent to-black/60 pointer-events-none"
              />
            )}

            {/* Loading or Error Overlay (only when active) */}
            {isActive && session.loadError && (
              <div
                key="video-error"
                className="absolute inset-0 flex items-center justify-center p-6 text-center z-10 pointer-events-auto"
              >
                <div className="bg-red-950/80 border border-red-500/40 text-red-200 px-6 py-4 rounded-xl max-w-md backdrop-blur-md shadow-2xl text-sm">
                  <p className="font-semibold mb-1">Video Playback Error</p>
                  <p className="text-red-300/90 text-xs">{session.loadError}</p>
                </div>
              </div>
            )}

            {isActive && session.isLoading && !session.loadError && (
              <div
                key="video-loading"
                className="absolute bottom-20 left-1/2 -translate-x-1/2 flex items-center gap-2.5 px-4 py-2 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-white/80 text-xs pointer-events-none animate-pulse"
              >
                <div className="w-2.5 h-2.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                <span>Buffering video...</span>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
