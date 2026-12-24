import React from 'react';

export interface TextEditorOverlayProps {
  textBgRef?: React.RefObject<HTMLDivElement | null>;
  textInputRef: React.RefObject<HTMLTextAreaElement | null>;
  textBackdropRef: React.RefObject<HTMLDivElement | null>;
  textPos: {
    x: number;
    y: number;
    dir: 'ltr' | 'rtl';
    _screenX: number;
    _fontSize: number;
    isMindMap?: boolean;
    rotation?: number;
  } | null;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onInput: (e: React.FormEvent<HTMLTextAreaElement>) => void;
  onKeyUp: (e?: React.SyntheticEvent) => void;
  onClick: (e?: React.SyntheticEvent) => void;
  onSelect: (e?: React.SyntheticEvent) => void;
  onFocus: (e?: React.SyntheticEvent) => void;
  onBlur: (e?: React.SyntheticEvent) => void;
}

export const TextEditorOverlay: React.FC<TextEditorOverlayProps> = ({
  textBgRef,
  textInputRef,
  textBackdropRef,
  textPos,
  onKeyDown,
  onInput,
  onKeyUp,
  onClick,
  onSelect,
  onFocus,
  onBlur,
}) => {
  return (
    <>
      {/* Exact canvas-matched background fill layer for Highlighted Text */}
      <div
        ref={textBgRef}
        className="absolute z-[108] pointer-events-none hidden"
        style={{
          boxSizing: 'border-box',
        }}
      />
      {/* Persian/English Typing Box overlay backdrop */}
      <div
        ref={textBackdropRef}
        className="absolute z-[109] pointer-events-none rounded p-1 overflow-hidden whitespace-pre hidden border border-transparent"
        style={{
          boxSizing: 'border-box',
          lineHeight: 1.5,
          fontFamily: '"VazirComicSans", system-ui, -apple-system, sans-serif',
        }}
      />
      <textarea
        ref={textInputRef}
        id="canvas-text-input"
        rows={1}
        dir={textPos?.dir || 'ltr'}
        autoComplete="off"
        spellCheck="false"
        onKeyDown={onKeyDown}
        onInput={onInput}
        onKeyUp={onKeyUp}
        onClick={onClick}
        onSelect={onSelect}
        onFocus={onFocus}
        onBlur={onBlur}
        className="canvas-text-input absolute z-[110] bg-transparent border border-blue-500/40 rounded p-1 resize-none overflow-hidden whitespace-pre focus:outline-none hidden"
        style={{
          display: 'none',
          boxSizing: 'border-box',
          lineHeight: 1.5,
          color: 'transparent',
          caretColor: 'transparent',
          fontFamily: '"VazirComicSans", system-ui, -apple-system, sans-serif',
        }}
      />
    </>
  );
};

export default TextEditorOverlay;
