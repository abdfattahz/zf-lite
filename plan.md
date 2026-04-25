# AI Assist Plan — Implementation Checklist

## Goal

Replace DashScope's free-text suggestion with a **structured AI assist plan** that drives UI behavior, caregiver signals, and recommendation tracking. This makes AI visible in what the user sees next, what action is recommended, what support signal is raised, and whether the user accepted it.

---

## Architecture Overview

```
User input
  → extractor.ts (regex + AWS Comprehend)       [no change]
  → mapper.ts (deterministic intent mapping)     [no change]
  → suggestion.ts (DashScope structured JSON)    [CHANGE: return assist plan, not free text]
  → server.ts (POST /api/suggest)                [CHANGE: include assist plan in response]
  → frontend renders AiAssistCard               [NEW: replaces InlineSuggestion for AI results]
  → user taps primary/secondary or dismisses    [NEW: POST /api/recommendation-feedback]
  → dashboard shows support moments + acceptance [CHANGE: new sections in CaregiverDashboard]
```

---

## Phase 1: Backend — Structured AI Assist Plan

### Task 1.1: Update DashScope prompt to return structured JSON

**File:** `backend/src/suggestion.ts`

Replace the `buildPrompt` function (lines 9-22) and `generateSuggestion` function (lines 25-51).

**New prompt template** should instruct DashScope to return strict JSON:

```
You are an AI assistant for elderly users of a financial super-app.

Given the following context, return a JSON object with exactly these fields:
- "primary_feature_id": string — the single best feature to recommend (must be one of: parking, food_order, transit, topup, healthcare, transfer, cashflow, pay, add_money, cards, rewards, bills)
- "secondary_feature_ids": string[] — 1-2 other relevant features (same valid IDs), or empty array
- "assistant_message": string — a warm, simple 1-2 sentence message in {language} for an elderly user
- "caregiver_signal": string — one of: "none", "support_needed", "repeated_confusion", "high_confidence"
- "confidence_note": string — one sentence explaining your reasoning

Context:
- User intent: {intent}
- Extracted keywords: {keywords}
- Suggested app: {app}
- Language: {language}
- Recent usage summary: {usageSummary}

Rules:
- primary_feature_id MUST match the mapped intent's feature when available
- Use "support_needed" caregiver_signal when user expresses confusion, frustration, or asks for help
- Use "repeated_confusion" when keywords suggest the user has tried before and is stuck
- Use "high_confidence" when the intent match is strong and clear
- Use "none" otherwise
- assistant_message must use simple words an elderly person would understand
- ONLY output valid JSON. No markdown, no explanation outside the JSON.
```

**New return type:**

```typescript
export interface AssistPlan {
  primary_feature_id: string;
  secondary_feature_ids: string[];
  assistant_message: string;
  caregiver_signal: 'none' | 'support_needed' | 'repeated_confusion' | 'high_confidence';
  confidence_note: string;
}
```

**New `generateAssistPlan` function** should:
1. Call DashScope with the structured prompt
2. Parse the JSON response (strip markdown code fences if present)
3. Validate that `primary_feature_id` is in the allowed feature list
4. Validate `caregiver_signal` is one of the 4 valid values
5. On any failure (parse error, validation error, API error), return a **deterministic fallback** built from the mapper result:

```typescript
function buildFallbackPlan(mapping: MappingResult, intentToFeature: Record<string, string>, language: string): AssistPlan {
  const featureId = intentToFeature[mapping.intent] || 'transfer';
  return {
    primary_feature_id: featureId,
    secondary_feature_ids: [],
    assistant_message: mapping.default_copy[language === 'bm' ? 'bm' : 'en'],
    caregiver_signal: mapping.intent === 'support_help' ? 'support_needed' : 'none',
    confidence_note: 'Deterministic fallback — AI generation was unavailable.',
  };
}
```

**Keep the old `generateSuggestion` export** as a thin wrapper that calls `generateAssistPlan` and returns `plan.assistant_message` — this avoids breaking anything during migration. But the primary export should be `generateAssistPlan`.

### Task 1.2: Update `/api/suggest` response shape

**File:** `backend/src/server.ts`

In the `POST /api/suggest` handler (lines 18-63):

1. Import `generateAssistPlan` instead of (or alongside) `generateSuggestion`
2. Import `intentToFeature` from feature-registry config (already imported at line 13)
3. Call `generateAssistPlan(mapping, extraction.allKeywords, language, intentToFeature)` instead of `generateSuggestion`
4. Add the assist plan fields to the response:

**New response shape:**

```json
{
  "id": "...",
  "intent": "parking_payment",
  "suggested_app": "Touch 'n Go",
  "app_icon": "local_parking",
  "app_color": "#0055B8",
  "keywords": ["parking"],
  "suggestion_copy": "Need to pay parking? ...",
  "language": "en",
  "timestamp": "...",
  "assist_plan": {
    "primary_feature_id": "parking",
    "secondary_feature_ids": ["topup"],
    "assistant_message": "Need to pay parking? Use TnG — I'll guide you.",
    "caregiver_signal": "high_confidence",
    "confidence_note": "Strong keyword match for parking intent."
  }
}
```

- Set `suggestion_copy` = `assistPlan.assistant_message` (backwards compatible)
- Add `assist_plan` as a new top-level field in the response

5. Pass `assistPlan.caregiver_signal` to `logInteraction` (see Task 1.3)

### Task 1.3: Add `caregiver_signal` to log entries

**File:** `backend/src/logger.ts`

1. Add `caregiver_signal` field to the log entry interface and the DynamoDB put item
2. The field comes from the assist plan and should be stored as a string

### Task 1.4: Add recommendation feedback endpoint

**File:** `backend/src/server.ts`

Add a new endpoint:

```typescript
app.post('/api/recommendation-feedback', async (req, res) => {
  const { suggestId, action, featureId, userId = 'demo-user' } = req.body;
  // action: 'accepted_primary' | 'accepted_secondary' | 'dismissed' | 'ignored'
  // suggestId: the id from the /api/suggest response
  // featureId: which feature was tapped (if accepted)

  // Log to DynamoDB (or in-memory fallback)
  // Store: { suggestId, userId, action, featureId, timestamp }
});
```

**File:** `backend/src/logger.ts`

Add a `logRecommendationFeedback` function that writes to DynamoDB table `adaptive-ui-logs` with a special `type: 'recommendation_feedback'` field, or to a separate in-memory array.

### Task 1.5: Add recommendation stats endpoint

**File:** `backend/src/server.ts`

Add a new endpoint:

```typescript
app.get('/api/recommendation-stats', async (req, res) => {
  // Return: { total, accepted, dismissed, ignored, acceptanceRate }
  // Query from logs where type = 'recommendation_feedback'
});
```

---

## Phase 2: Frontend — AI Assist Card UI

### Task 2.1: Update API types

**File:** `frontend/src/lib/api.ts`

1. Add `AssistPlan` interface:

```typescript
export interface AssistPlan {
  primary_feature_id: string;
  secondary_feature_ids: string[];
  assistant_message: string;
  caregiver_signal: 'none' | 'support_needed' | 'repeated_confusion' | 'high_confidence';
  confidence_note: string;
}
```

2. Add `assist_plan` field to `SuggestResponse` (line 3-13):

```typescript
export interface SuggestResponse {
  // ... existing fields ...
  assist_plan: AssistPlan;
}
```

3. Add `sendRecommendationFeedback` function:

```typescript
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
  } catch { /* best-effort */ }
}
```

4. Add `getRecommendationStats` function:

```typescript
export async function getRecommendationStats(): Promise<{
  total: number;
  accepted: number;
  dismissed: number;
  ignored: number;
  acceptanceRate: number;
}> {
  const res = await fetch(`${API_BASE}/api/recommendation-stats`);
  if (!res.ok) throw new Error('Stats fetch failed');
  return res.json();
}
```

### Task 2.2: Create AiAssistCard component

**File:** `frontend/src/components/AiAssistCard.tsx` (NEW FILE)

This replaces `InlineSuggestion` for AI search results. It shows:

- **Primary action**: Large highlighted button with feature icon, label, and "Tap to open" CTA
- **Secondary actions**: 1-2 smaller buttons below
- **Assistant message**: The AI-generated friendly text
- **Caregiver signal badge**: If `caregiver_signal !== 'none'`, show a colored badge (orange for `support_needed`, red for `repeated_confusion`, green for `high_confidence`)

**Props:**

```typescript
interface AiAssistCardProps {
  assistPlan: AssistPlan;
  suggestId: string;
  language: 'en' | 'bm';
  onAcceptPrimary: (featureId: string) => void;
  onAcceptSecondary: (featureId: string) => void;
  onDismiss: () => void;
}
```

**Behavior:**
- On primary feature tap → call `onAcceptPrimary(primary_feature_id)` → parent sends feedback `accepted_primary`
- On secondary feature tap → call `onAcceptSecondary(featureId)` → parent sends feedback `accepted_secondary`
- On dismiss (X button or swipe) → call `onDismiss()` → parent sends feedback `dismissed`
- Auto-dismiss after 8 seconds → parent sends feedback `ignored`
- Use `getFeatureById` from `featureRegistry.ts` to resolve feature icons/labels/colors

**Visual design:**
- Full-width card with rounded corners (rounded-2xl), white background, primary border
- Primary feature: large tile (like FeatureTile medium size) with colored icon background
- Secondary features: row of smaller chips below
- Message text: 15px, slate-700, below the actions
- Caregiver badge: small pill in top-right corner if signal is not "none"
- Use `motion` for enter/exit animations (same spring as InlineSuggestion)

### Task 2.3: Update AdaptiveLiteMode to use AiAssistCard

**File:** `frontend/src/components/AdaptiveLiteMode.tsx`

1. Import `AiAssistCard` and `sendRecommendationFeedback` from api
2. Add state for the current assist plan:

```typescript
const [currentAssist, setCurrentAssist] = useState<{
  plan: AssistPlan;
  suggestId: string;
} | null>(null);
```

3. In `handleSearch` (line 64-93), after getting the result:
   - Store the assist plan: `setCurrentAssist({ plan: result.assist_plan, suggestId: result.id })`
   - Still show the notification for the assistant message (backwards compatible)
   - **Highlight the primary feature** in the tile grid: add a `highlightedFeatureId` state that glows/pulses the matching tile

4. Add handlers:

```typescript
function handleAcceptPrimary(featureId: string) {
  if (currentAssist) {
    sendRecommendationFeedback(currentAssist.suggestId, 'accepted_primary', featureId);
  }
  recordUsage(featureId, 'intent_match');
  apiTrack(featureId, 'intent_match');
  setCurrentAssist(null);
  refreshFeatures();
}

function handleAcceptSecondary(featureId: string) {
  if (currentAssist) {
    sendRecommendationFeedback(currentAssist.suggestId, 'accepted_secondary', featureId);
  }
  recordUsage(featureId, 'intent_match');
  apiTrack(featureId, 'intent_match');
  setCurrentAssist(null);
  refreshFeatures();
}

function handleDismissAssist() {
  if (currentAssist) {
    sendRecommendationFeedback(currentAssist.suggestId, 'dismissed');
  }
  setCurrentAssist(null);
}
```

5. Replace the `InlineSuggestion` block (lines 182-190) with conditional rendering:
   - If `currentAssist` is set → render `AiAssistCard`
   - If `notification` is set (non-AI, e.g. "feature added") → render `InlineSuggestion`

6. Add visual highlight to the primary recommended feature tile:
   - Pass `highlightedFeatureId` to `FeatureTile`
   - When a tile's ID matches, add a pulsing blue border/glow ring

### Task 2.4: Update FeatureTile to support highlight state

**File:** `frontend/src/components/FeatureTile.tsx`

1. Add optional `isHighlighted` prop
2. When `isHighlighted` is true, add a pulsing ring animation:
   - `ring-4 ring-primary/50 animate-pulse` or similar Tailwind classes
   - Subtle scale-up: `scale-105`
3. Clear highlight after 5 seconds or on tap

### Task 2.5: Update InlineSuggestion (keep for non-AI notifications)

**File:** `frontend/src/components/InlineSuggestion.tsx`

No major changes needed. This component continues to handle "Feature X added to quick access" notifications. The AI search results now go through `AiAssistCard` instead.

---

## Phase 3: Caregiver Dashboard — Support Moments + Acceptance Tracking

### Task 3.1: Add "AI Support Moments" section to dashboard

**File:** `frontend/src/components/CaregiverDashboard.tsx`

Add a new section between "Active in Lite Mode" and "Usage Patterns" (after line 137):

**"AI Support Moments" card:**
- Filter logs where `caregiver_signal` is `support_needed` or `repeated_confusion`
- Show each as a card with:
  - Timestamp
  - User's raw input
  - Signal type badge (orange = support needed, red = repeated confusion)
  - The AI's assistant message
- If no support moments, show "No support signals detected yet"

This requires the logs endpoint to include `caregiver_signal`. Update the `LogEntry` interface in `api.ts` to add this field.

### Task 3.2: Add "AI Recommendation Acceptance" section to dashboard

**File:** `frontend/src/components/CaregiverDashboard.tsx`

Add a new section after "AI Support Moments":

**"AI Recommendations" card:**
- Call `getRecommendationStats()` on load
- Show:
  - Acceptance rate as a large percentage with a colored ring/donut
  - Total recommendations count
  - Breakdown: accepted (green), dismissed (amber), ignored (gray)
- Visual: horizontal stacked bar or simple stat cards

### Task 3.3: Update log entry type

**File:** `frontend/src/lib/api.ts`

Add to `LogEntry` interface:

```typescript
caregiver_signal?: string;
```

---

## Phase 4: Multi-Cloud Story Polish

### Task 4.1: Verify clean AWS vs Alibaba separation

No code changes needed — just verify the story is clear:

- **AWS** handles: regex extraction, Comprehend keyword enrichment, DynamoDB logging, Lambda hosting
- **Alibaba DashScope** handles: structured assist-plan generation (the "AI brain"), caregiver signal generation

This is purposeful multi-cloud: AWS for infrastructure + NLP extraction, Alibaba for structured decision-making.

---

## File Change Summary

| File | Action | What Changes |
|------|--------|-------------|
| `backend/src/suggestion.ts` | MODIFY | New prompt template, return `AssistPlan` JSON instead of free text, add validation + fallback |
| `backend/src/server.ts` | MODIFY | `/api/suggest` returns `assist_plan` field, add `/api/recommendation-feedback` and `/api/recommendation-stats` endpoints |
| `backend/src/logger.ts` | MODIFY | Add `caregiver_signal` to log entries, add `logRecommendationFeedback` function |
| `frontend/src/lib/api.ts` | MODIFY | Add `AssistPlan` type, update `SuggestResponse`, add `sendRecommendationFeedback` and `getRecommendationStats` |
| `frontend/src/components/AiAssistCard.tsx` | CREATE | New component: structured AI assist card with primary/secondary actions |
| `frontend/src/components/AdaptiveLiteMode.tsx` | MODIFY | Use `AiAssistCard` for AI results, track acceptance, highlight recommended feature |
| `frontend/src/components/FeatureTile.tsx` | MODIFY | Add `isHighlighted` prop for AI recommendation glow |
| `frontend/src/components/CaregiverDashboard.tsx` | MODIFY | Add "AI Support Moments" and "AI Recommendation Acceptance" sections |

---

## Demo Script

**Demo 1 — Happy Path:**
1. User types "I need to pay parking"
2. System extracts keywords → maps to `parking_payment` intent
3. DashScope returns: `{ primary_feature_id: "parking", secondary_feature_ids: ["topup"], assistant_message: "Need to pay parking? ...", caregiver_signal: "high_confidence" }`
4. AiAssistCard appears: Parking as primary action, Top Up as secondary
5. Parking tile in the grid gets a highlight glow
6. User taps Parking → tracked as `accepted_primary`
7. Dashboard later shows: 1 recommendation accepted, 100% acceptance rate

**Demo 2 — Support Moment:**
1. User types "I am confused, I need help topping up"
2. System extracts keywords → maps to `wallet_topup` (or `support_help`)
3. DashScope returns: `{ primary_feature_id: "topup", caregiver_signal: "support_needed", ... }`
4. AiAssistCard shows Top Up with an orange "Support Needed" badge
5. Dashboard shows a new entry in "AI Support Moments" — not just a generic log row

**Demo 3 — Multi-cloud visible:**
1. Point to network tab: `/api/suggest` shows Comprehend extraction (AWS) → DashScope assist plan (Alibaba)
2. Point to dashboard: DynamoDB-powered logs (AWS), AI-generated support signals (Alibaba)

---

## Build Order

Implement in this exact order to maintain a working app at each step:

1. **Task 1.1** — Backend: structured prompt + `generateAssistPlan` (keep old export as wrapper)
2. **Task 1.2** — Backend: update `/api/suggest` response
3. **Task 1.3** — Backend: add `caregiver_signal` to logs
4. **Task 1.4** — Backend: add `/api/recommendation-feedback` endpoint
5. **Task 1.5** — Backend: add `/api/recommendation-stats` endpoint
6. **Task 2.1** — Frontend: update API types
7. **Task 2.2** — Frontend: create `AiAssistCard` component
8. **Task 2.3** — Frontend: update `AdaptiveLiteMode` to use it
9. **Task 2.4** — Frontend: add highlight to `FeatureTile`
10. **Task 3.1** — Dashboard: add "AI Support Moments"
11. **Task 3.2** — Dashboard: add "AI Recommendation Acceptance"
12. **Task 3.3** — Dashboard: update `LogEntry` type
