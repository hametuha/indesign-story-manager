# InDesign Story Manager

[日本語](README.ja.md) · Hametuha · [GPL-3.0-or-later](LICENSE)

A manuscript-centric story manager for Adobe InDesign. The 0.0.1 development panel lists externally linked stories in document order with source filename, page range, page count, link status and overset warnings. It excludes embedded and unlinked stories.

Click **Refresh** after editing or switching documents. The panel reads the active document without updating links, changing content or making network requests.

## Load with UXP Developer Tool (UDT)

1. Install InDesign 18.5 or later and UDT 1.9 or later via Creative Cloud Desktop. No build or npm install is needed.
2. Launch InDesign and check that it appears in UDT's connected apps. Follow UDT's developer mode prompt on first use.
3. Choose Add Plugin, select [plugin/manifest.json](plugin/manifest.json), then choose ⋯ → Load. Dock the Story Manager panel.
4. Use Reload after HTML or JS edits. After manifest changes, use Unload followed by Load. Check the console via Debug.

## Host checks (pending)

- Start without a document and check the prompt. Open a blank document and refresh for a zero count.
- Enable link creation for placed text in File Handling preferences, place tagged text into a test document and restore the preference afterwards. Confirm that typed and embedded stories are excluded.
- Thread vertical frame grids across a right-bound spread with multiple frames on one page. Compare page ranges and order with the Pages panel and story-snapshot.idjs. Shrink the last frame to trigger an overset warning.
- Edit and then move a test source file. Refresh after each change and compare with the Links panel. Refresh alone should leave a saved document clean and its links untouched.
- Scroll past 20 stories, switch documents and refresh to check for stale rows. In Japanese, check for 原稿管理 and 再読み込み.

Run `node --test tests/*.test.js` from the repository root for mock extraction and panel tests. See the [v0.1.0 plan and API notes (Japanese)](docs/mvp.md).

## Optional manuscript metadata

Place UTF-8 `stories.json` next to the linked text files. Open the document and click **Select manuscript folder** once per source folder on each computer.

```json
{
  "version": 1,
  "stories": {
    "post-122832.txt": { "title": "Story title", "author": "Author name" }
  }
}
```

Match the exact filename including case and extension. Both fields are optional. Other fields, including URLs, are ignored. Refresh rereads the file. Missing or invalid data leaves the normal listing available.

The panel uses UXP request access and remembers folder tokens locally. It does not scan subfolders. Select again if access expires. **Forget all** clears saved folder references on this computer without modifying files. Test with a sample document before and after selection, edits to JSON, UDT reload and forgetting folders.

## GitHub Releases

Push to main to update the Release Drafter draft. Merged PRs supply the notes. Use the major or minor PR label to override the default patch increment. Check the title, target and tag before publishing, especially for the first release.

Publish the draft with a numeric tag such as `0.1.0` or `v0.1.0` (also for prereleases). Actions tests the tagged commit and attaches `indesign-story-manager-0.1.0.ccx` after publication. Only the packaged manifest receives the version. The source archive keeps the development version. Check the workflow if the asset is missing. Retry transient failures before upload. Existing assets are never overwritten. Immutable releases require a different, pre-publication upload process.

Build locally with Python 3.9+ using `python3 bin/package.py 0.1.0 /tmp/story-manager`. Keep FILES in bin/package.py in sync with runtime files. The archive uses the Adobe CLI ZIP layout. Before the first release, unload the development copy in UDT and test installation via Creative Cloud Desktop, panel startup and version on a test machine.
