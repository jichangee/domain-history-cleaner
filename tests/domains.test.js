import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeDomain, matchesDomain, matchHistory } from "../domains.js";

test("域名入口统一大小写、网址、端口、末尾点和国际化域名", () => {
  assert.equal(normalizeDomain(" Example.COM "), "example.com");
  assert.equal(normalizeDomain("https://Example.com.:8443/a?q=b"), "example.com");
  assert.equal(normalizeDomain("例子.测试"), "xn--fsqu00a.xn--0zwm56d");
  assert.equal(normalizeDomain("localhost:8080"), "localhost");
  assert.equal(normalizeDomain("http://[::1]:8080"), "[::1]");
});

test("拒绝无效输入和非网页协议", () => {
  for (const value of ["", "example .com", "*.example.com", "https://", "ftp://example.com", "file:///tmp/a", "https://user:pass@example.com", "a..com", "-example.com", "a_b.com"]) {
    assert.throws(() => normalizeDomain(value), undefined, value);
  }
});

test("精确匹配和子域名匹配均不误删相似域名", () => {
  const rule = { domain: "example.com", includeSubdomains: false };
  assert.equal(matchesDomain("example.com", rule), true);
  assert.equal(matchesDomain("www.example.com", rule), false);
  rule.includeSubdomains = true;
  assert.equal(matchesDomain("www.example.com", rule), true);
  assert.equal(matchesDomain("a.b.example.com", rule), true);
  assert.equal(matchesDomain("notexample.com", rule), false);
  assert.equal(matchesDomain("example.com.evil.test", rule), false);
});

test("只匹配 URL 主机；重叠规则对同一网址只清理一次", () => {
  const items = [
    { url: "https://example.com/a" },
    { url: "https://www.example.com/b" },
    { url: "https://other.test/?next=example.com", title: "example.com" },
    { url: "https://notexample.com" },
    { url: "file:///tmp/example.com" },
    { url: "https://EXAMPLE.COM./c" },
    { url: "not a url" },
    {}
  ];
  const result = matchHistory(items, [
    { domain: "example.com", includeSubdomains: true },
    { domain: "www.example.com", includeSubdomains: false }
  ]);
  assert.deepEqual(result.matches, [items[0], items[1], items[5]]);
  assert.deepEqual(result.counts, [3, 1]);
});
