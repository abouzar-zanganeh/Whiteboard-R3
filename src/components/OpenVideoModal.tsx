import React, { useState } from 'react';
import { Link as LinkIcon, X, AlertCircle } from 'lucide-react';

interface OpenVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenVideoUrl: (url: string, title?: string) => void;
  isDark: boolean;
}

export function OpenVideoModal({
  isOpen,
  onClose,
  onOpenVideoUrl,
  isDark,
}: OpenVideoModalProps) {
  const [videoUrl, setVideoUrl] = useState('');
  const [videoTitle, setVideoTitle] = useState('');
  const [urlError, setUrlError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = videoUrl.trim();
    if (!trimmed) {
      setUrlError('Please enter a video URL');
      return;
    }

    try {
      new URL(trimmed);
    } catch {
      setUrlError('Please enter a valid URL (e.g., https://example.com/video.mp4)');
      return;
    }

    onOpenVideoUrl(trimmed, videoTitle.trim() || undefined);
    onClose();
  };

  // Sample quick-test videos
  const sampleVideos = [
    {
      name: 'Big Buck Bunny (MP4)',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    },
    {
      name: 'For Bigger Blazes (MP4)',
      url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div
        className={`w-full max-w-lg rounded-2xl shadow-2xl border transition-all overflow-hidden ${
          isDark
            ? 'bg-[#1C1C1E] border-white/10 text-white'
            : 'bg-white border-black/10 text-gray-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/5 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-500 flex items-center justify-center">
              <LinkIcon size={18} />
            </div>
            <div>
              <h2 className="text-base font-semibold">Open Video from URL</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Load a remote video stream or web video link into a whiteboard tab
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 flex items-center justify-center text-gray-400 hover:text-gray-600 dark:hover:text-white cursor-pointer transition-colors"
          >
            <X size={17} />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          <form onSubmit={handleUrlSubmit} className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                Direct Video URL (MP4 / WebM / Stream)
              </label>
              <div className="relative">
                <input
                  type="url"
                  value={videoUrl}
                  autoFocus
                  onChange={(e) => {
                    setVideoUrl(e.target.value);
                    if (urlError) setUrlError(null);
                  }}
                  placeholder="https://example.com/video.mp4"
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border focus:outline-none transition-all ${
                    urlError
                      ? 'border-red-500 focus:ring-1 focus:ring-red-500'
                      : 'border-gray-300 dark:border-white/15 focus:border-amber-500 dark:focus:border-amber-500'
                  } ${isDark ? 'bg-white/5 text-white' : 'bg-white text-gray-900'}`}
                />
              </div>
              {urlError && (
                <p className="text-xs text-red-500 mt-1.5 flex items-center gap-1">
                  <AlertCircle size={12} />
                  {urlError}
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5 text-gray-700 dark:text-gray-300">
                Tab Title (Optional)
              </label>
              <input
                type="text"
                value={videoTitle}
                onChange={(e) => setVideoTitle(e.target.value)}
                placeholder="e.g., Lecture 1 - Motion Analysis"
                className={`w-full px-3.5 py-2.5 rounded-xl text-sm border border-gray-300 dark:border-white/15 focus:outline-none focus:border-amber-500 ${
                  isDark ? 'bg-white/5 text-white' : 'bg-white text-gray-900'
                }`}
              />
              <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-1">
                Tip: To open a local video file from your device, use <kbd className="px-1 py-0.5 font-mono text-[10px] bg-black/5 dark:bg-white/10 rounded">Ctrl+O</kbd> or drag and drop it onto the board.
              </p>
            </div>

            {/* Sample video links for quick convenience */}
            <div className="pt-1">
              <span className="text-[11px] font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider block mb-2">
                Try Sample Video:
              </span>
              <div className="flex flex-wrap gap-2">
                {sampleVideos.map((sample) => (
                  <button
                    key={sample.name}
                    type="button"
                    onClick={() => {
                      setVideoUrl(sample.url);
                      setVideoTitle(sample.name);
                      setUrlError(null);
                    }}
                    className={`text-xs px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                      isDark
                        ? 'border-white/10 hover:border-amber-500/50 bg-white/5 hover:bg-white/10 text-white/80'
                        : 'border-gray-200 hover:border-amber-500/50 bg-gray-50 hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    {sample.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-black/5 dark:border-white/10 mt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-xl hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-semibold rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-black cursor-pointer shadow-md transition-all"
              >
                Open Video
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default React.memo(OpenVideoModal);
