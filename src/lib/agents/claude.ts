import { execFile } from "child_process";
import { readFileSync, writeFileSync, mkdtempSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";

const CLAUDE_CLI =
  process.env.CLAUDE_CLI_PATH || "/Users/colbywhitted/.local/bin/claude";

export interface ClaudeResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
  model: string;
  durationMs: number;
}

/**
 * Call Claude via the Claude Code CLI (Max subscription — no API key needed).
 * Uses `claude --print --output-format stream-json` to get structured output.
 * The system prompt is prepended to the user message since CLI doesn't have
 * a separate system prompt flag.
 */
export async function callClaude(opts: {
  systemPrompt: string;
  userMessage: string;
  model: string;
  maxTokens?: number;
}): Promise<ClaudeResponse> {
  const { systemPrompt, userMessage, model } = opts;
  const start = Date.now();

  // Write prompt to a temp file to avoid shell quoting issues
  const tmpDir = mkdtempSync(join(tmpdir(), "factory-"));
  const promptFile = join(tmpDir, "prompt.txt");
  const fullPrompt = `${systemPrompt}\n\n---\n\n${userMessage}`;
  writeFileSync(promptFile, fullPrompt, "utf-8");

  const text = await new Promise<string>((resolve, reject) => {
    const args = [
      "--print",
      "--verbose",
      "--output-format",
      "stream-json",
      "--dangerously-skip-permissions",
      "--model",
      model,
    ];

    const child = execFile(
      CLAUDE_CLI,
      args,
      {
        maxBuffer: 10 * 1024 * 1024, // 10MB
        timeout: 5 * 60 * 1000, // 5 min
        env: { ...process.env, HOME: "/Users/colbywhitted" },
      },
      (error, stdout, stderr) => {
        if (error && !stdout) {
          reject(new Error(`Claude CLI failed: ${error.message}\n${stderr}`));
          return;
        }
        // Parse stream-json output — extract assistant text from JSON lines
        const lines = stdout.split("\n").filter((l) => l.trim());
        let result = "";
        for (const line of lines) {
          try {
            const parsed = JSON.parse(line);
            if (parsed.type === "assistant" && parsed.message?.content) {
              for (const block of parsed.message.content) {
                if (block.type === "text") {
                  result += block.text;
                }
              }
            } else if (parsed.type === "result" && parsed.result) {
              result = parsed.result;
            }
          } catch {
            // Not JSON — might be raw text output
            if (!line.startsWith("{")) {
              result += line + "\n";
            }
          }
        }
        resolve(result.trim() || stdout.trim());
      }
    );

    // Pipe the prompt via stdin
    child.stdin?.write(fullPrompt);
    child.stdin?.end();
  });

  return {
    text,
    inputTokens: 0, // CLI doesn't report token counts
    outputTokens: 0,
    model,
    durationMs: Date.now() - start,
  };
}

/**
 * Load a prompt file from the factory directory.
 * Paths are relative to the project root (e.g. "planner/prompt.md").
 */
export function loadPrompt(relativePath: string): string {
  const factoryDir = join(process.cwd(), "factory");
  return readFileSync(join(factoryDir, relativePath), "utf-8");
}
