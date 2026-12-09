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

function localFallback(description) {
  const d = description.toLowerCase();
  let category = CATEGORY_KEYS[0] || 'roads';
  if (/hospital|clinic|doctor|nurse|medicine|ward|untidy|sanitation|hygiene/.test(d) && CATEGORY_KEYS.includes('healthcare')) category = 'healthcare';
  else if (/water|pipe|leak|drain|sewage|tap/.test(d) && CATEGORY_KEYS.includes('water')) category = 'water';
  else if (/bus|metro|transport|traffic|stop|route/.test(d) && CATEGORY_KEYS.includes('transport')) category = 'transport';
  else if (/garbage|trash|waste|dirty|clean|dump/.test(d) && CATEGORY_KEYS.includes('sanitation')) category = 'sanitation';
  else if (/power|electric|streetlight|light|wire|outage/.test(d) && CATEGORY_KEYS.includes('electricity')) category = 'electricity';

  let severity = 'medium';
  if (/danger|fire|collapse|spark|electrocution|emergency|critical|accident|flood/.test(d)) severity = 'critical';
  else if (/burst|blocked|overflow|no water|unusable|hospital|broken/.test(d)) severity = 'high';
  else if (/minor|small|untidy|delay|slow/.test(d)) severity = 'low';

  const clean = description.trim().replace(/\s+/g, ' ');
  const title = (clean.charAt(0).toUpperCase() + clean.slice(1)).slice(0, 75);
  return { category, severity, title };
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

  const models = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-flash-latest'];
  for (const model of models) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: { responseMimeType: 'application/json' },
      });
      const result = JSON.parse(response.text);
      return res.json(result);
    } catch (err) {
      console.warn(`Gemini model ${model} failed:`, err?.message || err);
    }
  }

  // Fallback if all remote models are temporarily overloaded (503)
  res.json(localFallback(String(description)));
});

export default router;
