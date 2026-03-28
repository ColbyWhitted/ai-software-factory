import { Octokit } from "octokit";

const octokit = new Octokit({ auth: process.env.GITHUB_TOKEN });

/**
 * Create a pull request.
 */
export async function createPR(
  owner: string,
  repo: string,
  branch: string,
  title: string,
  body: string
): Promise<{ number: number; url: string }> {
  const { data } = await octokit.rest.pulls.create({
    owner,
    repo,
    head: branch,
    base: "main",
    title,
    body,
  });
  return { number: data.number, url: data.html_url };
}

/**
 * Post a review comment on a PR.
 */
export async function postReviewComment(
  owner: string,
  repo: string,
  prNumber: number,
  body: string
): Promise<void> {
  await octokit.rest.issues.createComment({
    owner,
    repo,
    issue_number: prNumber,
    body,
  });
}

/**
 * Get the diff for a PR.
 */
export async function getPRDiff(
  owner: string,
  repo: string,
  prNumber: number
): Promise<string> {
  const { data } = await octokit.rest.pulls.get({
    owner,
    repo,
    pull_number: prNumber,
    mediaType: { format: "diff" },
  });
  return data as unknown as string;
}

/**
 * Merge an approved PR.
 */
export async function mergePR(
  owner: string,
  repo: string,
  prNumber: number
): Promise<void> {
  await octokit.rest.pulls.merge({
    owner,
    repo,
    pull_number: prNumber,
    merge_method: "squash",
  });
}

/**
 * Verify authentication works.
 */
export async function getAuthenticatedUser(): Promise<string> {
  const { data } = await octokit.rest.users.getAuthenticated();
  return data.login;
}
