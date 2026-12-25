import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, X, History, Tag, Zap, Wrench, CheckCircle2, ChevronRight, ChevronLeft, Gift, Loader2 } from 'lucide-react';
import { CURRENT_VERSION, CURRENT_BUILD, type ChangelogRelease } from '../data/version';
import { CURRENT_CHANGELOG, CHANGELOG_ARCHIVES } from '../data/changelog';

interface ChangelogModalProps {
  isOpen: boolean;
  onClose: () => void;
  isUpgradeNotification?: boolean;
}

export default function ChangelogModal({
  isOpen,
  onClose,
  isUpgradeNotification = false,
}: ChangelogModalProps) {
  const [selectedVersion, setSelectedVersion] = useState<string>(CURRENT_VERSION);
  const [archivedReleases, setArchivedReleases] = useState<ChangelogRelease[]>([]);
  const [loadedArchiveCount, setLoadedArchiveCount] = useState(0);
  const [isLoadingOlder, setIsLoadingOlder] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const releases = [...CURRENT_CHANGELOG, ...archivedReleases];
  const nextArchive = CHANGELOG_ARCHIVES[loadedArchiveCount];
  const hasMoreArchives = loadedArchiveCount < CHANGELOG_ARCHIVES.length;

  const checkScroll = () => {
    const el = scrollContainerRef.current;
    if (el) {
      setCanScrollLeft(el.scrollLeft > 2);
      setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    // Initial check after DOM render
    const timer = setTimeout(checkScroll, 50);
    const el = scrollContainerRef.current;
    if (el) {
      el.addEventListener('scroll', checkScroll, { passive: true });
      window.addEventListener('resize', checkScroll);
    }
    return () => {
      clearTimeout(timer);
      if (el) {
        el.removeEventListener('scroll', checkScroll);
      }
      window.removeEventListener('resize', checkScroll);
    };
  }, [isOpen, releases.length]);

  if (!isOpen) return null;

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollContainerRef.current;
    if (el) {
      const scrollAmount = 140;
      el.scrollBy({ left: direction === 'left' ? -scrollAmount : scrollAmount, behavior: 'smooth' });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY !== 0 && scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft += e.deltaY;
    }
  };

  const currentRelease = releases.find((r) => r.version === selectedVersion) || releases[0];

  const handleLoadOlder = async () => {
    if (!nextArchive || isLoadingOlder) return;
    setIsLoadingOlder(true);
    setLoadError(null);
    try {
      const olderChunk = await nextArchive.load();
      setArchivedReleases((prev) => [...prev, ...olderChunk]);
      setLoadedArchiveCount((prev) => prev + 1);
      if (olderChunk.length > 0) {
        setSelectedVersion(olderChunk[0].version);
      }
      setTimeout(() => {
        const el = scrollContainerRef.current;
        if (el) {
          el.scrollBy({ left: 160, behavior: 'smooth' });
        }
        checkScroll();
      }, 60);
    } catch {
      setLoadError('Failed to load older releases. Try again.');
    } finally {
      setIsLoadingOlder(false);
    }
  };

  const handleDismiss = () => {
    localStorage.setItem('app_last_seen_version', CURRENT_VERSION);
    localStorage.setItem('app_last_seen_build', String(CURRENT_BUILD));
    onClose();
  };

  const getChangeTypeBadge = (type: 'feature' | 'improvement' | 'fix') => {
    switch (type) {
      case 'feature':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
            <Zap className="w-3 h-3 text-emerald-500" />
            New
          </span>
        );
      case 'improvement':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
            <Sparkles className="w-3 h-3 text-blue-500" />
            Improved
          </span>
        );
      case 'fix':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
            <Wrench className="w-3 h-3 text-amber-500" />
            Fix
          </span>
        );
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-[499] animate-in fade-in duration-200"
        onClick={handleDismiss}
      />

      {/* Modal Dialog */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] max-w-[calc(100vw-32px)] max-h-[85vh] bg-white dark:bg-[#1E1E1E] border border-gray-200 dark:border-[#2E2E2E] rounded-2xl shadow-2xl z-[500] flex flex-col font-sans overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="relative p-6 pb-4 border-b border-gray-100 dark:border-[#2E2E2E] bg-gradient-to-r from-orange-500/5 via-amber-500/5 to-transparent">
          {isUpgradeNotification && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-500 text-white shadow-sm mb-3 animate-pulse">
              <Gift className="w-3.5 h-3.5" />
              <span>App Updated to v{CURRENT_VERSION} · Build {CURRENT_BUILD}!</span>
            </div>
          )}

          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20">
                  v{currentRelease.version} · Build {currentRelease.build ?? CURRENT_BUILD}
                </span>
                <span className="text-xs font-medium text-gray-400">
                  {currentRelease.date}
                </span>
              </div>
              <h2 className="text-lg font-bold text-gray-900 dark:text-white leading-snug">
                {currentRelease.title}
              </h2>
            </div>

            <button
              onClick={handleDismiss}
              className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-white/5 rounded-xl transition-colors cursor-pointer shrink-0"
              title="Close changelog"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Version Selector Pills */}
          <div className="flex items-center gap-1.5 mt-4 pt-2">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1 shrink-0 mr-1">
              <History className="w-3 h-3" /> Releases:
            </span>

            {/* Left Scroll Chevron */}
            <button
              onClick={() => handleScroll('left')}
              disabled={!canScrollLeft}
              className={`p-1 rounded-lg transition-all shrink-0 ${
                canScrollLeft
                  ? 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 cursor-pointer active:scale-95'
                  : 'text-gray-300 dark:text-gray-600 opacity-40 cursor-not-allowed'
              }`}
              title="Scroll releases left"
              aria-label="Scroll left"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>

            {/* Scrollable Version Container */}
            <div
              ref={scrollContainerRef}
              onWheel={handleWheel}
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5 flex-1 min-w-0"
            >
              {releases.map((rel) => (
                <button
                  key={rel.version}
                  onClick={(e) => {
                    setSelectedVersion(rel.version);
                    e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                  }}
                  className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                    selectedVersion === rel.version
                      ? 'bg-orange-500 text-white shadow-sm shadow-orange-500/20'
                      : 'bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-white/10'
                  }`}
                  title={rel.build ? `Build ${rel.build}` : undefined}
                >
                  v{rel.version}
                </button>
              ))}
              {hasMoreArchives && (
                <button
                  onClick={handleLoadOlder}
                  disabled={isLoadingOlder}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-semibold border border-dashed border-gray-300 dark:border-white/20 text-gray-600 dark:text-gray-300 hover:border-orange-400 hover:text-orange-600 dark:hover:border-orange-400 dark:hover:text-orange-400 transition-colors cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-wait"
                  title={`Load ${nextArchive.count} older releases (${nextArchive.label})`}
                >
                  {isLoadingOlder ? (
                    <>
                      <Loader2 className="w-3 h-3 animate-spin" />
                      <span>Loading...</span>
                    </>
                  ) : (
                    <span>Load older ({nextArchive.count})</span>
                  )}
                </button>
              )}
            </div>

            {/* Right Scroll Chevron */}
            <button
              onClick={() => handleScroll('right')}
              disabled={!canScrollRight}
              className={`p-1 rounded-lg transition-all shrink-0 ${
                canScrollRight
                  ? 'text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white bg-gray-100 hover:bg-gray-200 dark:bg-white/5 dark:hover:bg-white/10 cursor-pointer active:scale-95'
                  : 'text-gray-300 dark:text-gray-600 opacity-40 cursor-not-allowed'
              }`}
              title="Scroll releases right"
              aria-label="Scroll right"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {loadError && (
            <p className="text-[11px] font-medium text-red-500 dark:text-red-400 mt-1.5">
              {loadError}
            </p>
          )}
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
          
          {/* Release Highlights */}
          {currentRelease.highlights && currentRelease.highlights.length > 0 && (
            <div className="bg-orange-50 dark:bg-orange-500/5 border border-orange-200/60 dark:border-orange-500/20 rounded-xl p-4">
              <h3 className="text-xs font-bold text-orange-700 dark:text-orange-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Key Highlights
              </h3>
              <ul className="space-y-1.5">
                {currentRelease.highlights.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs font-medium text-gray-700 dark:text-gray-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-orange-500 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Detailed Changes */}
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              Detailed Release Notes
            </h3>
            <div className="space-y-2.5">
              {currentRelease.changes.map((change, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-3 p-3 rounded-xl bg-gray-50/80 dark:bg-white/[0.03] border border-gray-100 dark:border-white/5 hover:border-gray-200 dark:hover:border-white/10 transition-colors"
                >
                  <div className="shrink-0 mt-0.5">
                    {getChangeTypeBadge(change.type)}
                  </div>
                  <p className="text-xs font-medium text-gray-800 dark:text-gray-200 leading-relaxed">
                    {change.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 px-6 border-t border-gray-100 dark:border-[#2E2E2E] bg-gray-50/50 dark:bg-black/20 flex items-center justify-between">
          <div className="text-xs text-gray-400 font-medium">
            Semantic Versioning (v{CURRENT_VERSION} · Build {CURRENT_BUILD})
          </div>

          <button
            onClick={handleDismiss}
            className="flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold bg-orange-500 hover:bg-orange-600 text-white rounded-xl shadow-md transition-all cursor-pointer active:scale-95"
          >
            <span>Got it, thanks!</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </>
  );
}
