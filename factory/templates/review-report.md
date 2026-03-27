# Review Report Template

```yaml
task_id: "TSK-001"
pr_number: 1

verdict: approved  # approved | request_changes | rejected

checklist:
  spec_adherence: pass
  scope_creep: pass
  security: pass
  prompt_injection: pass
  idempotency: pass
  migration_safety: pass
  cost_regression: pass
  governance: pass
  ux_correctness: pass

issues: []
  # - severity: medium
  #   criterion: security
  #   evidence: "Raw SQL query on line 45"
  #   fix_instruction: "Use Supabase client with RLS instead"

retry_allowed: true
retry_budget_remaining: 2
```
