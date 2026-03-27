import { inngest } from "./orchestrator";
import { callClaude, loadPrompt } from "./claude";
import { selectModel } from "./router";
import {
  createRun,
  updateRunStatus,
  createStep,
  completeStep,
  createArtifact,
} from "../db/queries";
import {
  createBranch,
  commitAll,
  pushBranch,
  getFileTree,
} from "../git/operations";
import { createPR, getPRDiff, postReviewComment, mergePR } from "../github/client";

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
    const { projectId, request, priority } = event.data as {
      projectId: string;
      request: string;
      priority?: string;
    };

    const complexity = (priority as "low" | "medium" | "high") || "medium";

    // Step 1: Generate task ID and create DB run
    const { taskId, runId } = await step.run("create-run", async () => {
      const timestamp = Date.now().toString(36);
      const taskId = `TSK-${timestamp}`;
      const run = await createRun(projectId, taskId, request.slice(0, 200));
      return { taskId, runId: run.id };
    });

    // Step 2: Update status to planning
    await step.run("set-planning-status", async () => {
      await updateRunStatus(runId, "planning");
    });

    // Step 3: Call Planner agent
    const taskSpec = await step.run("call-planner", async () => {
      const stepRecord = await createStep(runId, "planner", "generate-task-spec");
      const model = selectModel({ role: "planner", complexity, retryCount: 0 });
      const systemPrompt = loadPrompt("planner/prompt.md");
      const taskSpecTemplate = loadPrompt("templates/task-spec.md");

      const userMessage = `## Request\n${request}\n\n## Task Spec Template\nProduce output following this structure:\n${taskSpecTemplate}\n\nOutput the task spec as a JSON object matching the template fields. Use task_id: "${taskId}".`;

      const response = await callClaude({
        systemPrompt,
        userMessage,
        model,
      });

      // Parse the response — expect JSON in the response
      let parsed: Record<string, unknown>;
      try {
        const jsonMatch = response.text.match(/```(?:json)?\s*([\s\S]*?)```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : response.text;
        parsed = JSON.parse(jsonStr.trim());
      } catch {
        // If JSON parsing fails, structure it manually
        parsed = {
          task_id: taskId,
          title: request.slice(0, 100),
          goal: request,
          raw_planner_output: response.text,
          estimated_complexity: complexity,
          human_approval_required: false,
        };
      }

      await completeStep(
        stepRecord.id,
        parsed,
        response.model,
        response.inputTokens,
        response.outputTokens,
        response.durationMs
      );

      await createArtifact(runId, stepRecord.id, "task_spec", parsed);

      return { ...parsed, task_id: taskId };
    });

    // Step 4: Update run with task spec
    await step.run("store-task-spec", async () => {
      await updateRunStatus(runId, "planning", { task_spec: taskSpec });
    });

    // Step 5: Emit event for Builder
    await step.sendEvent("trigger-builder", {
      name: "factory/planning.complete",
      data: {
        runId,
        taskSpec,
      },
    });

    return { taskId, runId, taskSpec };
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

    const taskId = (taskSpec.task_id as string) || "unknown";
    const title = (taskSpec.title as string) || "untitled";
    const repoPath = process.env.TARGET_REPO_PATH || process.cwd();

    // Step 1: Update status
    await step.run("set-building-status", async () => {
      await updateRunStatus(runId, "building");
    });

    // Step 2: Create feature branch
    const branch = await step.run("create-branch", async () => {
      const branchName = `feature/${taskId}-${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 40)}`;
      await createBranch(repoPath, branchName);
      return branchName;
    });

    // Step 3: Call Builder agent to generate code
    const buildResult = await step.run("call-builder", async () => {
      const stepRecord = await createStep(runId, "builder", "generate-code");
      const model = selectModel({
        role: "builder",
        complexity: (taskSpec.estimated_complexity as "low" | "medium" | "high") || "medium",
        retryCount: 0,
      });
      const systemPrompt = loadPrompt("builder/prompt.md");

      // Gather codebase context
      const files = await getFileTree(repoPath);
      const fileTree = files.join("\n");

      const userMessage = `## Task Spec\n\`\`\`json\n${JSON.stringify(taskSpec, null, 2)}\n\`\`\`\n\n## Repository File Tree\n\`\`\`\n${fileTree}\n\`\`\`\n\nImplement the task spec. For each file you need to create or modify, output:\n\n### FILE: <path>\n\`\`\`\n<full file content>\n\`\`\`\n\nInclude ALL files needed. Output ONLY the file blocks — no explanation outside them.`;

      const response = await callClaude({
        systemPrompt,
        userMessage,
        model,
        maxTokens: 8192,
      });

      await completeStep(
        stepRecord.id,
        { raw_output_length: response.text.length },
        response.model,
        response.inputTokens,
        response.outputTokens,
        response.durationMs
      );

      return { text: response.text, model: response.model };
    });

    // Step 4: Apply code changes
    const filesChanged = await step.run("apply-changes", async () => {
      const { writeFileSync, mkdirSync } = await import("fs");
      const { dirname, join } = await import("path");

      // Parse file blocks from builder output
      const filePattern = /### FILE:\s*(.+?)\s*\n```(?:\w+)?\s*\n([\s\S]*?)```/g;
      const changed: string[] = [];
      let match;

      while ((match = filePattern.exec(buildResult.text)) !== null) {
        const filePath = match[1].trim();
        const content = match[2];
        const fullPath = join(repoPath, filePath);

        mkdirSync(dirname(fullPath), { recursive: true });
        writeFileSync(fullPath, content, "utf-8");
        changed.push(filePath);
      }

      return changed;
    });

    // Step 5: Run local verification
    const verification = await step.run("local-verification", async () => {
      const { execSync } = await import("child_process");
      const results: Record<string, string> = {};

      for (const cmd of ["npx eslint . --max-warnings 0", "npx tsc --noEmit", "npm test"]) {
        try {
          execSync(cmd, { cwd: repoPath, timeout: 60000, stdio: "pipe" });
          results[cmd.split(" ")[0]] = "pass";
        } catch (err) {
          const e = err as { stderr?: Buffer };
          results[cmd.split(" ")[0]] = `fail: ${e.stderr?.toString().slice(0, 500) || "unknown error"}`;
        }
      }

      return results;
    });

    // Step 6: Commit and push
    const commitHash = await step.run("commit-and-push", async () => {
      const hash = await commitAll(repoPath, `feat(${taskId}): ${title}`);
      await pushBranch(repoPath, branch);
      return hash;
    });

    // Step 7: Create PR
    const prNumber = await step.run("open-pr", async () => {
      const owner = process.env.GITHUB_REPO_OWNER || "";
      const repo = process.env.GITHUB_REPO_NAME || "";

      const prBody = [
        `## Task: ${taskId}`,
        `**Goal:** ${taskSpec.goal || title}`,
        "",
        "### Files Changed",
        ...filesChanged.map((f) => `- \`${f}\``),
        "",
        "### Local Verification",
        ...Object.entries(verification).map(([k, v]) => `- ${k}: ${v}`),
        "",
        "*Generated by AI Software Factory*",
      ].join("\n");

      const pr = await createPR(owner, repo, branch, `feat(${taskId}): ${title}`, prBody);
      return pr.number;
    });

    // Step 8: Store build report
    await step.run("store-build-report", async () => {
      const buildReport = {
        task_id: taskId,
        branch,
        commit: commitHash,
        files_changed: filesChanged,
        verification,
        builder_model: buildResult.model,
        pr_number: prNumber,
      };

      await updateRunStatus(runId, "building", {
        build_report: buildReport,
        branch_name: branch,
        pr_number: prNumber,
      });

      await createArtifact(runId, null, "build_report", buildReport);
    });

    // Step 9: Emit event for reviewer
    await step.sendEvent("trigger-review", {
      name: "factory/building.complete",
      data: {
        runId,
        buildReport: {
          task_id: taskId,
          branch,
          files_changed: filesChanged,
          verification,
          builder_model: buildResult.model,
        },
        prNumber,
        branch,
      },
    });

    return { runId, branch, prNumber, filesChanged };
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
    const { runId, prNumber, buildReport } = event.data as {
      runId: string;
      buildReport: Record<string, unknown>;
      prNumber: number;
      branch: string;
    };

    const builderModel = (buildReport.builder_model as string) || "claude-sonnet-4-6";

    // Step 1: Update status
    await step.run("set-reviewing-status", async () => {
      await updateRunStatus(runId, "reviewing");
    });

    // Step 2: Wait for CI to pass
    const ciPassed = await step.waitForEvent("wait-for-ci", {
      event: "factory/ci.complete",
      match: "data.runId",
      timeout: "30m",
    });

    if (!ciPassed || !(ciPassed.data as { passed: boolean }).passed) {
      await step.run("handle-ci-failure", async () => {
        await updateRunStatus(runId, "failed", {
          review_report: { verdict: "rejected", reason: "CI failed" },
        });
      });
      return { runId, verdict: "rejected", reason: "CI failed" };
    }

    // Step 3: Get PR diff and call Reviewer agent
    const reviewReport = await step.run("call-reviewer", async () => {
      const stepRecord = await createStep(runId, "reviewer", "review-pr");

      const owner = process.env.GITHUB_REPO_OWNER || "";
      const repo = process.env.GITHUB_REPO_NAME || "";
      const diff = await getPRDiff(owner, repo, prNumber);

      // Select a different model than the builder
      const model = selectModel({
        role: "reviewer",
        complexity: "medium",
        retryCount: 0,
        builderModel: builderModel as "claude-sonnet-4-6" | "claude-opus-4-6" | "codex-gpt-5.4" | "codex-mini-5.1",
      });

      const systemPrompt = loadPrompt("reviewer/prompt.md");
      const userMessage = `## Build Report\n\`\`\`json\n${JSON.stringify(buildReport, null, 2)}\n\`\`\`\n\n## PR Diff\n\`\`\`diff\n${diff.slice(0, 50000)}\n\`\`\`\n\nReview this PR against the 9-point rubric. Output a JSON review report:\n\`\`\`json\n{\n  "verdict": "approved" | "request_changes" | "rejected",\n  "checklist": {\n    "spec_adherence": "pass" | "fail",\n    "scope_creep": "pass" | "fail",\n    "security": "pass" | "fail",\n    "prompt_injection": "pass" | "fail",\n    "idempotency": "pass" | "fail",\n    "migration_safety": "pass" | "fail",\n    "cost_regression": "pass" | "fail",\n    "governance": "pass" | "fail",\n    "ux_correctness": "pass" | "fail"\n  },\n  "issues": ["list of specific issues"],\n  "summary": "one paragraph summary"\n}\n\`\`\``;

      const response = await callClaude({
        systemPrompt,
        userMessage,
        model,
      });

      // Parse review report
      let parsed: Record<string, unknown>;
      try {
        const jsonMatch = response.text.match(/```(?:json)?\s*([\s\S]*?)```/);
        const jsonStr = jsonMatch ? jsonMatch[1] : response.text;
        parsed = JSON.parse(jsonStr.trim());
      } catch {
        parsed = {
          verdict: "request_changes",
          raw_reviewer_output: response.text,
          issues: ["Could not parse structured review — manual review needed"],
        };
      }

      await completeStep(
        stepRecord.id,
        parsed,
        response.model,
        response.inputTokens,
        response.outputTokens,
        response.durationMs
      );

      await createArtifact(runId, stepRecord.id, "review_report", parsed);

      return parsed;
    });

    // Step 4: Handle verdict
    const verdict = (reviewReport.verdict as string) || "request_changes";

    await step.run("handle-verdict", async () => {
      const owner = process.env.GITHUB_REPO_OWNER || "";
      const repo = process.env.GITHUB_REPO_NAME || "";

      // Post review as PR comment
      const summary = (reviewReport.summary as string) || JSON.stringify(reviewReport.checklist);
      await postReviewComment(
        owner,
        repo,
        prNumber,
        `## AI Review Report\n\n**Verdict:** ${verdict}\n\n${summary}\n\n${
          (reviewReport.issues as string[])?.length
            ? "### Issues\n" + (reviewReport.issues as string[]).map((i) => `- ${i}`).join("\n")
            : ""
        }`
      );

      if (verdict === "approved") {
        await mergePR(owner, repo, prNumber);
        await updateRunStatus(runId, "merged", { review_report: reviewReport });
      } else if (verdict === "rejected") {
        await updateRunStatus(runId, "rejected", { review_report: reviewReport });
      } else {
        // request_changes — increment retry, re-trigger builder
        await updateRunStatus(runId, "building", {
          review_report: reviewReport,
          retry_count: ((buildReport.retry_count as number) || 0) + 1,
        });
      }
    });

    // Step 5: If request_changes and retries available, re-trigger builder
    if (verdict === "request_changes") {
      const retryCount = ((buildReport.retry_count as number) || 0) + 1;
      if (retryCount <= 2) {
        await step.sendEvent("retry-builder", {
          name: "factory/planning.complete",
          data: {
            runId,
            taskSpec: {
              ...buildReport,
              reviewer_feedback: reviewReport.issues,
              retry_count: retryCount,
            },
          },
        });
      } else {
        await step.run("max-retries-exceeded", async () => {
          await updateRunStatus(runId, "failed", {
            review_report: {
              ...reviewReport,
              final_note: "Max retries (2) exceeded — task needs re-planning",
            },
          });
        });
      }
    }

    return { runId, verdict, reviewReport };
  }
);
