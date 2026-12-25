import 'dotenv/config';
import express from 'express';
import path from 'path';
import os from 'os';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

function getNetworkIPs(): string[] {
  const interfaces = os.networkInterfaces();
  const ips: string[] = [];
  for (const name of Object.keys(interfaces)) {
    const netList = interfaces[name];
    if (netList) {
      for (const net of netList) {
        if (net.family === 'IPv4' && !net.internal) {
          ips.push(net.address);
        }
      }
    }
  }
  return ips;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Route: Mind Map AI Brainstorm / Auto-Expand Node
  app.post('/api/gemini/expand-mindmap', async (req, res) => {
    try {
      const userApiKey = (req.headers['x-gemini-api-key'] as string | undefined)?.trim();
      const apiKey = userApiKey || process.env.GEMINI_API_KEY;
      if (!apiKey) {
        return res.status(400).json({ error: 'Gemini API Key missing. Please insert your API key in Settings or configure GEMINI_API_KEY.' });
      }

      const { nodeText, parentText, count = 4 } = req.body;
      if (!nodeText || typeof nodeText !== 'string') {
        return res.status(400).json({ error: 'nodeText is required.' });
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = `You are an expert brainstorming assistant for mind maps.
Topic/Idea: "${nodeText}"${parentText ? `\nParent Context: "${parentText}"` : ''}

Generate ${count} short, clear, and distinct sub-topics or sub-ideas directly related to this topic.
Keep each sub-topic brief (1 to 5 words max).
Support Persian/Farsi if the input is in Persian/Farsi, or English if in English (match the language of "${nodeText}").`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
            },
            description: 'List of short subtopics or child ideas for the mind map node.',
          },
        },
      });

      let subtopics: string[] = [];
      const text = response.text?.trim() || '';
      if (text) {
        try {
          subtopics = JSON.parse(text);
        } catch {
          subtopics = [text];
        }
      }

      if (!Array.isArray(subtopics) || subtopics.length === 0) {
        subtopics = [`${nodeText} - Sub 1`, `${nodeText} - Sub 2`];
      }

      return res.json({ subtopics });
    } catch (err: any) {
      console.error('Error expanding mindmap with Gemini:', err);
      return res.status(500).json({
        error: err.message || 'Failed to expand mindmap node using Gemini AI.',
      });
    }
  });

  // Static route for PDF.js WASM decoders (OpenJPEG, JBIG2, QCMS), CMaps, and standard fonts
  const pdfjsAssetsPath = path.join(process.cwd(), 'public/pdfjs');
  app.use('/pdfjs', express.static(pdfjsAssetsPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.wasm')) {
        res.setHeader('Content-Type', 'application/wasm');
      }
    },
  }));

  // Always revalidate service worker script so browser update checks never read stale HTTP cache
  app.use((req, res, next) => {
    if (req.path === '/sw.js') {
      res.setHeader('Cache-Control', 'no-cache');
    }
    next();
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('sw.js') || filePath.endsWith('index.html')) {
          res.setHeader('Cache-Control', 'no-cache');
        }
      },
    }));
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on all network interfaces (0.0.0.0:${PORT}):`);
    console.log(`  - Local:   http://localhost:${PORT}`);
    
    const networkIps = getNetworkIPs();
    if (networkIps.length > 0) {
      networkIps.forEach((ip) => {
        console.log(`  - Network: http://${ip}:${PORT}`);
      });
    } else {
      console.log(`  - Network: http://127.0.0.1:${PORT}`);
    }
  });
}

startServer();
