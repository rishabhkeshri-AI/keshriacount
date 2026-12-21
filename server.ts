import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  handleCommand,
  handleHealth,
  handleScanBill,
  handleSpeak,
  handleTranscribe,
  handleVoiceCommand,
} from './api/_aiCore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '20mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const result = handleHealth();
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/transcribe', async (req: Request, res: Response) => {
    const result = await handleTranscribe(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/voice-command', async (req: Request, res: Response) => {
    const result = await handleVoiceCommand(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/command', async (req: Request, res: Response) => {
    const result = await handleCommand(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/speak', async (req: Request, res: Response) => {
    const result = await handleSpeak(req.body);
    res.status(result.status).json(result.body);
  });

  app.post('/api/ai/scan-bill', async (req: Request, res: Response) => {
    const result = await handleScanBill(req.body);
    res.status(result.status).json(result.body);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Shree Keshri Synthetics server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
