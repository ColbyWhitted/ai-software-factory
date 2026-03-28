import simpleGit, { SimpleGit } from "simple-git";

function getGit(repoPath: string): SimpleGit {
  return simpleGit(repoPath);
}

/**
 * Create and checkout a new branch from the current HEAD.
 */
export async function createBranch(
  repoPath: string,
  branchName: string
): Promise<void> {
  const git = getGit(repoPath);
  await git.checkoutLocalBranch(branchName);
}

/**
 * Stage all changes and commit with the given message.
 */
export async function commitAll(
  repoPath: string,
  message: string
): Promise<string> {
  const git = getGit(repoPath);
  await git.add(".");
  const result = await git.commit(message);
  return result.commit;
}

/**
 * Push a branch to origin.
 */
export async function pushBranch(
  repoPath: string,
  branchName: string
): Promise<void> {
  const git = getGit(repoPath);
  await git.push("origin", branchName, ["--set-upstream"]);
}

/**
 * Get the full diff of uncommitted changes (staged + unstaged).
 */
export async function getCurrentDiff(repoPath: string): Promise<string> {
  const git = getGit(repoPath);
  const staged = await git.diff(["--cached"]);
  const unstaged = await git.diff();
  return [staged, unstaged].filter(Boolean).join("\n");
}

/**
 * Get a summary of all files in the repo (for context).
 */
export async function getFileTree(repoPath: string): Promise<string[]> {
  const git = getGit(repoPath);
  const result = await git.raw(["ls-files"]);
  return result.split("\n").filter(Boolean);
}
