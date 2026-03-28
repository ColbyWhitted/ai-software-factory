import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { execSync } from "child_process";

// ──────────────────────────────────────────────
// 1. Claude CLI wrapper tests
// ──────────────────────────────────────────────

describe("callClaude (CLI wrapper)", () => {
  it("should return a text response from Claude", async () => {
    const { callClaude } = await import("@/lib/agents/claude");

    const response = await callClaude({
      systemPrompt: "You are a helpful assistant. Reply with exactly one word.",
      userMessage: "Say hello.",
      model: "haiku",
    });

    expect(response.text).toBeTruthy();
    expect(response.text.length).toBeGreaterThan(0);
    expect(response.model).toBe("haiku");
    expect(response.durationMs).toBeGreaterThan(0);
  }, 60_000); // 60s timeout for CLI call
});

// ──────────────────────────────────────────────
// 2. Git wrapper tests (temp repo, no network)
// ──────────────────────────────────────────────

describe("git operations", () => {
  let tempRepo: string;

  beforeAll(() => {
    tempRepo = mkdtempSync(join(tmpdir(), "factory-git-test-"));
    execSync("git init", { cwd: tempRepo });
    execSync('git config user.email "test@test.com"', { cwd: tempRepo });
    execSync('git config user.name "Test"', { cwd: tempRepo });
    writeFileSync(join(tempRepo, "README.md"), "# Test\n");
    execSync("git add . && git commit -m 'init'", { cwd: tempRepo });
  });

  afterAll(() => {
    rmSync(tempRepo, { recursive: true, force: true });
  });

  it("should create a branch", async () => {
    const { createBranch } = await import("@/lib/git/operations");
    await createBranch(tempRepo, "feature/test-branch");

    const branch = execSync("git branch --show-current", { cwd: tempRepo })
      .toString()
      .trim();
    expect(branch).toBe("feature/test-branch");
  });

  it("should commit all changes", async () => {
    const { commitAll } = await import("@/lib/git/operations");

    writeFileSync(join(tempRepo, "new-file.ts"), "export const x = 1;\n");
    const hash = await commitAll(tempRepo, "test: add new file");

    expect(hash).toBeTruthy();

    const log = execSync("git log --oneline -1", { cwd: tempRepo })
      .toString()
      .trim();
    expect(log).toContain("test: add new file");
  });

  it("should get file tree", async () => {
    const { getFileTree } = await import("@/lib/git/operations");
    const files = await getFileTree(tempRepo);

    expect(files).toContain("README.md");
    expect(files).toContain("new-file.ts");
  });

  it("should get diff of uncommitted changes", async () => {
    const { getCurrentDiff } = await import("@/lib/git/operations");

    writeFileSync(join(tempRepo, "another.ts"), "export const y = 2;\n");
    const diff = await getCurrentDiff(tempRepo);

    // Unstaged new file won't show in diff (only tracked files show)
    // But if we stage it, it will show in cached diff
    execSync("git add another.ts", { cwd: tempRepo });
    const diff2 = await getCurrentDiff(tempRepo);
    expect(diff2).toContain("another.ts");

    // Clean up
    execSync("git reset HEAD another.ts", { cwd: tempRepo });
    execSync("rm another.ts", { cwd: tempRepo });
  });
});

// ──────────────────────────────────────────────
// 3. Planner integration test (real Claude call)
// ──────────────────────────────────────────────

describe("Planner produces valid task spec", () => {
  it("should generate a parseable task spec from a request", async () => {
    const { callClaude, loadPrompt } = await import("@/lib/agents/claude");
    const { selectModel } = await import("@/lib/agents/router");

    const model = selectModel({ role: "planner", complexity: "low", retryCount: 0 });
    const systemPrompt = loadPrompt("planner/prompt.md");

    const response = await callClaude({
      systemPrompt,
      userMessage: `## Request
Add a /api/ping endpoint that returns {pong: true}

## Task Spec Template
Produce output as a JSON object with fields: task_id, title, goal, acceptance_criteria (array), estimated_complexity, human_approval_required (boolean).

Use task_id: "TSK-test-001".`,
      model,
    });

    expect(response.text).toBeTruthy();

    // Try to extract JSON from the response
    const jsonMatch = response.text.match(/```(?:json)?\s*([\s\S]*?)```/);
    const jsonStr = jsonMatch ? jsonMatch[1] : response.text;

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonStr.trim());
    } catch {
      // If direct parse fails, try to find JSON object in the text
      const objMatch = response.text.match(/\{[\s\S]*\}/);
      parsed = objMatch ? JSON.parse(objMatch[0]) : {};
    }

    expect(parsed).toHaveProperty("task_id");
    expect(parsed).toHaveProperty("title");
    expect(parsed.estimated_complexity).toBeDefined();
  }, 120_000); // 2 min timeout for real Claude call

  // Skip GitHub-dependent tests
  describe.skipIf(!process.env.GITHUB_TOKEN)("GitHub integration", () => {
    it("should authenticate with GitHub", async () => {
      const { Octokit } = await import("octokit");
      const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });
      const { data } = await octokit.rest.users.getAuthenticated();
      expect(data.login).toBeTruthy();
    });
  });
});
