const test = require("node:test");
const assert = require("node:assert/strict");
const { parentPath, metadataStore, parseStories } = require("../plugin/metadata.js");

test("local paths only, with spaces, escaped percent signs and Japanese NFC", () => {
  const parent = linkResourceURI => parentPath({ linkResourceURI });
  assert.equal(parent("file:///A%20B/%E3%81%8B%E3%82%99/a.txt"), "/A B/が");
  assert.equal(parent("file:/C:/100%25/a.txt"), "C:/100%");
  assert.equal(parentPath({filePath:"C:\\book\\a.txt"}), "C:/book");
  assert.equal(parent("https://example.com/a.txt"), "");
  assert.equal(parent("file:///bad%/a.txt"), "");
  assert.equal(parentPath({ get linkResourceURI() { throw Error(); } }), "");
});

test("version 1 handles BOM and ignores non-string entries and URLs", () => {
  const data = parseStories('\uFEFF{"version":1,"stories":{"a":{"title":" A ","author":2,"url":"x"},"b":null}}');
  assert.deepEqual([...data], [["a", {title:"A", author:""}]]);
  for (const text of ["null", "{", '{"version":2,"stories":{}}', '{"version":1,"stories":[]}']) {
    assert.throws(() => parseStories(text));
  }
});

function fixture() {
  const folders = new Map();
  const reads = [];
  function folder(path, title) {
    const entry = {
      isFolder: true, nativePath: path, getEntry: async name => {
        reads.push([path, name]);
        return { read: async () => JSON.stringify({version:1, stories:{"a.txt":{title}}}) };
      }
    };
    folders.set(title, entry);
    return entry;
  }
  const fs = {
    createPersistentToken: async entry => [...folders].find(([,f]) => f === entry)[0],
    getEntryForPersistentToken: async token => folders.get(token)
  };
  let saved;
  const prefs = { getItem: () => saved, setItem: (_,v) => { saved = v; } };
  return { folder, reads, folders, fs, store: () => metadataStore(fs, prefs) };
}

test("scopes by folder, reads once per refresh and resolves saved tokens after restart", async () => {
  const { folder, reads, store } = fixture();
  const a = folder("/A","Alpha"), b = folder("/B","Beta");
  const rows = ["/A","/A","/B","/C"].map(folder => ({folder, name:"a.txt"}));
  await store().load(rows, a);
  assert.deepEqual(reads, [["/A","stories.json"]]);
  await store().load(rows, b);
  reads.length = 0;
  const fresh = rows.map(({folder,name}) => ({folder,name}));
  await store().load(fresh);
  assert.deepEqual(reads, [["/A","stories.json"],["/B","stories.json"]]);
  assert.deepEqual(fresh.map(r => r.metadata?.title), ["Alpha","Alpha","Beta",undefined]);
  assert.deepEqual(await store().load(fresh, folder("/D","Delta")), ["unmatched"]);
});

test("missing files, malformed data, expired grants and token failures are nonfatal", async () => {
  const { folder, folders, fs, store } = fixture();
  const a = folder("/A", "Example");
  const rows = [{folder:"/A",name:"a.txt"}];
  a.getEntry = async () => { throw Error(); };
  assert.deepEqual(await store().load(rows, a), ["unavailable"]);
  a.getEntry = async () => ({read: async () => "{"});
  assert.deepEqual(await store().load(rows), ["invalid"]);
  folders.clear();
  assert.deepEqual(await store().load(rows), ["expired"]);
  fs.createPersistentToken = async () => { throw Error(); };
  assert.deepEqual(await store().load(rows, folder("/A","New")), ["expired","temporary"]);
  assert.equal(rows[0].metadata.title, "New");
});
