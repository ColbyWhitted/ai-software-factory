# Build Report Template

```yaml
task_id: "TSK-001"
branch: "feature/TSK-001-user-login"
pr_number: 1

diff_summary: "Added login page, auth service, and Supabase session management"

files_changed:
  - src/app/(auth)/login/page.tsx
  - src/lib/auth/service.ts
  - tests/unit/auth.test.ts

tests_added:
  - "auth service returns token on valid credentials"
  - "login page renders form fields"

tests_run: pass

open_questions:
  - "Should we store session in cookie or localStorage?"

self_confidence: medium

local_verification:
  lint: pass
  typecheck: pass
  tests: pass
  security: pass
```
