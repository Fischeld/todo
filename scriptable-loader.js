// Todos – Loader: lädt immer die aktuelle Version von GitHub (offline: letzte Version)
const SRC = "https://fischeld.github.io/todo/scriptable.js";
const fm = FileManager.local();
const cache = fm.joinPath(fm.documentsDirectory(), "todos-app-cache.js");
let code = null;
try {
  const r = new Request(SRC + "?t=" + Date.now());
  r.timeoutInterval = 8;
  code = await r.loadString();
  if (!code.includes("UITable")) throw new Error("ungültig");
  fm.writeString(cache, code);
} catch (e) {
  if (fm.fileExists(cache)) code = fm.readString(cache);
}
if (!code) throw new Error("Keine Verbindung und keine gespeicherte Version.");
await new (Object.getPrototypeOf(async function () {}).constructor)(code)();
