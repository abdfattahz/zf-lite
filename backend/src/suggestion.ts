import OpenAI from 'openai';
import type { MappingResult } from './mapper.js';

const ALLOWED_FEATURE_IDS = new Set([
  'parking',
  'food_order',
  'transit',
  'topup',
  'healthcare',
  'transfer',
  'cashflow',
  'pay',
  'add_money',
  'cards',
  'rewards',
  'bills',
]);

const CAREGIVER_SIGNALS = new Set(['none', 'support_needed', 'repeated_confusion', 'high_confidence']);

export interface AssistPlan {
  primary_feature_id: string;
  secondary_feature_ids: string[];
  assistant_message: string;
  caregiver_signal: 'none' | 'support_needed' | 'repeated_confusion' | 'high_confidence';
  confidence_note: string;
}

const dashscope = new OpenAI({
  apiKey: process.env.DASHSCOPE_API_KEY || '',
  baseURL: process.env.DASHSCOPE_BASE_URL || 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
});

function buildPrompt(
  mapping: MappingResult,
  keywords: string[],
  language: string,
  usageSummary: string
): string {
  const lang = language === 'bm' ? 'Bahasa Malaysia' : 'English';

  return `You are an AI assistant for elderly users of a financial super-app.

Given the following context, return a JSON object with exactly these fields:
- "primary_feature_id": string — the single best feature to recommend (must be one of: parking, food_order, transit, topup, healthcare, transfer, cashflow, pay, add_money, cards, rewards, bills)
- "secondary_feature_ids": string[] — 1-2 other relevant features (same valid IDs), or empty array
- "assistant_message": string — a warm, simple 1-2 sentence message in ${lang} for an elderly user
- "caregiver_signal": string — one of: "none", "support_needed", "repeated_confusion", "high_confidence"
- "confidence_note": string — one sentence explaining your reasoning

Context:
- User intent: ${mapping.intent}
- Extracted keywords: ${keywords.join(', ') || 'none'}
- Suggested app: ${mapping.suggested_app || 'the right app'}
- Language: ${lang}
- Recent usage summary: ${usageSummary}

Rules:
- primary_feature_id MUST match the mapped intent's feature when available
- Use "support_needed" caregiver_signal when user expresses confusion, frustration, or asks for help
- Use "repeated_confusion" when keywords suggest the user has tried before and is stuck
- Use "high_confidence" when the intent match is strong and clear
- Use "none" otherwise
- Use simple words an elderly person would understand
- ONLY output valid JSON. No markdown, no explanation outside the JSON.`;
}

function stripCodeFence(text: string): string {
  return text.replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim();
}

function buildFallbackPlan(
  mapping: MappingResult,
  intentToFeature: Record<string, string>,
  language: string
): AssistPlan {
  const mappedFeature = intentToFeature[mapping.intent];
  const featureId = mappedFeature && ALLOWED_FEATURE_IDS.has(mappedFeature) ? mappedFeature : 'transfer';

  return {
    primary_feature_id: featureId,
    secondary_feature_ids: [],
    assistant_message: mapping.default_copy[language === 'bm' ? 'bm' : 'en'],
    caregiver_signal: mapping.intent === 'support_help' ? 'support_needed' : 'none',
    confidence_note: 'Deterministic fallback - AI generation was unavailable.',
  };
}

function validatePlan(plan: unknown, mapping: MappingResult, intentToFeature: Record<string, string>, language: string): AssistPlan {
  if (!plan || typeof plan !== 'object') throw new Error('Assist plan must be an object');

  const candidate = plan as Record<string, unknown>;
  const mappedFeature = intentToFeature[mapping.intent];
  const primaryFeature = typeof candidate.primary_feature_id === 'string' ? candidate.primary_feature_id : '';
  const caregiverSignal = typeof candidate.caregiver_signal === 'string' ? candidate.caregiver_signal : '';
  const assistantMessage = typeof candidate.assistant_message === 'string' ? candidate.assistant_message.trim() : '';
  const confidenceNote = typeof candidate.confidence_note === 'string' ? candidate.confidence_note.trim() : '';

  if (!ALLOWED_FEATURE_IDS.has(primaryFeature)) throw new Error('Invalid primary feature');
  if (mappedFeature && ALLOWED_FEATURE_IDS.has(mappedFeature) && primaryFeature !== mappedFeature) {
    throw new Error('Primary feature does not match mapped intent');
  }
  if (!CAREGIVER_SIGNALS.has(caregiverSignal)) throw new Error('Invalid caregiver signal');
  if (!assistantMessage) throw new Error('Assistant message is required');

  const secondaryFeatureIds = Array.isArray(candidate.secondary_feature_ids)
    ? candidate.secondary_feature_ids.filter((id): id is string => typeof id === 'string' && ALLOWED_FEATURE_IDS.has(id) && id !== primaryFeature).slice(0, 2)
    : [];

  return {
    primary_feature_id: primaryFeature,
    secondary_feature_ids: secondaryFeatureIds,
    assistant_message: assistantMessage || mapping.default_copy[language === 'bm' ? 'bm' : 'en'],
    caregiver_signal: caregiverSignal as AssistPlan['caregiver_signal'],
    confidence_note: confidenceNote || 'Structured AI assist plan generated from mapped intent.',
  };
}

export async function generateAssistPlan(
  mapping: MappingResult,
  keywords: string[],
  language: string,
  intentToFeature: Record<string, string>,
  usageSummary = 'No recent usage available.'
): Promise<AssistPlan> {
  if (!process.env.DASHSCOPE_API_KEY) {
    return buildFallbackPlan(mapping, intentToFeature, language);
  }

  try {
    const response = await dashscope.chat.completions.create({
      model: 'qwen-plus',
      messages: [
        { role: 'user', content: buildPrompt(mapping, keywords, language, usageSummary) },
      ],
      max_tokens: 300,
      temperature: 0.2,
    });

    const text = response.choices[0]?.message?.content?.trim();
    if (!text) throw new Error('DashScope returned empty content');

    return validatePlan(JSON.parse(stripCodeFence(text)), mapping, intentToFeature, language);
  } catch (error) {
    console.error('DashScope assist plan failed, using fallback:', error);
    return buildFallbackPlan(mapping, intentToFeature, language);
  }
}

export async function generateSuggestion(
  mapping: MappingResult,
  language: string,
  keywords: string[] = [],
  intentToFeature: Record<string, string> = {}
): Promise<string> {
  const plan = await generateAssistPlan(mapping, keywords, language, intentToFeature);
  return plan.assistant_message;
}
