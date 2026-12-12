import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY' || apiKey.trim().length < 10) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: getGeminiClient() !== null,
    });
  });

  // Optional Gemini Assist for ambiguous product matches (scores 50-89)
  app.post('/api/match-assist', async (req, res) => {
    const { ownerTitle, competitorTitle, ownerCategory, competitorCategory } = req.body ?? {};
    if (typeof ownerTitle !== 'string' || typeof competitorTitle !== 'string') {
      res.status(400).json({ error: 'ownerTitle and competitorTitle are required strings.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'Gemini Assist is not configured. Use deterministic match rules or manual confirmation.',
      });
      return;
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Compare these two Indian retail product titles for pricing comparison:
Owner Product: "${ownerTitle}" (Category: ${ownerCategory || 'Unknown'})
Competitor Listing: "${competitorTitle}" (Category: ${competitorCategory || 'Unknown'})

Decide if they are the same product type (even across Hindi/English synonyms like Almond Butter vs Badam Makhan, or Turmeric vs Haldi) and whether there is a variant conflict (e.g. raw vs roasted, whole vs powder, salted vs unsalted, different flavours). Keep reason under 20 words.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              same_product_type: { type: Type.BOOLEAN },
              variant_conflict: { type: Type.BOOLEAN },
              reason: { type: Type.STRING },
            },
            required: ['same_product_type', 'variant_conflict', 'reason'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText);
      res.json({
        available: true,
        result: {
          same_product_type: Boolean(parsed.same_product_type),
          variant_conflict: Boolean(parsed.variant_conflict),
          reason: String(parsed.reason || 'Evaluated by Gemini Assist.'),
        },
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini request failed';
      res.status(502).json({
        available: false,
        error: `Gemini Assist unavailable (${message}). Deterministic match rules remain active.`,
      });
    }
  });

  // Ask Price Pulse Assistant (strictly grounded on engine outputs, never invents numbers)
  app.post('/api/assistant', async (req, res) => {
    const { question, language, contextSnapshot } = req.body ?? {};
    if (typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        available: false,
        error: 'Gemini API unavailable — using deterministic Price Pulse engine.',
      });
      return;
    }

    const targetLang = language === 'hi' ? 'Hindi (Devanagari script with en-IN ₹ numbers)' : 'plain English (with en-IN ₹ numbers)';
    const safeSnapshot = JSON.stringify(contextSnapshot ?? {}).slice(0, 24000);

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `User question: ${question.trim()}\n\nGrounded Engine Data JSON:\n${safeSnapshot}`,
        config: {
          systemInstruction: `You are Ask Price Pulse, a friendly pricing advisor for a small shop owner.
STRICT RULES:
1. Answer ONLY in ${targetLang}.
2. Use simple, everyday business language. NEVER use technical jargon like "price elasticity coefficient", "market normalization", "statistical deviation", or "competitive positioning index".
3. Use ONLY numbers, product names, margins, statuses, and sources present in the Grounded Engine Data JSON. NEVER invent prices, percentages, sources, or seasonal demand forecasts.
4. Always label projected profit/revenue figures as "Simulated" (or "सिम्युलेटेड" in Hindi) and note that actual sales effects are uncertain. Never call projected profit "achieved".
5. Never advise coordinating prices with competitors or blindly matching the lowest competitor price.
6. Keep the response warm, practical, and easy to scan (under 130 words).`,
        },
      });

      const answer = (response.text ?? '').trim();
      if (!answer) {
        res.status(502).json({ available: false, error: 'Empty response from Gemini.' });
        return;
      }
      res.json({ available: true, answer, source: 'gemini' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gemini API error';
      res.status(502).json({
        available: false,
        error: `Gemini unavailable (${message}).`,
      });
    }
  });

  // Vite dev middleware vs production static assets
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PRICE PULSE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
