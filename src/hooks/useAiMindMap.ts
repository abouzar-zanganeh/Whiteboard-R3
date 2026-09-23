import { useState, RefObject, MutableRefObject, useCallback } from 'react';
import { Stroke, TextStroke, UndoRedoCommand } from '../types';
import { createChildNode, layoutMindMapTree, isMindMapNodeHidden } from '../utils/mindmap';
import { AppSettings } from '../utils/settings';

export interface UseAiMindMapOptions {
  strokesRef: MutableRefObject<Stroke[]>;
  undoStackRef: MutableRefObject<UndoRedoCommand[]>;
  redoStackRef: MutableRefObject<UndoRedoCommand[]>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  activeColorRef: MutableRefObject<string>;
  strokeSize: number;
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => void;
  redraw: () => void;
  persistStrokes: () => void;
  triggerToast: (msg: string) => void;
  animateMindMapBlossom?: (
    parentNodeId: string,
    newChildIds: string[],
    startPositions: Map<string, { x: number; y: number }>
  ) => void;
}

/**
 * Direct client-side Gemini API call directly from browser to Google AI Studio.
 */
async function generateSubtopicsDirect(
  apiKey: string,
  nodeText: string,
  parentText?: string,
  count = 4
): Promise<string[]> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    throw new Error('Google Gemini API Key is missing.');
  }

  const prompt = `You are an expert brainstorming assistant for mind maps.
Topic/Idea: "${nodeText}"${parentText ? `\nParent Context: "${parentText}"` : ''}

Generate ${count} short, clear, and distinct sub-topics or sub-ideas directly related to this topic.
Keep each sub-topic brief (1 to 5 words max).
Support Persian/Farsi if the input is in Persian/Farsi, or English if in English (match the language of "${nodeText}").
Return ONLY a valid JSON array of strings, for example: ["Subtopic 1", "Subtopic 2", "Subtopic 3", "Subtopic 4"].`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    const apiError = errorData?.error?.message || `HTTP ${response.status} ${response.statusText}`;
    throw new Error(`Google Gemini API error: ${apiError}`);
  }

  const data = await response.json();
  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  if (!rawText) {
    throw new Error('Gemini API returned an empty response.');
  }

  const cleanedText = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
  let subtopics: string[] = [];

  try {
    const parsed = JSON.parse(cleanedText);
    if (Array.isArray(parsed)) {
      subtopics = parsed.map((item: any) => {
        if (typeof item === 'string') return item.trim();
        if (typeof item === 'object' && item !== null) {
          return (item.title || item.topic || item.name || item.text || JSON.stringify(item)).trim();
        }
        return String(item).trim();
      }).filter(Boolean);
    }
  } catch {
    subtopics = cleanedText
      .split('\n')
      .map(line => line.replace(/^[-*•\d.]+\s*/, '').trim())
      .filter(line => line.length > 0 && !line.startsWith('[') && !line.startsWith(']'));
  }

  if (subtopics.length === 0) {
    subtopics = [`${nodeText} - Sub 1`, `${nodeText} - Sub 2`];
  }

  return subtopics;
}

/**
 * Custom hook for AI-powered Mind Map subtopic expansion via direct Gemini API.
 */
export function useAiMindMap({
  strokesRef,
  undoStackRef,
  redoStackRef,
  canvasRef,
  activeColorRef,
  strokeSize,
  settings,
  updateSettings,
  redraw,
  persistStrokes,
  triggerToast,
  animateMindMapBlossom,
}: UseAiMindMapOptions) {
  const [isAiExpanding, setIsAiExpanding] = useState(false);
  const [apiKeyPromptOpen, setApiKeyPromptOpen] = useState(false);
  const [pendingNodeId, setPendingNodeId] = useState<string | null>(null);

  /**
   * Internal helper to execute expansion using a valid Gemini API key.
   */
  const executeDirectExpansion = useCallback(async (nodeId: string, apiKey: string) => {
    const node = strokesRef.current.find(
      s => s.type === 'text' && (s as TextStroke).id === nodeId
    ) as TextStroke | undefined;
    if (!node) return;

    setIsAiExpanding(true);
    triggerToast('✨ AI is generating subtopics...');

    try {
      let parentText = '';
      if (node.parentId) {
        const pNode = strokesRef.current.find(
          s => s.type === 'text' && (s as TextStroke).id === node.parentId
        ) as TextStroke | undefined;
        if (pNode) parentText = pNode.text;
      }

      const subtopics = await generateSubtopicsDirect(apiKey, node.text, parentText, 4);

      if (subtopics.length === 0) {
        triggerToast('AI did not return any subtopics.');
        return;
      }

      // 1. Capture pre-expansion start positions of all currently visible nodes in this mind map
      const startPositions = new Map<string, { x: number; y: number }>();
      strokesRef.current.forEach(s => {
        if (
          s.type === 'text' &&
          (s as TextStroke).isMindMap &&
          (s as TextStroke).id &&
          (s as TextStroke).mindMapId === node.mindMapId &&
          !isMindMapNodeHidden(s, strokesRef.current)
        ) {
          startPositions.set((s as TextStroke).id!, { x: s.x, y: s.y });
        }
      });

      const snap = JSON.parse(JSON.stringify(strokesRef.current));
      undoStackRef.current.push({ type: 'clear', strokes: snap });
      redoStackRef.current.length = 0;

      const ctx = canvasRef.current?.getContext('2d');

      const newChildIds: string[] = [];
      subtopics.forEach(topic => {
        const res = createChildNode(node, strokesRef.current, ctx, topic, activeColorRef.current, strokeSize);
        if (res.child.id) {
          newChildIds.push(res.child.id);
        }
      });

      node.isCollapsed = false;

      if (node.mindMapId) {
        layoutMindMapTree(node.mindMapId, strokesRef.current, ctx);
      }

      if (animateMindMapBlossom && newChildIds.length > 0) {
        animateMindMapBlossom(node.id!, newChildIds, startPositions);
      } else {
        redraw();
        persistStrokes();
      }

      triggerToast(`✨ AI generated ${subtopics.length} subtopics!`);
    } catch (err: any) {
      console.error(err);
      triggerToast(`AI Error: ${err.message || 'Failed to expand node'}`);
    } finally {
      setIsAiExpanding(false);
    }
  }, [strokesRef, undoStackRef, redoStackRef, canvasRef, activeColorRef, strokeSize, redraw, persistStrokes, triggerToast, animateMindMapBlossom]);

  /**
   * Expands a mind map node with subtopics generated directly by Gemini AI.
   * Prompts the user for their API key if not yet configured.
   */
  const handleAiExpandMindMap = useCallback((nodeId: string) => {
    const node = strokesRef.current.find(
      s => s.type === 'text' && (s as TextStroke).id === nodeId
    ) as TextStroke | undefined;
    if (!node || isAiExpanding) return;

    const userKey = settings.geminiApiKey?.trim();
    if (!userKey) {
      setPendingNodeId(nodeId);
      setApiKeyPromptOpen(true);
      return;
    }

    executeDirectExpansion(nodeId, userKey);
  }, [strokesRef, isAiExpanding, settings.geminiApiKey, executeDirectExpansion]);

  const closeApiKeyPrompt = useCallback(() => {
    setApiKeyPromptOpen(false);
    setPendingNodeId(null);
  }, []);

  const submitApiKeyPrompt = useCallback(async (key: string) => {
    const cleanKey = key.trim();
    if (!cleanKey) return;
    updateSettings({ geminiApiKey: cleanKey });
    setApiKeyPromptOpen(false);
    const targetNodeId = pendingNodeId;
    setPendingNodeId(null);
    if (targetNodeId) {
      await executeDirectExpansion(targetNodeId, cleanKey);
    }
  }, [updateSettings, pendingNodeId, executeDirectExpansion]);

  const pendingNode = pendingNodeId
    ? (strokesRef.current.find(s => s.type === 'text' && (s as TextStroke).id === pendingNodeId) as TextStroke | undefined)
    : undefined;

  return {
    isAiExpanding,
    handleAiExpandMindMap,
    apiKeyPromptOpen,
    closeApiKeyPrompt,
    submitApiKeyPrompt,
    pendingNodeTitle: pendingNode?.text,
  };
}

