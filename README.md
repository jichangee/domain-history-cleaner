# Domain History Cleaner

**English** | [简体中文](README.zh-CN.md)

A lightweight Chrome Manifest V3 extension that removes browsing history for the domains you choose, manually or on a recurring schedule. The popup uses React and shadcn/ui, with all scripts, styles, and fonts bundled locally. No remote services are used.

## Features

- Save a list of domains by entering a hostname or pasting a full URL.
- Include or exclude subdomains for each rule.
- See each domain’s pending URL count and last cleanup time directly in the cleanup list.
- Automatically clean every **15 minutes, 30 minutes, 1 hour, 6 hours, or 24 hours**.
- See the estimated next scheduled run; manual and automatic cleanups both update per-domain cleanup times.
- Store rules, schedule settings, per-domain cleanup times, and the latest cleanup result locally on your device.

The extension interface is currently in Simplified Chinese. This documentation is available in English and Chinese using the links above.

## Install

Requires **Chrome 111 or later** and **Node.js 22.12 or later** to build from source.

1. [Download the source ZIP](https://github.com/jichangee/domain-history-cleaner/archive/refs/heads/main.zip) and extract it, or clone the repository:
   ```sh
   git clone https://github.com/jichangee/domain-history-cleaner.git
   ```
2. In the repository folder, install dependencies and build:
   ```sh
   npm ci
   npm run build
   ```
3. Open `chrome://extensions` in Chrome and enable **Developer mode**.
4. Click **Load unpacked** and select the generated `dist` folder.
5. Use Chrome's extensions menu to pin **域名历史清理 · Domain Cleaner** to your toolbar.

After source updates, run `npm run build` again and click **Reload** on the extension card. If you previously loaded the repository root, keep that existing extension and reload it after building: the root manifest opens the built popup and preserves its existing local rules. Loading `dist` as a separate extension creates a separate local settings store.

## Use

### Manual cleanup

1. Open the extension and enter a domain such as `example.com`, or paste a full webpage URL.
2. Choose whether to include subdomains (**包含子域名**) and click **添加** (Add). Rules are saved automatically; you can update or remove each rule later.
3. The cleanup list automatically shows each domain's **待清理** (Pending) URL count and **上次清理** (Last cleanup) time. Counts refresh when you open the popup, change rules, or finish a cleanup.
4. Click **一键清理** (Clean) to delete all visits to the matching URLs. The button shows the deduplicated total; cleaning always searches history again.

Manual and scheduled cleanups both update the time for each domain included in that cleanup, even if no URLs matched. A domain without its own recorded cleanup time shows **暂无记录** (No record); the global cleanup time from older versions is not assigned to individual domains.

**Deletion cannot be undone.** Closing the popup does not stop a cleanup already running in the background. Keep Chrome running and the extension enabled until it finishes. Reopen the popup to see the updated counts and per-domain cleanup times.

### Scheduled cleanup

Automatic cleanup is **off by default**.

1. Add the domains you want to clean.
2. In **定时清理** (Scheduled cleanup), choose an interval and click **保存** (Save).
3. The first cleanup is scheduled one full interval after saving. Later runs repeat at that interval using the current domain rules and subdomain settings.
4. To stop automatic cleanup, select **关闭自动清理** (Turn off automatic cleanup) and click **保存**. Manual cleanup remains available.

Saving an interval restarts the countdown. An empty domain list skips cleanup without turning the schedule off. Scheduled cleanup deletes matching history without asking for confirmation on each run.

Scheduling uses Chrome's [Alarms API](https://developer.chrome.com/docs/extensions/reference/api/alarms). The popup shows an **estimated** next run: Chrome can delay alarms, and cleanup does not run while Chrome is closed. Device sleep does not wake the device; missed repeating alarms may run once after wake rather than once for every missed interval. If Chrome loses an alarm, the extension recreates it from the saved interval when its background worker starts, with the first run one interval later.

### Domain matching

For `example.com`:

| Setting | Matches | Does not match |
| --- | --- | --- |
| Subdomains included | `example.com`, `www.example.com`, `a.b.example.com` | `notexample.com`, `example.com.other.test` |
| Subdomains excluded | `example.com` | `www.example.com`, `notexample.com` |

Matching uses the hostname of HTTP and HTTPS URLs. Paths, ports, and schemes do not affect domain matching. Internationalized domain names are stored and displayed in their standard ASCII form. Wildcards and regular expressions are not supported.

Counts represent distinct URLs, not visit counts. Overlapping rules can share per-rule counts, but each matching URL is cleaned only once per run. **All visits to each matching URL are deleted, regardless of age.**

## Permissions and privacy

| Permission | Purpose |
| --- | --- |
| `history` | Search browsing history and delete visits to matching URLs. |
| `storage` | Save domain rules, the cleanup interval, per-domain cleanup times, and the latest completed cleanup time, count, and source locally. |
| `alarms` | Schedule recurring cleanup in the background. |

The extension makes no network requests and uses no analytics, remote scripts, or servers. It does not save copies of your browsing history. It does not clear cookies, cache, passwords, download history, or bookmarks, and does not change open tabs. It does not read or operate on separate incognito history.

Chrome may synchronize history deletions to other devices if history sync is enabled; this depends on your Chrome sync settings. Chrome's history permission warning is expected because querying and deleting history requires the [History API](https://developer.chrome.com/docs/extensions/reference/api/history).

## Development

The popup uses React, Tailwind CSS, and [shadcn/ui](https://ui.shadcn.com/). Vite bundles the UI, while the background worker remains a JavaScript module:

| File | Responsibility |
| --- | --- |
| `domains.js` | Domain normalization and history matching. |
| `background.js` | Domain statistics, deletion, cleanup times, schedule persistence, and alarms. |
| `src/popup.jsx` | Popup interface and settings. |
| `src/components/ui/` | UI components generated by the shadcn CLI. |
| `src/styles.css`, `src/app.css` | Generated shadcn theme and application overrides. |
| `components.json` | shadcn generation configuration. |
| `vite.config.js`, `scripts/build.js` | Bundle the popup and assemble the unpacked extension in `dist`. |
| `manifest.json` | Extension metadata and permissions. |
| `scripts/generate-icons.py` | Icon generation source. |

Run the tests using the same Node.js environment:

```sh
npm test
```

Tests use Node's built-in test runner. Domain tests exercise the actual matching implementation; background tests exercise the real message and alarm handlers with in-memory Chrome API substitutes. The build requires the dependencies installed by `npm ci`.

Use the shadcn CLI to add or regenerate components, for example:

```sh
npx shadcn add button --overwrite
```

Do not hand-edit generated UI components or `dist` files. Put application theme overrides in `src/app.css`, update shadcn configuration at the source, and regenerate components when needed.

Icons are generated assets. Change `scripts/generate-icons.py` and regenerate the PNG files instead of editing them manually.
