// Keep only opaque UXP tokens on this machine. Resolve current paths on each refresh.
const key = "storyManager.folders.v1";

function normalize(path) {
  return path.replace(/\\/g, "/").replace(/\/$/, "").normalize("NFC");
}

function parentPath(link) {
  try {
    const uri = link.linkResourceURI || "";
    if (uri && !/^file:\//i.test(uri)) return "";
    let path = uri ? decodeURIComponent(uri.replace(/^file:(?:\/\/(?:localhost)?(?=\/))?/i, ""))
      : link.filePath;
    path = normalize(path).replace(/^\/([A-Za-z]:\/)/, "$1");
    if (!/^(\/|[A-Za-z]:\/)/.test(path)) return "";
    return path.slice(0, path.lastIndexOf("/"));
  } catch (_) {
    return "";
  }
}

function parseStories(text) {
  const data = JSON.parse(text.replace(/^\uFEFF/, ""));
  const record = v => v && typeof v === "object" && !Array.isArray(v);
  if (!record(data) || data.version !== 1 || !record(data.stories)) throw Error("Invalid format");
  const index = new Map();
  for (const name of Object.keys(data.stories)) {
    const entry = data.stories[name];
    if (!record(entry)) continue;
    const title = typeof entry.title === "string" ? entry.title.trim() : "";
    const author = typeof entry.author === "string" ? entry.author.trim() : "";
    if (title || author) index.set(name.normalize("NFC"), { title, author });
  }
  return index;
}

function metadataStore(fs, prefs) {
  function tokens() {
    try {
      const saved = JSON.parse(prefs.getItem(key) || "[]");
      return saved.filter(t => typeof t === "string" && t);
    } catch (_) {
      return [];
    }
  }

  async function load(rows, selected) {
    const folders = new Map();
    const paths = new Set(rows.map(row => row.folder).filter(Boolean));
    const issues = new Set();
    for (const token of tokens()) {
      try {
        const entry = await fs.getEntryForPersistentToken(token);
        if (!entry.isFolder) throw Error("Invalid folder");
        folders.set(normalize(entry.nativePath), { entry, token });
      } catch (_) {
        issues.add("expired");
      }
    }
    if (selected) {
      const path = normalize(selected.nativePath);
      if (!paths.has(path)) {
        issues.add("unmatched");
      } else {
        try {
          const token = await fs.createPersistentToken(selected);
          folders.set(path, { entry: selected, token });
          prefs.setItem(key, JSON.stringify(Array.from(folders.values(), f => f.token)));
          issues.delete("expired");
        } catch (_) {
          folders.set(path, { entry: selected });
          issues.add("temporary");
        }
      }
    }
    let matched = 0;
    for (const [path, folder] of folders) {
      if (!paths.has(path)) continue;
      let text;
      try {
        const file = await folder.entry.getEntry("stories.json");
        text = await file.read();
      } catch (_) {
        issues.add("unavailable");
        continue;
      }
      let index;
      try {
        index = parseStories(text);
      } catch (_) {
        issues.add("invalid");
        continue;
      }
      for (const row of rows) {
        if (row.folder !== path) continue;
        const meta = index.get(row.name.normalize("NFC"));
        if (!meta) continue;
        row.metadata = meta;
        matched++;
      }
    }
    if (!matched && !issues.size && paths.size && [...paths].some(p => folders.has(p))) {
      issues.add("noMatch");
    }
    return Array.from(issues);
  }

  return {
    load,
    hasSaved: () => tokens().length > 0,
    choose: () => fs.getFolder(),
    forget: () => prefs.removeItem(key)
  };
}

module.exports = { metadataStore, parentPath, parseStories };
