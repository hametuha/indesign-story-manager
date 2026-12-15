const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const { linkedStories } = require("../plugin/stories.js");
const manifest = require("../plugin/manifest.json");
const source = file => fs.readFileSync(path.join(__dirname, "../plugin", file), "utf8");

const status = { NORMAL: 1, LINK_OUT_OF_DATE: 2, LINK_MISSING: 3,
  LINK_INACCESSIBLE: 4, LINK_EMBEDDED: 5 };
const doc = items => ({ stories: { length: items.length, item: i => items[i] } });
const frame = (documentOffset, name) => ({ parentPage: { isValid: true, documentOffset, name } });
const story = (id, state = 1, ...textContainers) => ({
  id, itemLink: { name: "<" + id + ">.txt", isValid: true, status: state },
  textContainers, overflows: id === 1
});

test("sorts by document position and ID, keeps unknown pages last", () => {
  const broken = { get parentPage() { throw Error("no page"); } };
  const { rows, unreadable } = linkedStories(doc([
    story(4, 4, broken), story(3, 3, frame(5, "1")), story(5, 99),
    story(2, 2, frame(1, "ix"), frame(1, "ix")),
    story(1, 1, frame(5, "1"), broken, frame(1, "ix")),
    story(6, 5), {}, { itemLink: { isValid: false } },
    { get itemLink() { throw Error("invalid story"); } }
  ]), status);
  assert.equal(unreadable, 1);
  assert.deepEqual(rows.map(r => r.pageCount), [2, 1, 1, null, null]);
  assert.deepEqual(rows.map(r => [r.id, r.state, r.range]), [
    [1, "current", "P.ix-P.1"], [2, "changed", "P.ix"], [3, "missing", "P.1"],
    [4, "inaccessible", null], [5, "unknown", null]
  ]);
});

for (const locale of ["ja_JP", "en_US"]) {
  test("panel loads and refreshes with mock host " + locale, async () => {
    assert.equal(manifest.manifestVersion, 5);
    assert.equal(manifest.host.app, "ID");
    assert.equal(manifest.entrypoints[0].type, "panel");
    const html = source(manifest.main);
    const elements = {};
    function element() {
      return {
        children: [], style: {},
        set textContent(value) { this.children = []; this.text = value; },
        appendChild(child) { this.children.push(child); },
        addEventListener(name, fn) { this[name] = fn; }
      };
    }
    for (const [, id] of html.matchAll(/id="([^"]+)"/g)) elements[id] = element();
    const app = { documents: [] };
    const prefs = new Map();
    const localStorage = {
      getItem: k => prefs.get(k), setItem: (k, v) => prefs.set(k, v), removeItem: k => prefs.delete(k)
    };
    const storage = { localFileSystem: {} };
    const modules = { indesign: { app, LinkStatus: status }, uxp: { storage, host: { uiLocale: locale } } };
    vm.runInNewContext(source(html.match(/script src="([^"]+)"/)[1]), {
      localStorage, document: { getElementById: id => elements[id], createElement: element },
      require: name => modules[name] || require("../plugin/" + name)
    });
    const { refresh, message, stories } = elements;
    const ja = locale.startsWith("ja");
    assert.match(message.text, ja ? /開いて/ : /Open/);
    app.documents.push({});
    app.activeDocument = doc([]);
    refresh.click();
    assert.match(message.text, ja ? /ありません/ : /No linked/);
    app.activeDocument = doc(Array.from({ length: 25 }, (_, i) => story(i + 1)));
    refresh.click();
    assert.equal(stories.children.length, 25);
    const [number, info] = stories.children[0].children;
    assert.equal(number.text, "1.");
    assert.equal(stories.children[24].children[0].text, "25.");
    assert.equal(info.children[0].text, "<1>.txt");
    assert.match(info.children[1].text, ja ? /オーバーセット/ : /Overset/);
    const items = ["0.", "2.", "3.", "4.", "5.", "第6章"].map((label, i) => ({
      ...story(20 - i, 1, frame(i, String(i + 4))), label
    }));
    app.activeDocument = doc(items.reverse());
    refresh.click();
    assert.deepEqual(stories.children.map(row => row.children[0].text),
      ["1.", "2.", "3.", "4.", "5.", "6."]);
    assert.deepEqual(stories.children[0].children[1].children.map(c => c.className),
      ["name", "details"]);
    assert.equal(stories.children[0].children[1].children[0].text, "<20>.txt");
    assert.equal(stories.children[5].children[1].children[0].text, "第6章");
    assert.equal(stories.children[5].children[1].children[1].text, "<15>.txt");
    const pages = Array.from({ length: 33 }, (_, i) => frame(i + 3, String(i + 4)));
    app.activeDocument = doc([story(9, 1, ...pages, pages[0])]);
    refresh.click();
    const detail = () => stories.children[0].children[1].children[1].text;
    const current = ja ? "最新" : "Up to date";
    assert.equal(detail(), "P.4-P.36 | 33P | " + current);
    pages.splice(5, 1);
    app.activeDocument = doc([story(9, 1, ...pages)]);
    refresh.click();
    assert.equal(detail(), "P.4-P.36 | 32P | " + current);
    assert.deepEqual(manifest.requiredPermissions, { localFileSystem: "request" });
    const linked = story(7);
    linked.itemLink.linkResourceURI = "file:///book/a.txt";
    linked.itemLink.name = "a.txt";
    app.activeDocument = doc([linked]);
    const selected = { isFolder: true, nativePath: "/book", getEntry: async () => ({
      read: async () => JSON.stringify({version: 1, stories: {"a.txt": {title: "題", author: "著者"}}})
    }) };
    Object.assign(storage.localFileSystem, {
      getFolder: async () => selected, createPersistentToken: async () => "token",
      getEntryForPersistentToken: async () => selected
    });
    await elements.choose.click();
    const lines = () => stories.children[0].children[1].children.map(c => c.text);
    assert.deepEqual(lines().slice(0, 3), ["題", "著者", "a.txt"]);
    await refresh.click();
    assert.equal(lines()[0], "題");
    await elements.forget.click();
    assert.equal(lines()[0], "a.txt");
    assert.equal(prefs.size, 0);
    app.documents.pop();
    refresh.click();
    assert.equal(stories.children.length, 0);
  });
}

test("matches distinct UXP enumerators by value, including embedded links", () => {
  const wrap = value => ({
    toString: () => "ENUM_" + value,
    equals(other) { return String(this) === String(other); }
  });
  const enums = Object.fromEntries(Object.entries(status).map(([k,v]) => [k, wrap(v)]));
  const items = [1,2,3,4,5,99].map(id => story(id, wrap(id)));
  assert.deepEqual(linkedStories(doc(items), enums).rows.map(r => r.state),
    ["current", "changed", "missing", "inaccessible", "unknown"]);
});

test("prefers keyed title, then label, then a bounded first line, preserving filename", () => {
  const items = [1,2,3,4,5].map(id => story(id));
  items[0].extractLabel = key => key === "com.hametuha.indesign-story-manager.title" ? "作品名" : "";
  items[0].label = "other";
  items[1].label = " 章題 ";
  items[2].characters = { length: 5000, itemByRange: (from, to) =>
    from === 0 && to === 47 ? { contents: Array.from("あ".repeat(48)) } : null };
  items[3].characters = { length: 6, itemByRange: () => ({ contents: "\r冒頭\r次行" }) };
  items[4].characters = { get length() { throw Error("unavailable"); } };
  const { rows } = linkedStories(doc(items), status);
  assert.deepEqual(rows.map(r => r.heading), ["作品名","章題","あ".repeat(24) + "…","冒頭",""]);
  assert.equal(rows[0].name, "<1>.txt");
});
