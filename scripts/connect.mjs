import fs from "node:fs";
const config = JSON.parse(
  fs.readFileSync(".connection.local", "utf8").replace(/^\uFEFF/, ""),
);
const url = `https://tilox337.github.io/sobes/#connect=${Buffer.from(JSON.stringify(config)).toString("base64")}`;
fs.mkdirSync(".private", { recursive: true });
fs.writeFileSync(
  ".private/Открыть тренажёр.html",
  `<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Открыть Собес</title><style>body{background:#101114;color:#eee;font:18px system-ui;max-width:560px;margin:15vh auto;padding:24px;line-height:1.8}a{display:inline-block;background:#b9f46b;color:#17220d;padding:12px 20px;border-radius:10px;text-decoration:none}small{display:block;color:#9da597;margin:24px 0}</style><h1>Твой следующий уровень.</h1><p>Открой личный тренажёр с уже настроенным JSONBin.</p><a id="open">Открыть тренажёр</a><small>Этот файл содержит личный ключ подключения. Он исключён из Git и не публикуется. После открытия для телефона: Настройки → Подключить другое устройство.</small><script>const url=${JSON.stringify(url)};document.getElementById('open').href=url;location.replace(url);</script></html>`,
);
console.log("Personal connection file saved in .private (excluded from Git).");
