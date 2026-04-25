import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { extractKeywords } from './extractor.js';
import { mapIntent } from './mapper.js';
import { generateAssistPlan } from './suggestion.js';
import { getLogs, getRecommendationStats, logInteraction, logRecommendationFeedback } from './logger.js';
import { trackUsage, computeScores, getAdaptiveFeatures } from './tracker.js';
import { agentChat } from './agent.js';
import featureConfig from '../config/feature-registry.json' with { type: 'json' };

const app = express();
const PORT = process.env.PORT || 3001;
const intentToFeature = featureConfig.intentToFeature as Record<string, string>;

app.use(cors());
app.use(express.json());

app.post('/api/suggest', async (req, res) => {
  const { text, input_type = 'text', language = 'en' } = req.body;

  if (!text || typeof text !== 'string' || text.trim().length === 0) {
    res.status(400).json({ error: 'Input text is required' });
    return;
  }

  try {
    const extraction = await extractKeywords(text.trim());
    const mapping = mapIntent(extraction.allKeywords);
    const assistPlan = await generateAssistPlan(mapping, extraction.allKeywords, language, intentToFeature);
    const suggestionCopy = assistPlan.assistant_message;
    const isFallback = mapping.intent === 'other' || suggestionCopy === mapping.default_copy[language === 'bm' ? 'bm' : 'en'];

    const logEntry = await logInteraction({
      raw_input: text.trim(),
      input_type,
      extracted_keywords: extraction.allKeywords,
      mapped_intent: mapping.intent,
      suggested_app: mapping.suggested_app,
      suggestion_copy: suggestionCopy,
      language,
      is_fallback: isFallback,
      caregiver_signal: assistPlan.caregiver_signal,
    });

    const mappedFeature = intentToFeature[mapping.intent];
    if (mappedFeature) {
      const userId = req.body.userId || 'demo-user';
      await trackUsage({ userId, featureId: mappedFeature, source: 'intent_match', timestamp: new Date().toISOString() });
    }

    res.json({
      id: logEntry.id,
      intent: mapping.intent,
      suggested_app: mapping.suggested_app,
      app_icon: mapping.app_icon,
      app_color: mapping.app_color,
      keywords: extraction.allKeywords,
      suggestion_copy: suggestionCopy,
      language,
      timestamp: logEntry.timestamp,
      assist_plan: assistPlan,
    });
  } catch (error) {
    console.error('Suggest pipeline error:', error);
    res.status(500).json({ error: 'Failed to process suggestion' });
  }
});

app.post('/api/recommendation-feedback', async (req, res) => {
  const { suggestId, action, featureId, userId = 'demo-user' } = req.body;
  const validActions = new Set(['accepted_primary', 'accepted_secondary', 'dismissed', 'ignored']);

  if (!suggestId || typeof suggestId !== 'string') {
    res.status(400).json({ error: 'suggestId is required' });
    return;
  }

  if (!validActions.has(action)) {
    res.status(400).json({ error: 'action is invalid' });
    return;
  }

  try {
    const entry = await logRecommendationFeedback({ suggestId, userId, action, featureId });
    res.json({ ok: true, id: entry.id });
  } catch (error) {
    console.error('Recommendation feedback error:', error);
    res.status(500).json({ error: 'Failed to log recommendation feedback' });
  }
});

app.get('/api/recommendation-stats', async (_req, res) => {
  try {
    res.json(await getRecommendationStats());
  } catch (error) {
    console.error('Recommendation stats error:', error);
    res.status(500).json({ error: 'Failed to retrieve recommendation stats' });
  }
});

app.get('/api/logs', async (req, res) => {
  try {
    const intent = req.query.intent as string | undefined;
    const logs = await getLogs(intent);
    res.json({ logs });
  } catch (error) {
    console.error('Logs retrieval error:', error);
    res.status(500).json({ error: 'Failed to retrieve logs' });
  }
});

app.post('/api/track', async (req, res) => {
  const { userId = 'demo-user', featureId, source } = req.body;

  if (!featureId || !source) {
    res.status(400).json({ error: 'featureId and source are required' });
    return;
  }

  try {
    await trackUsage({ userId, featureId, source, timestamp: new Date().toISOString() });
    const scores = await computeScores(userId);
    res.json({ ok: true, scores });
  } catch (error) {
    console.error('Track error:', error);
    res.status(500).json({ error: 'Failed to track usage' });
  }
});

app.get('/api/profile/:userId', async (req, res) => {
  try {
    const userId = req.params.userId;
    const scores = await computeScores(userId);
    const features = await getAdaptiveFeatures(userId);

    const entries = Object.entries(scores);
    const topEntry = entries.length > 0 ? entries.sort(([, a], [, b]) => b - a)[0] : null;

    res.json({
      userId,
      featureScores: scores,
      adaptiveFeatures: features,
      totalInteractions: entries.reduce((sum, [, s]) => sum + s, 0),
      topFeature: topEntry ? topEntry[0] : null,
      lastActive: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.post('/api/agent/chat', async (req, res) => {
  const { message, history = [], language = 'en' } = req.body;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    res.status(400).json({ error: 'Message is required' });
    return;
  }

  try {
    const result = await agentChat(message.trim(), Array.isArray(history) ? history : [], language);
    res.json(result);
  } catch (error) {
    console.error('Agent chat error:', error);
    res.status(500).json({ error: 'Agent chat failed' });
  }
});

app.listen(PORT, () => {
  console.log(`Adaptive UI backend running on port ${PORT}`);
});
