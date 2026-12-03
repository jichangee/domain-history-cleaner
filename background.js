import { matchHistory } from "./domains.js";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action !== "preview" && message.action !== "clean") return;
  handleAction(message.action).then(
    result => sendResponse({ ok: true, ...result }),
    error => sendResponse({ ok: false, error: error.message })
  );
  return true;
});

async function handleAction(action) {
  const { rules = [] } = await chrome.storage.local.get("rules");
  if (!rules.length) throw new Error("请先添加需要清理的域名。");
  // 默认只返回 24 小时内的 100 条；这里查询全部时间与全部页面。
  const items = await chrome.history.search({ text: "", startTime: 0, maxResults: 2147483647 });
  const { matches, counts } = matchHistory(items, rules);

  if (action === "preview") {
    return {
      total: matches.length,
      counts,
      samples: matches.slice(0, 6).map(({ url, title }) => ({ url, title }))
    };
  }

  const deleted = await deleteMatches(matches);
  const lastCleanup = { count: deleted, at: Date.now() };
  await chrome.storage.local.set({ lastCleanup });
  return { lastCleanup };
}

async function deleteMatches(matches) {
  let deleted = 0;
  try {
    for (const item of matches) {
      await chrome.history.deleteUrl({ url: item.url });
      deleted++;
    }
  } catch (error) {
    throw new Error(`已清理 ${deleted} 个网址，清理中断：${error.message}。可再次点击清理。`);
  }
  return deleted;
}
