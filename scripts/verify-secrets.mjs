import fs from "node:fs";
import { execFileSync } from "node:child_process";
const secrets = [];
for (const file of [".connection.local", ".master-backup.local"])
  if (fs.existsSync(file)) {
    const data = JSON.parse(
      fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""),
    );
    if (data.key) secrets.push(data.key);
  }
const tracked = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
let failures = 0;
for (const file of tracked) {
  if (file.endsWith(".local") || file.startsWith(".private/")) {
    console.error(`Private file tracked: ${file}`);
    failures++;
  }
  if (
    fs.existsSync(file) &&
    secrets.some((key) => fs.readFileSync(file, "utf8").includes(key))
  ) {
    console.error(`Secret detected in ${file}`);
    failures++;
  }
}
for (const file of fs.readdirSync("dist/assets"))
  if (
    secrets.some((key) =>
      fs.readFileSync(`dist/assets/${file}`, "utf8").includes(key),
    )
  ) {
    console.error(`Secret in production asset ${file}`);
    failures++;
  }
if (failures) process.exitCode = 1;
else
  console.log(
    `Checked ${tracked.length} tracked files and production assets: no personal keys or private files.`,
  );
