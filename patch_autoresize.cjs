const fs = require('fs');
let code = fs.readFileSync('src/hooks/useTextEditor.ts', 'utf8');

const regex = /const autoResizeTextarea = \([\s\S]*?syncTextBackdrop\(\);\n  \};/;
const newAutoResize = `const autoResizeTextarea = (
    allowShrink = false,
    customPos?: { x: number; y: number; dir: string; _screenX: number; _fontSize: number; isMindMap?: boolean }
  ) => {
    const ta = textInputRef.current;
    const activePos = customPos || textPosRef.current;
    if (!ta || !activePos) return;

    if (ta.dir !== activePos.dir) {
      ta.dir = activePos.dir;
      ta.style.textAlign = activePos.dir === 'rtl' ? 'right' : 'left';
    }

    const oldWidth = parseFloat(ta.style.width) || ta.offsetWidth;
    
    if (allowShrink) {
      ta.style.width = '0px';
    }
    ta.style.height = '0px';

    const contentWidth = ta.scrollWidth;
    
    const w = allowShrink
      ? Math.max(contentWidth + 2, 120)
      : Math.max(contentWidth + 2, oldWidth, 120);

    const sp = worldToScreen(activePos.x, activePos.y);

    if (activePos.dir === 'rtl' && !activePos.isMindMap) {
      ta.style.left = \`\${sp.x - w}px\`;
    } else {
      ta.style.left = \`\${sp.x}px\`;
    }

    ta.style.width = \`\${w}px\`;
    ta.style.height = \`\${ta.scrollHeight}px\`;
    
    syncTextBackdrop();
  };`;

if(regex.test(code)) {
    code = code.replace(regex, newAutoResize);
    fs.writeFileSync('src/hooks/useTextEditor.ts', code, 'utf8');
    console.log("Patched autoResizeTextarea!");
} else {
    console.log("Could not find autoResizeTextarea to patch.");
}
