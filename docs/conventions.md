# Code Conventions

Rules for all agents (Planner, Builder, Reviewer) and human contributors.

## TypeScript

- Strict mode (`strict: true` in tsconfig.json)
- No `any` types — use `unknown` and narrow
- No implicit returns
- Prefer `const` over `let`
- Use template literals over string concatenation

## Formatting

- ESLint + Prettier enforced in CI
- Formatting is not debatable — run `npm run lint` before committing

## File Organization

- `src/app/` — Next.js pages and API routes (App Router)
- `src/lib/` — Shared libraries, organized by domain
- `src/components/` — React components
- `tests/` — Test files mirror src/ structure

## Naming

- Files: kebab-case (`user-profile.ts`)
- Components: PascalCase (`UserProfile.tsx`)
- Functions/variables: camelCase
- Constants: UPPER_SNAKE_CASE
- Types/interfaces: PascalCase

## Git

- Branch names: `feature/TASK-ID-short-description`
- Commit messages: `[TASK-ID] What changed and why`
- One branch per task, one agent per branch
- Max 24-hour branch lifetime

## Security

- No raw SQL — always use Supabase client with RLS
- No hardcoded secrets — use environment variables
- No user input in SQL/HTML without sanitization
- CORS restricted to app domain
- Rate limiting on public API routes

## Dependencies

- No new dependencies without justification in the Task Spec
- Lock file always committed
- Audit monthly for vulnerabilities
