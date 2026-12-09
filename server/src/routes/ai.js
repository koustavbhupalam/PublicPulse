import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { CATEGORY_KEYS, SEVERITIES } from '../constants.js';

const router = Router();

function getAI() {
  if (!process.env.GEMINI_API_KEY) {
    throw new HttpError(503, 'Gemini AI is not configured (missing GEMINI_API_KEY).');
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

// POST /api/ai/suggest -> returns { category, severity, title } from a rough description
router.post('/suggest', requireAuth, async (req, res) => {
  const { description } = req.body;
  if (!description || !String(description).trim()) {
    throw new HttpError(400, 'Please provide a description.');
  }

  const ai = getAI();
  const prompt = `You are a civic issue classifier for Public Pulse.
Given this citizen complaint, return ONLY a JSON object with:
- "category": one of ${JSON.stringify(CATEGORY_KEYS)}
- "severity": one of ${JSON.stringify(SEVERITIES)}
- "title": a short, clear title under 80 characters.

Complaint: "${String(description).slice(0, 1000)}"`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.5-flash-lite',
    contents: prompt,
    config: { responseMimeType: 'application/json' },
  });

  const result = JSON.parse(response.text);
  res.json(result);
});

export default router;
