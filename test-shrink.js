const code = `
    const oldWidth = parseFloat(ta.style.width) || ta.offsetWidth;
    
    // Save scroll position to prevent browser scroll-jump when resizing
    const sx = window.scrollX;
    const sy = window.scrollY;
    
    if (allowShrink) {
      ta.style.width = '0px';
      ta.style.height = '0px';
    }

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
    
    if (allowShrink) {
      ta.style.height = \`\${ta.scrollHeight}px\`;
    }
    
    // Restore scroll immediately
    window.scrollTo(sx, sy);
`;
console.log("Good");
