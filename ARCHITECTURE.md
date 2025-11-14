# Architecture Documentation

## AI Response Quality Monitor v1

### System Overview

The AI Response Quality Monitor is designed as a **lightweight, deterministic instrumentation layer** for tracking and evaluating AI response quality across the Gappy platform.

---

## Design Principles

### 1. Low Overhead

- **Fire-and-forget logging**: Client calls to log AI responses are non-blocking
- **No synchronous LLM calls**: All quality evaluation is done with local heuristics
- **Minimal payload**: Only essential metadata is transmitted

### 2. Privacy-First

- **Truncation**: User questions and AI responses are truncated before storage
- **Hashing**: SHA-256 hashes provide privacy-preserving identifiers
- **No PII**: System explicitly avoids logging emails, payment data, or other sensitive information

### 3. Deterministic Evaluation

- **Pure functions**: All quality scoring functions are deterministic
- **No external dependencies**: Quality signals computed locally without API calls
- **Reproducible**: Same input always produces same output

### 4. Experiment-Friendly

- **A/B variant assignment**: Deterministic per-session variant assignment
- **Traffic splitting**: Configurable percentage splits (e.g., 50/50, 70/30)
- **Isolation**: Variants are tracked independently

---

## Architecture Layers

### Layer 1: Core Logic (`@gappy/core`)

**Purpose**: Pure business logic for quality evaluation and experiments

**Components**:

- `aiQualityMonitor.ts`:
  - Quality signal computation (relevance, genericness, hallucination risk)
  - Text utilities (truncation, hashing, tokenization)
  - Language detection

- `aiExperiments.ts`:
  - Variant assignment (deterministic hash-based)
  - Traffic splitting logic
  - Experiment validation

**Key Design Decisions**:

- ✅ **Pure TypeScript**: No database, no external APIs
- ✅ **Stateless functions**: Easy to test and reason about
- ✅ **Bilingual comments**: English + Japanese for team collaboration

### Layer 2: Database (`@gappy/db`)

**Purpose**: Data persistence and access patterns

**Schema Design**:

```prisma
AiResponseLog (1) ←→ (N) AiFeedbackEvent
AiExperimentConfig (standalone)
```

**Key Design Decisions**:

- **Single log table**: All AI responses in one table with surface/type fields
- **Denormalized feedback**: Latest feedback copied to parent log for fast queries
- **JSON flags**: Flexible issue flagging without schema changes
- **Indexes**: Optimized for common queries (createdAt, surface, experimentKey)

**Data Access Layer** (`aiQuality.ts`):

- High-level functions that combine core logic with database operations
- Automatic quality signal computation during logging
- Aggregation helpers for analytics

### Layer 3: Web API (`@gappy/web`)

**Purpose**: Expose logging and feedback endpoints

**Endpoints**:

- `POST /api/ai-quality/response`: Log an AI response
- `POST /api/ai-quality/feedback`: Submit user feedback

**Key Design Decisions**:

- ✅ **REST-style**: Simple POST endpoints with JSON payloads
- ✅ **Validation**: Required fields checked before processing
- ✅ **Error handling**: Graceful degradation (log errors, don't crash)
- ✅ **CORS-ready**: OPTIONS handler for cross-origin requests

### Layer 4: Admin API (`@gappy/admin`)

**Purpose**: Analytics and reporting endpoints

**Endpoints**:

- `GET /api/ai-quality/summary`: Aggregate metrics with filters
- `GET /api/ai-quality/worst`: List of problematic responses

**Key Design Decisions**:

- ✅ **Date-range required**: All queries must specify time bounds (performance)
- ✅ **Optional filters**: Surface, request type, experiment key
- ✅ **Limit protection**: Maximum 500 results to prevent abuse
- ✅ **Computed metrics**: Aggregations done in TypeScript (not SQL) for flexibility

### Layer 5: Admin Dashboard (`@gappy/admin`)

**Purpose**: Visual interface for monitoring and review

**Components**:

- **Filter controls**: Date range, surface, request type, experiment
- **Overview cards**: High-level metrics at a glance
- **Variant comparison**: Side-by-side A/B test results
- **Issue breakdown**: Category-wise problem rates
- **Worst responses table**: Detailed list for human review
- **Detail modal**: Full context for individual responses

**Key Design Decisions**:

- ✅ **Client-side rendering**: React + Next.js App Router
- ✅ **Real-time updates**: Re-fetch on filter changes
- ✅ **Responsive design**: Tailwind CSS for mobile/desktop
- ✅ **Bilingual UI**: Labels in English with Japanese glosses

---

## Quality Scoring Heuristics

### Why Heuristics Instead of LLMs?

| Criterion | Heuristics | LLM-based |
|-----------|------------|-----------|
| **Latency** | <1ms | 500-2000ms |
| **Cost** | $0 | $0.01-0.10 per eval |
| **Determinism** | Yes | No (stochastic) |
| **Privacy** | Full control | Data sent externally |
| **Debugging** | Easy | Opaque |

**Conclusion**: For internal monitoring at scale, heuristics are the better choice.

### Relevance Score Algorithm

```typescript
relevanceScore = |questionTokens ∩ answerTokens| / |questionTokens|
```

**Rationale**:
- Simple token overlap is a strong proxy for topic relevance
- Doesn't require training data or models
- Works across languages (with limitations)

**Limitations**:
- May miss semantic relevance (synonyms, paraphrases)
- Sensitive to stop words (not filtered in v1)

### Genericness Score Algorithm

```typescript
genericnessScore = f(genericPhraseCount, uniqueWordRatio, length)
```

**Factors**:
1. **Generic phrases**: Presence of vague terms ("it depends", "many options")
2. **Unique word ratio**: Low ratio = repetitive/generic
3. **Length penalty**: Very short answers without specifics

**Rationale**:
- Generic responses are a common AI failure mode
- Easy to detect with pattern matching
- Helps identify "template-like" answers

### Hallucination Risk Score Algorithm

```typescript
hallucinationRisk = f(relevance, numbersNotInQuestion, properNounsNotInQuestion)
```

**Factors**:
1. **Low relevance + long answer**: Off-topic rambling is risky
2. **Unmatched numbers**: Potential fabricated statistics
3. **Unmatched proper nouns**: Potential fake names/places

**Rationale**:
- Hallucinations often introduce specific details not in the question
- Numbers and names are common fabrication targets
- Combines multiple weak signals for better accuracy

**Limitations**:
- ⚠️ **Cannot truly detect hallucinations**: This is a heuristic approximation
- May flag legitimate answers with new information
- Requires human review for confirmation

---

## A/B Experiment Design

### Variant Assignment Algorithm

```typescript
hash = SHA256(experimentKey + sessionKey)
value = normalize(hash) → [0, 1)
variant = value < trafficSplitA ? "A" : "B"
```

**Properties**:
- ✅ **Deterministic**: Same session always gets same variant
- ✅ **Uniform distribution**: Hash ensures even traffic split
- ✅ **Independent**: Different experiments don't interfere

### Metrics Per Variant

- **User satisfaction**: Thumbs up rate, average rating
- **Quality scores**: Avg relevance, hallucination risk
- **Performance**: Response count, average latency
- **Issues**: Low relevance rate, language mismatch rate

### Statistical Significance

v1 does **not** include significance testing. Future versions could add:
- Chi-squared test for thumbs up rate
- T-test for average scores
- Minimum sample size warnings

---

## Performance Considerations

### Write Path (Logging)

1. Client → POST /api/ai-quality/response
2. Validate payload (5ms)
3. Compute quality signals (10ms)
4. Insert to database (20ms)
5. Return response ID (total: ~35ms)

**Optimization**: Could be made async with a queue (e.g., Redis + worker)

### Read Path (Dashboard)

1. Client → GET /api/ai-quality/summary
2. Query database (50-200ms depending on date range)
3. Compute aggregations in TypeScript (10ms)
4. Return JSON (total: ~100-250ms)

**Optimization**: Add caching layer (Redis) for repeated queries

### Database Indexes

```sql
-- Fast time-range queries
CREATE INDEX idx_response_log_created ON AiResponseLog(createdAt);

-- Fast surface filtering
CREATE INDEX idx_response_log_surface ON AiResponseLog(surface);

-- Fast experiment queries
CREATE INDEX idx_response_log_experiment ON AiResponseLog(experimentKey, variantKey);

-- Fast feedback queries
CREATE INDEX idx_response_log_thumb ON AiResponseLog(latestThumb);
```

---

## Security Considerations

### Data Protection

- **No plaintext sensitive data**: Truncation + hashing for privacy
- **No user authentication data**: System operates on anonymous logs
- **Access control**: Admin dashboard requires authentication (to be implemented)

### API Security

- **Rate limiting**: Should be added in production (not in v1)
- **Input validation**: All endpoints validate required fields
- **SQL injection**: Prevented by Prisma's parameterized queries

### Privacy Compliance

- **GDPR**: Users can request deletion by sessionKey (to be implemented)
- **Data retention**: Should implement TTL on old logs (e.g., 90 days)

---

## Extensibility

### Adding New Quality Signals

1. Add function to `packages/core/aiQualityMonitor.ts`
2. Update `AiQualitySignals` type
3. Add column to `AiResponseLog` in `schema.prisma`
4. Run `pnpm db:migrate`
5. Update dashboard to display new signal

### Adding New Surfaces

1. Add surface type to `AiSurface` enum in core
2. Log responses with new surface value
3. Update dashboard surface filter

### Integrating External LLM Evaluations

Future enhancement:

```typescript
// Optional async evaluation
export async function evaluateWithLLM(
  question: string,
  answer: string
): Promise<LlmQualityScore> {
  // Call evaluation LLM
  // Return accuracy, hallucination, relevance scores
}

// Run after logging for subset of responses
```

---

## Testing Strategy

### Unit Tests

- Core quality functions (`computeQualitySignals`)
- Variant assignment (`assignVariant`)
- Text utilities (`truncateForLogging`, `hashTextForLogging`)

### Integration Tests

- API endpoints (POST /response, POST /feedback)
- Database operations (create, query, aggregate)

### End-to-End Tests

- Full flow: log → feedback → dashboard display
- Experiment tracking: variant assignment → metric calculation

### Manual Testing

- Dashboard usability
- Edge cases (empty responses, very long text)
- Multi-language support

---

## Monitoring the Monitor

### Health Checks

- Database connection: `prisma.$queryRaw('SELECT 1')`
- API availability: Ping endpoints
- Queue depth: If using async processing

### Alerts

- High error rate on logging endpoint
- Database connection failures
- Sudden spike in hallucination risk scores

### Metrics

- Responses logged per day
- Feedback submission rate
- Average quality scores over time
- Dashboard load times

---

## Future Enhancements

### v1.1 (Short-term)

- [ ] Add TypeScript strict mode
- [ ] Add unit tests for core functions
- [ ] Add rate limiting to API endpoints
- [ ] Add loading states to dashboard

### v2.0 (Medium-term)

- [ ] Time-series charts (using recharts)
- [ ] Export to CSV/JSON
- [ ] Email alerts for quality degradation
- [ ] LLM-based evaluation (optional)
- [ ] Multi-language dashboard UI

### v3.0 (Long-term)

- [ ] Real-time streaming dashboard
- [ ] Machine learning-based quality prediction
- [ ] Integration with prompt management system
- [ ] Automated prompt improvement suggestions

---

## References

- Prisma: https://www.prisma.io/docs
- Next.js: https://nextjs.org/docs
- Tailwind CSS: https://tailwindcss.com/docs
- Recharts: https://recharts.org/

---

**Document Version**: 1.0
**Last Updated**: 2025-01-14
**Maintainer**: Gappy Engineering Team
