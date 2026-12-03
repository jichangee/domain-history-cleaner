import { matchHistory } from "./domains.js";

const cleanupAlarm = "scheduled-cleanup";

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!["getRuleStats", "clean", "setSchedule", "getSchedule"].includes(message.action)) return;
  handleMessage(message).then(
    result => sendResponse({ ok: true, ...result }),
    error => sendResponse({ ok: false, error: error.message })
  );
  return true;
});

chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name !== cleanupAlarm) return;
  return runScheduledCleanup().catch(error => console.error("定时清理失败：", error));
});

chrome.runtime.onStartup.addListener(() => {
  restoreSchedule().catch(error => console.error("恢复定时清理失败：", error));
});

// 旧版 Chrome 不保证重启后保留 alarm，每次后台启动时按已保存的设置恢复。
restoreSchedule().catch(error => console.error("恢复定时清理失败：", error));

async function handleMessage(message) {
  if (message.action === "setSchedule") return saveSchedule(message.periodInMinutes);
  if (message.action === "getSchedule") {
    await restoreSchedule();
    return getSchedule();
  }
  return handleAction(message.action);
}

async function handleAction(action, source = "manual") {
  const { rules = [], lastCleanupByDomain = {} } = await chrome.storage.local.get(["rules", "lastCleanupByDomain"]);
  if (action === "clean" && !rules.length) throw new Error("请先添加需要清理的域名。");
  if (!rules.length) return { ruleStats: [], total: 0 };
  // 默认只返回 24 小时内的 100 条；这里查询全部时间与全部页面。
  const items = await chrome.history.search({ text: "", startTime: 0, maxResults: 2147483647 });
  const { matches, counts } = matchHistory(items, rules);

  if (action === "getRuleStats") {
    return {
      total: matches.length,
      ruleStats: rules.map((rule, index) => ({
        ...rule,
        count: counts[index],
        lastCleanupAt: lastCleanupByDomain[rule.domain] ?? null
      }))
    };
  }

  const deleted = await deleteMatches(matches);
  const lastCleanup = { count: deleted, at: Date.now(), source };
  await chrome.storage.local.set({
    lastCleanup,
    lastCleanupByDomain: {
      ...lastCleanupByDomain,
      ...Object.fromEntries(rules.map(rule => [rule.domain, lastCleanup.at]))
    }
  });
  return { lastCleanup };
}

async function saveSchedule(periodInMinutes) {
  if (![0, 15, 30, 60, 360, 1440].includes(periodInMinutes)) {
    throw new Error("请选择有效的定时清理间隔。");
  }
  if (periodInMinutes) {
    await chrome.alarms.create(cleanupAlarm, { delayInMinutes: periodInMinutes, periodInMinutes });
  } else {
    await chrome.alarms.clear(cleanupAlarm);
  }
  await chrome.storage.local.set({ cleanupInterval: periodInMinutes });
  return getSchedule();
}

async function restoreSchedule() {
  const { cleanupInterval = 0 } = await chrome.storage.local.get("cleanupInterval");
  if (!cleanupInterval) return;
  const alarm = await chrome.alarms.get(cleanupAlarm);
  if (!alarm) {
    await chrome.alarms.create(cleanupAlarm, { delayInMinutes: cleanupInterval, periodInMinutes: cleanupInterval });
  }
}

async function getSchedule() {
  const { cleanupInterval = 0 } = await chrome.storage.local.get("cleanupInterval");
  const alarm = await chrome.alarms.get(cleanupAlarm);
  return { periodInMinutes: cleanupInterval, nextRun: alarm?.scheduledTime ?? null };
}

async function runScheduledCleanup() {
  const { cleanupInterval = 0, rules = [] } = await chrome.storage.local.get(["cleanupInterval", "rules"]);
  if (!cleanupInterval || !rules.length) return;
  await handleAction("clean", "scheduled");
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
