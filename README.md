# Domain History Cleaner

**English** | [简体中文](README.zh-CN.md)

A lightweight Chrome Manifest V3 extension that removes browsing history for the domains you choose, manually or on a recurring schedule. No build step, runtime dependencies, or remote services.

## Features

- Save a list of domains by entering a hostname or pasting a full URL.
- Include or exclude subdomains for each rule.
- Preview matching URLs before cleaning, or clean immediately.
- Automatically clean every **15 minutes, 30 minutes, 1 hour, 6 hours, or 24 hours**.
- See the estimated next scheduled run and the latest completed cleanup, including whether it was manual or automatic.
- Store rules, schedule settings, and the latest cleanup result locally on your device.

The extension interface is currently in Simplified Chinese. This documentation is available in English and Chinese using the links above.

## Install

Requires **Chrome 111 or later**.

1. [Download the source ZIP](https://github.com/jichangee/domain-history-cleaner/archive/refs/heads/main.zip) and extract it, or clone the repository:
   ```sh
   git clone https://github.com/jichangee/domain-history-cleaner.git
   ```
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the extracted or cloned folder containing `manifest.json`.
5. Use Chrome's extensions menu to pin **域名历史清理 · Domain Cleaner** to your toolbar.

No `npm install` or build is needed. After updating the source, click **Reload** on the extension card.

## Use

### Manual cleanup

1. Open the extension and enter a domain such as `example.com`, or paste a full webpage URL.
2. Choose whether to include subdomains (**包含子域名**) and click **添加** (Add). Rules are saved automatically; you can update or remove each rule later.
3. Click **预览记录** (Preview) to see matching URL counts and a few sample URLs.
4. Click **一键清理** (Clean) to delete all visits to the matching URLs. Previewing is optional; cleaning always searches history again.

**Deletion cannot be undone.** Closing the popup does not stop a cleanup already running in the background. Keep Chrome running and the extension enabled until it finishes. Reopen the popup to see the latest completed result.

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
| `storage` | Save domain rules, the cleanup interval, and the latest completed cleanup time, count, and source locally. |
| `alarms` | Schedule recurring cleanup in the background. |

The extension makes no network requests and uses no analytics, remote scripts, or servers. It does not save copies of your browsing history. It does not clear cookies, cache, passwords, download history, or bookmarks, and does not change open tabs. It does not read or operate on separate incognito history.

Chrome may synchronize history deletions to other devices if history sync is enabled; this depends on your Chrome sync settings. Chrome's history permission warning is expected because querying and deleting history requires the [History API](https://developer.chrome.com/docs/extensions/reference/api/history).

## Development

The extension is plain HTML, CSS, and JavaScript modules:

| File | Responsibility |
| --- | --- |
| `domains.js` | Domain normalization and history matching. |
| `background.js` | Preview, deletion, schedule persistence, and alarms. |
| `popup.html`, `popup.css`, `popup.js` | Popup interface and settings. |
| `manifest.json` | Extension metadata and permissions. |
| `scripts/generate-icons.py` | Icon generation source. |

Run the tests using Node.js 20 or later:

```sh
npm test
```

Tests use Node's built-in test runner. Domain tests exercise the actual matching implementation; background tests exercise the real message and alarm handlers with in-memory Chrome API substitutes. No dependencies need to be installed.

Icons are generated assets. Change `scripts/generate-icons.py` and regenerate the PNG files instead of editing them manually.
