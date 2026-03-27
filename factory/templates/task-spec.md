# Task Spec Template

```yaml
task_id: "TSK-001"
title: "One-line description"
goal: "What success looks like"
user_story: "As a [role], I want [action], so that [benefit]"

scope:
  files_likely_touched:
    - src/app/example/page.tsx
  modules_affected:
    - auth
    - dashboard

acceptance_criteria:
  - "User can log in with email/password"
  - "Session persists across page refresh"

test_plan:
  unit_tests:
    - "auth service returns token on valid credentials"
  integration_tests:
    - "login flow creates Supabase session"
  e2e_tests:
    - "user completes login and sees dashboard"

constraints:
  - "Must use Supabase Auth (no custom auth)"
  - "No external dependencies beyond approved stack"

risks:
  - severity: medium
    description: "OAuth redirect may not work in dev"
    mitigation: "Test with local Supabase emulator"

out_of_scope:
  - "Social login (Google, GitHub) — future task"
  - "Password reset flow — separate task"

rollback_note: "Revert PR and drop auth-related migrations"
estimated_complexity: medium
human_approval_required: true
```
