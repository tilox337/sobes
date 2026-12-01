import fs from "node:fs";
const config = JSON.parse(
  fs.readFileSync(".connection.local", "utf8").replace(/^\uFEFF/, ""),
);
const headers = {
  "Content-Type": "application/json",
  [config.keyType === "master" ? "X-Master-Key" : "X-Access-Key"]: config.key,
};
const response = await fetch(
  `https://api.jsonbin.io/v3/b/${config.binId}/latest`,
  { headers },
);
if (!response.ok) {
  console.log(`JSONBin HTTP ${response.status}`);
  process.exit(1);
}
const data = await response.json();
console.log(
  `JSONBin accessible. Existing record: ${data.record?.app || "other format"}. Keys: ${Object.keys(data.record || {}).length}`,
);
if (process.argv.includes("--initialize")) {
  fs.writeFileSync(".jsonbin-backup.local", JSON.stringify(data));
  if (data.record?.app !== "sobes") {
    const r = await fetch(`https://api.jsonbin.io/v3/b/${config.binId}`, {
      method: "PUT",
      headers: { ...headers, "X-Bin-Versioning": "false" },
      body: JSON.stringify({ app: "sobes", version: 1, records: {} }),
    });
    if (!r.ok)
      throw new Error(`Initialize: ${r.status} ${(await r.json()).message}`);
    console.log("Bin initialized; previous content backed up locally.");
  }
}
if (process.argv.includes("--access-key") && config.keyType === "master") {
  const r = await fetch("https://api.jsonbin.io/v3/a", {
    method: "POST",
    headers: { ...headers, "X-Key-Name": "sobes-personal-sync" },
    body: JSON.stringify({
      bins: { read: true, update: true, delete: false, create: false },
    }),
  });
  if (!r.ok) {
    console.log(
      `Access key not created: HTTP ${r.status}. Master key remains local only.`,
    );
    process.exit(0);
  }
  const key = await r.json();
  if (!key.accessKey) throw new Error("Access key absent in response");
  fs.writeFileSync(".master-backup.local", JSON.stringify(config));
  fs.writeFileSync(
    ".connection.local",
    JSON.stringify({ ...config, key: key.accessKey, keyType: "access" }),
  );
  console.log(
    "Dedicated read/update access key saved locally; create/delete disabled.",
  );
}
