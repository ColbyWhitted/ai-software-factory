import { inngest } from "./orchestrator";

/**
 * Pipeline Step 1: Planning
 * Triggered when a new task is submitted.
 * Planner reads the request and produces a Task Spec.
 */
export const planTask = inngest.createFunction(
  {
    id: "plan-task",
    triggers: [{ event: "factory/task.submitted" }],
  },
  async ({ event, step }) => {
    const { request } = event.data as {
      projectId: string;
      request: string;
      priority?: string;
    };

    // Step 1: Generate task ID
    const taskId = await step.run("generate-task-id", async () => {
      const timestamp = Date.now().toString(36);
      return `TSK-${timestamp}`;
    });

    // Step 2: Call Planner agent
    const taskSpec = await step.run("call-planner", async () => {
      // TODO: Call Claude Sonnet with planner prompt + request
      return {
        task_id: taskId,
        title: request.slice(0, 100),
        goal: request,
        status: "planned",
        estimated_complexity: "medium",
        human_approval_required: false,
      };
    });

    // Step 3: Store task spec in database
    await step.run("store-task-spec", async () => {
      // TODO: Store in Supabase runs table
      console.log(`Task spec created: ${taskId}`);
    });

    // Step 4: Emit event for Builder
    await step.sendEvent("trigger-builder", {
      name: "factory/planning.complete",
      data: {
        runId: taskId,
        taskSpec,
      },
    });

    return { taskId, taskSpec };
  }
);

/**
 * Pipeline Step 2: Building
 * Triggered when planning is complete.
 * Builder implements the Task Spec on a feature branch.
 */
export const buildTask = inngest.createFunction(
  {
    id: "build-task",
    triggers: [{ event: "factory/planning.complete" }],
  },
  async ({ event, step }) => {
    const { runId, taskSpec } = event.data as {
      runId: string;
      taskSpec: Record<string, unknown>;
    };

    const title = (taskSpec.title as string) || "untitled";

    // Step 1: Create feature branch
    const branch = await step.run("create-branch", async () => {
      const branchName = `feature/${runId}-${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 40)}`;
      // TODO: git checkout -b branchName
      return branchName;
    });

    // Step 2: Call Builder agent
    const buildReport = await step.run("call-builder", async () => {
      // TODO: Call Claude Code / Sonnet with builder prompt + task spec
      return {
        task_id: runId,
        branch,
        files_changed: [] as string[],
        tests_added: [] as string[],
        tests_run: "pending" as const,
        self_confidence: "medium" as const,
        local_verification: {
          lint: "pending",
          typecheck: "pending",
          tests: "pending",
          security: "pending",
        },
      };
    });

    // Step 3: Run local verification
    await step.run("local-verification", async () => {
      // TODO: Run lint, typecheck, tests locally
      console.log(`Local verification for ${runId}`);
    });

    // Step 4: Open PR
    const prNumber = await step.run("open-pr", async () => {
      // TODO: git push + create PR via GitHub API
      return 0;
    });

    // Step 5: Emit event (CI will trigger review after passing)
    await step.sendEvent("trigger-review", {
      name: "factory/building.complete",
      data: {
        runId,
        buildReport,
        prNumber,
        branch,
      },
    });

    return { runId, branch, prNumber, buildReport };
  }
);

/**
 * Pipeline Step 3: Review
 * Triggered when building is complete and CI passes.
 * Reviewer checks the PR against the 9-point rubric.
 */
export const reviewTask = inngest.createFunction(
  {
    id: "review-task",
    triggers: [{ event: "factory/building.complete" }],
  },
  async ({ event, step }) => {
    const { runId, prNumber } = event.data as {
      runId: string;
      buildReport: Record<string, unknown>;
      prNumber: number;
      branch: string;
    };

    // Step 1: Wait for CI to pass
    const ciPassed = await step.waitForEvent("wait-for-ci", {
      event: "factory/ci.complete",
      match: "data.runId",
      timeout: "30m",
    });

    if (!ciPassed || !(ciPassed.data as { passed: boolean }).passed) {
      return { runId, verdict: "rejected", reason: "CI failed" };
    }

    // Step 2: Call Reviewer agent
    const reviewReport = await step.run("call-reviewer", async () => {
      // TODO: Call Claude Sonnet or Codex with reviewer prompt + PR diff
      return {
        task_id: runId,
        pr_number: prNumber,
        verdict: "approved" as const,
        checklist: {
          spec_adherence: "pass",
          scope_creep: "pass",
          security: "pass",
          prompt_injection: "pass",
          idempotency: "pass",
          migration_safety: "pass",
          cost_regression: "pass",
          governance: "pass",
          ux_correctness: "pass",
        },
        issues: [] as string[],
        retry_allowed: true,
        retry_budget_remaining: 2,
      };
    });

    // Step 3: Handle verdict
    await step.run("handle-verdict", async () => {
      if (reviewReport.verdict === "approved") {
        console.log(`PR #${prNumber} approved for ${runId}`);
      } else {
        console.log(`PR #${prNumber} needs attention for ${runId}`);
      }
    });

    return { runId, verdict: reviewReport.verdict, reviewReport };
  }
);
