import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { requireAuth } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import { CATEGORY_KEYS, SEVERITIES } from '../constants.js';

const router = Router();

const MODELS = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview', 'gemini-flash-latest'];

function getAI() {
  if (!process.env.GEMINI_API_KEY) {
    throw new HttpError(503, 'Gemini AI is not configured (missing GEMINI_API_KEY).');
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
}

function localFallback(description = '') {
  const d = String(description).toLowerCase();
  let category = CATEGORY_KEYS[0] || 'roads';
  if (/hospital|clinic|doctor|nurse|medicine|ward|untidy|sanitation|hygiene/.test(d) && CATEGORY_KEYS.includes('healthcare')) category = 'healthcare';
  else if (/water|pipe|leak|drain|sewage|tap/.test(d) && CATEGORY_KEYS.includes('water')) category = 'water';
  else if (/bus|metro|transport|traffic|stop|route/.test(d) && CATEGORY_KEYS.includes('transport')) category = 'transport';
  else if (/garbage|trash|waste|dirty|clean|dump/.test(d) && CATEGORY_KEYS.includes('sanitation')) category = 'sanitation';
  else if (/power|electric|streetlight|light|wire|outage/.test(d) && CATEGORY_KEYS.includes('electricity')) category = 'electricity';

  let severity = 'medium';
  if (/danger|fire|collapse|spark|electrocution|emergency|critical|accident|flood/.test(d)) severity = 'critical';
  else if (/burst|blocked|overflow|no water|unusable|hospital|broken|pothole/.test(d)) severity = 'high';
  else if (/minor|small|untidy|delay|slow/.test(d)) severity = 'low';

  const clean = String(description).trim().replace(/\s+/g, ' ');
  const title = (clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : 'Civic service issue reported with photo').slice(0, 75);
  return {
    category,
    subType: '',
    title,
    description: clean || 'Civic issue visible in the attached photo; requires inspection and resolution.',
    severity,
  };
}

async function generateJsonWithFallback(contents) {
  const ai = getAI();
  for (const model of MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: { responseMimeType: 'application/json' },
      });
      return JSON.parse(response.text);
    } catch (err) {
      console.warn(`Gemini model ${model} failed:`, err?.message || err);
    }
  }
  return null;
}

// POST /api/ai/suggest -> returns { category, severity, title } from a rough description
router.post('/suggest', requireAuth, async (req, res) => {
  const { description } = req.body;
  if (!description || !String(description).trim()) {
    throw new HttpError(400, 'Please provide a description.');
  }

  const prompt = `You are a civic issue classifier for Public Pulse.
Given this citizen complaint, return ONLY a JSON object with:
- "category": one of ${JSON.stringify(CATEGORY_KEYS)}
- "severity": one of ${JSON.stringify(SEVERITIES)}
- "title": a short, clear title under 80 characters.

Complaint: "${String(description).slice(0, 1000)}"`;

  const result = await generateJsonWithFallback(prompt);
  res.json(result || localFallback(String(description)));
});

// POST /api/ai/analyze-photo -> inspects an uploaded photo (+ optional text) and fills form fields
router.post('/analyze-photo', requireAuth, async (req, res) => {
  const { imageBase64, mimeType, description = '', category = '' } = req.body;
  if (!imageBase64 || !mimeType) {
    throw new HttpError(400, 'Please provide both imageBase64 and mimeType.');
  }

  const prompt = `You are a civic issue visual triage assistant for Public Pulse.
Inspect the attached civic issue photo${description ? ` and citizen note ("${String(description).slice(0, 500)}")` : ''}${category ? ` (current category hint: "${category}")` : ''}.
Return ONLY a JSON object with:
- "category": one of ${JSON.stringify(CATEGORY_KEYS)}
- "subType": a concise 2-3 word issue type (e.g., "Pothole", "Garbage Overflow", "Water Leak", "Broken Light", "Hospital Cleanliness") or ""
- "title": a clear, short civic issue title under 80 characters
- "description": a factual 1-2 sentence description of the visible civic issue, hazard, or condition in the photo
- "severity": one of ${JSON.stringify(SEVERITIES)}`;

  const result = await generateJsonWithFallback([
    { inlineData: { data: imageBase64, mimeType } },
    prompt,
  ]);

  res.json(result || localFallback(description || 'Civic issue photographed for inspection'));
});

export default router;
