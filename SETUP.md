# Setup Guide - AI Response Quality Monitor

## 🚀 Quick Start (5 minutes)

### 1. Prerequisites

Ensure you have:

- **Node.js** 20+ installed ([download](https://nodejs.org/))
- **pnpm** installed: `npm install -g pnpm`
- **PostgreSQL** database running (local or remote)

### 2. Install Dependencies

```bash
# From project root
pnpm install
```

This will install dependencies for all packages and apps in the monorepo.

### 3. Database Setup

#### Option A: Local PostgreSQL

```bash
# Install PostgreSQL (macOS)
brew install postgresql@15
brew services start postgresql@15

# Create database
psql postgres
CREATE DATABASE gappy_dev;
\q
```

#### Option B: Docker PostgreSQL

```bash
docker run --name gappy-postgres \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=gappy_dev \
  -p 5432:5432 \
  -d postgres:15
```

### 4. Configure Environment

```bash
# Copy environment template
cp packages/db/.env.example packages/db/.env

# Edit with your database URL
nano packages/db/.env
```

Example `.env`:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/gappy_dev?schema=public"
```

### 5. Initialize Database

```bash
# Generate Prisma client
pnpm db:generate

# Push schema to database (for development)
pnpm db:push

# Or create migration (for production)
pnpm db:migrate
```

### 6. Start Development Servers

Open two terminal windows:

**Terminal 1 - Web App** (port 3000):
```bash
cd apps/web
pnpm dev
```

**Terminal 2 - Admin Dashboard** (port 3001):
```bash
cd apps/admin
pnpm dev
```

### 7. Verify Installation

Visit:
- **Admin Dashboard**: http://localhost:3001/ai-quality
- **API Health**: http://localhost:3000/api/ai-quality/response (should return 400 for GET)

---

## 📦 Monorepo Structure

```
AI-Response-Quality-Monitor-t27/
├── package.json              # Root workspace config
├── tsconfig.json             # TypeScript config
├── README.md                 # Main documentation
├── SETUP.md                  # This file
├── packages/
│   ├── core/                 # @gappy/core
│   │   ├── aiQualityMonitor.ts
│   │   ├── aiExperiments.ts
│   │   ├── index.ts
│   │   └── package.json
│   ├── db/                   # @gappy/db
│   │   ├── prisma/
│   │   │   └── schema.prisma
│   │   ├── aiQuality.ts
│   │   ├── index.ts
│   │   ├── .env              # Your local config
│   │   ├── .env.example
│   │   └── package.json
│   └── ui/                   # @gappy/ui
│       ├── index.tsx
│       └── package.json
└── apps/
    ├── web/                  # @gappy/web
    │   ├── app/
    │   │   └── api/ai-quality/
    │   ├── lib/
    │   ├── next.config.js
    │   └── package.json
    └── admin/                # @gappy/admin
        ├── app/
        │   ├── api/ai-quality/
        │   ├── (insight)/ai-quality/
        │   ├── layout.tsx
        │   └── globals.css
        ├── next.config.js
        ├── tailwind.config.js
        └── package.json
```

---

## 🧪 Testing the System

### Test 1: Log an AI Response

```bash
curl -X POST http://localhost:3000/api/ai-quality/response \
  -H "Content-Type: application/json" \
  -d '{
    "surface": "chat_entry",
    "requestType": "GAPTIME_RECOMMEND",
    "locale": "en",
    "userQuestion": "What can I do in Shibuya for 45 minutes?",
    "aiResponse": "You can visit the famous Shibuya Crossing, browse the stores at Shibuya 109, or grab a quick bite at one of the many restaurants.",
    "modelName": "gpt-4.1-mini",
    "promptVersion": "v1",
    "latencyMs": 1250
  }'
```

Expected response:
```json
{
  "id": "clx...",
  "success": true
}
```

### Test 2: Submit Feedback

Use the `id` from Test 1:

```bash
curl -X POST http://localhost:3000/api/ai-quality/feedback \
  -H "Content-Type: application/json" \
  -d '{
    "responseId": "clx...",
    "thumb": "UP"
  }'
```

Expected response:
```json
{
  "id": "cly...",
  "success": true
}
```

### Test 3: View Dashboard

Open http://localhost:3001/ai-quality

You should see:
- Total AI Responses: 1
- Thumbs Up Rate: 100%
- Quality scores
- Your test response in the "Worst Responses" section (if it had low scores)

---

## 🔧 Common Issues

### Issue: "Can't reach database server"

**Solution**: Check that PostgreSQL is running and `DATABASE_URL` is correct.

```bash
# Test connection
psql $DATABASE_URL

# If using Docker, check container
docker ps
docker logs gappy-postgres
```

### Issue: "Module not found: Can't resolve '@gappy/...'"

**Solution**: Rebuild workspace links.

```bash
pnpm install --force
```

### Issue: "Prisma Client not generated"

**Solution**: Generate the client.

```bash
cd packages/db
pnpm db:generate
```

### Issue: Port already in use

**Solution**: Kill the process or use a different port.

```bash
# Find process using port 3000
lsof -ti:3000 | xargs kill -9

# Or use different port
PORT=3002 pnpm dev
```

---

## 🌐 Deployment

### Environment Variables

For production, set:

```env
# packages/db/.env
DATABASE_URL="postgresql://user:pass@prod-db:5432/gappy_prod"

# Optional
NODE_ENV="production"
```

### Build for Production

```bash
# Build all apps
pnpm build

# Or build specific app
cd apps/admin
pnpm build
```

### Deploy Options

- **Vercel**: Recommended for Next.js apps
- **Railway**: Database + apps in one place
- **AWS/GCP**: Traditional cloud deployment

---

## 📚 Next Steps

1. **Read the [README](./README.md)** for full documentation
2. **Explore the code**:
   - Quality scoring logic: `packages/core/aiQualityMonitor.ts`
   - Database schema: `packages/db/prisma/schema.prisma`
   - Admin dashboard: `apps/admin/app/(insight)/ai-quality/page.tsx`
3. **Integrate into your app**:
   - Import `logAiResponse` and `sendAiFeedback` from `@gappy/web/lib/aiQualityClient`
   - Add feedback UI to your AI response components
4. **Create an A/B experiment**:
   - Use `createExperiment` from `@gappy/db/aiQuality`
   - Use `assignVariant` from `@gappy/core` in your code

---

## 🆘 Support

If you encounter issues:

1. Check this guide and the main [README](./README.md)
2. Review error logs in terminal
3. Verify database connection
4. Ask in Slack: `#ai-quality-monitor`

---

**Happy Monitoring! 📊**
