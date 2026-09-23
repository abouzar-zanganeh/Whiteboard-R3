const fs = require('fs');
const content = fs.readFileSync('src/components/Whiteboard.tsx', 'utf8');

// The lines we want to replace start at:
// "  // ── Position / Adjust typing textarea overlay ──"
// And end at the end of "autoResizeTextarea" which is just before "  // ── Cursor / pointer feedback ──"
const startTag1 = "  // ── Position / Adjust typing textarea overlay ──";
const endTag1 = "  // ── Cursor / pointer feedback ──";

let newContent = content;

const startIndex1 = newContent.indexOf(startTag1);
const endIndex1 = newContent.indexOf(endTag1);

if (startIndex1 !== -1 && endIndex1 !== -1) {
  const replacement = `  // ── Text Editor Hook ──
  const {
    openTextEdit,
    commitText,
    handleDoubleClick,
    handleCanvasClick,
    handleTextOverlayKeyDown,
    handleTextOverlayInput,
    repositionTextarea,
    autoResizeTextarea
  } = useTextEditor({
    canvasRef,
    scaleRef,
    panXRef,
    panYRef,
    strokesRef,
    undoStackRef,
    redoStackRef,
    activeTool,
    setActiveTool,
    activeColor,
    setActiveColor,
    activeColorRef,
    strokeSize,
    swatches,
    settings,
    charColorsRef,
    textCurrentColorRef,
    syncTextBackdrop,
    updateCharColorsOnInput,
    persistStrokes,
    redraw: () => redraw(),
    updateSelection,
    pushUndo,
    getScreenPos,
    screenToWorld,
    worldToScreen,
    doUndo,
    doRedo,
    textInputRef,
    textBackdropRef,
    textPosRef,
    updateTextPos,
    previousTextRef,
    editingStrokeSnapshotRef,
  });

`;
  newContent = newContent.substring(0, startIndex1) + replacement + newContent.substring(endIndex1);
} else {
  console.log("Could not find chunk 1");
}

const startTag2 = "  // ── Open Text Edit Mode for a given text stroke index ──";
const endTag2 = "  // ── Mouse wheel zoom and trackpad scrolling";

const startIndex2 = newContent.indexOf(startTag2);
const endIndex2 = newContent.indexOf(endTag2);

if (startIndex2 !== -1 && endIndex2 !== -1) {
  newContent = newContent.substring(0, startIndex2) + newContent.substring(endIndex2);
} else {
  console.log("Could not find chunk 2");
}

fs.writeFileSync('src/components/Whiteboard.tsx', newContent);
console.log("Refactored successfully.");
