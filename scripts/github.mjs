import { spawnSync } from "node:child_process";
import fs from "node:fs";
const output = spawnSync("git", ["credential", "fill"], {
  input: "protocol=https\nhost=github.com\n\n",
  encoding: "utf8",
  env: { ...process.env, GCM_INTERACTIVE: "never", GIT_TERMINAL_PROMPT: "0" },
  windowsHide: true,
});
if (output.status !== 0) {
  console.log("GitHub credential unavailable in Git Credential Manager");
  process.exit(2);
}
const fields = Object.fromEntries(
  output.stdout
    .trim()
    .split("\n")
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i), line.slice(i + 1)];
    }),
);
if (!fields.password) {
  console.log("No GitHub credential");
  process.exit(2);
}
const headers = {
  Authorization: `Bearer ${fields.password}`,
  Accept: "application/vnd.github+json",
  "X-GitHub-Api-Version": "2022-11-28",
  "Content-Type": "application/json",
};
async function api(path, method = "GET", body) {
  const r = await fetch("https://api.github.com" + path, {
    method,
    headers,
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await r.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { message: text.slice(0, 200) };
  }
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${data.message}`);
  return data;
}
const user = await api("/user");
console.log(`GitHub authenticated: ${user.login}`);
if (process.argv.includes("--identity")) process.exit(0);
let repo;
try {
  repo = await api(`/repos/${user.login}/sobes`);
} catch (e) {
  if (!String(e).includes(": 404")) throw e;
  repo = await api("/user/repos", "POST", {
    name: "sobes",
    description:
      "Личный тренажёр backend-собеседований: 300 вопросов и задач, React + Vite + JSONBin",
    private: false,
    auto_init: false,
  });
  console.log("Created public repository");
}
console.log(`Repository: ${repo.html_url}`);
fs.writeFileSync(
  ".github-deploy.local",
  JSON.stringify({
    login: user.login,
    url: repo.html_url,
    clone: repo.clone_url,
    repo: repo.full_name,
  }),
);
if (process.argv.includes("--pages")) {
  try {
    const current = await api(`/repos/${repo.full_name}/pages`);
    console.log(`Pages: ${current.html_url}`);
    if (current.build_type !== "workflow")
      await api(`/repos/${repo.full_name}/pages`, "PUT", {
        build_type: "workflow",
      });
  } catch (e) {
    if (!String(e).includes(": 404")) throw e;
    const pages = await api(`/repos/${repo.full_name}/pages`, "POST", {
      build_type: "workflow",
    });
    console.log(`Pages enabled: ${pages.html_url}`);
  }
}
if (process.argv.includes("--status")) {
  const runs = await api(`/repos/${repo.full_name}/actions/runs?per_page=3`);
  console.log(
    JSON.stringify(
      runs.workflow_runs.map((r) => ({
        name: r.name,
        status: r.status,
        conclusion: r.conclusion,
        url: r.html_url,
      })),
      null,
      2,
    ),
  );
}
