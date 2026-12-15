const { parentPath } = require("./metadata.js");

// Read-only snapshot adapted from story-snapshot.idjs.
function pageRange(containers) {
  const offsets = new Set();
  let first = null;
  let last = null;
  for (const frame of containers) {
    try {
      const page = frame.parentPage;
      if (!page || !page.isValid) continue;
      const offset = page.documentOffset;
      if (!Number.isFinite(offset) || offset < 0) continue;
      const name = page.name;
      offsets.add(offset);
      if (!first || offset < first.offset) first = { offset, name };
      if (!last || offset > last.offset) last = { offset, name };
    } catch (_) {
      // A text container may not expose a page. Keep the other frames.
    }
  }
  if (!first) return { first: Infinity, range: null, pageCount: null };
  return {
    first: first.offset, pageCount: offsets.size,
    range: "P." + first.name + (first.offset === last.offset ? "" : "-P." + last.name)
  };
}

function identifier(story) {
  try {
    const title = story.extractLabel("com.hametuha.indesign-story-manager.title");
    if (title && title.trim()) return title.trim();
  } catch (_) { /* Optional metadata. */ }
  try {
    const label = story.label;
    if (label && label.trim()) return label.trim();
  } catch (_) { /* Fall back to a short excerpt. */ }
  try {
    const chars = story.characters;
    const count = chars.length;
    if (!count) return "";
    const content = chars.itemByRange(0, Math.min(count, 48) - 1).contents;
    const text = Array.isArray(content)
      ? content.filter(c => typeof c === "string").join("") : content;
    const line = text.trim().split(/[\r\n]/)[0].trim();
    const points = Array.from(line);
    return points.length > 24 ? points.slice(0, 24).join("") + "…" : line;
  } catch (_) {
    return "";
  }
}

// InDesign returns distinct DOM objects even for the same enum member.
function linkState(status, LinkStatus) {
  if (status == null) return "unknown";
  const matches = value => status === value ||
    (typeof status.equals === "function" && status.equals(value));
  if (matches(LinkStatus.NORMAL)) return "current";
  if (matches(LinkStatus.LINK_EMBEDDED)) return "embedded";
  if (matches(LinkStatus.LINK_OUT_OF_DATE)) return "changed";
  if (matches(LinkStatus.LINK_MISSING)) return "missing";
  if (matches(LinkStatus.LINK_INACCESSIBLE)) return "inaccessible";
  return "unknown";
}

function linkedStories(doc, LinkStatus) {
  const rows = [];
  let unreadable = 0;
  const stories = doc.stories;
  const count = stories.length;
  for (let i = 0; i < count; i++) {
    try {
      const story = stories.item(i);
      const link = story.itemLink;
      if (!link || !link.isValid) continue;
      const state = linkState(link.status, LinkStatus);
      if (state === "embedded") continue;
      const pages = pageRange(story.textContainers);
      rows.push({
        id: story.id, folder: parentPath(link), name: link.name, heading: identifier(story), state, overset: story.overflows,
        first: pages.first, range: pages.range, pageCount: pages.pageCount
      });
    } catch (_) {
      unreadable++;
    }
  }
  rows.sort((a, b) => a.first === b.first ? a.id - b.id : a.first - b.first);
  return { rows, unreadable };
}

module.exports = { linkedStories };
