const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3002';

export interface AssistPlan {
  primary_feature_id: string;
  secondary_feature_ids: string[];
  assistant_message: string;
  caregiver_signal: 'none' | 'support_needed' | 'repeated_confusion' | 'high_confidence';
  confidence_note: string;
}

export interface SuggestResponse {
  id: string;
  intent: string;
  suggested_app: string | null;
  app_icon: string;
  app_color: string;
  keywords: string[];
  suggestion_copy: string;
  language: string;
  timestamp: string;
  assist_plan: AssistPlan;
}

export interface RecommendationStats {
  total: number;
  accepted: number;
  dismissed: number;
  ignored: number;
  acceptanceRate: number;
}

export interface ProfileResponse {
  userId: string;
  featureScores: Record<string, number>;
  adaptiveFeatures: string[];
  totalInteractions: number;
  topFeature: string | null;
  lastActive: string | null;
}

export interface LogEntry {
  id: string;
  raw_input: string;
  input_type: string;
  extracted_keywords: string[];
  mapped_intent: string;
  suggested_app: string | null;
  suggestion_copy: string;
  language: string;
  timestamp: string;
  caregiver_signal?: string;
}

export async function suggest(text: string, inputType: string, language: string): Promise<SuggestResponse> {
  const res = await fetch(`${API_BASE}/api/suggest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, input_type: inputType, language, userId: 'demo-user' }),
  });
  if (!res.ok) throw new Error('Suggest failed');
  return res.json();
}

export async function trackUsage(featureId: string, source: string): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'demo-user', featureId, source }),
    });
  } catch {
    // Backend tracking is best-effort; client-side localStorage is primary
  }
}

export async function sendRecommendationFeedback(
  suggestId: string,
  action: 'accepted_primary' | 'accepted_secondary' | 'dismissed' | 'ignored',
  featureId?: string
): Promise<void> {
  try {
    await fetch(`${API_BASE}/api/recommendation-feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suggestId, action, featureId, userId: 'demo-user' }),
    });
  } catch {
    // Recommendation feedback is best-effort.
  }
}

export async function getProfile(): Promise<ProfileResponse> {
  const res = await fetch(`${API_BASE}/api/profile/demo-user`);
  if (!res.ok) throw new Error('Profile fetch failed');
  return res.json();
}

export async function getLogs(): Promise<LogEntry[]> {
  const res = await fetch(`${API_BASE}/api/logs`);
  if (!res.ok) throw new Error('Logs fetch failed');
  const data = await res.json();
  return data.logs || [];
}

export async function getRecommendationStats(): Promise<RecommendationStats> {
  const res = await fetch(`${API_BASE}/api/recommendation-stats`);
  if (!res.ok) throw new Error('Stats fetch failed');
  return res.json();
}

export interface AgentAction {
  type: 'navigate' | 'action' | 'info';
  tool: string;
  params: Record<string, unknown>;
  result: Record<string, unknown>;
  requiresConfirmation?: boolean;
}

export interface AgentMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AgentChatResponse {
  reply: string;
  actions: AgentAction[];
}

export async function agentChat(message: string, history: AgentMessage[], language: string): Promise<AgentChatResponse> {
  const res = await fetch(`${API_BASE}/api/agent/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, history, language, userId: 'demo-user' }),
  });
  if (!res.ok) throw new Error('Agent chat failed');
  return res.json();
}
