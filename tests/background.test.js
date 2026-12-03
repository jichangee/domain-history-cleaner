import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

let stored;
let alarm;
let history;
let deleted;
const listeners = {};

globalThis.chrome = {
  runtime: {
    onMessage: { addListener: listener => { listeners.message = listener; } },
    onStartup: { addListener: listener => { listeners.startup = listener; } }
  },
  storage: { local: {
    async get(keys) {
      return Object.fromEntries((Array.isArray(keys) ? keys : [keys])
        .filter(key => key in stored).map(key => [key, structuredClone(stored[key])]));
    },
    async set(values) { Object.assign(stored, structuredClone(values)); }
  } },
  alarms: {
    onAlarm: { addListener: listener => { listeners.alarm = listener; } },
    async create(name, options) {
      alarm = { name, periodInMinutes: options.periodInMinutes, scheduledTime: Date.now() + options.delayInMinutes * 60000 };
    },
    async clear() { alarm = undefined; },
    async get() { return alarm; }
  },
  history: {
    async search() { return history; },
    async deleteUrl({ url }) { deleted.push(url); }
  }
};

stored = {};
await import("../background.js");
await new Promise(resolve => setImmediate(resolve));

beforeEach(() => {
  stored = {};
  alarm = undefined;
  history = [];
  deleted = [];
});

function request(message) {
  return new Promise(resolve => {
    assert.equal(listeners.message(message, {}, resolve), true);
  });
}

test("默认关闭；保存频率后创建循环任务并返回下一次时间", async () => {
  assert.deepEqual(await request({ action: "getSchedule" }), { ok: true, periodInMinutes: 0, nextRun: null });
  for (const periodInMinutes of [15, 30, 60, 360, 1440]) {
    const before = Date.now();
    const result = await request({ action: "setSchedule", periodInMinutes });
    assert.equal(result.ok, true);
    assert.equal(stored.cleanupInterval, periodInMinutes);
    assert.equal(alarm.periodInMinutes, periodInMinutes);
    assert.ok(result.nextRun >= before + periodInMinutes * 60000);
    assert.ok(result.nextRun <= Date.now() + periodInMinutes * 60000);
  }
});

test("无效频率在消息入口拒绝，不改变现有任务", async () => {
  await request({ action: "setSchedule", periodInMinutes: 60 });
  const originalAlarm = alarm;
  for (const value of [-1, 1, 15.5, "60", null, undefined]) {
    const result = await request({ action: "setSchedule", periodInMinutes: value });
    assert.equal(result.ok, false);
    assert.equal(stored.cleanupInterval, 60);
    assert.equal(alarm, originalAlarm);
  }
});

test("关闭后取消任务且不再自动删除历史", async () => {
  await request({ action: "setSchedule", periodInMinutes: 15 });
  const result = await request({ action: "setSchedule", periodInMinutes: 0 });
  assert.deepEqual(result, { ok: true, periodInMinutes: 0, nextRun: null });
  assert.equal(alarm, undefined);
  stored.rules = [{ domain: "example.com", includeSubdomains: true }];
  history = [{ url: "https://example.com/a" }];
  await listeners.alarm({ name: "scheduled-cleanup" });
  assert.deepEqual(deleted, []);
});

test("任务丢失后恢复；已有任务不重置倒计时", async () => {
  stored.cleanupInterval = 30;
  const restored = await request({ action: "getSchedule" });
  assert.equal(restored.periodInMinutes, 30);
  assert.equal(alarm.periodInMinutes, 30);
  const nextRun = alarm.scheduledTime;
  await request({ action: "getSchedule" });
  assert.equal(alarm.scheduledTime, nextRun);
  alarm = undefined;
  listeners.startup();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(alarm.periodInMinutes, 30);
});

test("定时清理使用最新规则、保留无关历史并记录自动清理结果", async () => {
  await request({ action: "setSchedule", periodInMinutes: 15 });
  stored.rules = [
    { domain: "example.com", includeSubdomains: true },
    { domain: "www.example.com", includeSubdomains: false }
  ];
  history = [
    { url: "https://example.com/a" },
    { url: "https://www.example.com/b" },
    { url: "https://notexample.com/c" }
  ];
  await listeners.alarm({ name: "other-alarm" });
  assert.deepEqual(deleted, []);
  await listeners.alarm({ name: "scheduled-cleanup" });
  assert.deepEqual(deleted, history.slice(0, 2).map(item => item.url));
  assert.equal(stored.lastCleanup.count, 2);
  assert.equal(stored.lastCleanup.source, "scheduled");
  assert.ok(stored.lastCleanup.at <= Date.now());
});

test("没有规则时跳过定时清理；手动预览和清理仍可正常使用", async () => {
  stored.cleanupInterval = 15;
  await listeners.alarm({ name: "scheduled-cleanup" });
  assert.equal(stored.lastCleanup, undefined);
  stored.rules = [{ domain: "example.com", includeSubdomains: false }];
  history = [{ url: "https://example.com/a", title: "Example" }];
  const preview = await request({ action: "preview" });
  assert.equal(preview.total, 1);
  assert.deepEqual(deleted, []);
  const result = await request({ action: "clean" });
  assert.equal(result.lastCleanup.count, 1);
  assert.equal(result.lastCleanup.source, "manual");
  assert.deepEqual(deleted, [history[0].url]);
});
