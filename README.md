# AI Response Quality Monitor v1

> **T27: PMF Tools / AI Quality – AI Response Quality Monitor v1**
> **Gappy** – AI-powered gap-time things-to-do platform for inbound travelers in Japan

[![Status](https://img.shields.io/badge/status-ready-green)]()
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)]()
[![Next.js](https://img.shields.io/badge/Next.js-14-black)]()
[![Prisma](https://img.shields.io/badge/Prisma-5.8-2D3748)]()

## 📋 Overview

The **AI Response Quality Monitor** is an internal instrumentation and analytics system designed to continuously **log, score, and surface issues** in AI responses across Gappy's platform.

### Purpose

This system enables the Gappy team to:

- ✅ Monitor which AI surfaces are performing well or poorly
- ✅ Detect potential hallucinations or irrelevant answers
- ✅ Track user satisfaction through feedback (thumbs up/down, reasons)
- ✅ Compare A/B experiment variants (models, prompts, surfaces)
- ✅ Identify specific responses that need human review and improvement

### Key Features

1. **Data Logging Layer**
   - Every AI response from key surfaces (Chat Entry, Quiz results, etc.) is logged with metadata
   - User feedback events (thumbs up/down, quick tags)
   - Token usage, latency, model information

2. **Automatic Quality Signals**
   - Rule-based scoring functions (no external LLM calls)
   - Relevance score (question-answer overlap)
   - Genericness score (vague vs specific)
   - Hallucination risk score (heuristic detection)
   - Language mismatch detection

3. **A/B Experiment Tracking**
   - Simple experiment configuration per surface
   - Variant assignment (A/B traffic split)
   - Metrics per variant (satisfaction, hallucination rate, performance)

4. **Admin Dashboard**
   - Time-series overview of satisfaction & issue rates
   - "Worst responses" list for human review
   - Variant comparison table for experiments

---

## 🏗️ Architecture

### Monorepo Structure

```
AI-Response-Quality-Monitor-t27/
├── packages/
│   ├── core/               # Core business logic
│   │   ├── aiQualityMonitor.ts    # Quality scoring heuristics
│   │   ├── aiExperiments.ts       # A/B variant assignment
│   │   └── index.ts
│   ├── db/                 # Database layer
│   │   ├── prisma/
│   │   │   └── schema.prisma      # Prisma models
│   │   ├── aiQuality.ts           # Data access helpers
│   │   └── index.ts
│   └── ui/                 # Shared UI components
│       ├── index.tsx              # Card, Table, Badge, etc.
│       └── package.json
├── apps/
│   ├── web/                # User-facing web app
│   │   ├── app/api/ai-quality/
│   │   │   ├── response/route.ts  # Log AI responses
│   │   │   └── feedback/route.ts  # Submit feedback
│   │   ├── lib/
│   │   │   └── aiQualityClient.ts # Client helper
│   │   └── package.json
│   └── admin/              # Admin dashboard
│       ├── app/
│       │   ├── api/ai-quality/
│       │   │   ├── summary/route.ts  # Quality metrics
│       │   │   └── worst/route.ts    # Worst responses
│       │   └── (insight)/ai-quality/
│       │       └── page.tsx          # Dashboard UI
│       └── package.json
└── package.json            # Root workspace config
```

### Database Schema

Three main models:

1. **AiResponseLog** – Every AI response with metadata and quality signals
2. **AiFeedbackEvent** – User feedback on responses
3. **AiExperimentConfig** – A/B experiment configurations

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 20+
- **pnpm** (recommended) or npm
- **PostgreSQL** database

### Installation

```bash
# Install dependencies
pnpm install

# Configure environment variables
cp packages/db/.env.example packages/db/.env
# Edit packages/db/.env with your DATABASE_URL

# Generate Prisma client
pnpm db:generate

# Push schema to database
pnpm db:push

# Or run migrations (recommended for production)
pnpm db:migrate
```

### Running the Apps

```bash
# Development mode

# Web app (port 3000)
cd apps/web
pnpm dev

# Admin dashboard (port 3001)
cd apps/admin
pnpm dev
```

---

## 📊 Usage Guide

### 1. Logging AI Responses

In your application code where AI responses are generated:

```typescript
import { logAiResponse } from "@gappy/web/lib/aiQualityClient";

// After displaying an AI response to the user:
const responseId = await logAiResponse({
  sessionKey: "user-session-123",
  surface: "chat_entry",
  requestType: "GAPTIME_RECOMMEND",
  locale: "en",
  userQuestion: "What can I do in Shibuya for 45 minutes?",
  aiResponse: "You can visit the famous Shibuya Crossing...",
  modelName: "gpt-4.1-mini",
  promptVersion: "v2",
  latencyMs: 1250,
  promptTokens: 150,
  completionTokens: 420,
});

// Store responseId in component state for feedback
```

### 2. Collecting User Feedback

Add a feedback UI component:

```tsx
import { sendAiFeedback, FEEDBACK_REASONS } from "@gappy/web/lib/aiQualityClient";

function AiFeedbackWidget({ responseId }: { responseId: string }) {
  const [showReasons, setShowReasons] = useState(false);

  const handleThumb = async (thumb: "UP" | "DOWN") => {
    await sendAiFeedback({ responseId, thumb });
    if (thumb === "DOWN") {
      setShowReasons(true);
    }
  };

  const handleReason = async (reason: string) => {
    await sendAiFeedback({ responseId, primaryReason: reason });
    setShowReasons(false);
  };

  return (
    <div>
      <button onClick={() => handleThumb("UP")}>👍</button>
      <button onClick={() => handleThumb("DOWN")}>👎</button>

      {showReasons && (
        <select onChange={(e) => handleReason(e.target.value)}>
          <option value="">Why?</option>
          {FEEDBACK_REASONS.map((r) => (
            <option key={r.value} value={r.value}>{r.label}</option>
          ))}
        </select>
      )}
    </div>
  );
}
```

### 3. Setting Up A/B Experiments

Create an experiment configuration in the database:

```typescript
import { createExperiment } from "@gappy/db/aiQuality";

await createExperiment({
  key: "chat_entry_prompt_v1_vs_v2",
  surface: "chat_entry",
  description: "Test new prompt with more specific recommendations",
  variantAKey: "A",
  variantBKey: "B",
  variantALabel: "Original Prompt v1",
  variantBLabel: "New Prompt v2",
  trafficSplitA: 0.5,  // 50% traffic
  trafficSplitB: 0.5,  // 50% traffic
});
```

Assign variants in your code:

```typescript
import { assignVariant } from "@gappy/core";

const variant = assignVariant(
  {
    key: "chat_entry_prompt_v1_vs_v2",
    variantAKey: "A",
    variantBKey: "B",
    trafficSplitA: 0.5,
    trafficSplitB: 0.5,
  },
  { sessionKey: "user-session-123" }
);

// Use variant to select prompt...
const prompt = variant === "A" ? PROMPT_V1 : PROMPT_V2;
```

### 4. Viewing the Dashboard

Navigate to:

```
http://localhost:3001/ai-quality
```

The dashboard shows:

- **Overview Cards**: Total responses, thumbs up rate, avg relevance, hallucination rate
- **Filters**: Date range, surface, request type, experiment key
- **Variant Comparison**: Side-by-side metrics for A/B tests
- **Issue Breakdown**: Low relevance, hallucinations, language mismatches
- **Worst Responses**: Detailed list of problematic responses for review

---

## 🧮 Quality Scoring Methodology

All quality signals are **deterministic heuristics** (no external LLM calls).

### Relevance Score (0–1)

- **How**: Token overlap between question and answer
- **Interpretation**: Higher = answer addresses the question better
- **Flag**: `LOW_RELEVANCE` if < 0.3

### Genericness Score (0–1)

- **How**:
  - Count generic phrases ("it depends", "many options")
  - Calculate unique word ratio
  - Penalize short, vague answers
- **Interpretation**: Higher = more generic/vague
- **Flag**: `VERY_GENERIC` if > 0.7

### Hallucination Risk Score (0–1)

- **How** (heuristic approximation):
  - Low relevance + long answer = higher risk
  - Numbers in answer not in question = potential fabrication
  - Proper nouns in answer not in question = potential fake names/places
- **Interpretation**: Higher = more suspected risk
- **Flag**: `MAYBE_HALLUCINATION` if > 0.7
- ⚠️ **Note**: This is a rough heuristic and cannot truly detect hallucinations

### Language Mismatch

- **How**: Compare expected locale with detected language (character-based)
- **Interpretation**: True if mismatch (e.g., locale="ja" but content is English)
- **Flag**: `LANGUAGE_MISMATCH` if true

---

## 🔒 Privacy & Security

### Data Handling

- **Truncation**: `userQuestion` limited to 500 chars, `aiResponse` to 2000 chars
- **Hashing**: SHA-256 hashes stored for de-duplication and debugging
- **No PII**: System does not log emails, payment info, or sensitive data
- **No Auth Data**: `userId` mostly null in pre-auth phase

### Performance

- **Logging**: Lightweight, fire-and-forget API calls
- **No Blocking**: Quality computation happens server-side after logging
- **Aggregations**: Admin APIs handle heavier queries

---

## 🧪 Testing & Validation

### Manual Testing

1. **Log a test response**:
   ```bash
   curl -X POST http://localhost:3000/api/ai-quality/response \
     -H "Content-Type: application/json" \
     -d '{
       "surface": "chat_entry",
       "requestType": "GAPTIME_RECOMMEND",
       "aiResponse": "You can visit Shibuya Crossing!",
       "userQuestion": "What to do in Shibuya?"
     }'
   ```

2. **Submit feedback**:
   ```bash
   curl -X POST http://localhost:3000/api/ai-quality/feedback \
     -H "Content-Type: application/json" \
     -d '{
       "responseId": "clx...",
       "thumb": "DOWN",
       "primaryReason": "NOT_RELEVANT"
     }'
   ```

3. **View dashboard**: Open `http://localhost:3001/ai-quality`

---

## 📈 Roadmap

### v1 (Current)

- ✅ Basic logging and feedback
- ✅ Heuristic quality signals
- ✅ A/B experiment tracking
- ✅ Admin dashboard

### v2 (Future)

- [ ] Time-series charts with trend analysis
- [ ] LLM-based quality evaluation (optional)
- [ ] Automated alerts for quality degradation
- [ ] Export to data warehouse for deeper analysis
- [ ] Multi-language support in dashboard
- [ ] Integration with prompt management system

---

## 🤝 Contributing

This is an internal Gappy tool. For issues or suggestions:

1. Review the code in this repo
2. Open an issue or PR with proposed changes
3. Tag @gappy-team for review

---

## 📝 License

Internal use only. Copyright © 2025 Gappy Inc.

---

## 💬 Support

For questions or help:

- **Slack**: `#ai-quality-monitor`
- **Email**: `dev@gappy.co` (internal)
- **Documentation**: This README + inline code comments (EN/JP)

---

## 🎯 Key Learnings

### Why Heuristics, Not LLMs?

- **Cost**: No additional API calls per response
- **Speed**: Instant evaluation (no network latency)
- **Determinism**: Same input = same output (debugging is easier)
- **Privacy**: No data sent to external services

### When to Use This System

- ✅ Monitoring production AI quality
- ✅ Comparing prompt variants in A/B tests
- ✅ Identifying responses for human review
- ✅ Tracking user satisfaction over time

### When NOT to Use

- ❌ Real-time response filtering (use guardrails instead)
- ❌ Guaranteed hallucination detection (heuristics are approximate)
- ❌ User-facing quality scores (this is internal only)

---

**Built with ❤️ by the Gappy Engineering Team**

このシステムは、Gappyのプロダクト品質向上とユーザー信頼性確保のために開発されました。
継続的な改善により、より良いAI体験を提供していきます。
