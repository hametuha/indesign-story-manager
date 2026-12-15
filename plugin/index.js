const { app, LinkStatus } = require("indesign");
const { host, storage } = require("uxp");
const { linkedStories } = require("./stories.js");

const { metadataStore } = require("./metadata.js");
const metadata = metadataStore(storage.localFileSystem, localStorage);

const labels = /^ja/i.test(host.uiLocale) ? {
  choose: "原稿フォルダを選択", forget: "登録を全解除",
  expired: "原稿フォルダを再選択してください。", unmatched: "リンク元のフォルダを選択してください。",
  unavailable: "stories.json を読めません。ファイルまたはフォルダの許可を確認してください。",
  invalid: "stories.json の形式を確認してください（version 1）。",
  noMatch: "stories.json に一致する原稿がありません。", temporary: "フォルダを保存できませんでした。",
  folderError: "原稿フォルダを利用できませんでした。",
  refresh: "再読み込み", title: "リンク付き原稿", open: "ドキュメントを開いてください。",
  empty: "リンク付き原稿はありません。", skipped: "取得できなかったストーリー数",
  failed: "一覧を取得できませんでした。", noPage: "ページ不明", overset: "オーバーセット",
  current: "最新", changed: "更新あり", missing: "リンク切れ",
  inaccessible: "アクセス不可", unknown: "状態不明"
} : {
  choose: "Select manuscript folder", forget: "Forget all",
  expired: "Select the manuscript folder again.", unmatched: "Choose a folder containing linked manuscripts.",
  unavailable: "Cannot read stories.json. Check the file and folder access.",
  invalid: "Check the stories.json format (version 1).",
  noMatch: "No matches in stories.json.", temporary: "Could not remember this folder.",
  folderError: "Could not access the manuscript folder.",
  refresh: "Refresh", title: "Linked stories", open: "Open an InDesign document.",
  empty: "No linked stories.", skipped: "Unreadable stories",
  failed: "Could not read stories.", noPage: "Unknown page", overset: "Overset",
  current: "Up to date", changed: "Modified", missing: "Missing",
  inaccessible: "Inaccessible", unknown: "Unknown status"
};

const summary = document.getElementById("summary");
const message = document.getElementById("message");
const list = document.getElementById("stories");
const button = document.getElementById("refresh");

function addLine(parent, className, text) {
  const line = document.createElement("div");
  line.className = className;
  line.textContent = text;
  parent.appendChild(line);
  return line;
}

const choose = document.getElementById("choose");
const forget = document.getElementById("forget");
let generation = 0;

async function refresh(selected) {
  const current = ++generation;
  forget.style.display = metadata.hasSaved() ? "block" : "none";
  list.textContent = "";
  summary.textContent = labels.title;
  message.textContent = "";
  try {
    if (!app.documents.length) {
      message.textContent = labels.open;
      return;
    }
    const doc = app.activeDocument;
    const docId = doc.id;
    const { rows, unreadable } = linkedStories(doc, LinkStatus);
    const notices = [];
    if (rows.length && (selected || metadata.hasSaved())) {
      try {
        const issues = await metadata.load(rows, selected);
        for (const issue of issues) notices.push(labels[issue]);
      } catch (_) {
        notices.push(labels.folderError);
      }
      if (current !== generation) return;
      if (!app.documents.length || app.activeDocument.id !== docId) return refresh();
      forget.style.display = metadata.hasSaved() ? "block" : "none";
    }

    summary.textContent = labels.title + " (" + rows.length + ")";
    if (unreadable) notices.push(labels.skipped + ": " + unreadable);
    else if (!rows.length) notices.push(labels.empty);
    message.textContent = notices.join(" ");
    for (const [index, story] of rows.entries()) {
      const row = addLine(list, "row", "");
      addLine(row, "ordinal", (index + 1) + ".");
      const info = addLine(row, "info", "");
      // A standalone manuscript number can look like a second list index.
      const meta = story.metadata || {};
      const heading = meta.title || (/^[0-9０-９]+[.．、。]?$/.test(story.heading) ? "" : story.heading);
      addLine(info, "name", heading || story.name);
      if (meta.author) addLine(info, "source", meta.author);
      if (heading && heading !== story.name) addLine(info, "source", story.name);
      const details = [story.range || labels.noPage];
      if (story.pageCount !== null) details.push(story.pageCount + "P");
      details.push(labels[story.state]);
      if (story.overset) details.push(labels.overset);
      addLine(info, "details", details.join(" | "));
    }
  } catch (_) {
    if (current === generation) message.textContent = labels.failed;
  }
}

button.textContent = labels.refresh;
choose.textContent = labels.choose;
forget.textContent = labels.forget;
button.addEventListener("click", () => refresh());
choose.addEventListener("click", async () => {
  choose.disabled = true;
  forget.disabled = true;
  button.disabled = true;
  try {
    const folder = await metadata.choose();
    if (folder) await refresh(folder);
  } catch (_) {
    message.textContent = labels.folderError;
  } finally {
    choose.disabled = false;
    forget.disabled = false;
    button.disabled = false;
  }
});
forget.addEventListener("click", () => {
  metadata.forget();
  return refresh();
});
refresh();
