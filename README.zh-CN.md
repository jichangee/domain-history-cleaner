# 域名历史清理 · Domain History Cleaner

[English](README.md) | **简体中文**

一个轻量的 Chrome Manifest V3 扩展，按指定域名手动或定时清理浏览历史。弹窗使用 React 与 shadcn/ui，脚本、样式和字体均打包在本地，不依赖远程服务。

## 功能

- 输入域名或粘贴完整网址，保存清理名单。
- 为每个域名单独设置是否包含子域名。
- 清理名单直接展示每个域名的待清理网址数量和上次清理时间。
- 支持每 **15 分钟、30 分钟、1 小时、6 小时、24 小时**自动清理。
- 展示预计下次执行时间，手动与自动清理均更新各域名的清理时间。
- 域名规则、定时设置、各域名清理时间和最近清理结果均保存在当前设备。

扩展界面目前使用简体中文。文档默认显示英语，可通过顶部链接切换语言。

## 安装

需要 **Chrome 111 或更新版本**，从源码构建需要 **Node.js 22.12 或更新版本**。

1. [下载源码 ZIP](https://github.com/jichangee/domain-history-cleaner/archive/refs/heads/main.zip) 并解压，或克隆仓库：
   ```sh
   git clone https://github.com/jichangee/domain-history-cleaner.git
   ```
2. 在仓库目录中安装依赖并构建：
   ```sh
   npm ci
   npm run build
   ```
3. 在 Chrome 中打开 `chrome://extensions`，启用「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择生成的 `dist` 目录。
5. 在 Chrome 扩展菜单中，将「域名历史清理 · Domain Cleaner」固定到工具栏。

更新源码后，重新执行 `npm run build`，再在扩展管理页点击「重新加载」。如果之前加载的是仓库根目录，请保留原扩展，构建后直接重新加载：根目录配置会打开已构建的弹窗，并保留原有本地规则。将 `dist` 作为另一个扩展加载时，会使用独立的本地设置。

## 使用

### 手动清理

1. 打开扩展，输入域名，例如 `example.com`，或粘贴完整网页地址。
2. 按需选择「包含子域名」，点击「添加」。规则自动保存，也可单独修改或移除。
3. 清理名单会自动展示各域名的「待清理」网址数量和「上次清理」时间。打开弹窗、修改规则或清理完成后会更新数量。
4. 点击「一键清理」，删除所有匹配网址的全部访问记录。按钮展示去重后的总数，执行时会重新查询历史。

手动和定时清理都会更新本次名单中各域名的清理时间，即使该域名没有匹配的网址。没有独立清理时间记录的域名显示「暂无记录」，旧版本的全局清理时间不会被当作各域名的清理时间。

**删除无法撤销。** 关闭弹窗后，已启动的清理仍由后台继续执行。请保持 Chrome 运行，清理完成前不要停用扩展。再次打开弹窗可查看更新后的数量与各域名清理时间。

### 定时清理

自动清理**默认关闭**。

1. 添加需要清理的域名。
2. 在「定时清理」中选择执行间隔，点击「保存」。
3. 首次执行在保存后的一个完整间隔之后，后续按相同间隔重复，使用当前最新的域名规则和子域名设置。
4. 如需停止，选择「关闭自动清理」并点击「保存」。关闭后仍可手动清理。

每次保存频率都会重新开始计时。清理名单为空时跳过执行，但不会关闭定时设置。开启后，每次定时清理会直接删除匹配历史，不再逐次确认。

定时任务使用 Chrome [Alarms API](https://developer.chrome.com/docs/extensions/reference/api/alarms)。弹窗展示的是**预计**执行时间：Chrome 可能延迟调度，浏览器关闭时不会执行。设备休眠不会被任务唤醒；唤醒后，错过的重复任务可能补执行一次，不会逐次补齐。若 Chrome 丢失定时任务，扩展会在后台启动时按已保存的间隔重建，并在一个完整间隔后首次执行。

### 域名匹配

以 `example.com` 为例：

| 设置 | 匹配 | 不匹配 |
| --- | --- | --- |
| 包含子域名 | `example.com`、`www.example.com`、`a.b.example.com` | `notexample.com`、`example.com.other.test` |
| 不包含子域名 | `example.com` | `www.example.com`、`notexample.com` |

仅匹配 HTTP 和 HTTPS 网址的主机名。路径、端口和协议不影响域名匹配。国际化域名以标准 ASCII 形式保存和显示，不支持通配符和正则表达式。

数量按不同 URL 统计，不是访问次数。重叠规则的分项数量可能重复，但每个匹配 URL 在单次清理中只删除一次。**每个匹配网址的全部访问记录都会被删除，不限时间。**

## 权限与隐私

| 权限 | 用途 |
| --- | --- |
| `history` | 查询浏览历史，删除匹配网址的访问记录。 |
| `storage` | 在本机保存域名规则、清理间隔、各域名清理时间，以及最近完成的清理时间、数量和来源。 |
| `alarms` | 在后台安排定时清理任务。 |

不使用网络请求、统计、远程脚本或服务器，不保存历史记录副本。不清理 Cookie、缓存、密码、下载记录或书签，也不更改当前标签页。不读取或操作独立的无痕浏览历史。

若 Chrome 开启了历史同步，删除的记录可能同步到其他设备，具体由 Chrome 同步设置决定。Chrome 安装时的历史权限提示属于正常现象，查询和删除历史需要使用 [History API](https://developer.chrome.com/docs/extensions/reference/api/history)。

## 开发

弹窗使用 React、Tailwind CSS 和 [shadcn/ui](https://ui.shadcn.com/)，由 Vite 打包；后台继续使用 JavaScript 模块：

| 文件 | 职责 |
| --- | --- |
| `domains.js` | 域名标准化与历史匹配。 |
| `background.js` | 域名统计、删除、清理时间、定时设置持久化与任务调度。 |
| `src/popup.jsx` | 弹窗界面与设置。 |
| `src/components/ui/` | 通过 shadcn CLI 生成的 UI 组件。 |
| `src/styles.css`、`src/app.css` | 生成的 shadcn 主题和应用样式覆盖。 |
| `components.json` | shadcn 生成配置。 |
| `vite.config.js`、`scripts/build.js` | 打包弹窗，在 `dist` 中组装可加载的扩展。 |
| `manifest.json` | 扩展元信息与权限。 |
| `scripts/generate-icons.py` | 图标生成源脚本。 |

在同一 Node.js 环境中执行测试：

```sh
npm test
```

测试使用 Node.js 内置运行器；构建依赖通过 `npm ci` 安装。域名测试直接验证真实匹配实现；后台测试通过内存中的 Chrome API 替代对象，调用真实消息处理和定时任务处理逻辑。

通过 shadcn CLI 添加或重新生成组件，例如：

```sh
npx shadcn add button --overwrite
```

不要手动修改生成的 UI 组件或 `dist` 文件。应用主题覆盖写在 `src/app.css`，需要调整生成组件时修改配置源头并重新生成。

图标属于生成文件。需要修改时，请调整 `scripts/generate-icons.py` 并重新生成 PNG，不要手动修改图片。
