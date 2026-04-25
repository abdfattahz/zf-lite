import {
  FEATURE_REGISTRY,
  MAX_LITE_FEATURES,
  MIN_LITE_FEATURES,
  PROMOTION_THRESHOLD,
  type FeatureDef,
} from './featureRegistry';

export type UsageSource = 'tap_standard' | 'tap_lite' | 'intent_match' | 'search';

interface UsageEvent {
  featureId: string;
  source: UsageSource;
  timestamp: number;
}

interface AdaptiveProfile {
  userId: string;
  events: UsageEvent[];
}

const STORAGE_KEY = 'tng-adaptive-profile';
const DECAY_HALFLIFE_MS = 30_000;

const SOURCE_WEIGHTS: Record<UsageSource, number> = {
  tap_standard: 10,
  tap_lite: 15,
  intent_match: 8,
  search: 8,
};

function loadProfile(): AdaptiveProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* ignore */ }
  return { userId: 'demo-user', events: [] };
}

function saveProfile(profile: AdaptiveProfile): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
}

function decay(timeSinceMs: number): number {
  return Math.exp(-timeSinceMs / DECAY_HALFLIFE_MS);
}

export function recordUsage(featureId: string, source: UsageSource): void {
  const profile = loadProfile();
  profile.events.push({
    featureId,
    source,
    timestamp: Date.now(),
  });
  saveProfile(profile);
}

export function getFeatureScores(): Map<string, number> {
  const profile = loadProfile();
  const now = Date.now();
  const scores = new Map<string, number>();

  for (const feature of FEATURE_REGISTRY) {
    scores.set(feature.id, feature.basePriority);
  }

  for (const event of profile.events) {
    const current = scores.get(event.featureId) ?? 0;
    const weight = SOURCE_WEIGHTS[event.source] ?? 0;
    const timeSince = now - event.timestamp;
    scores.set(event.featureId, current + weight * decay(timeSince));
  }

  return scores;
}

export function getAdaptiveFeatures(): FeatureDef[] {
  const scores = getFeatureScores();

  const ranked = FEATURE_REGISTRY
    .map(f => ({ feature: f, score: scores.get(f.id) ?? 0 }))
    .filter(({ score }) => score >= PROMOTION_THRESHOLD)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_LITE_FEATURES)
    .map(({ feature }) => feature);

  if (ranked.length < MIN_LITE_FEATURES) {
    const defaults = FEATURE_REGISTRY
      .filter(f => f.basePriority >= 100)
      .slice(0, MIN_LITE_FEATURES);
    return defaults;
  }

  return ranked;
}

export function getNewlyPromotedFeatures(previousIds: string[]): FeatureDef[] {
  const current = getAdaptiveFeatures();
  return current.filter(f => !previousIds.includes(f.id));
}

export function resetProfile(): void {
  localStorage.removeItem(STORAGE_KEY);
}

export function getUserId(): string {
  return loadProfile().userId;
}

export function getEventCount(): number {
  return loadProfile().events.length;
}
