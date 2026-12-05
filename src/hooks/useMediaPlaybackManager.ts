import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type PdfAudioAttachment,
  getTabAudioSessionFromMemory,
  loadTabAudioSession,
  setTabAudioSession,
  clearTabAudioSession,
  getTabCustomAudioFromMemory,
  loadTabCustomAudio,
  clearTabCustomAudio,
} from '../utils/pdfAudio';
import { getPlayableAudioBlob } from '../utils/audioPeaks';
import { loadVideoDocument } from '../utils/videoStorage';

export interface MediaTabDescriptor {
  id: string;
  title: string;
  isVideo?: boolean;
  videoDocId?: string;
  videoUrl?: string;
}

export interface AudioTrackState {
  tabId: string;
  attachment: PdfAudioAttachment;
  blobUrl: string | null;
  audioEl: HTMLAudioElement | null;
  isPreparing: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  isPlaying: boolean;
  intendedPlaying: boolean;
  loopA: number | null;
  loopB: number | null;
  hasRestoredPosition: boolean;
  activePlayPromise: Promise<void> | null;
}

export interface VideoTabState {
  tabId: string;
  title: string;
  src: string | null;
  videoDocId?: string;
  videoUrl?: string;
  videoEl: HTMLVideoElement | null;
  transformEl: HTMLDivElement | null;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  isPlaying: boolean;
  intendedPlaying: boolean;
  loopA: number | null;
  loopB: number | null;
  videoWidth: number;
  videoHeight: number;
  aspectRatio: number;
  isLoading: boolean;
  loadError: string | null;
  metadataLoaded: boolean;
  hasRestoredPosition: boolean;
  activePlayPromise: Promise<void> | null;
}

interface PersistedVideoSession {
  currentTime: number;
  volume: number;
  isMuted: boolean;
  playbackRate: number;
  loopA: number | null;
  loopB: number | null;
  timestamp: number;
}

const VIDEO_SESSION_PREFIX = 'wb-video-session-';
const AUDIO_POS_BACKUP_PREFIX = 'wb-audio-pos-';

function saveVideoSessionSync(tabId: string, state: VideoTabState): void {
  try {
    const payload: PersistedVideoSession = {
      currentTime: state.currentTime || 0,
      volume: state.volume ?? 1.0,
      isMuted: !!state.isMuted,
      playbackRate: state.playbackRate || 1.0,
      loopA: state.loopA,
      loopB: state.loopB,
      timestamp: Date.now(),
    };
    localStorage.setItem(`${VIDEO_SESSION_PREFIX}${tabId}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function loadVideoSessionSync(tabId: string): PersistedVideoSession | null {
  try {
    const raw = localStorage.getItem(`${VIDEO_SESSION_PREFIX}${tabId}`);
    if (!raw) return null;
    return JSON.parse(raw) as PersistedVideoSession;
  } catch {
    return null;
  }
}

function clearVideoSessionSync(tabId: string): void {
  try {
    localStorage.removeItem(`${VIDEO_SESSION_PREFIX}${tabId}`);
  } catch {
    // Ignore
  }
}

function saveAudioPositionBackupSync(tabId: string, attachmentId: string, currentTime: number): void {
  try {
    localStorage.setItem(
      `${AUDIO_POS_BACKUP_PREFIX}${tabId}`,
      JSON.stringify({ attachmentId, currentTime, timestamp: Date.now() })
    );
  } catch {
    // Ignore
  }
}

function loadAudioPositionBackupSync(tabId: string): { attachmentId: string; currentTime: number; timestamp: number } | null {
  try {
    const raw = localStorage.getItem(`${AUDIO_POS_BACKUP_PREFIX}${tabId}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function clearAudioPositionBackupSync(tabId: string): void {
  try {
    localStorage.removeItem(`${AUDIO_POS_BACKUP_PREFIX}${tabId}`);
  } catch {
    // Ignore
  }
}

export interface UseMediaPlaybackManagerOptions {
  tabs: MediaTabDescriptor[];
  activeTabId: string | null;
}

export function useMediaPlaybackManager({ tabs, activeTabId }: UseMediaPlaybackManagerOptions) {
  const audioSessionsRef = useRef<Map<string, AudioTrackState>>(new Map());
  const videoSessionsRef = useRef<Map<string, VideoTabState>>(new Map());
  const audioPrepareTokensRef = useRef<Map<string, number>>(new Map());
  const videoLoadTokensRef = useRef<Map<string, number>>(new Map());

  const boundAudioElementsRef = useRef<WeakSet<HTMLAudioElement>>(new WeakSet());
  const boundVideoElementsRef = useRef<WeakSet<HTMLVideoElement>>(new WeakSet());

  // Track external transform refs (e.g. from active Whiteboard -> useCanvasRenderer)
  const externalVideoTransformRefs = useRef<Map<string, (el: HTMLDivElement | null) => void>>(new Map());
  // Track metadata loaded callbacks for active Whiteboard (e.g. fitVideoToViewport)
  const videoMetadataCallbacksRef = useRef<Map<string, (info: { videoWidth: number; videoHeight: number; duration: number; aspectRatio: number }) => void>>(new Map());
  // Track external video element refs (e.g. from active Whiteboard)
  const externalVideoElementRefs = useRef<Map<string, (el: HTMLVideoElement | null) => void>>(new Map());

  // Track most recently active media for OS Media Session controls
  const lastActiveMediaRef = useRef<{ type: 'audio' | 'video'; tabId: string } | null>(null);
  // Flag to differentiate explicit MediaSession/user pause from involuntary OS/browser pause while hidden
  const userPauseActionRef = useRef<boolean>(false);

  const [renderRevision, setRenderRevision] = useState(0);
  const bumpRevision = useCallback(() => {
    setRenderRevision((r) => r + 1);
  }, []);

  const tabsRef = useRef(tabs);
  tabsRef.current = tabs;
  const activeTabIdRef = useRef(activeTabId);
  activeTabIdRef.current = activeTabId;

  // Persist audio session helper
  const persistAudioState = useCallback((state: AudioTrackState, immediate = false) => {
    setTabAudioSession(
      state.tabId,
      {
        attachmentId: state.attachment.id,
        filename: state.attachment.filename,
        currentTime: state.currentTime,
        duration: state.duration,
        volume: state.volume,
        isPlaying: state.isPlaying,
        timestamp: Date.now(),
        loopA: state.loopA,
        loopB: state.loopB,
      },
      immediate
    );
    if (immediate) {
      saveAudioPositionBackupSync(state.tabId, state.attachment.id, state.currentTime);
    }
  }, []);

  // Update OS Media Session metadata & playback state
  const updateMediaSession = useCallback(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    // Pick currently playing media, or fall back to lastActiveMedia
    let target: { type: 'audio' | 'video'; tabId: string; title: string; el: HTMLMediaElement | null; isPlaying: boolean; duration: number; currentTime: number; playbackRate: number } | null = null;

    for (const [tId, aState] of audioSessionsRef.current.entries()) {
      if (aState.isPlaying && aState.audioEl) {
        const tabTitle = tabsRef.current.find((t) => t.id === tId)?.title || 'Whiteboard';
        target = {
          type: 'audio',
          tabId: tId,
          title: aState.attachment.filename || tabTitle,
          el: aState.audioEl,
          isPlaying: true,
          duration: aState.duration || aState.audioEl.duration || 0,
          currentTime: aState.audioEl.currentTime || aState.currentTime || 0,
          playbackRate: aState.playbackRate || 1.0,
        };
        break;
      }
    }

    if (!target) {
      for (const [tId, vState] of videoSessionsRef.current.entries()) {
        if (vState.isPlaying && vState.videoEl) {
          target = {
            type: 'video',
            tabId: tId,
            title: vState.title || 'Video',
            el: vState.videoEl,
            isPlaying: true,
            duration: vState.duration || vState.videoEl.duration || 0,
            currentTime: vState.videoEl.currentTime || vState.currentTime || 0,
            playbackRate: vState.playbackRate || 1.0,
          };
          break;
        }
      }
    }

    if (!target && lastActiveMediaRef.current) {
      const last = lastActiveMediaRef.current;
      if (last.type === 'audio') {
        const aState = audioSessionsRef.current.get(last.tabId);
        if (aState && aState.audioEl) {
          const tabTitle = tabsRef.current.find((t) => t.id === last.tabId)?.title || 'Whiteboard';
          target = {
            type: 'audio',
            tabId: last.tabId,
            title: aState.attachment.filename || tabTitle,
            el: aState.audioEl,
            isPlaying: !aState.audioEl.paused,
            duration: aState.duration || aState.audioEl.duration || 0,
            currentTime: aState.audioEl.currentTime || aState.currentTime || 0,
            playbackRate: aState.playbackRate || 1.0,
          };
        }
      } else {
        const vState = videoSessionsRef.current.get(last.tabId);
        if (vState && vState.videoEl) {
          target = {
            type: 'video',
            tabId: last.tabId,
            title: vState.title || 'Video',
            el: vState.videoEl,
            isPlaying: !vState.videoEl.paused,
            duration: vState.duration || vState.videoEl.duration || 0,
            currentTime: vState.videoEl.currentTime || vState.currentTime || 0,
            playbackRate: vState.playbackRate || 1.0,
          };
        }
      }
    }

    if (!target) {
      try {
        navigator.mediaSession.playbackState = 'none';
      } catch {}
      return;
    }

    lastActiveMediaRef.current = { type: target.type, tabId: target.tabId };
    const tabTitle = tabsRef.current.find((t) => t.id === target!.tabId)?.title || 'Workspace';

    try {
      if (typeof MediaMetadata !== 'undefined') {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: target.title,
          artist: tabTitle,
          album: 'Interactive Whiteboard',
        });
      }
      navigator.mediaSession.playbackState = target.isPlaying ? 'playing' : 'paused';
      if (
        typeof navigator.mediaSession.setPositionState === 'function' &&
        target.duration > 0 &&
        Number.isFinite(target.duration)
      ) {
        const clampedPos = Math.max(0, Math.min(target.duration, target.currentTime));
        navigator.mediaSession.setPositionState({
          duration: target.duration,
          playbackRate: target.playbackRate > 0 ? target.playbackRate : 1.0,
          position: clampedPos,
        });
      }
    } catch {
      // Ignore MediaSession errors on unsupported platforms
    }
  }, []);

  // Safely play/pause an HTMLAudioElement with promise tracking
  const playAudioElement = useCallback((state: AudioTrackState) => {
    const audio = state.audioEl;
    state.intendedPlaying = true;
    if (!audio) return;

    const promise = audio.play();
    if (promise !== undefined && promise !== null) {
      state.activePlayPromise = promise;
      promise
        .then(() => {
          state.activePlayPromise = null;
          state.isPlaying = true;
          lastActiveMediaRef.current = { type: 'audio', tabId: state.tabId };
          updateMediaSession();
          bumpRevision();
        })
        .catch(() => {
          state.activePlayPromise = null;
          if (!document.hidden) {
            state.isPlaying = !audio.paused;
            bumpRevision();
          }
        });
    } else {
      state.isPlaying = true;
      lastActiveMediaRef.current = { type: 'audio', tabId: state.tabId };
      updateMediaSession();
      bumpRevision();
    }
  }, [bumpRevision, updateMediaSession]);

  const pauseAudioElement = useCallback((state: AudioTrackState) => {
    const audio = state.audioEl;
    state.intendedPlaying = false;
    userPauseActionRef.current = true;
    if (!audio) {
      state.isPlaying = false;
      persistAudioState(state, true);
      bumpRevision();
      userPauseActionRef.current = false;
      return;
    }

    const doPause = () => {
      try {
        audio.pause();
      } catch {}
      state.isPlaying = false;
      state.currentTime = audio.currentTime || state.currentTime;
      persistAudioState(state, true);
      updateMediaSession();
      bumpRevision();
      userPauseActionRef.current = false;
    };

    if (state.activePlayPromise) {
      state.activePlayPromise.then(doPause).catch(doPause);
    } else {
      doPause();
    }
  }, [bumpRevision, persistAudioState, updateMediaSession]);

  // Open or replace audio track for a tab
  const openAudioTrack = useCallback(
    (
      tabId: string,
      attachment: PdfAudioAttachment,
      options?: {
        initialTime?: number;
        initialVolume?: number;
        initialIsPlaying?: boolean;
        initialLoopA?: number | null;
        initialLoopB?: number | null;
      }
    ) => {
      const existing = audioSessionsRef.current.get(tabId);
      const token = (audioPrepareTokensRef.current.get(tabId) || 0) + 1;
      audioPrepareTokensRef.current.set(tabId, token);

      // Clean up previous audio stream if switching attachments on the same tab
      if (existing) {
        if (existing.audioEl) {
          const oldAudio = existing.audioEl;
          const oldPromise = existing.activePlayPromise;
          const releaseOld = () => {
            try {
              oldAudio.pause();
              oldAudio.src = '';
            } catch {}
          };
          if (oldPromise) {
            oldPromise.then(releaseOld).catch(releaseOld);
          } else {
            releaseOld();
          }
        }
        if (existing.blobUrl) {
          URL.revokeObjectURL(existing.blobUrl);
        }
      }

      const initialTime = options?.initialTime ?? 0;
      const initialVolume = options?.initialVolume ?? 1.0;
      const initialIsPlaying = options?.initialIsPlaying ?? true;

      const newState: AudioTrackState = {
        tabId,
        attachment,
        blobUrl: null,
        audioEl: null,
        isPreparing: true,
        currentTime: initialTime,
        duration: 0,
        volume: initialVolume,
        playbackRate: 1.0,
        isPlaying: false,
        intendedPlaying: initialIsPlaying,
        loopA: options?.initialLoopA ?? null,
        loopB: options?.initialLoopB ?? null,
        hasRestoredPosition: initialTime <= 0,
        activePlayPromise: null,
      };

      audioSessionsRef.current.set(tabId, newState);
      persistAudioState(newState, true);
      bumpRevision();

      if (!attachment.data || attachment.data.byteLength === 0) {
        newState.isPreparing = false;
        bumpRevision();
        return;
      }

      getPlayableAudioBlob(attachment.id, attachment.data, attachment.mimeType, attachment.filename)
        .then(({ blob, duration: exactDuration }) => {
          if (audioPrepareTokensRef.current.get(tabId) !== token) return;
          const current = audioSessionsRef.current.get(tabId);
          if (!current || current !== newState) return;

          if (exactDuration && exactDuration > 0) {
            current.duration = exactDuration;
          }
          current.blobUrl = URL.createObjectURL(blob);
          current.isPreparing = false;
          bumpRevision();
        })
        .catch((err) => {
          console.error('Failed to prepare audio stream:', err);
          if (audioPrepareTokensRef.current.get(tabId) === token) {
            newState.isPreparing = false;
            bumpRevision();
          }
        });
    },
    [bumpRevision, persistAudioState]
  );

  // Restore saved audio session for a tab if not already loaded in memory
  const ensureTabAudioRestored = useCallback(
    async (tabId: string, isPdf?: boolean, pdfAttachments?: PdfAudioAttachment[]) => {
      // If already active or preparing in manager, never reset or overwrite it!
      if (audioSessionsRef.current.has(tabId)) {
        return audioSessionsRef.current.get(tabId)!;
      }

      // Check custom audio (canvas or PDF)
      const memCustom = getTabCustomAudioFromMemory(tabId) || (await loadTabCustomAudio(tabId));
      const memSession = getTabAudioSessionFromMemory(tabId) || (await loadTabAudioSession(tabId));
      const backupPos = loadAudioPositionBackupSync(tabId);

      // Re-check after async await in case another call already opened it
      if (audioSessionsRef.current.has(tabId)) {
        return audioSessionsRef.current.get(tabId)!;
      }

      if (memCustom) {
        let restoredTime = memSession?.currentTime || 0;
        if (
          backupPos &&
          backupPos.attachmentId === memCustom.id &&
          (!memSession || backupPos.timestamp > memSession.timestamp)
        ) {
          restoredTime = backupPos.currentTime;
        }
        openAudioTrack(tabId, memCustom, {
          initialTime: restoredTime,
          initialVolume: memSession?.volume ?? 1.0,
          initialIsPlaying: false,
          initialLoopA: memSession?.loopA ?? null,
          initialLoopB: memSession?.loopB ?? null,
        });
        return audioSessionsRef.current.get(tabId) || null;
      }

      if (!isPdf || !pdfAttachments || pdfAttachments.length === 0 || !memSession) {
        return null;
      }

      const matched = pdfAttachments.find(
        (a) => a.id === memSession.attachmentId || (a.filename && a.filename === memSession.filename)
      );
      if (matched) {
        let restoredTime = memSession.currentTime || 0;
        if (
          backupPos &&
          backupPos.attachmentId === matched.id &&
          backupPos.timestamp > memSession.timestamp
        ) {
          restoredTime = backupPos.currentTime;
        }
        openAudioTrack(tabId, matched, {
          initialTime: restoredTime,
          initialVolume: memSession.volume ?? 1.0,
          initialIsPlaying: false,
          initialLoopA: memSession.loopA ?? null,
          initialLoopB: memSession.loopB ?? null,
        });
        return audioSessionsRef.current.get(tabId) || null;
      }

      return null;
    },
    [openAudioTrack]
  );

  // Close audio player cleanly for a tab
  const closeAudioTrack = useCallback(
    (tabId: string) => {
      const token = (audioPrepareTokensRef.current.get(tabId) || 0) + 1;
      audioPrepareTokensRef.current.set(tabId, token);

      const existing = audioSessionsRef.current.get(tabId);
      if (existing) {
        existing.intendedPlaying = false;
        if (existing.audioEl) {
          const el = existing.audioEl;
          const p = existing.activePlayPromise;
          const release = () => {
            try {
              el.pause();
              el.src = '';
            } catch {}
          };
          if (p) {
            p.then(release).catch(release);
          } else {
            release();
          }
        }
        if (existing.blobUrl) {
          URL.revokeObjectURL(existing.blobUrl);
        }
        audioSessionsRef.current.delete(tabId);
      }

      clearTabAudioSession(tabId);
      clearTabCustomAudio(tabId);
      clearAudioPositionBackupSync(tabId);

      if (lastActiveMediaRef.current?.type === 'audio' && lastActiveMediaRef.current.tabId === tabId) {
        lastActiveMediaRef.current = null;
      }
      updateMediaSession();
      bumpRevision();
    },
    [bumpRevision, updateMediaSession]
  );

  // Bind DOM <audio> element from PersistentMediaHost
  const bindAudioElement = useCallback(
    (tabId: string, el: HTMLAudioElement | null) => {
      const state = audioSessionsRef.current.get(tabId);
      if (!state) return;

      if (!el) {
        if (state.audioEl) {
          state.audioEl = null;
        }
        return;
      }

      if (state.audioEl === el && boundAudioElementsRef.current.has(el)) {
        return;
      }

      state.audioEl = el;
      el.volume = state.volume;
      el.playbackRate = state.playbackRate;

      if (!boundAudioElementsRef.current.has(el)) {
        boundAudioElementsRef.current.add(el);

        const restorePosIfNeeded = () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          if (el.duration && !isNaN(el.duration) && isFinite(el.duration)) {
            curState.duration = el.duration;
          }
          if (!curState.hasRestoredPosition && curState.currentTime > 0) {
            const effDur = curState.duration || el.duration;
            if (!effDur || curState.currentTime < effDur) {
              try {
                el.currentTime = curState.currentTime;
                curState.hasRestoredPosition = true;
              } catch {}
            } else {
              curState.hasRestoredPosition = true;
            }
          }
        };

        el.addEventListener('loadedmetadata', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          restorePosIfNeeded();
          persistAudioState(curState, false);
          updateMediaSession();
          bumpRevision();
        });

        el.addEventListener('durationchange', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          if (el.duration && !isNaN(el.duration) && isFinite(el.duration)) {
            curState.duration = el.duration;
          }
          restorePosIfNeeded();
          bumpRevision();
        });

        el.addEventListener('timeupdate', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          const cur = el.currentTime;

          // Enforce A-B repeat even when on another tab or in background
          if (
            curState.loopA !== null &&
            curState.loopB !== null &&
            curState.loopB > curState.loopA &&
            cur >= curState.loopB
          ) {
            el.currentTime = curState.loopA;
            curState.currentTime = curState.loopA;
            persistAudioState(curState, false);
            return;
          }

          curState.currentTime = cur;
          persistAudioState(curState, false);
          saveAudioPositionBackupSync(tabId, curState.attachment.id, cur);
        });

        el.addEventListener('play', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          curState.isPlaying = true;
          curState.intendedPlaying = true;
          lastActiveMediaRef.current = { type: 'audio', tabId };
          persistAudioState(curState, false);
          updateMediaSession();
          bumpRevision();
        });

        el.addEventListener('pause', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          curState.isPlaying = false;
          // Preserve exact time (avoid overwriting valid time with 0 if element was reset)
          if (el.currentTime > 0 || curState.currentTime === 0) {
            curState.currentTime = el.currentTime;
          }
          // Only clear intendedPlaying if user explicitly paused or document is visible
          if (userPauseActionRef.current || !document.hidden) {
            curState.intendedPlaying = false;
          }
          persistAudioState(curState, true);
          updateMediaSession();
          bumpRevision();
        });

        el.addEventListener('ended', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          if (
            curState.loopA !== null &&
            curState.loopB !== null &&
            curState.loopB > curState.loopA
          ) {
            el.currentTime = curState.loopA;
            curState.currentTime = curState.loopA;
            curState.isPlaying = true;
            curState.intendedPlaying = true;
            el.play().catch(() => {});
            persistAudioState(curState, false);
            bumpRevision();
          } else {
            el.currentTime = 0;
            curState.currentTime = 0;
            curState.isPlaying = false;
            curState.intendedPlaying = false;
            persistAudioState(curState, true);
            updateMediaSession();
            bumpRevision();
          }
        });

        el.addEventListener('ratechange', () => {
          const curState = audioSessionsRef.current.get(tabId);
          if (!curState || curState.audioEl !== el) return;
          if (el.playbackRate !== curState.playbackRate) {
            el.playbackRate = curState.playbackRate;
          }
        });
      }

      if (el.readyState >= 1) {
        if (el.duration && !isNaN(el.duration) && isFinite(el.duration)) {
          state.duration = el.duration;
        }
        if (!state.hasRestoredPosition && state.currentTime > 0) {
          try {
            el.currentTime = state.currentTime;
            state.hasRestoredPosition = true;
          } catch {}
        }
      }

      if (state.intendedPlaying && el.paused) {
        playAudioElement(state);
      }
    },
    [bumpRevision, persistAudioState, playAudioElement, updateMediaSession]
  );

  // Audio controls
  const toggleAudioPlayPause = useCallback(
    (tabId: string) => {
      const state = audioSessionsRef.current.get(tabId);
      if (!state) return;
      if (!state.audioEl) {
        state.intendedPlaying = !state.intendedPlaying;
        state.isPlaying = state.intendedPlaying;
        bumpRevision();
        return;
      }
      if (!state.audioEl.paused) {
        pauseAudioElement(state);
      } else {
        playAudioElement(state);
      }
    },
    [bumpRevision, pauseAudioElement, playAudioElement]
  );

  const seekAudio = useCallback(
    (tabId: string, time: number, clearLoopIfOutside = false): boolean => {
      const state = audioSessionsRef.current.get(tabId);
      if (!state) return false;
      const maxDur = state.duration > 0 ? state.duration : (state.audioEl?.duration || 3600);
      const target = Math.max(0, Math.min(maxDur, time));

      let clearedLoop = false;
      if (
        clearLoopIfOutside &&
        state.loopA !== null &&
        state.loopB !== null &&
        (target < state.loopA || target > state.loopB)
      ) {
        state.loopA = null;
        state.loopB = null;
        clearedLoop = true;
      }

      state.currentTime = target;
      state.hasRestoredPosition = true;
      if (state.audioEl) {
        try {
          state.audioEl.currentTime = target;
        } catch {}
      }
      persistAudioState(state, true);
      updateMediaSession();
      bumpRevision();
      return clearedLoop;
    },
    [bumpRevision, persistAudioState, updateMediaSession]
  );

  const setAudioVolume = useCallback(
    (tabId: string, volume: number) => {
      const state = audioSessionsRef.current.get(tabId);
      if (!state) return;
      const clamped = Math.max(0, Math.min(1, volume));
      state.volume = clamped;
      if (state.audioEl) {
        state.audioEl.volume = clamped;
      }
      persistAudioState(state, false);
      bumpRevision();
    },
    [bumpRevision, persistAudioState]
  );

  const setAudioPlaybackRate = useCallback(
    (tabId: string, rate: number) => {
      const state = audioSessionsRef.current.get(tabId);
      if (!state) return;
      state.playbackRate = rate;
      if (state.audioEl) {
        state.audioEl.playbackRate = rate;
      }
      updateMediaSession();
      bumpRevision();
    },
    [bumpRevision, updateMediaSession]
  );

  const setAudioLoopPoints = useCallback(
    (tabId: string, loopA: number | null, loopB: number | null) => {
      const state = audioSessionsRef.current.get(tabId);
      if (!state) return;
      state.loopA = loopA;
      state.loopB = loopB;
      persistAudioState(state, true);
      bumpRevision();
    },
    [bumpRevision, persistAudioState]
  );

  // Sync open Video tabs into videoSessionsRef
  useEffect(() => {
    const currentVideoTabs = tabs.filter((t) => t.isVideo);
    const currentVideoIds = new Set(currentVideoTabs.map((t) => t.id));
    let changed = false;

    // Remove closed video tabs
    for (const [tId, vState] of videoSessionsRef.current.entries()) {
      if (!currentVideoIds.has(tId)) {
        vState.intendedPlaying = false;
        if (vState.videoEl) {
          try {
            vState.videoEl.pause();
            vState.videoEl.src = '';
          } catch {}
        }
        videoSessionsRef.current.delete(tId);
        videoLoadTokensRef.current.set(tId, (videoLoadTokensRef.current.get(tId) || 0) + 1);
        changed = true;
      }
    }

    // Add or update open video tabs
    for (const tab of currentVideoTabs) {
      const existing = videoSessionsRef.current.get(tab.id);
      if (!existing) {
        const saved = loadVideoSessionSync(tab.id);
        const newState: VideoTabState = {
          tabId: tab.id,
          title: tab.title,
          src: tab.videoUrl || null,
          videoDocId: tab.videoDocId,
          videoUrl: tab.videoUrl,
          videoEl: null,
          transformEl: null,
          currentTime: saved?.currentTime || 0,
          duration: 0,
          volume: saved?.volume ?? 1.0,
          isMuted: saved?.isMuted ?? false,
          playbackRate: saved?.playbackRate ?? 1.0,
          isPlaying: false,
          intendedPlaying: false,
          loopA: saved?.loopA ?? null,
          loopB: saved?.loopB ?? null,
          videoWidth: 1920,
          videoHeight: 1080,
          aspectRatio: 16 / 9,
          isLoading: true,
          loadError: null,
          metadataLoaded: false,
          hasRestoredPosition: !(saved && saved.currentTime > 0),
          activePlayPromise: null,
        };
        videoSessionsRef.current.set(tab.id, newState);
        changed = true;

        if (!tab.videoUrl && tab.videoDocId) {
          const token = (videoLoadTokensRef.current.get(tab.id) || 0) + 1;
          videoLoadTokensRef.current.set(tab.id, token);
          loadVideoDocument(tab.videoDocId)
            .then((doc) => {
              if (videoLoadTokensRef.current.get(tab.id) !== token) return;
              const vState = videoSessionsRef.current.get(tab.id);
              if (!vState || !doc) return;
              vState.src = doc.objectUrl;
              if (doc.metadata.width && doc.metadata.height) {
                vState.videoWidth = doc.metadata.width;
                vState.videoHeight = doc.metadata.height;
                vState.aspectRatio = doc.metadata.aspectRatio || doc.metadata.width / doc.metadata.height;
              }
              bumpRevision();
            })
            .catch(() => {
              if (videoLoadTokensRef.current.get(tab.id) === token) {
                const vState = videoSessionsRef.current.get(tab.id);
                if (vState) {
                  vState.isLoading = false;
                  vState.loadError = 'Failed to load video file from storage.';
                  bumpRevision();
                }
              }
            });
        }
      } else {
        if (existing.title !== tab.title) {
          existing.title = tab.title;
        }
      }
    }

    if (changed) {
      bumpRevision();
    }
  }, [tabs, bumpRevision]);

  // Bind DOM <video> and transform container elements from PersistentMediaHost
  const bindVideoTransformElement = useCallback((tabId: string, el: HTMLDivElement | null) => {
    const state = videoSessionsRef.current.get(tabId);
    if (state) {
      state.transformEl = el;
    }
    const extRefCb = externalVideoTransformRefs.current.get(tabId);
    if (extRefCb) {
      extRefCb(el);
    }
  }, []);

  const bindVideoElement = useCallback(
    (tabId: string, el: HTMLVideoElement | null) => {
      const state = videoSessionsRef.current.get(tabId);
      if (state) {
        state.videoEl = el;
      }
      const extRefCb = externalVideoElementRefs.current.get(tabId);
      if (extRefCb) {
        extRefCb(el);
      }
      if (!state || !el) return;

      if (!boundVideoElementsRef.current.has(el)) {
        boundVideoElementsRef.current.add(el);
        el.volume = state.volume;
        el.muted = state.isMuted;
        el.playbackRate = state.playbackRate;

        el.addEventListener('loadedmetadata', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          const w = el.videoWidth || 1920;
          const h = el.videoHeight || 1080;
          const duration = el.duration || 0;
          const aspectRatio = w / h;

          curState.videoWidth = w;
          curState.videoHeight = h;
          curState.duration = duration;
          curState.aspectRatio = aspectRatio;
          curState.isLoading = false;
          curState.metadataLoaded = true;

          if (!curState.hasRestoredPosition && curState.currentTime > 0) {
            if (!duration || curState.currentTime < duration) {
              try {
                el.currentTime = curState.currentTime;
                curState.hasRestoredPosition = true;
              } catch {}
            } else {
              curState.hasRestoredPosition = true;
            }
          }

          videoMetadataCallbacksRef.current.get(tabId)?.({
            videoWidth: w,
            videoHeight: h,
            duration,
            aspectRatio,
          });
          updateMediaSession();
          bumpRevision();
        });

        el.addEventListener('durationchange', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.duration = el.duration || 0;
        });

        el.addEventListener('timeupdate', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          const cur = el.currentTime;

          // Enforce A-B loop on background or active video tabs
          if (
            curState.loopA !== null &&
            curState.loopB !== null &&
            curState.loopB > curState.loopA &&
            cur >= curState.loopB
          ) {
            el.currentTime = curState.loopA;
            curState.currentTime = curState.loopA;
            saveVideoSessionSync(tabId, curState);
            return;
          }

          curState.currentTime = cur;
          saveVideoSessionSync(tabId, curState);
        });

        el.addEventListener('play', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.isPlaying = true;
          curState.intendedPlaying = true;
          lastActiveMediaRef.current = { type: 'video', tabId };
          updateMediaSession();
          bumpRevision();
        });

        el.addEventListener('pause', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.isPlaying = false;
          if (el.currentTime > 0 || curState.currentTime === 0) {
            curState.currentTime = el.currentTime;
          }
          if (userPauseActionRef.current || !document.hidden) {
            curState.intendedPlaying = false;
          }
          saveVideoSessionSync(tabId, curState);
          updateMediaSession();
          bumpRevision();
        });

        el.addEventListener('ended', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          if (
            curState.loopA !== null &&
            curState.loopB !== null &&
            curState.loopB > curState.loopA
          ) {
            el.currentTime = curState.loopA;
            curState.currentTime = curState.loopA;
            curState.isPlaying = true;
            curState.intendedPlaying = true;
            el.play().catch(() => {});
          } else {
            curState.isPlaying = false;
            curState.intendedPlaying = false;
            saveVideoSessionSync(tabId, curState);
            updateMediaSession();
            bumpRevision();
          }
        });

        el.addEventListener('volumechange', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.volume = el.volume;
          curState.isMuted = el.muted;
          saveVideoSessionSync(tabId, curState);
        });

        el.addEventListener('ratechange', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.playbackRate = el.playbackRate;
          saveVideoSessionSync(tabId, curState);
          updateMediaSession();
        });

        el.addEventListener('waiting', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.isLoading = true;
          bumpRevision();
        });

        el.addEventListener('canplay', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.isLoading = false;
          bumpRevision();
        });

        el.addEventListener('error', () => {
          const curState = videoSessionsRef.current.get(tabId);
          if (!curState || curState.videoEl !== el) return;
          curState.isLoading = false;
          curState.loadError = 'Failed to load video. Please verify the file format or remote URL.';
          bumpRevision();
        });
      }
    },
    [bumpRevision, updateMediaSession]
  );

  // Register external Whiteboard hooks/refs for a video tab
  const registerVideoHostCallbacks = useCallback(
    (
      tabId: string,
      callbacks: {
        onElementRef: (el: HTMLVideoElement | null) => void;
        onTransformRef: (el: HTMLDivElement | null) => void;
        onLoadedMetadata?: (info: { videoWidth: number; videoHeight: number; duration: number; aspectRatio: number }) => void;
      }
    ) => {
      externalVideoElementRefs.current.set(tabId, callbacks.onElementRef);
      externalVideoTransformRefs.current.set(tabId, callbacks.onTransformRef);
      if (callbacks.onLoadedMetadata) {
        videoMetadataCallbacksRef.current.set(tabId, callbacks.onLoadedMetadata);
      }

      const existing = videoSessionsRef.current.get(tabId);
      if (existing) {
        callbacks.onElementRef(existing.videoEl);
        callbacks.onTransformRef(existing.transformEl);
        if (existing.metadataLoaded && callbacks.onLoadedMetadata) {
          callbacks.onLoadedMetadata({
            videoWidth: existing.videoWidth,
            videoHeight: existing.videoHeight,
            duration: existing.duration,
            aspectRatio: existing.aspectRatio,
          });
        }
      }

      return () => {
        if (externalVideoElementRefs.current.get(tabId) === callbacks.onElementRef) {
          externalVideoElementRefs.current.delete(tabId);
        }
        if (externalVideoTransformRefs.current.get(tabId) === callbacks.onTransformRef) {
          externalVideoTransformRefs.current.delete(tabId);
        }
        if (videoMetadataCallbacksRef.current.get(tabId) === callbacks.onLoadedMetadata) {
          videoMetadataCallbacksRef.current.delete(tabId);
        }
      };
    },
    []
  );

  const setVideoLoopPoints = useCallback((tabId: string, loopA: number | null, loopB: number | null) => {
    const state = videoSessionsRef.current.get(tabId);
    if (!state) return;
    state.loopA = loopA;
    state.loopB = loopB;
    saveVideoSessionSync(tabId, state);
  }, []);

  // High-precision background A-B loop check while any media is actively playing
  useEffect(() => {
    let timerId: number | null = null;
    let anyPlaying = false;
    audioSessionsRef.current.forEach((a) => {
      if (a.isPlaying) anyPlaying = true;
    });
    videoSessionsRef.current.forEach((v) => {
      if (v.isPlaying) anyPlaying = true;
    });

    if (!anyPlaying) return;

    timerId = window.setInterval(() => {
      for (const state of audioSessionsRef.current.values()) {
        const el = state.audioEl;
        if (
          el &&
          !el.paused &&
          state.loopA !== null &&
          state.loopB !== null &&
          state.loopB > state.loopA &&
          el.currentTime >= state.loopB
        ) {
          el.currentTime = state.loopA;
          state.currentTime = state.loopA;
        }
      }
      for (const state of videoSessionsRef.current.values()) {
        const el = state.videoEl;
        if (
          el &&
          !el.paused &&
          state.loopA !== null &&
          state.loopB !== null &&
          state.loopB > state.loopA &&
          el.currentTime >= state.loopB
        ) {
          el.currentTime = curTimeOrLoop(state.loopA);
          state.currentTime = state.loopA;
        }
      }
    }, 100);

    return () => {
      if (timerId !== null) clearInterval(timerId);
    };
  }, [renderRevision]);

  // Register Media Session API global hardware/OS controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;

    const getActiveTarget = (): { type: 'audio' | 'video'; tabId: string; el: HTMLMediaElement } | null => {
      for (const [tId, aState] of audioSessionsRef.current.entries()) {
        if (aState.isPlaying && aState.audioEl) {
          return { type: 'audio', tabId: tId, el: aState.audioEl };
        }
      }
      for (const [tId, vState] of videoSessionsRef.current.entries()) {
        if (vState.isPlaying && vState.videoEl) {
          return { type: 'video', tabId: tId, el: vState.videoEl };
        }
      }
      if (lastActiveMediaRef.current) {
        const { type, tabId } = lastActiveMediaRef.current;
        if (type === 'audio') {
          const aState = audioSessionsRef.current.get(tabId);
          if (aState?.audioEl) return { type: 'audio', tabId, el: aState.audioEl };
        } else {
          const vState = videoSessionsRef.current.get(tabId);
          if (vState?.videoEl) return { type: 'video', tabId, el: vState.videoEl };
        }
      }
      return null;
    };

    const safeSetHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(action, handler);
      } catch {
        // Some browsers don't support all actions
      }
    };

    safeSetHandler('play', () => {
      const target = getActiveTarget();
      if (!target) return;
      if (target.type === 'audio') {
        const state = audioSessionsRef.current.get(target.tabId);
        if (state) playAudioElement(state);
      } else {
        const state = videoSessionsRef.current.get(target.tabId);
        if (state) state.intendedPlaying = true;
        target.el.play().catch(() => {});
      }
    });

    safeSetHandler('pause', () => {
      const target = getActiveTarget();
      if (!target) return;
      if (target.type === 'audio') {
        const state = audioSessionsRef.current.get(target.tabId);
        if (state) pauseAudioElement(state);
      } else {
        const state = videoSessionsRef.current.get(target.tabId);
        userPauseActionRef.current = true;
        if (state) state.intendedPlaying = false;
        target.el.pause();
        userPauseActionRef.current = false;
      }
    });

    safeSetHandler('seekbackward', (details) => {
      const target = getActiveTarget();
      if (!target) return;
      const offset = details.seekOffset || 5;
      const nextTime = Math.max(0, target.el.currentTime - offset);
      if (target.type === 'audio') {
        seekAudio(target.tabId, nextTime, true);
      } else {
        target.el.currentTime = nextTime;
      }
    });

    safeSetHandler('seekforward', (details) => {
      const target = getActiveTarget();
      if (!target) return;
      const offset = details.seekOffset || 5;
      const dur = target.el.duration && isFinite(target.el.duration) ? target.el.duration : 3600;
      const nextTime = Math.min(dur, target.el.currentTime + offset);
      if (target.type === 'audio') {
        seekAudio(target.tabId, nextTime, true);
      } else {
        target.el.currentTime = nextTime;
      }
    });

    safeSetHandler('seekto', (details) => {
      const target = getActiveTarget();
      if (!target || typeof details.seekTime !== 'number') return;
      if (target.type === 'audio') {
        seekAudio(target.tabId, details.seekTime, true);
      } else {
        target.el.currentTime = details.seekTime;
      }
    });

    return () => {
      safeSetHandler('play', null);
      safeSetHandler('pause', null);
      safeSetHandler('seekbackward', null);
      safeSetHandler('seekforward', null);
      safeSetHandler('seekto', null);
    };
  }, [pauseAudioElement, playAudioElement, seekAudio]);

  // Flush timestamps on visibilitychange / pagehide and recover from involuntary OS/browser suspension
  useEffect(() => {
    const flushAllPositions = () => {
      for (const state of audioSessionsRef.current.values()) {
        if (state.audioEl) {
          const cur = state.audioEl.currentTime;
          if (cur > 0 || state.currentTime === 0) {
            state.currentTime = cur;
          }
        }
        persistAudioState(state, true);
      }
      for (const state of videoSessionsRef.current.values()) {
        if (state.videoEl) {
          const cur = state.videoEl.currentTime;
          if (cur > 0 || state.currentTime === 0) {
            state.currentTime = cur;
          }
        }
        saveVideoSessionSync(state.tabId, state);
      }
    };

    const recoverIfSuspended = () => {
      for (const state of audioSessionsRef.current.values()) {
        const el = state.audioEl;
        if (!el) continue;
        if (state.currentTime > 0 && Math.abs(el.currentTime - state.currentTime) > 1.5 && el.paused) {
          try {
            el.currentTime = state.currentTime;
          } catch {}
        }
        if (state.intendedPlaying && el.paused && !el.ended) {
          playAudioElement(state);
        }
      }

      for (const state of videoSessionsRef.current.values()) {
        const el = state.videoEl;
        if (!el) continue;
        if (state.currentTime > 0 && Math.abs(el.currentTime - state.currentTime) > 1.5 && el.paused) {
          try {
            el.currentTime = state.currentTime;
          } catch {}
        }
        if (state.intendedPlaying && el.paused && !el.ended) {
          el.play().catch(() => {});
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushAllPositions();
      } else if (document.visibilityState === 'visible') {
        recoverIfSuspended();
      }
    };

    const handlePageHide = () => {
      flushAllPositions();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
    };
  }, [persistAudioState, playAudioElement]);

  // Cleanup all media resources for a closed tab
  const cleanupTabMedia = useCallback(
    (tabId: string) => {
      closeAudioTrack(tabId);
      const vState = videoSessionsRef.current.get(tabId);
      if (vState) {
        vState.intendedPlaying = false;
        if (vState.videoEl) {
          try {
            vState.videoEl.pause();
            vState.videoEl.src = '';
          } catch {}
        }
        videoSessionsRef.current.delete(tabId);
      }
      clearVideoSessionSync(tabId);
      if (lastActiveMediaRef.current?.tabId === tabId) {
        lastActiveMediaRef.current = null;
      }
      updateMediaSession();
      bumpRevision();
    },
    [bumpRevision, closeAudioTrack, updateMediaSession]
  );

  // Build playing tab map for tab strip indicators
  const playingTabTypes: Record<string, 'audio' | 'video'> = {};
  for (const [tId, aState] of audioSessionsRef.current.entries()) {
    if (aState.isPlaying) {
      playingTabTypes[tId] = 'audio';
    }
  }
  for (const [tId, vState] of videoSessionsRef.current.entries()) {
    if (vState.isPlaying) {
      playingTabTypes[tId] = 'video';
    }
  }

  const audioSessions: AudioTrackState[] = [];
  audioSessionsRef.current.forEach((v) => audioSessions.push(v));
  const videoSessions: VideoTabState[] = [];
  videoSessionsRef.current.forEach((v) => videoSessions.push(v));

  return {
    renderRevision,
    playingTabTypes,
    audioSessions,
    videoSessions,
    getAudioSession: (tabId: string) => audioSessionsRef.current.get(tabId) || null,
    getVideoSession: (tabId: string) => videoSessionsRef.current.get(tabId) || null,
    openAudioTrack,
    ensureTabAudioRestored,
    closeAudioTrack,
    bindAudioElement,
    toggleAudioPlayPause,
    seekAudio,
    setAudioVolume,
    setAudioPlaybackRate,
    setAudioLoopPoints,
    bindVideoElement,
    bindVideoTransformElement,
    registerVideoHostCallbacks,
    setVideoLoopPoints,
    cleanupTabMedia,
  };
}

function curTimeOrLoop(val: number): number {
  return Math.max(0, val);
}

export type MediaPlaybackManager = ReturnType<typeof useMediaPlaybackManager>;
