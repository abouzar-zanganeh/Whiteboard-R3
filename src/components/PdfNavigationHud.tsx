import React, { useState, useRef, useEffect } from 'react';
import { ChevronUp, ChevronDown, Maximize, Bookmark } from 'lucide-react';

interface PdfNavigationHudProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onZoomFit: () => void;
  onZoomWidth: () => void;
  onOpenBookmarks?: () => void;
}

export function PdfNavigationHud({
  currentPage,
  totalPages,
  onPageChange,
  onZoomFit,
  onZoomWidth,
  onOpenBookmarks,
}: PdfNavigationHudProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [inputValue, setInputValue] = useState(String(currentPage));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) {
      setInputValue(String(currentPage));
    }
  }, [currentPage, isEditing]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleCommit = () => {
    if (!isEditing) return;
    const parsed = parseInt(inputValue.trim(), 10);
    if (!isNaN(parsed) && parsed > 0) {
      const targetPage = Math.max(1, Math.min(totalPages, parsed));
      if (targetPage !== currentPage) {
        onPageChange(targetPage);
      }
      setInputValue(String(targetPage));
    } else {
      setInputValue(String(currentPage));
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setInputValue(String(currentPage));
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      handleCommit();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      handleCancel();
    }
  };

  return (
    <div className="pointer-events-auto flex items-center gap-2 bg-white/95 dark:bg-[#252528]/95 shadow-lg border border-black/5 dark:border-white/5 rounded-2xl px-3 py-2 backdrop-blur-md">
      <button
        type="button"
        onClick={onOpenBookmarks}
        title="Document Outline & Bookmarks"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors flex items-center justify-center cursor-pointer"
        aria-label="Open Document Bookmarks"
      >
        <Bookmark size={16} />
      </button>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-0.5" />
      
      <button 
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage <= 1}
        title="Previous Page"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
      >
        <ChevronUp size={18} />
      </button>

      {isEditing ? (
        <div className="min-w-[70px] flex items-center justify-center">
          <input
            ref={inputRef}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            value={inputValue}
            onChange={(e) => {
              const val = e.target.value;
              if (/^\d*$/.test(val)) {
                setInputValue(val);
              }
            }}
            onBlur={handleCommit}
            onKeyDown={handleKeyDown}
            className="w-12 h-6 text-sm font-semibold text-center text-gray-900 dark:text-gray-100 bg-black/5 dark:bg-white/10 border border-blue-500 dark:border-blue-400 rounded focus:outline-none focus:ring-1 focus:ring-blue-500 shadow-inner"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setInputValue(String(currentPage));
            setIsEditing(true);
          }}
          title="Click to jump to page"
          className="text-sm font-medium text-gray-700 dark:text-gray-300 select-none min-w-[70px] text-center px-1.5 py-0.5 rounded hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
        >
          {currentPage} / {totalPages}
        </button>
      )}

      <button 
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage >= totalPages}
        title="Next Page"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
      >
        <ChevronDown size={18} />
      </button>

      <div className="w-px h-5 bg-gray-200 dark:bg-gray-700 mx-1" />

      <button 
        onClick={onZoomWidth}
        title="Fit Width (Ctrl+Shift+Space)"
        className="px-2 py-1.5 text-xs font-semibold rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
      >
        Fit Width
      </button>
      <button 
        onClick={onZoomFit}
        title="Fit Page"
        className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-gray-600 dark:text-gray-300 transition-colors cursor-pointer"
      >
        <Maximize size={16} />
      </button>
    </div>
  );
}
