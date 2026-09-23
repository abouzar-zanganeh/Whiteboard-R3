import React, { useState, useRef, useEffect, useCallback, type RefObject, type MutableRefObject } from 'react';
import { Tab } from '../App';

interface TabPosition {
  id: string;
  left: number;
  width: number;
  center: number;
}

interface UseTabReorderOptions {
  tabs: Tab[];
  activeTabId: string | null;
  tabsContainerRef: React.RefObject<HTMLDivElement | null>;
  tabRefs: React.MutableRefObject<{ [key: string]: HTMLDivElement | null }>;
  onReorder: (reorderedTabs: Tab[]) => void;
  onSelectTab: (id: string) => void;
}

export interface DragState {
  isDragging: boolean;
  isSettling: boolean;
  tabId: string;
  originIndex: number;
  targetIndex: number;
  currentOffset: number;
  settleOffset: number;
}

export function useTabReorder({
  tabs,
  activeTabId,
  tabsContainerRef,
  tabRefs,
  onReorder,
  onSelectTab,
}: UseTabReorderOptions) {
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [tabTransforms, setTabTransforms] = useState<{ [tabId: string]: number }>({});

  const pointerStartRef = useRef<{ x: number; y: number; scrollLeft: number } | null>(null);
  const activeTabIdRef = useRef<string | null>(null);
  const originIndexRef = useRef<number>(-1);
  const tabPositionsRef = useRef<TabPosition[]>([]);
  const isDraggingRef = useRef(false);
  const isSettlingRef = useRef(false);
  const currentTargetIndexRef = useRef<number>(-1);
  const dragOffsetRef = useRef<number>(0);
  const autoScrollRafRef = useRef<number | null>(null);
  const currentPointerRef = useRef<{ clientX: number; clientY: number }>({ clientX: 0, clientY: 0 });
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Update tabs ref for callbacks
  const tabsRef = useRef(tabs);
  useEffect(() => {
    tabsRef.current = tabs;
  }, [tabs]);

  const activeIdRef = useRef(activeTabId);
  useEffect(() => {
    activeIdRef.current = activeTabId;
  }, [activeTabId]);

  // Clean up auto scroll and settle timer on unmount
  useEffect(() => {
    return () => {
      if (autoScrollRafRef.current) {
        cancelAnimationFrame(autoScrollRafRef.current);
      }
      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  // Measure tab positions
  const measureTabs = useCallback(() => {
    const container = tabsContainerRef.current;
    if (!container) return [];

    const containerRect = container.getBoundingClientRect();
    const scrollLeft = container.scrollLeft;

    const positions: TabPosition[] = tabsRef.current.map((tab) => {
      const el = tabRefs.current[tab.id];
      if (!el) {
        return { id: tab.id, left: 0, width: 120, center: 60 };
      }
      const rect = el.getBoundingClientRect();
      const left = rect.left - containerRect.left + scrollLeft;
      const width = rect.width;
      return {
        id: tab.id,
        left,
        width,
        center: left + width / 2,
      };
    });

    tabPositionsRef.current = positions;
    return positions;
  }, [tabsContainerRef, tabRefs]);

  // Auto-scroll loop when dragging near edges
  const checkAutoScroll = useCallback(() => {
    if (!isDraggingRef.current || isSettlingRef.current || !tabsContainerRef.current) {
      return;
    }

    const container = tabsContainerRef.current;
    const containerRect = container.getBoundingClientRect();
    const { clientX } = currentPointerRef.current;

    const edgeZone = 40;
    let scrollSpeed = 0;

    if (clientX < containerRect.left + edgeZone) {
      const distance = containerRect.left + edgeZone - clientX;
      scrollSpeed = -Math.min(16, Math.max(2, (distance / edgeZone) * 12));
    } else if (clientX > containerRect.right - edgeZone) {
      const distance = clientX - (containerRect.right - edgeZone);
      scrollSpeed = Math.min(16, Math.max(2, (distance / edgeZone) * 12));
    }

    if (scrollSpeed !== 0) {
      const prevScrollLeft = container.scrollLeft;
      container.scrollLeft += scrollSpeed;
      const scrolledDelta = container.scrollLeft - prevScrollLeft;

      if (scrolledDelta !== 0 && pointerStartRef.current) {
        // Adjust drag offset and transforms based on scroll
        updateDragPosition(clientX);
      }
    }

    autoScrollRafRef.current = requestAnimationFrame(checkAutoScroll);
  }, [tabsContainerRef]);

  // Update drag position and calculate sibling tab shifts
  const updateDragPosition = useCallback((clientX: number) => {
    if (!pointerStartRef.current || !tabsContainerRef.current) return;

    const container = tabsContainerRef.current;
    const positions = tabPositionsRef.current;
    const originIdx = originIndexRef.current;
    const draggedTab = positions[originIdx];

    if (!draggedTab || originIdx < 0) return;

    const deltaX = clientX - pointerStartRef.current.x;
    const scrollDelta = container.scrollLeft - pointerStartRef.current.scrollLeft;
    const totalOffset = deltaX + scrollDelta;
    dragOffsetRef.current = totalOffset;

    const currentCenter = draggedTab.center + totalOffset;

    // Determine target slot
    let targetIdx = originIdx;
    const gap = 6; // gap-1.5 is 6px

    if (totalOffset > 0) {
      // Dragging right
      for (let i = originIdx + 1; i < positions.length; i++) {
        // Check if dragged center passed the other tab's center
        if (currentCenter > positions[i].center) {
          targetIdx = i;
        }
      }
    } else if (totalOffset < 0) {
      // Dragging left
      for (let i = originIdx - 1; i >= 0; i--) {
        if (currentCenter < positions[i].center) {
          targetIdx = i;
        }
      }
    }

    currentTargetIndexRef.current = targetIdx;

    // Calculate transforms for all sibling tabs
    const transforms: { [tabId: string]: number } = {};

    positions.forEach((pos, idx) => {
      if (idx === originIdx) {
        transforms[pos.id] = totalOffset;
      } else if (originIdx < targetIdx && idx > originIdx && idx <= targetIdx) {
        // Dragging right: tabs between origin and target shift left
        transforms[pos.id] = -(draggedTab.width + gap);
      } else if (originIdx > targetIdx && idx < originIdx && idx >= targetIdx) {
        // Dragging left: tabs between target and origin shift right
        transforms[pos.id] = draggedTab.width + gap;
      } else {
        transforms[pos.id] = 0;
      }
    });

    setTabTransforms(transforms);
    setDragState((prev) =>
      prev
        ? {
            ...prev,
            currentOffset: totalOffset,
            targetIndex: targetIdx,
          }
        : null
    );
  }, [tabsContainerRef]);

  // Pointer Down on Tab
  const handleTabPointerDown = useCallback(
    (e: React.PointerEvent, tabId: string, index: number) => {
      // Only handle main pointer button (left click or touch)
      if (e.button !== 0) return;
      // Do not initiate tab drag if pointer down originated on an active input
      if ((e.target as HTMLElement).tagName === 'INPUT') return;

      const container = tabsContainerRef.current;
      if (!container) return;

      if (settleTimerRef.current) {
        clearTimeout(settleTimerRef.current);
        settleTimerRef.current = null;
      }

      measureTabs();

      pointerStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        scrollLeft: container.scrollLeft,
      };
      currentPointerRef.current = { clientX: e.clientX, clientY: e.clientY };
      activeTabIdRef.current = tabId;
      originIndexRef.current = index;
      currentTargetIndexRef.current = index;
      dragOffsetRef.current = 0;
      isDraggingRef.current = false;
      isSettlingRef.current = false;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        currentPointerRef.current = { clientX: moveEvent.clientX, clientY: moveEvent.clientY };

        if (!isDraggingRef.current) {
          if (!pointerStartRef.current) return;
          const dist = Math.hypot(
            moveEvent.clientX - pointerStartRef.current.x,
            moveEvent.clientY - pointerStartRef.current.y
          );

          if (dist > 4) {
            isDraggingRef.current = true;
            document.body.style.userSelect = 'none';
            document.body.style.cursor = 'grabbing';

            setDragState({
              isDragging: true,
              isSettling: false,
              tabId,
              originIndex: index,
              targetIndex: index,
              currentOffset: 0,
              settleOffset: 0,
            });

            // Start auto scroll checking
            if (!autoScrollRafRef.current) {
              autoScrollRafRef.current = requestAnimationFrame(checkAutoScroll);
            }
          }
        }

        if (isDraggingRef.current && !isSettlingRef.current) {
          updateDragPosition(moveEvent.clientX);
        }
      };

      const handlePointerUp = (upEvent: PointerEvent) => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);

        if (autoScrollRafRef.current) {
          cancelAnimationFrame(autoScrollRafRef.current);
          autoScrollRafRef.current = null;
        }

        document.body.style.userSelect = '';
        document.body.style.cursor = '';

        if (!isDraggingRef.current) {
          // Just a normal click/tap
          onSelectTab(tabId);
          setDragState(null);
          setTabTransforms({});
          return;
        }

        // It was a drag gesture!
        isSettlingRef.current = true;
        const originIdx = originIndexRef.current;
        const targetIdx = currentTargetIndexRef.current;
        const positions = tabPositionsRef.current;
        const draggedPos = positions[originIdx];
        const gap = 6;

        let finalSettleOffset = dragOffsetRef.current;

        if (draggedPos && originIdx !== targetIdx && targetIdx >= 0 && targetIdx < positions.length) {
          // Calculate where the dragged tab should land
          if (originIdx < targetIdx) {
            // Target is to the right
            const targetPos = positions[targetIdx];
            finalSettleOffset = targetPos.left + targetPos.width - draggedPos.width - draggedPos.left;
          } else {
            // Target is to the left
            const targetPos = positions[targetIdx];
            finalSettleOffset = targetPos.left - draggedPos.left;
          }
        } else {
          finalSettleOffset = 0;
        }

        // Apply final settle transforms to all tabs so dragged tab animates into target slot
        // and displaced sibling tabs maintain their shifted positions smoothly
        const settleTransforms: { [tabId: string]: number } = {};
        positions.forEach((pos, idx) => {
          if (idx === originIdx) {
            settleTransforms[pos.id] = finalSettleOffset;
          } else if (originIdx < targetIdx && idx > originIdx && idx <= targetIdx) {
            settleTransforms[pos.id] = -(draggedPos.width + gap);
          } else if (originIdx > targetIdx && idx < originIdx && idx >= targetIdx) {
            settleTransforms[pos.id] = draggedPos.width + gap;
          } else {
            settleTransforms[pos.id] = 0;
          }
        });

        setTabTransforms(settleTransforms);
        setDragState((prev) =>
          prev
            ? {
                ...prev,
                isDragging: false,
                isSettling: true,
                settleOffset: finalSettleOffset,
              }
            : null
        );

        // Smooth settle animation before state commit
        settleTimerRef.current = setTimeout(() => {
          if (originIdx !== targetIdx && targetIdx >= 0 && targetIdx < tabsRef.current.length) {
            const currentTabs = [...tabsRef.current];
            const [movedTab] = currentTabs.splice(originIdx, 1);
            currentTabs.splice(targetIdx, 0, movedTab);
            onReorder(currentTabs);
          }

          isDraggingRef.current = false;
          isSettlingRef.current = false;
          pointerStartRef.current = null;
          setDragState(null);
          setTabTransforms({});
          settleTimerRef.current = null;
        }, 180);
      };

      window.addEventListener('pointermove', handlePointerMove, { passive: false });
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
    },
    [tabsContainerRef, measureTabs, onSelectTab, checkAutoScroll, updateDragPosition, onReorder]
  );

  // Keyboard shortcut to move active tab
  const moveActiveTab = useCallback(
    (direction: 'left' | 'right') => {
      const activeId = activeIdRef.current;
      if (!activeId) return;

      const currentTabs = tabsRef.current;
      const idx = currentTabs.findIndex((t) => t.id === activeId);
      if (idx === -1) return;

      const targetIdx = direction === 'left' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= currentTabs.length) return;

      const newTabs = [...currentTabs];
      const [movedTab] = newTabs.splice(idx, 1);
      newTabs.splice(targetIdx, 0, movedTab);

      onReorder(newTabs);

      // Scroll into view
      setTimeout(() => {
        tabRefs.current[activeId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'nearest',
          inline: 'nearest',
        });
      }, 50);
    },
    [onReorder, tabRefs]
  );

  // Listen to keyboard shortcuts: Ctrl+Shift+ArrowLeft/Right, Ctrl+Shift+PageUp/PageDown
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey) {
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          moveActiveTab('left');
        } else if (e.key === 'ArrowRight' || e.key === 'PageDown') {
          e.preventDefault();
          moveActiveTab('right');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moveActiveTab]);

  return {
    dragState,
    tabTransforms,
    handleTabPointerDown,
    moveActiveTab,
  };
}
