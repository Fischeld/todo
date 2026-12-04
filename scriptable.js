// Todos – einfache Todo-App mit Widget für Scriptable
// Speichert in iCloud Drive (Scriptable-Ordner) → synchron auf iPhone und iPad.
// In der App: Tippen auf ein Todo = erledigt (entfernen). ↑ ↓ = verschieben. Oben „+ Neues Todo“.

const FILE = "todos.json";
let fm;
try { fm = FileManager.iCloud(); fm.documentsDirectory(); } catch (e) { fm = FileManager.local(); }
const path = fm.joinPath(fm.documentsDirectory(), FILE);

async function load() {
  try {
    if (!fm.fileExists(path)) return [];
    if (fm.isFileStoredIniCloud && fm.isFileStoredIniCloud(path)) await fm.downloadFileFromiCloud(path);
    const list = JSON.parse(fm.readString(path));
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}
function save(list) { fm.writeString(path, JSON.stringify(list)); }

const C = {
  bgTop: Color.dynamic(new Color("#ffffff"), new Color("#1a1d22")),
  bgBottom: Color.dynamic(new Color("#eef0f4"), new Color("#0e1013")),
  text: Color.dynamic(new Color("#111317"), new Color("#f1f3f6")),
  muted: Color.dynamic(new Color("#6b7280"), new Color("#8a919d")),
  accent: Color.dynamic(new Color("#2563eb"), new Color("#60a5fa")),
  done: Color.dynamic(new Color("#10b981"), new Color("#34d399")),
};

// ---------- Widget ----------
function buildWidget(todos, family) {
  const w = new ListWidget();
  w.url = URLScheme.forRunningScript(); // Tippen öffnet die Todo-Liste
  w.refreshAfterDate = new Date(Date.now() + 10 * 60 * 1000);

  if (family === "accessoryInline") {
    w.addText(todos.length ? `☐ ${todos.length} · ${todos[0].text}` : "✓ Alles erledigt");
    return w;
  }
  if (family === "accessoryCircular") {
    w.addAccessoryWidgetBackground = true;
    const t = w.addText(String(todos.length)); t.font = Font.heavySystemFont(24); t.centerAlignText();
    const u = w.addText("Todos"); u.font = Font.systemFont(9); u.centerAlignText();
    return w;
  }
  if (family === "accessoryRectangular") {
    if (!todos.length) { w.addText("✓ Alles erledigt").font = Font.semiboldSystemFont(14); return w; }
    todos.slice(0, 3).forEach(td => { const t = w.addText("☐ " + td.text); t.font = Font.systemFont(13); t.lineLimit = 1; });
    return w;
  }

  const g = new LinearGradient();
  g.colors = [C.bgTop, C.bgBottom]; g.locations = [0, 1];
  w.backgroundGradient = g;
  w.setPadding(14, 16, 14, 16);

  const head = w.addStack();
  head.centerAlignContent();
  const h = head.addText("Todos"); h.font = Font.boldSystemFont(16); h.textColor = C.text;
  head.addSpacer();
  const n = head.addText(String(todos.length)); n.font = Font.heavySystemFont(16); n.textColor = C.accent;
  w.addSpacer(8);

  if (!todos.length) {
    const t = w.addText("✓ Alles erledigt"); t.font = Font.semiboldSystemFont(15); t.textColor = C.done;
    w.addSpacer();
    return w;
  }

  const max = family === "large" ? 11 : 4;
  const size = family === "small" ? 13 : 14;
  todos.slice(0, max).forEach(td => {
    const row = w.addStack();
    row.centerAlignContent();
    const dot = row.addText("○  "); dot.font = Font.systemFont(size); dot.textColor = C.accent;
    const t = row.addText(td.text); t.font = Font.mediumSystemFont(size); t.textColor = C.text; t.lineLimit = 1;
    w.addSpacer(5);
  });
  if (todos.length > max) {
    const more = w.addText(`+ ${todos.length - max} weitere`); more.font = Font.systemFont(12); more.textColor = C.muted;
  }
  w.addSpacer();
  return w;
}

// ---------- App (Liste) ----------
async function askText(title, value = "") {
  const a = new Alert();
  a.title = title;
  a.addTextField("Was steht an?", value);
  a.addAction("Hinzufügen");
  a.addCancelAction("Abbrechen");
  const i = await a.presentAlert();
  if (i === -1) return null;
  const text = a.textFieldValue(0).trim();
  return text || null;
}

async function runApp() {
  let todos = await load();
  let undo = null; // { todo, index }
  const table = new UITable();
  table.showSeparators = true;

  function render() {
    table.removeAllRows();

    const head = new UITableRow();
    head.isHeader = true; head.height = 70;
    const hc = head.addText("Todos", todos.length ? `${todos.length} offen` : "Alles erledigt ✓");
    hc.titleFont = Font.boldSystemFont(30); hc.subtitleFont = Font.systemFont(15); hc.subtitleColor = Color.gray();
    table.addRow(head);

    const add = new UITableRow();
    add.height = 56; add.dismissOnSelect = false;
    const ac = add.addText("＋  Neues Todo");
    ac.titleFont = Font.semiboldSystemFont(18); ac.titleColor = C.accent;
    add.onSelect = async () => {
      const text = await askText("Neues Todo");
      if (!text) return;
      todos.push({ id: Date.now() + Math.random(), text, created: new Date().toISOString() });
      undo = null; save(todos); render();
    };
    table.addRow(add);

    if (undo) {
      const u = new UITableRow();
      u.height = 48; u.dismissOnSelect = false;
      const uc = u.addText(`↩︎  Rückgängig: „${undo.todo.text}“`);
      uc.titleFont = Font.systemFont(15); uc.titleColor = Color.gray();
      u.onSelect = () => {
        todos.splice(Math.min(undo.index, todos.length), 0, undo.todo);
        undo = null; save(todos); render();
      };
      table.addRow(u);
    }

    const move = (i, d) => {
      const j = i + d;
      if (j < 0 || j >= todos.length) return;
      [todos[i], todos[j]] = [todos[j], todos[i]];
      undo = null; save(todos); render();
    };
    const arrow = (row, label, enabled, fn) => {
      const cell = enabled ? row.addButton(label) : row.addText("");
      cell.widthWeight = 12;
      if (enabled) { cell.onTap = fn; cell.dismissOnTap = false; cell.centerAligned(); }
    };

    todos.forEach((td, i) => {
      const r = new UITableRow();
      r.height = 56; r.dismissOnSelect = false;
      const c = r.addText("○   " + td.text);
      c.titleFont = Font.systemFont(18);
      c.widthWeight = 76;
      arrow(r, "↑", i > 0, () => move(i, -1));
      arrow(r, "↓", i < todos.length - 1, () => move(i, 1));
      r.onSelect = () => {
        undo = { todo: td, index: i };
        todos.splice(i, 1);
        save(todos); render();
      };
      table.addRow(r);
    });

    if (!todos.length) {
      const e = new UITableRow();
      e.height = 80;
      const ec = e.addText("Nichts offen. Gönn dir eine Pause.");
      ec.titleColor = Color.gray(); ec.centerAligned();
      table.addRow(e);
    }
    table.reload();
  }

  render();
  await table.present(false);
}

// ---------- Start ----------
if (config.runsInWidget || config.runsInAccessoryWidget) {
  Script.setWidget(buildWidget(await load(), config.widgetFamily));
} else if (args.shortcutParameter) {
  // Über Kurzbefehle/Siri: Text wird als Todo hinzugefügt
  const todos = await load();
  const text = String(args.shortcutParameter).trim();
  if (text) { todos.push({ id: Date.now(), text, created: new Date().toISOString() }); save(todos); }
  Script.setShortcutOutput(text ? `„${text}“ hinzugefügt` : "Kein Text");
} else {
  await runApp();
}
Script.complete();
