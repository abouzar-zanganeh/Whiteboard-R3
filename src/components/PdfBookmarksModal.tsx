import React, { useState, useEffect, useMemo } from 'react';
import {
  Bookmark,
  X,
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  BookOpen,
  FileText,
  Hash,
} from 'lucide-react';
import { PdfOutlineItem } from '../utils/pdfOutline';

interface PdfBookmarksModalProps {
  isOpen: boolean;
  onClose: () => void;
  outline: PdfOutlineItem[];
  currentPage: number;
  totalPages: number;
  onJumpToPage: (page: number) => void;
}

interface OutlineNodeProps {
  key?: React.Key;
  item: PdfOutlineItem;
  level: number;
  currentPage: number;
  collapsedMap: Record<string, boolean>;
  onToggleCollapse: (id: string) => void;
  onSelect: (pageNumber: number) => void;
}

function OutlineNode({
  item,
  level,
  currentPage,
  collapsedMap,
  onToggleCollapse,
  onSelect,
}: OutlineNodeProps) {
  const hasChildren = item.items && item.items.length > 0;
  const isCollapsed = collapsedMap[item.id] ?? false;
  const isCurrent = item.pageNumber !== undefined && item.pageNumber === currentPage;

  return (
    <div className="flex flex-col select-none">
      <div
        className={`group flex items-center justify-between py-1.5 px-2 rounded-xl text-sm transition-all duration-150 cursor-pointer ${
          isCurrent
            ? 'bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 font-semibold'
            : 'text-gray-700 dark:text-gray-200 hover:bg-black/5 dark:hover:bg-white/5'
        }`}
        style={{ paddingLeft: `${Math.max(8, level * 18 + 8)}px` }}
        onClick={() => {
          if (item.pageNumber !== undefined) {
            onSelect(item.pageNumber);
          } else if (hasChildren) {
            onToggleCollapse(item.id);
          }
        }}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(item.id);
              }}
              className="p-1 -m-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 transition-transform rounded"
              aria-label={isCollapsed ? 'Expand section' : 'Collapse section'}
            >
              {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
            </button>
          ) : (
            <span className="w-3.5 h-3.5 flex items-center justify-center opacity-40">
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
            </span>
          )}

          <span
            className={`truncate text-left ${item.bold ? 'font-bold' : ''} ${
              item.italic ? 'italic' : ''
            }`}
            title={item.title}
          >
            {item.title}
          </span>
        </div>

        {item.pageNumber !== undefined ? (
          <span
            className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-mono transition-colors ${
              isCurrent
                ? 'bg-blue-500 text-white font-bold'
                : 'bg-black/5 dark:bg-white/10 text-gray-500 dark:text-gray-400 group-hover:bg-black/10 dark:group-hover:bg-white/15'
            }`}
          >
            p. {item.pageNumber}
          </span>
        ) : (
          <span className="shrink-0 text-xs text-gray-400 dark:text-gray-500 font-mono">—</span>
        )}
      </div>

      {hasChildren && !isCollapsed && (
        <div className="flex flex-col">
          {item.items.map((child) => (
            <OutlineNode
              key={child.id}
              item={child}
              level={level + 1}
              currentPage={currentPage}
              collapsedMap={collapsedMap}
              onToggleCollapse={onToggleCollapse}
              onSelect={onSelect}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function PdfBookmarksModal({
  isOpen,
  onClose,
  outline,
  currentPage,
  totalPages,
  onJumpToPage,
}: PdfBookmarksModalProps) {
  // Helper to build initial collapsed map where all parent nodes are collapsed by default
  const getInitialCollapsedState = (nodes: PdfOutlineItem[]): Record<string, boolean> => {
    const collapsed: Record<string, boolean> = {};
    const collapseNodes = (items: PdfOutlineItem[]) => {
      for (const item of items) {
        if (item.items && item.items.length > 0) {
          collapsed[item.id] = true;
          collapseNodes(item.items);
        }
      }
    };
    collapseNodes(nodes);
    return collapsed;
  };

  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>(() =>
    getInitialCollapsedState(outline)
  );

  // Reset to collapsed by default whenever modal is opened or outline changes
  useEffect(() => {
    if (isOpen) {
      setCollapsedMap(getInitialCollapsedState(outline));
    }
  }, [isOpen, outline]);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Count total bookmarks
  const totalBookmarkCount = useMemo(() => {
    let count = 0;
    const countNodes = (nodes: PdfOutlineItem[]) => {
      for (const node of nodes) {
        count++;
        if (node.items && node.items.length > 0) {
          countNodes(node.items);
        }
      }
    };
    countNodes(outline);
    return count;
  }, [outline]);

  const hasNestedNodes = useMemo(() => {
    const checkNested = (nodes: PdfOutlineItem[]): boolean => {
      for (const node of nodes) {
        if (node.items && node.items.length > 0) return true;
      }
      return false;
    };
    return checkNested(outline);
  }, [outline]);

  const handleToggleCollapse = (id: string) => {
    setCollapsedMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleExpandAll = () => {
    setCollapsedMap({});
  };

  const handleCollapseAll = () => {
    const newCollapsed: Record<string, boolean> = {};
    const collapseNodes = (nodes: PdfOutlineItem[]) => {
      for (const node of nodes) {
        if (node.items && node.items.length > 0) {
          newCollapsed[node.id] = true;
          collapseNodes(node.items);
        }
      }
    };
    collapseNodes(outline);
    setCollapsedMap(newCollapsed);
  };

  const handleSelectBookmark = (pageNumber: number) => {
    onJumpToPage(pageNumber);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      id="pdf-bookmarks-modal-overlay"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        id="pdf-bookmarks-modal-container"
        className="relative w-full max-w-lg bg-white dark:bg-[#1E1E20] border border-black/10 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[82vh] transition-all transform scale-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-black/5 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 flex items-center justify-center">
              <Bookmark size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-gray-900 dark:text-gray-100 tracking-tight">
                  Document Bookmarks
                </h2>
                {totalBookmarkCount > 0 && (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-black/5 dark:bg-white/10 text-gray-600 dark:text-gray-400 font-medium">
                    {totalBookmarkCount}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                Table of contents and section outline
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {hasNestedNodes && outline.length > 0 && (
              <div className="flex items-center gap-1 mr-1">
                <button
                  type="button"
                  onClick={handleExpandAll}
                  className="text-xs px-2 py-1 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  title="Expand All Sections"
                >
                  Expand
                </button>
                <button
                  type="button"
                  onClick={handleCollapseAll}
                  className="text-xs px-2 py-1 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                  title="Collapse All Sections"
                >
                  Collapse
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
              aria-label="Close modal"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-4 overflow-y-auto flex-1 overscroll-contain">
          {outline.length > 0 ? (
            <div className="flex flex-col gap-0.5">
              {outline.map((item) => (
                <OutlineNode
                  key={item.id}
                  item={item}
                  level={0}
                  currentPage={currentPage}
                  collapsedMap={collapsedMap}
                  onToggleCollapse={handleToggleCollapse}
                  onSelect={handleSelectBookmark}
                />
              ))}
            </div>
          ) : (
            /* Option A: Empty State */
            <div className="flex flex-col items-center justify-center py-10 px-6 text-center">
              <div className="w-14 h-14 rounded-2xl bg-black/5 dark:bg-white/5 flex items-center justify-center text-gray-400 dark:text-gray-500 mb-3">
                <BookOpen size={28} strokeWidth={1.5} />
              </div>
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                No Bookmarks Available
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 max-w-xs mt-1.5 leading-relaxed">
                This PDF document does not contain an embedded table of contents or layout bookmarks.
              </p>
              <div className="mt-5 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 bg-black/5 dark:bg-white/5 px-3 py-1.5 rounded-xl">
                <FileText size={14} className="text-gray-400" />
                <span>
                  Document pages: <strong className="font-semibold text-gray-700 dark:text-gray-300">{totalPages}</strong> total
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-5 py-3 border-t border-black/5 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] text-xs text-gray-500 dark:text-gray-400 shrink-0">
          <div className="flex items-center gap-1.5">
            <Hash size={13} className="opacity-60" />
            <span>
              Current position:{' '}
              <span className="font-semibold text-gray-700 dark:text-gray-200">
                Page {currentPage} of {totalPages}
              </span>
            </span>
          </div>
          <span className="hidden sm:inline opacity-60">Click any section to jump</span>
        </div>
      </div>
    </div>
  );
}
