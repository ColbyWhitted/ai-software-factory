# Architecture Decisions Log

Record significant architecture decisions here. Append new entries at the bottom.

## ADR-001: Three-Agent Pipeline (2026-03-27)

**Decision:** The factory uses three specialized agents (Planner, Builder, Reviewer) rather than a single general-purpose agent.

**Rationale:** Separation of concerns prevents the same model from both writing and approving code. The Reviewer must always be a different model instance than the Builder to ensure independence.

## ADR-002: Claude Code / Sonnet as Primary Builder (2026-03-27)

**Decision:** The Builder defaults to Claude Code / Sonnet (~80% of runs), with Codex GPT-5.4 as escalation (~15%) and Opus as rare escalation (~5%).

**Rationale:** The Codex budget (~33 msgs per 5-hr window on OpenAI Plus) is too tight for primary Builder use. Claude Sonnet has abundant hours (140-280 hrs/week via Anthropic Max). Codex is reserved for complex refactors and debugging after Sonnet failures.

## ADR-003: Inngest for Durable Workflows (2026-03-27)

**Decision:** Use Inngest for pipeline orchestration. Approved by project owner.

**Rationale:** Durable execution, retries, scheduling, and observability without self-managing Redis. Free tier handles MVP scale. Migration path to self-hosted BullMQ exists if needed.

## ADR-004: Supabase for Database + Auth (2026-03-27)

**Decision:** Use Supabase (managed PostgreSQL + Auth + Storage). Approved by project owner.

**Rationale:** Postgres + Auth + RLS in one service. Free tier sufficient for MVP. Migration path to raw Postgres is clean since Supabase is Postgres underneath.
