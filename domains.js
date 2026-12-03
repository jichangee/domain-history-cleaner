export function normalizeDomain(input) {
  const value = input.trim();
  if (!value || /\s/.test(value) || value.includes("*")) {
    throw new Error("请输入域名或完整网址，例如 example.com。");
  }

  let url;
  try {
    url = new URL(value.includes("://") ? value : `https://${value}`);
  } catch {
    throw new Error("网址格式不正确，请检查域名。");
  }

  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("请输入不含账号密码的 HTTP 或 HTTPS 网址。");
  }

  const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!hostname || (!hostname.startsWith("[") && hostname.split(".").some(
    label => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)
  ))) {
    throw new Error("域名格式不正确，请检查域名。");
  }
  return hostname;
}

export function matchesDomain(hostname, rule) {
  return hostname === rule.domain || (
    rule.includeSubdomains && hostname.endsWith(`.${rule.domain}`)
  );
}

export function matchHistory(items, rules) {
  const matches = [];
  const counts = rules.map(() => 0);

  for (const item of items) {
    // Chrome 历史中还可能存在 file: 等非网页记录。
    if (!item.url) continue;
    let url;
    try {
      url = new URL(item.url);
    } catch {
      continue;
    }
    if (!["http:", "https:"].includes(url.protocol)) continue;
    const hostname = url.hostname.toLowerCase().replace(/\.$/, "");
    let matched = false;
    rules.forEach((rule, index) => {
      if (matchesDomain(hostname, rule)) {
        counts[index]++;
        matched = true;
      }
    });
    if (matched) matches.push(item);
  }
  return { matches, counts };
}
