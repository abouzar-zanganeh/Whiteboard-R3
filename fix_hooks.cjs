const fs = require('fs');
let code = fs.readFileSync('src/components/Whiteboard.tsx', 'utf8');

const hookToMove = `
  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setShowToast(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setShowToast(false), 3000);
  };

  const saveSwatches = (list: string[]) => {
    setSwatches(list);
  };

  const { targetPanXRef, targetPanYRef, panAnimRafIdRef, checkCaretAutoPan } = useCaretAutoPan({
    panXRef,
    panYRef,
    textBackdropRef,
    isPanningRef,
    redraw: () => redraw(),
  });

  const { syncTextBackdrop, updateCharColorsOnInput } = useCharColorEngine({
    textInputRef,
    textBackdropRef,
    charColorsRef,
    textCurrentColorRef,
    activeColorRef,
    resolvedDarkRef,
    strokesRef,
    textPosRef,
    activeTool,
    defaultMindMapTheme: settings.defaultMindMapTheme,
    swatches,
    checkCaretAutoPan
  });
`;

code = code.replace(hookToMove, '');

const insertAnchor = `  // Shape Draft & Previews Hook`;
code = code.replace(insertAnchor, hookToMove + '\\n' + insertAnchor);

fs.writeFileSync('src/components/Whiteboard.tsx', code, 'utf8');
