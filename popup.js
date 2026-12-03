import { normalizeDomain } from "./domains.js";

const form = document.querySelector("#domain-form");
const input = document.querySelector("#domain-input");
const includeSubdomains = document.querySelector("#include-subdomains");
const list = document.querySelector("#rules-list");
const status = document.querySelector("#status");
const preview = document.querySelector("#preview");
const previewButton = document.querySelector("#preview-button");
const cleanButton = document.querySelector("#clean-button");
const cleanupInterval = document.querySelector("#cleanup-interval");
let rules = [];

document.querySelector("#schedule-form").addEventListener("submit", event => {
  event.preventDefault();
  runAction(async () => {
    const schedule = await request("setSchedule", { periodInMinutes: Number(cleanupInterval.value) });
    renderSchedule(schedule);
    status.textContent = schedule.periodInMinutes ? "定时清理已开启，将自动删除名单中的匹配历史。" : "定时清理已关闭。";
  });
});

form.addEventListener("submit", event => {
  event.preventDefault();
  runAction(async () => {
    const domain = normalizeDomain(input.value);
    if (rules.some(rule => rule.domain === domain)) throw new Error("这个域名已在清理名单中。");
    await saveRules([...rules, { domain, includeSubdomains: includeSubdomains.checked }]);
    input.value = "";
    status.textContent = `已添加 ${domain}`;
  });
});

previewButton.addEventListener("click", () => runAction(async () => {
  status.textContent = "正在查找匹配的历史记录…";
  const result = await request("preview");
  renderPreview(result);
  status.textContent = result.total ? "已完成预览，点击一键清理即可删除。" : "没有找到匹配的历史记录。";
}));

cleanButton.addEventListener("click", () => runAction(async () => {
  status.textContent = "正在清理，关闭窗口后仍会继续…";
  const { lastCleanup } = await request("clean");
  preview.hidden = true;
  renderLastCleanup(lastCleanup);
  status.textContent = `清理完成，已删除 ${lastCleanup.count} 个网址的全部历史记录。`;
}));

runAction(async () => {
  const saved = await chrome.storage.local.get({ rules: [], lastCleanup: null });
  rules = saved.rules;
  renderRules();
  renderLastCleanup(saved.lastCleanup);
  renderSchedule(await request("getSchedule"));
});

async function runAction(action) {
  setBusy(true);
  status.textContent = "";
  status.classList.remove("error");
  try {
    await action();
  } catch (error) {
    preview.hidden = true;
    status.textContent = error.message;
    status.classList.add("error");
  } finally {
    setBusy(false);
  }
}

function setBusy(busy) {
  document.querySelectorAll("button, input, select").forEach(control => { control.disabled = busy; });
  previewButton.disabled = busy || !rules.length;
  cleanButton.disabled = busy || !rules.length;
  document.querySelector("main").setAttribute("aria-busy", String(busy));
}

async function saveRules(nextRules) {
  await chrome.storage.local.set({ rules: nextRules });
  rules = nextRules;
  preview.hidden = true;
  renderRules();
}

function renderRules() {
  list.replaceChildren();
  document.querySelector("#rule-count").textContent = `${rules.length} 个域名`;
  document.querySelector("#empty-state").hidden = rules.length > 0;
  rules.forEach((rule, index) => {
    const row = document.createElement("div");
    row.className = "rule";
    const mark = document.createElement("span");
    mark.className = "domain-mark";
    mark.textContent = rule.domain[0].toUpperCase();
    mark.setAttribute("aria-hidden", "true");
    const info = document.createElement("div");
    info.className = "rule-info";
    const domain = document.createElement("span");
    domain.className = "rule-domain";
    domain.textContent = rule.domain;
    const label = document.createElement("label");
    label.className = "checkbox-label";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = rule.includeSubdomains;
    checkbox.setAttribute("aria-label", `${rule.domain} 包含子域名`);
    checkbox.addEventListener("change", () => runAction(async () => {
      await saveRules(rules.map((item, i) => i === index ? { ...item, includeSubdomains: checkbox.checked } : item));
      status.textContent = "域名规则已保存。";
    }));
    label.append(checkbox, "包含子域名");
    info.append(domain, label);
    const remove = document.createElement("button");
    remove.className = "remove-button";
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `移除 ${rule.domain}`);
    remove.addEventListener("click", () => runAction(async () => {
      await saveRules(rules.filter((_, i) => i !== index));
      status.textContent = `已移除 ${rule.domain}`;
    }));
    row.append(mark, info, remove);
    list.append(row);
  });
}

async function request(action, data = {}) {
  const result = await chrome.runtime.sendMessage({ action, ...data });
  if (!result.ok) throw new Error(result.error);
  return result;
}

function renderPreview({ total, counts, samples }) {
  document.querySelector("#preview-total").textContent = `${total} 个网址`;
  const countList = document.querySelector("#preview-counts");
  countList.replaceChildren();
  rules.forEach((rule, index) => {
    const row = document.createElement("li");
    const domain = document.createElement("span");
    domain.textContent = rule.domain;
    const count = document.createElement("span");
    count.textContent = `${counts[index]} 个`;
    row.append(domain, count);
    countList.append(row);
  });
  const sampleList = document.querySelector("#preview-samples");
  sampleList.replaceChildren();
  samples.forEach(sample => {
    const row = document.createElement("li");
    const title = document.createElement("span");
    title.className = "sample-title";
    title.textContent = sample.title || "无标题";
    const url = document.createElement("span");
    url.className = "sample-url";
    url.textContent = sample.url;
    url.title = sample.url;
    row.append(title, url);
    sampleList.append(row);
  });
  document.querySelector("#sample-details").hidden = !samples.length;
  preview.hidden = false;
}

function renderLastCleanup(lastCleanup) {
  if (!lastCleanup) return;
  const time = new Date(lastCleanup.at).toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
  const source = lastCleanup.source === "scheduled" ? "自动" : "手动";
  document.querySelector("#last-cleanup").textContent = `${source} ${time} · ${lastCleanup.count} 个网址`;
}

function renderSchedule({ periodInMinutes, nextRun }) {
  cleanupInterval.value = String(periodInMinutes);
  document.querySelector("#schedule-state").textContent = nextRun
    ? `下次预计：${new Date(nextRun).toLocaleString("zh-CN")}`
    : "自动清理已关闭，仍可使用一键清理。";
}
