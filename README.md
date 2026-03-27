# AI Software Factory

A 3-agent pipeline that produces production-ready web applications. Three specialized AI agents (Planner, Builder, Reviewer) collaborate through structured artifacts, deterministic CI gates, and human approval checkpoints.

## How It Works

```
IDEA → SPEC → CODE → REVIEW → TEST → DEPLOY
```

1. **Planner** reads a natural-language request and produces a structured Task Spec
2. **Builder** implements the Task Spec on a feature branch, runs local verification, opens a PR
3. **Reviewer** checks the PR against a 9-point rubric and approves, requests changes, or rejects
4. **CI Gates** enforce lint, typecheck, tests, and security scans — CI is truth
5. **Human Gate** for architecture, auth, data model, or cost changes
6. Approved PRs merge to main and deploy automatically

## Tech Stack

- **Framework:** Next.js 15 + TypeScript + Tailwind CSS 4
- **Database:** Supabase (managed PostgreSQL + Auth + Storage)
- **Workflows:** Inngest (durable execution, retries, scheduling)
- **Hosting:** Vercel
- **Testing:** Vitest (unit/integration) + Playwright (E2E)
- **CI/CD:** GitHub Actions

## Getting Started

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase and Inngest credentials

# Run development server
npm run dev

# Run tests
npm test

# Lint
npm run lint
```

## Project Structure

```
ai-software-factory/
├── src/                    # Next.js application
│   ├── app/                # App Router pages and API routes
│   ├── lib/                # Shared libraries
│   │   ├── agents/         # Agent orchestration and routing
│   │   ├── governance/     # Trust, safety, and approval flows
│   │   └── db/             # Database client and schema
│   └── components/         # React components
├── factory/                # Factory tooling (the pipeline itself)
│   ├── planner/            # Planner agent prompts and config
│   ├── builder/            # Builder agent prompts and config
│   ├── reviewer/           # Reviewer agent prompts and rubric
│   └── templates/          # Task Spec, Build Report, Review Report templates
├── tests/                  # Test suites
│   ├── unit/               # Vitest unit tests
│   ├── integration/        # Integration tests
│   └── e2e/                # Playwright E2E tests
├── docs/                   # Documentation
│   ├── architecture.md     # Architecture decisions log
│   └── conventions.md      # Code conventions for agents
└── .github/workflows/      # CI/CD pipelines
```

## Pipeline Roles

### Planner (Claude Sonnet)
Reads requests, produces structured Task Specs with acceptance criteria, test plans, risks, and rollback paths. Escalates to Opus for ambiguous or high-risk tasks.

### Builder (Claude Code / Sonnet, with Codex escalation)
Primary: Claude Code / Sonnet (~80% of runs). Escalation: Codex GPT-5.4 (~15%) for complex refactors or debugging. Rare: Opus (~5%) for architecture-level issues. One branch per task, max 24-hour branch lifetime.

### Reviewer (Claude Sonnet or Codex)
Always a different model than the Builder. Checks against a 9-point rubric: spec adherence, scope creep, security, prompt injection, idempotency, migration safety, cost regression, governance, UX correctness. Max 2 retries per task.

## License

MIT
