// Runs a CI run's failed jobs again when nothing failed in it but GitHub's supply of runners.
//
//   node tools/ci/src/rerun-lost.ts --run <id> [--dry-run]
//
// GitHub tries for fifteen minutes to find a macOS runner for a job, and then ends the job without
// having run a step of it ("The job was not acquired by Runner of type hosted even after multiple
// attempts"). The run fails for it, and stays so until someone looks and asks for it again. The
// workflow rerun-lost-runners.yml calls this at the end of each failed run instead.
//
// It leaves a run alone when any job failed on its own account, since the author has to push a fix
// anyway, when the branch has moved on, since a run of the old commit would cancel the new one's
// (they share a concurrency group), and after `MAX_ATTEMPTS`.

import { appendFileSync } from "node:fs";
import { parseArgs } from "node:util";

export const MAX_ATTEMPTS = 3;

export type RunJob = {
  name: string;
  conclusion: string | null;
  runner_name: string | null;
  steps?: unknown[];
};

export type Run = {
  id: number;
  event: string;
  conclusion: string | null;
  run_attempt: number;
  head_sha: string;
};

/** The job of ci.yml that fails when any other did not pass. */
const GATE = "CI";

/** Whether GitHub ended the job without giving it a runner. */
export function isLost(job: RunJob): boolean {
  return job.conclusion === "cancelled" && !job.runner_name && (job.steps?.length ?? 0) === 0;
}

/** Whether to run the failed jobs again, and why or why not. `head` is the branch's commit now. */
export function decide(
  run: Run,
  jobs: readonly RunJob[],
  head: string | undefined,
): { rerun: boolean; reason: string } {
  const no = (reason: string) => ({ rerun: false, reason });
  if (run.conclusion !== "failure") return no(`the run ended as ${run.conclusion}`);
  const failed = jobs.filter(
    (job) => job.name !== GATE && !["success", "skipped", "neutral"].includes(job.conclusion ?? ""),
  );
  const lost = failed.filter(isLost);
  if (lost.length === 0) return no("no job was left without a runner");
  if (lost.length < failed.length) {
    const others = failed.filter((job) => !isLost(job)).map((job) => job.name);
    return no(`${others.join(", ")} failed on its own account`);
  }
  if (run.run_attempt >= MAX_ATTEMPTS) return no(`this was attempt ${run.run_attempt}`);
  if (run.event === "pull_request" && head !== run.head_sha) return no("the branch has moved on");
  return { rerun: true, reason: `no runner took ${lost.map((job) => job.name).join(", ")}` };
}

if (import.meta.main) {
  const { values } = parseArgs({
    options: { run: { type: "string" }, "dry-run": { type: "boolean", default: false } },
  });
  const repository = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!values.run || !repository || !token) {
    throw new Error("Pass --run <id>, with GITHUB_REPOSITORY and GITHUB_TOKEN set.");
  }
  const request = async (path: string, method = "GET") => {
    const response = await fetch(`https://api.github.com/repos/${path}`, {
      method,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
    if (!response.ok) throw new Error(`GitHub answered ${response.status} to ${method} ${path}`);
    return response;
  };

  type ApiRun = Run & { head_branch: string; head_repository: { full_name: string } | null };
  const run = (await (
    await request(`${repository}/actions/runs/${values.run}`)
  ).json()) as ApiRun;
  // The jobs of the last attempt; a run has fewer than a page of them.
  const { jobs } = (await (
    await request(`${repository}/actions/runs/${values.run}/jobs?per_page=100`)
  ).json()) as { jobs: RunJob[] };
  // A branch that is gone has no commit, which reads as one that has moved on.
  const head = await request(
    `${run.head_repository?.full_name ?? repository}/commits/${encodeURIComponent(run.head_branch)}`,
  )
    .then(async (response) => ((await response.json()) as { sha: string }).sha)
    .catch(() => undefined);

  const { rerun, reason } = decide(run, jobs, head);
  const line = `${rerun ? "Running the failed jobs again" : "Leaving the run as it is"}: ${reason}.`;
  console.log(values["dry-run"] ? `${line} (dry run)` : line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n`);
  if (rerun && !values["dry-run"]) {
    await request(`${repository}/actions/runs/${values.run}/rerun-failed-jobs`, "POST");
  }
}
