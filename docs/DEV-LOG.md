# DEV-LOG — 项目连续开发日志（toefl-app / Electron 桌面端）

> 本文件是**贯穿整个项目的连续开发日志**（区别于 `CHANGELOG.md` 的按版本发布记录）。
> 用途：换窗口 / 换协作者 / 长时间后恢复时，先读本文即可快速接续上下文。
> 约定：**中文为主、中英夹杂**；每条会话尽量让下一个窗口的 AI 看懂"当时为什么这么做"。
>
> 配套文档：
> - 发布记录 → `CHANGELOG.md`（每版本 Added/Changed/Fixed）
> - 阶段专项 → `docs/phase-A-notes.md`、`docs/license-protocol-v1.md`
> - 工作流 → `docs/app-release-workflow.md`、`docs/question-submission-workflow.md`、`docs/content-publishing.md`
> - 工程准则 → `AGENTS.md`

---

## 0. 阅读指南（给下一个窗口的 AI）

1. 先看下面 **「最新状态速览」**——当前分支、版本、远端对齐情况、未完成事项。
2. 需要背景时翻 **「历史大事记」** 对应阶段。
3. **从 2026-09-02 起，每次会话按「会话记录」格式往下追加**（日期 + 主题），务必如实。
4. 任何"换窗口后继续推进"的任务，请先把本文读一遍再动手，避免重复劳动或误改。

---

## 1. 最新状态速览（最后更新：2026-10-17）

- **当前 checkout 分支**：`develop`（= 完整发布线，含 license；package.json version = **1.10.2**）；`release/v1.7.5`（无 license 历史线）已同步内容/文档，version 仍 1.7.8（不打 tag）
- **GitHub 远端对齐**：`develop`、`release/v1.7.5`、`master`、`content` 均已 push（HEAD==远端）
- **最新正式版**：**v1.10.2**（2026-10-17，从 develop 发布，含 license）：Official Tests 支持「最新在前/最早在前」切换（偏好跨重启保存，默认最新在前）；后台题库更新完成后顶部提示（6s 自动消失、可关闭、考试中不显示），并在降序时把 Official 分页重置到第 1 页。三平台打包 + OSS 自动镜像成功（OSS feed = 1.10.2）
- **内容 OSS 镜像已上线（方案 B 落地）**：最新 manifest `809b3003cbf7…`（**61 packs，约 1152.4MB**，含 2026-05-24/29、2026-06、2026-07 十套、2026-08（08/12/19/22/26/30）、2026-09（02/05/13/19/23/30）、2026-10（14/17/25）四科；含逐题音频、时间戳、阅读完形修正与口语 L&R 转写校正；`minAppVersion=1.10.0`）全部 pack 带 `ossUrl` 且匿名 `curl -I` 200、size 一致；OSS `releases/content/manifest.json` 指针与 `releases/content/<前12>/` 目录均匿名可读。上传由 `content-oss-mirror.yml`（workflow_dispatch，repo secrets）执行；**2026-09-12 起发布脚本在本地镜像不可用时自动派发该 workflow**（详见 §3.12）。**S1/S2/S3 真实客户端 E2E 全部 PASS**（详见 §3.10）
- **重要状态**：Web 已上线 + license 激活互通 v1.8.0+；**app 更新源与内容更新源均已 OSS 优先、GitHub 兜底**（国内直连）。重心转真实 E2E（见 §3.9）
- **真题发布进度**：`2026-05-24/29`、`2026-06-07/08/22/24/29`、`2026-07-04…10 套`、`2026-08-08/12/19/22/26/30`、`2026-09-02/05/13/19/23/30`、`2026-10-14/17/25` 均已发布（见 §3.17/§3.21/§3.23/§3.25/§3.27/§3.30/§3.32/§3.36/§3.38）；部分 `<!-- 推测项 -->` 待人工核对。注：6.7 与 07-25、6.8 与 07-11 为整份重复内容（见 §3.31）。
- **未完成事项 / 待办**：
  - [x] 切 Electron license 基址 → `https://www.justtofu.com`（license-config）+ `PROMO_JUMP_ENABLED`=true（promoConfig）【2026-09 已完成，仅 develop】
  - [x] OSS 更新源：bucket 公共读已开 → 匿名可读 200；oss-mirror.yml 上传已加 `--acl public-read`
  - [x] **v1.8.0 已发布**（develop commit `069198d`，tag v1.8.0）：CI 三平台 success + OSS 镜像跑通（OSS feed = 1.8.0，3 稳定副本刷新）
  - [x] **跟进已解决：oss-mirror `release: published` 自动触发失效** → 根因 = GitHub 限制：workflow 用 GITHUB_TOKEN 创建的 release **不级联**触发其它 workflow 的 `release: published`。修复 = 方案 A：把镜像步骤**并入 release.yml 的 publish job**（Create GitHub Release 之后，`if: startsWith(github.ref,'refs/tags/')` 仅正式 tag），同一 run 内 ossutil 上传 OSS + 重写清单 + 产 3 稳定副本。oss-mirror.yml **保留**作手动重跑工具。三支（develop/release/master）已同步（develop `0a48a5e`、release `2b9d60c`、master `752f5f4`）
  - [ ] 用**生产库**真实序列号端到端自测（激活→≤2 台→换机解绑→断网 30 天语义，可用 `LICENSE_DEVICE_GRACE_DAYS` 调小验证）；Web 曾提供 dev 码 `V4Q8-4Q2V-KHNU-6GCS` / `UXSD-87NS-LXND-SF48`。注：Electron 端已成功激活过一次（用户 2026-09-05 反馈）
  - [ ] 契约待统一项已同步：重复激活 token 以响应为准覆盖（见 `docs/license-protocol-v1.md` §2.1）

---

## 2. 历史大事记（按阶段/主题，补录）

> 说明：2026-09-02 之前为**按阶段/主题补录**（git log + 文档反推），粒度到"大事记"，精确到 commit 的记录从 2026-09-02 起才逐条展开。早期版本号与发布节奏以 git tag 为准，如需细节查 `CHANGELOG.md`。

### 2.1 项目诞生与早期架构（2026-04 ~ 2026-06）

- **2026-04-17**：初始化托福模考系统（`feat: 初始化托福模考系统`），同步 Git 行为准则。
- **2026-04 ~ 05**：HTML 静态页 + `generate_toefl_pages.js` 生成题目的旧架构；阅读评分系统、score cards、状态渲染、模板同步（Plan A-Next Fixes）。
- **2026-05-16 / v1.0.0**：4 合 1 脚本 merge 前备份点。
- **2026-06-18 ~ 06-24**：切换 `interceptFileProtocol` 内容回退、auto-update 流程、NSIS 打包；**v1.1.0 ~ v1.1.7** 反复打磨自动更新与 Windows/macOS 双平台 CI。
- **2026-06-24 / v1.2.0**：新增 **Typing 打字练习模块**（进度跟踪）。
- **2026-06-29 / v1.2.6**：加入 TPO 05–09 题库。

### 2.2 Vocabulary 模块与内容修补（2026-07 上旬）

- **v1.3.0（2026-07-03）**：新增 **Vocabulary 词汇模块**（sidebar/panels/switchPanel），修 file:// 下 vocab 路径。
- **v1.3.1 / v1.3.2（2026-07-06/13）**：LCAR 时间戳修复、Reading 格式修复。

### 2.3 Vue 3 / Vite 大迁移 + 架构精简（2026-07-14 ~ 07-18，v1.4.x）

- **2026-07-15**：PR `wtalioy/feat/vue3-vite-migration` → **迁移到 Vue 3 + Vite**；统一解析/持久化/技能助手；学术阅读可访问性；Windows 运行时资源复制。
- **2026-07-16 ~ 07-18**：统一练习工作区、锁定态组件；**big refactor**：剥离陈旧脚手架、引入**可扩展 AI 评分地基（electron/services/ai.js，NVIDIA completions）**、数据移入 **SQLite worker**、题目编译为运行时内容（`content-core` 雏形）、更新提醒/启动优化。
- **2026-07-17 / v1.4.1**：恢复保留的 ETS 评分 rubrics、稳定阅读排版、Reading 题号与 module 范围对齐。
- **2026-07-18 / v1.4.2**：runtime 内容出 ASAR、changelog 驱动 release notes、可选 macOS 签名。

### 2.4 内容独立发布 + 客观题评分抽取（2026-07-26，v1.5.x）

- **2026-07-26 / v1.5.0**：**题库内容独立发布**（`content-<hash>` release + `content` 分支 manifest，electron content-updater 拉取）；home 滚动收进内容区；catalog 保留编译元数据。
- **v1.5.1（同日）**：打包体积优化、develop 自动预发布（`-dev.N` prerelease）、prerelease 更新元数据稳定。
- **v1.5.2（2026-07-27）**：missing-letter 阅读任务刷新。

### 2.5 阶段 A：本地数据安全改造（2026-08-03 ~ 08-04，v1.6.0 前）

> 详见 `docs/phase-A-notes.md`（当时独立成阶段文档）。

- 引入 **版本化 SQLite migration**（替代"结构不对就删库重建"）。
- session 记录 client attempt id + 内容版本；完成作答固化为**不可变 pending snapshot**；录音绑定 attempt 并迁移旧录音。
- 抽取共享 `content-core`（parser/validator/scoring）。
- **2026-08-04**：merge 阶段 A 本地数据安全改造 → master。

### 2.6 真真题入库 + 音频体系 + 内容解析健壮化（2026-08-13 ~ 08-22，v1.6.0 ~ v1.7.1）

- **2026-08-13**：新增 **2026-01-27 四科真真题**；支持 announcement 题型、question/task 图片、speaker 头像。
- **2026-08-16 / v1.6.0**：2026-01-27 题库正式发布；听力/口语改**逐题 AI 音频**；date-folder 索引；reading/listening 修复。
- **2026-08-18 / v1.7.0**：Reading 渲染修复 + 音频增强 + **2026-01-28 题库**；修复 daily-life 渲染与 parser 类型（root-cause）。
- **2026-08-22 / v1.7.1**：结果网格、retake 修复、白屏守卫、writing 布局；**2026-02-01 四科真真题（AI 音频）**；daily-life 卡片标题泛化。

### 2.7 License 序列号激活体系 + develop/release 分叉（2026-08-24 起，重大）

> 详见 `docs/license-protocol-v1.md`（唯一契约，v1.0 定稿 2026-08-24）。

- **背景**：桌面端是付费商品（电商+微信销售），靠序列号激活（≤2 台设备）防安装包转发；license 接口**全部依赖 Web 服务端在线鉴权**，无 JWT，凭 code+设备指纹。
- **关键因果 → 分支分叉**：license 功能早已实现完成，但因 **Web 端网站备案未通过、不能上线**，license 无法真正生效，也一直**不能打包发布**。于是：
  - `develop` = 完整开发线，含 license E1-E7 / branding / 激活 UI 等全部代码（version 停在 1.7.1）。
  - `release/v1.7.x` = **无 license 的可发布线**，日常稳定功能从 release 打 tag 发布（1.7.2 → 1.7.5）。
  - 两条线**内容大量重复**（各自从早期分叉独立实现同功能），**不要直接 merge**；日常"同改两边、各自 commit"。
- **E1-E7（2026-08-24 ~ 08-25）**：E1 device fingerprint（node-machine-id）→ E3/E4 主进程激活 + safeStorage 持久化 + 周期续期 + IPC → E5 设置页设备列表/解绑 → E6 内容解锁 + 激活弹窗 + 路由守卫 → E7 mock license server + 集成测试 + 联调记录。
- **发布线进展（release/v1.7.2 ~ 1.7.5）**：
  - **v1.7.2（08-26）**：2026-02-01 (2) 题库、同日多场次 `(2)` 目录识别、录音修复、Tofu 品牌改名。
  - **v1.7.3（08-26）**：Reading module 计时改为按题型动态计算。
  - **v1.7.4（08-28）**：Writing build-sentence 修复 + 状态网格。
  - **v1.7.5（08-29）**：complete-words 结果卡按 module 作用域、daily-life 规范指令文案。

### 2.8 Reading 容器渲染体系演进（贯穿 08 月，多次迭代）

- daily-life 短语高亮（8-26）→ daily-life 卡片标题/页面标题泛化 → canonical instruction（"Read an email" 等，不再显示原始 task title）→ 结果页斜纹/方块等（见下）。
- 目的：日常阅读题（email / text-chain / social-media / label / receipt / sign / announcement / notice / advertisement / poster / review / instructions / form / web-page）各题型独立视觉容器 + 协调配色。

---

## 3. 会话记录

### 3.1 2026-09-02（周二）— Reading 渲染收尾 + 分支对齐 + 三个发布版 + 内容发布

> 这一天把「今天这批开发改动」落到 develop 与 release **两条线**，连发 v1.7.6 / v1.7.7 / v1.7.8 三版，并完成新真题内容包发布。请后续窗口务必先读 §2.7 理解分支模型。

**核心工作流决策（本日确立）**：
1. **双线同步提交**：发布走 release（无 license）；develop 保留 license 等 Web 上线。每次功能改动在**两条线各自 commit**（develop 为含 license 基底，release 为无 license 基底），**release 上的开发文件与 develop 对应版本尽量一致**。
2. **发布 = push tag `vX.Y.Z` 触发 CI**（release.yml 监听 develop push + `v*` tag push；实际发布靠 tag，develop push 只产 `-dev.N` 预发布）。
3. **内容（真题）走 content:publish**，与 App 代码更新独立；发布前必须 commit+push 当前分支且 HEAD==远端，且本地 content-state 与远端 manifest 一致。

**改动与提交**：

- **develop 4 笔**：
  - `d577e87` feat(reading): redesign 4 daily-life containers（sign/notice/advertisement/poster 配色：深绿/青蓝/暖橙/天蓝）+ fix phrase vocab 高亮 + hatch/slot results + **AcademicPassage vocab 高亮修复**
  - `43b5fab` feat(questions): 新增 2026-02-04/08/10/23/25/28 真题（reading & writing）
  - `a82f120` feat(home): 官方真题 ID 去掉 TPO 前缀（pending 卡同步）
  - `62d501d` feat(home): 题库列表分页（10 套/页，两模块独立）
- **release/v1.7.5 对应 + 发布版**：
  - `9121d26` 应用 reading 改动 → `4a2c6f2` **v1.7.6**（4 容器+高亮+斜纹/方块）
  - `f690738` 去 TPO 前缀 → `da70d35` **v1.7.7**
  - `3fd7085` 分页 → `263a5bb` **v1.7.8**
  - `aea699d` 真题同步、`c1c1bb7` sanitize pack id 修复

**v1.7.6 内容**（正式版）：4 容器重设计配色 + vocab 高亮修复（含撇号短语如 `what's in store` 完整高亮）+ AcademicPassage 高亮修复 + 结果页答错格斜纹 + complete-words 缺失字母方块。
**v1.7.7 内容**：Official Tests 表格 ID 去掉 "TPO" 前缀（显示 `01-27`/`02-01 (2)`），practice 保留。
**v1.7.8 内容**：Practice/Official 列表各 10 套/页分页，独立上一页/下一页 + `第 X / Y 页 · 共 N 套`，单页模块双按钮置灰。

**新真题内容包（7 套，reading+writing）**：
- 6 天 7 套：2026-02-04 / 02-08 / 02-08 (2) / 02-10 / 02-23 / 02-25 / 02-28。
- media：writing 每套 19 张 `avatar-*.png`（build-sentence 头像）；reading 2026-02-10 有 `sleep-chart.png`（chart_image）。
- 发布流程：release commit+push → `content:publish` → manifestId `a3f17677d7bf`，pack 数 23，minApp 1.5.0。

**本日踩坑（务必记住）**：
- **GitHub 会把 release 资产名里的 `(2)` 规范化成 `.2.`** → 首次发布时 `tpo-2026-02-08 (2)` 404。根因：release 的 `src/content/packs.js` 缺 `sanitizePackId` 调用（develop 早已修，release 是旧版）。已在 release `c1c1bb7` 修复后重新发布成功。→ **release 的分支版本文件可能落后 develop，做双线时注意比对这类内容管线文件。**
- develop 每次 push 会触发自动 `-dev.N` 预发布 CI，偶尔报 `no new commits since the last release`（--fail-on-no-commits）——**良性**，不影响真实 tag 发布。
- 双线同改时 **`HomeView.vue` 等文件两线内容不同**（develop 有 referral banner/license），**不能整文件复制**，要针对性编辑。

**其它**：新增单测 `tests/vue/home-pagination.test.js`（分页 4 项）、academic 撇号高亮用例等；lint + vitest + node:test 全绿后提交。

### 3.2 2026-09-02 — Web 端 license 激活互通回填与契约对齐

> 背景：Web 端备案已通过。我们发了一版「License 激活互通对齐 prompt」给 Web 窗口（见 §3.1 末尾的待办），Web 端回填了实现状态。本文记录回填结果与两端核对结论。

**Web 端回填（2026-09-02）**，详见 `docs/license-protocol-v1.md` §7.5/§8：

- **三端点均已实现**（activate / refresh / unbind），请求/响应形状与 Electron 客户端 `electron/services/license-client.js` **逐字一致**（已核对：activate body、refresh body、unbind path+body 全匹配）。
- **C-1（契约差异，关键）**：Web 端 DB 只存 token 的 SHA-256，**无法原样回吐旧明文 token** → 同设备重复 activate 会**旋转新 activationToken**（deviceId 不变、不新增、不误触上限）。契约 §2.1 原写"不重新签发 token"与 §7.4 已写"旋转新 token"**前后矛盾**，已统一为：**「重复激活返回原 deviceId + 新 token，客户端以响应为准覆盖持久化」**。Electron `activate()` 本就按响应覆盖并 `store.save`（license.js 184-196），**无代码改动**。若未来要「同设备恒同 token」，需两端改确定性 token 方案（暂不做）。
- **C-2（大小写）**：Electron `sha256(...).digest('hex')` 恒小写 → 服务端小写校验 `^[a-f0-9]{64}$` 兼容，无需改 Electron。
- **C-3（生产基址）**：开发 `http://localhost:3001` 一致；生产域名/路径**待 Web 部署后回填** → Electron 的 `DEFAULT_API_BASE_URL` 届时切生产。
- **序列号**：Web 脚本 `gen:licenses` 批发生成，DB 只存 sha256+tail，明文一次性输出；「支付成功自动发码」**未上线**（排下一轮），当前买 Web 权益不自动发 Electron 码。已提供真实码 `V4Q8-4Q2V-KHNU-6GCS` / `UXSD-87NS-LXND-SF48`（`TEST-0000-...` 无校验位会 404）。
- **范围确认**：本次仅激活互通，AI 批改/报告云存不在范围 ✅（与 Electron 现状一致：Electron 纯本地刷题 + 本地 SQLite，`electron/services/ai.js` 只是未被产品引用的 AI 地基脚手架）。
- **断网 30 天**：Web 已实现可配置宽限期环境变量 `LICENSE_DEVICE_GRACE_DAYS`（默认 30，支持小数如 0.01≈14 分钟，服务端 commit 4342fb0），客户端无需改动即可联调快速验证软过期+恢复。

**本日文档动作**：更新 `docs/license-protocol-v1.md`（§2.1 幂等语义统一、§7.5 联调状态、§8 待办与备案状态）+ 本文 DEV-LOG 快照与本节。

**下一步（等 Web 生产部署 + 真实联调）**：切 `DEFAULT_API_BASE_URL` 到生产、`PROMO_JUMP_ENABLED`→true → 用真实码做完整链路端到端。开发联调可用本地 mock（见 `question-submission-workflow.md` §2.2）。

### 3.4 2026-09（续）— Web 上线确认 + license 切生产 + OSS 更新源迁移基建

**背景**：Web 端正式上线（`https://www.justtofu.com`，规范值带 www 已验证；裸域 301 待 DNS 后可选）。Web 回传三点定稿：license API/横幅域名规范值 = `https://www.justtofu.com`；OSS 稳定副本放 Bucket 根 3 个对象；electron-updater feed base 定稿 OSS。

**本会话改动（均已执行）**：
1. **license 切生产（仅 develop，release 无 license 文件）**：
   - `electron/services/license-config.js`：`DEFAULT_API_BASE_URL` `localhost:3001` → `https://www.justtofu.com`（开发仍可 `TOEFL_API_BASE_URL` 覆盖）
   - `src/vue/platform/promoConfig.js`：`PROMO_JUMP_ENABLED` `false` → `true`（横幅可跳转；`WEB_BASE_URL` 本已是规范值）
   - 测试更新：`tests/vue/license.test.js`「横幅非跳转」用例改为断言跳转到 `https://www.justtofu.com`
2. **OSS 更新源迁移基建（双线）**：
   - `scripts/rewrite-update-metadata.js`：把 latest*.yml 的 `url/path` 改写为 OSS 绝对 URL（base 默认 `https://justtofu-downloads.oss-cn-hangzhou.aliyuncs.com/releases/latest/`，可用 `OSS_UPDATE_BASE_URL` 覆盖）；已验证对「v6 代理绝对 URL」与「相对文件名」两种形态都正确
   - `.github/workflows/oss-mirror.yml`：`release: published` + `workflow_dispatch`（带 releaseTag 输入）→ 下载 assets → 改写清单 → ossutil 上传 `releases/latest/` → Bucket 根产出 3 个稳定副本（`justtofu-setup-win-x64-latest.exe` / `justtofu-mac-arm64-latest.dmg` / `justtofu-mac-x64-latest.dmg`）
3. **契约/DEV-LOG**：`docs/license-protocol-v1.md` §8 更新（域名已切、Web 双端码通用/¥30 捆绑/OSS 下载卡等）；本文快照 + 本节。

**OSS workflow 进展（后续更新见 §3.5）**：AccessKey 已入 repo secrets；ossutil 改用官方 install.sh（v1.7.19）；首次镜像 v1.7.8 → OSS 已跑通。

**Web 端其它能力确认（记录）**：三端点语义一致；`LICENSE_DEVICE_GRACE_DAYS` 可调（commit 4342fb0）；序列号 Web/桌面双端通用；购买 Web 权益自动发桌面码（¥30 捆绑，退款连带作废）；Web 权益页含「下载桌面版」卡（指向 OSS 稳定 latest 直链）。macOS 仍为**未签名/未公证**包（本轮不做签名，OSS 镜像与 manual DMG 下载照常）。

### 3.5 2026-09-05 — OSS 镜像首次跑通 + bucket 公共读 + v1.8.0 首发准备

**OSS 镜像首次跑通（v1.7.8 → OSS，成功）**：
- repo secrets 已设 `OSS_ACCESS_KEY_ID` / `OSS_ACCESS_KEY_SECRET`（RAM 仅写）。
- oss-mirror.yml 修复：ossutil 官方 install.sh（装 v1.7.19，非交互需 `ossutil config -e/-i/-k`）、print URL 去双斜杠。
- 上传结果：`releases/latest/` 11 文件（Win exe+blockmap+latest.yml、macOS dmg/zip/blockmap×x64/arm64+latest-mac.yml、Linux AppImage）+ Bucket 根 3 稳定副本（`justtofu-setup-win-x64-latest.exe`/`justtofu-mac-arm64-latest.dmg`/`justtofu-mac-x64-latest.dmg`）全部 Succeed。
- **注意**：workflow_dispatch 需 workflow 在默认分支 master 上 → oss-mirror.yml + rewrite 脚本也放到了 master（develop/release/master 三支同步）。

**bucket 公共读（关键时序教训）**：首次验证匿名访问 403（当时用户尚未开 ACL）；用户随后在 Web 侧开启**桶级公共读 + 关闭阻止公共访问**，重验全部 **200**。→ **切源前务必重验，勿信"已开"的历史结论**。

**v1.8.0 首发（本次推进）**：
- 决策：v1.8.0 从 **develop** 打 tag（license 完整线首次正式发布）；`build.publish.url` 切 OSS feed 也改 develop（release 老版本 v1.7.x feed 仍走 gh-proxy，旧用户升 1.8.0 后 app-update.yml 才指向 OSS）。
- 已改（develop）：oss-mirror.yml 上传加 `--acl public-read`（防桶配置回退）；package.json `build.publish.url` → `https://justtofu-downloads.oss-cn-hangzhou.aliyuncs.com/releases/latest/`；version → 1.8.0；CHANGELOG 加 [1.8.0]。
- 待办：commit develop → tag v1.8.0 → push（CI 三平台 + oss-mirror 自动镜像）→ 生产序列号端到端 → 回传 ossutil ls 清单 + 稳定副本 + feed URL。

**自测清单（license 端到端）**：生产库序列号激活（≤2 台）→ 同指纹幂等 → 换机先解绑再激活 → 断网 30 天语义（服务端 `LICENSE_DEVICE_GRACE_DAYS` 调小快速验证）。

### 3.6 2026-09-05 — 修复 oss-mirror 自动触发（方案 A：并入 release.yml）

**现象**：v1.8.0 发布后 oss-mirror 未自动触发（`release: published` 没等来）。

**根因（GitHub 机制）**：release 由 Release workflow 用 **GITHUB_TOKEN**（`gh release create`）创建 → GitHub **不级联**触发其它 workflow 的 `release: published` 事件（防循环）。故任何"监听 release 事件"的独立 workflow 都等不到。

**修复（方案 A）**：镜像逻辑**并入 release.yml 的 publish job**——在 `Create GitHub Release` 步骤后加 `Mirror release to Aliyun OSS` 步骤：
- `if: startsWith(github.ref, 'refs/tags/')`：仅正式 tag 镜像，develop 的 `-dev.N` 预发布跳过
- 复用 publish job 已下载的 `release-files/`（不必重新 `gh release download`）
- 步骤内容：装 ossutil（官方 install.sh）→ `ossutil config` → `node scripts/rewrite-update-metadata.js` 改写 latest.yml/latest-mac.yml 为 OSS URL → `ossutil cp -r` 上传 `releases/latest/`（--acl public-read）→ 产 Bucket 根 3 稳定副本
- 顺序关键：镜像在 Create GitHub Release **之后**（先上传 GitHub 用原始清单，再改写本地副本传 OSS，避免污染 GitHub release 清单）

**oss-mirror.yml 去留**：**保留**，仅作手动重跑工具（workflow_dispatch 传 tag 补镜像历史/失败版本）；日常自动镜像由 release.yml 承担。文档注释已注明"仅手动"。

**同步**：release.yml 改动三支 develop/release/master（develop `0a48a5e`、release/v1.7.5 `2b9d60c`、master `752f5f4`），均 push。

**验证方式**：下次正式 release（如 v1.9.x 或补发）走 release.yml 时，若 publish job 的 Mirror 步骤 success 即证明自动镜像生效。→ **已用 v1.8.1 验证通过（见 §3.7）**。

### 3.7 2026-09-05 — B4「国内自动更新闭环」验证通过（v1.8.1）

**动作**：bump develop → 1.8.1（commit `26f85df`）+ CHANGELOG [1.8.1]（无功能改动，纯验证发布）→ tag v1.8.1 + push。

**结果（全部通过）**：
- v1.8.1 Release CI（run 33974073613）**success**：verify + package-windows/linux/macos + publish 全绿
- **publish job 内的 `Mirror release to Aliyun OSS` 步骤自动执行成功**（不再需要手动 workflow_dispatch）→ 证明方案 A 修复生效
- OSS feed 更新到 **1.8.1**：`releases/latest/latest.yml` version=1.8.1、url 指向 OSS 1.8.1 安装包
- OSS `releases/latest/` 12 个对象全部匿名可读（200）：latest.yml / latest-mac.yml / latest-linux.yml + Windows exe+blockmap + macOS arm64+x64 的 dmg/zip/blockmap + Linux AppImage
- Bucket 根 3 稳定副本覆盖为 1.8.1（`justtofu-setup-win-x64-latest.exe` / `justtofu-mac-arm64-latest.dmg` / `justtofu-mac-x64-latest.dmg`，均 200）

**待办**：
- [ ] 在国内网络（无 VPN）桌面端实测「设置 → 检查更新 → 从 OSS 拉到 1.8.1 并下载/安装」（electron-updater 走 OSS feed）
- [ ] 生产序列号完整端到端：激活已通 + 解绑重激活已通（用户已测）；待断网 30 天语义（GRACE_DAYS 调小，需 Web 配合）
- [ ] 回传 Web：OSS 清单（见上）+ 检查更新结果

**说明**：有效期显示"到下月今天"= 滚动 30 天离线宽限（每次 refresh 续 now+30d），非永久；联网使用自动续期，断网超 30 天才锁（契约 §4）。

### 3.8 2026-09-05 — 内容更新迁移 OSS（方案 B 规格落档，待实现）

**背景/目标**：App 代码更新已切 OSS（v1.8.x 起），但 **content（真题/音频）更新仍走 GitHub content 分支 + v6.gh-proxy 代理**。目标：content 默认全走 OSS 国内直连，GitHub 仅作 OSS 失败时的兜底；"摒弃更新走外网/代理"（代理不稳定影响国内拉新题）。

**决策（用户拍板）**：
- 采用**方案 B**：GitHub 仍是唯一发布源；OSS 是镜像加速层；客户端 OSS 优先、失败回退 GitHub。
- **manifest 也必须镜像**（理解统一）：content 更新流程 = "先拉 manifest 比对 → 有变化才拉 pack"，manifest 是触发下载的前置开关。只镜像 pack 不镜像 manifest → 代理挂时客户端连"有新题"都不知道，OSS pack 白镜像。故 manifest + pack 都镜像、都 OSS 优先回退。
- 版本：客户端加 OSS-fallback 逻辑 → 并入 **v1.9.0**（与内容 OSS 一起上，甚至只更新内容 OSS 也可：manifest 加 `ossUrl` 不改变 manifestId，旧客户端忽略该字段，天然兼容）。
- **mac 手动下载（manual-mac-update.js）一并改 OSS 优先**（现状仍硬编码 GitHub 代理，漏网，须跟上）。
- **App 自动更新保持 OSS 单源**，不加 GitHub 回退（electron-updater generic 单 feed，不支持原生多源；OSS 挂时用户等下一版——可接受）。

**规格**：

发布侧（scripts/content-packages.js + publish-content.js）：
- pack.url 保持 GitHub（proxy）不变 → 兜底源 + 旧客户端兼容。
- 每 pack 新增 `ossUrl` 显式字段：`ossUrl = <CONTENT_OSS_BASE>/<manifestId短hash>/<fileName>`（fileName = sanitizePackId(pack.id)-<contentHash前12>.zip，与 writePackArchive 命名一致）。
- 新增 OSS 镜像步骤：content:publish 后，把全部 zip + manifest.json 上传 `oss://justtofu-downloads/releases/content/<manifestId短hash>/`（`--acl public-read`，幂等可重跑）；OSS 镜像失败不阻断 GitHub 发布。
- **manifestId 不变**（canonicalContentPacks 只取 [id, contentHash]，不含 url/ossUrl）→ 已核实。
- 目录**每次一个 hash 目录、不覆盖历史**（内容 hash 寻址，客户端可能引用历史版本做回滚；不能学 App 的 latest 覆盖式）。

客户端（electron/services/）：
- `CONTENT_OSS_BASE = https://justtofu-downloads.oss-cn-hangzhou.aliyuncs.com/releases/content/`（env 可覆盖）。
- `github-download.js`：可信下载域放宽 = github 系 + `justtofu-downloads.oss-cn-hangzhou.aliyuncs.com`（**硬编码白名单**，不接受任意 url；保留安全拒绝）。
- `content-updater.js`：`fetchContentManifest()` 先 OSS manifest → 失败回退 GitHub/content 分支；`downloadPack()` 优先 `pack.ossUrl` → 失败回退 `pack.url`。回退触发：OSS 超时 / 非 200 / 网络错误。
- `manual-mac-update.js`：手动下载 DMG 改 OSS 优先 + GitHub 兜底（releaseAssetUrl 逻辑调整）。

测试：URL 白名单（OSS 放行/任意拒）；OSS 优先下载成功；OSS 失败回退 GitHub；manifestId 不因 ossUrl 变化；mac 手动下载走 OSS。

**验收**：国内无 VPN 环境下，客户端能发现并下载新真题（全 OSS）；手动断 OSS（模拟）能回退 GitHub 成功；旧客户端（无 ossUrl 逻辑）读新 manifest 行为不变。

**实现落定（随 v1.9.0 客户端 + 内容镜像一起执行，2026-09 已实现）**：

- **OSS manifest 指针**：client 拉 manifest 前不知道任何 hash，故 publish 额外覆盖上传指针对象 `releases/content/manifest.json`（唯一可覆盖对象）；hash 目录 `releases/content/<manifestId前12>/` 仍永不覆盖。`contentManifestSources()` 默认 = [OSS 指针, GitHub content 分支]，env `TOEFL_CONTENT_MANIFEST_URL` 设置时退化为单源不回退。
- **镜像粒度 = 增量 + heal**：publish 只传「本次变更」的 zip 进新 hash 目录；未变更 pack 复用旧 manifest 的 `ossUrl`（与 GitHub `url` 复用同构）。首次 OSS 启用发布 / 镜像失败后重跑：无 `ossUrl` 的 pack 从 GitHub 拉取（校验 size+SHA-256）→ 上传 → 重推同 manifestId 的 manifest。OSS 失败不阻断 GitHub 发布；失败文件不写 `ossUrl`。
- **OSS 失败先重试再回退（用户拍板）**：manifest / pack / mac DMG 下载统一「每源最多 2 次尝试 → 才切下一源」；回退触发含超时 / 网络错 / 非200 / 返回 200 但 JSON 损坏。换源下载前删半截文件从 0 重下（不跨源拼字节）。
- **host 白名单放宽** = github 系 + `*.aliyuncs.com`（含默认 `justtofu-downloads.oss-cn-hangzhou.aliyuncs.com` 及 OSS 302 目标）；仍拒任意 url；pack 下载后一律 SHA-256 校验。
- **env**：内容 base `TOEFL_CONTENT_OSS_BASE`（默认生产 bucket `/releases/content/`）；mac 手动 DMG base 复用 `OSS_UPDATE_BASE_URL`（默认 `/releases/latest/`）。
- **发布侧**：`npm run content:publish` 通过 `ossutil`（env/凭据同 app 镜像：`OSS_ENDPOINT`/`OSS_BUCKET`/`OSS_ACCESS_KEY_ID`/`OSS_ACCESS_KEY_SECRET`）上传目录 + 指针。真实 OSS 上传与匿名 `curl -I 200`、真实国内网络 / electron-updater 行为均在真实 app 与真实 content 更新中验证（不做本地臆断）。

**实现状态**：已实现并双线提交（release/v1.7.5 + develop），lint + node:test + vitest 全绿；真实发布验证另做（见上）。

### 3.9 2026-09-07 — 内容 OSS 镜像上线（Route A）+ v1.9.0 发布 + feed 顺序 404 修复

**内容 OSS 镜像上线（Route A：CI workflow 用 repo secrets，密钥不出 GitHub）**：
- 本机无 ossutil、无 OSS 凭据（密钥只在 repo Secrets）→ 采用 Route A：新增 `scripts/content-oss-mirror.js`（读 content 分支 manifest → 过滤缺 `ossUrl` 的 pack → 从 GitHub release 直连下载并校验 size+SHA-256 → ossutil 上传 `releases/content/<manifestId前12>/` + 目录 manifest + 指针 `releases/content/manifest.json` → 重推同 manifestId、带 `ossUrl` 的 content-branch manifest）+ `.github/workflows/content-oss-mirror.yml`（`workflow_dispatch`，幂等）。
- 该 workflow 文件同步 develop / release / master（master 仅放 workflow 便于 Actions UI 触发；执行用 `--ref develop`）。
- 触发 run `34135358798` **success**：23 个 pack 全部镜像；验证 = OSS 指针/目录/单 pack 匿名 `curl -I` 200、content 分支 manifest `ossUrl` 全覆盖且 `manifestId` 仍 `a3f17677d7bf…`（旧客户端忽略新字段，行为不变）。**注意**：raw.githubusercontent 有 CDN 缓存，验证加时间戳参数再读。
- **日后流程**：本地 `npm run content:publish`（无 ossutil 时镜像失败但不阻断）→ 补跑一次 content-oss-mirror workflow 即可 heal；两端幂等。

**v1.9.0 发布（从 develop，含 license）**：
- bump package.json → 1.9.0 + CHANGELOG `[1.9.0]`（OSS-first content 更新 + mac 手动 DMG OSS 优先 + 发布侧镜像），commit `d78c604`，push；annotated tag `v1.9.0` + push → release.yml 自动 verify + 三平台 + publish（GitHub Release + OSS 自动镜像）**全绿**。
- 实机（Windows）从 OSS feed 拉到 1.9.0 并更新成功，B4 闭环在 v1.9.0 复验通过。

**踩坑：镜像顺序 404 窗口（已修复）**：
- 现象：App 提示 1.9.0 可更新，但点下载报 `Cannot download ...TOEFL-iBT-Practice-1.9.0-windows-x64-setup.exe, status 404`，反复 Try again 失败一段时间后成功。
- 根因：release.yml 的 Mirror 步骤 `ossutil cp -r -f release-files/ …` 整目录并发上传，**latest.yml（feed）先落 OSS**，而对应 setup.exe 还在传 → electron-updater 读 feed 即去下载还不存在的对象 → 404。
- 修复（三线同步 develop/release/master）：镜像改为**安装包先传 → 稳定副本 → 最后重写并上传 latest*.yml（feed-last）**，feed 永远只指向已存在对象。`oss-mirror.yml` 手动工具同改；顺带把 `latest-linux.yml` 也纳入重写（此前只重写 win/mac 两个 feed）。

**下一步（真实 E2E，用户执行）**：国内无 VPN 桌面端 content 从 OSS 拉 manifest+新包；断 OSS 回退 GitHub；mac 手动下载 DMG OSS 优先；下一批新题库 `content:publish` 后补跑 content-oss-mirror workflow。

### 3.10 2026-09-10 — 全量内容快照发布（阅读/听力/写作）+ OSS 镜像 + S1/S2/S3 真实 E2E

**背景**：其它窗口完成阅读（完形修正 + 2026-02-28 重建 + 新题型 Read a Course Description）、听力（7 场 2026-02 真题 + TPO-01~07 配图）、写作（4 套 Build a Sentence 修正 + TPO-01~09 头像）。工作区全部内容视为终稿，一次性快照发布。

**提交（develop，分 section 5 笔，已 push）**：
- `54a00ba` feat(reading): support Read a Course Description（`content-core/parsers/reading.js` + `src/vue/.../reading/helpers.js` + `directions.js`）
- `5a58ecb` feat(reading): 完形修正 + 2026-02-28 重建（6 md）
- `caa7f9d` feat(listening): 2026-02 真题 + TPO 配图（14 md）
- `3cba76c` feat(writing): Build a Sentence 修正 + TPO 头像（13 md）
- `16f26d8` docs: 内容投递通道

**发布前自检**：`content:manifest` 77 documents；`npm run lint` 全绿；`npm test` node 207 pass/1 skip + vitest 194 pass。媒体引用 1663 处、**0 缺失**（png/m4a/mp3 被 .gitignore 忽略但磁盘齐全）。

**发布**：`npm run content:publish` → 新 manifestId **`ef9be5fe32ce…`（25 packs）**，GitHub release `content-ef9be5fe32ce`。本机无 ossutil → 内联镜像跳过（不阻断）。
**镜像**：`gh workflow run content-oss-mirror.yml --ref develop` run `34491523152` **success**：25 个 pack 全部上传至 `releases/content/ef9be5fe32ce/`（vocabulary/typing 内容未变，复用旧目录 `a3f17677d7bf/` 的 ossUrl——符合增量语义）；指针覆盖为新清单。复核：**25/25 ossUrl 匿名 200 且 size 与清单一致**。

**发布中发现并修复的 bug（重要）**：
- 现象：第一版 publish 后，23 个「变更」pack 复用了旧 manifest 的 `ossUrl`（指向旧目录的旧归档），客户端会下到旧字节 → SHA-256 校验失败 → 只能回退 GitHub。
- 根因：`publish-content.js` 对 changed pack 也走 `remotePack.ossUrl` 复用分支，未校验 ossUrl 的归档名是否等于当前 `contentHash`。
- 修复：引入 `ossUrlMatchesPack`（归档名必须 = `<id>-<contentHash前12>.zip`）；publish 与 mirror 都据此判定「是否已镜像」；mirror 改从 `git show FETCH_HEAD:manifest.json` 读清单（避开 raw.githubusercontent CDN 缓存）。develop `4757eac`/`f686f5b`，release `9ff1012`。

**真实客户端 E2E（Electron 无头 harness，隔离 userData，patch `net.request` 记录 URL / 模拟 OSS 故障；临时文件测完删除，释放 ~1.56GB）**：
- **S1（OSS 路线证明）**：空 userData → manifest 来自 OSS 指针、25 packs 全带 ossUrl；真下 catalog 包 → size 与 SHA-256 均匹配。**PASS**
- **S2（真实增量升级）**：以本机 `Tofu Practice` 已装旧内容为种子 → 更新后 `current.json` = `ef9be5fe32ce`、state ready；新内容落地抽查通过（reading 2026-02-28 含 `course-description`、writing TPO-01 含 `avatar-bs`、listening 2026-02-04 编译文档在）；包流量走 OSS。**PASS**
- **S3（断 OSS 回退）**：内存屏蔽 `*.aliyuncs.com` + 故意损坏 catalog → 仍经 **GitHub/v6 代理**修复并 ready（故障文件恢复）。**PASS**

**客户端版本说明**：`course-description` 的专属帮助文案（`directions.js`）随 **v1.9.1** 补；v1.9.0 对该题型走通用兜底（题头 label + 空帮助），不影响阅读/作答，故内容先发。`content-core/parsers/reading.js` 仅在 publish 编译期生效，不必随 App 下发。

**待办**：v1.9.1 App（补 course-description 帮助文案，可选带其它渲染改动）；mac 手动下载 OSS 优先实机验证；下一批题库 publish 后照例跑 content-oss-mirror。

### 3.11 2026-09-10 — 修复 2026-02-28 完形填空裸空转义 bug

- **现象（用户实测）**：2026-02-28 阅读 Task 1（Fill in the missing letters）渲染出 `\_\_\_\_` 反斜杠，且 10 个空错位。
- **根因**：md 第 7 行把 "only" 写成**前面带空格的裸空** `concentrated on \_\_\_\_`；`fillTokens` 正则 `([a-zA-Z]+)((?:\\?_)+)` 只识别「字母前缀 + 下划线」，裸空不被匹配 → 只解析出 9 个空，答案按 index 顺序整体错位，并原样显示转义符。
- **修复**：改为 `concentrated onl\_ on t\_\_`（"only" 作为带前缀空），恢复语法与 10 空顺序（`onl` 用前缀，避免与介词 on 混淆）。全局扫描确认仅此一处（` \_` 模式）。
- **动作**：`84c6bff`（develop）修 md；新 manifestId **`02e6c2eaf030…`**（`content-02e6c2eaf030`）；`content-oss-mirror` run `34503041599` success；复核 25/25 ossUrl 200 且 size 一致、指针已更新。同时把 develop 全量题库快照同步到 release 线（`917571e`，此前 release 落后于 develop）。
- **顺带加固**：`publish-content.js` 读取远端 manifest 改为**优先 git**（`git show FETCH_HEAD:manifest.json`），避免 v6 代理/CDN 缓存导致「变更集」基线过期（本次曾出现 17 changed 的虚高即源于此），网络读保留兜底。develop `a5612aa` / release `ae156be`。

### 3.12 2026-09-12 — “OSS 镜像失败”事故澄清 + publish 自动派发 mirror（根治）

- **现象**：整理窗口跑 `content:publish`，看到 `OSS archive mirror failed … GitHub publish unaffected`，误判为发布失败；其发布（`15428…`，29 包）只有 GitHub 通道成功，13 个包无有效 `ossUrl`，OSS 指针停在旧的 `1f8be…`（25 包）。中途还有一次 `15428` 发布后未触发 mirror。
- **真因（关键）**：本地 publish 只在**本机装有并配置 `ossutil` + OSS 密钥**时才内联镜像；本机与整理窗口都没有 → 该步必被跳过（非阻断设计）。真正做 OSS 上传的是 CI 工作流 `content-oss-mirror`（用 repo Secrets），它需要**单独触发**。我此前每次都是发布后手动派发它，所以“能镜像”；并非本机能力差异。
- **根治**：`publish-content.js` 在发布后若仍有包缺有效 `ossUrl`，**自动执行** `gh workflow run content-oss-mirror.yml --ref ${TOEFL_CONTENT_MIRROR_REF||develop}`（gh 失败仅告警、不阻断）；warning 文案改为明确“GitHub 发布成功 + 已派发/手动命令”。develop `scripts/publish-content.js`。
- **文档**：`content-publishing.md` 与 `question-submission-workflow.md §5.6.6` 写明：本地 publish 不直传 OSS；该告警≠失败；镜像由 workflow 完成（现已自动派发）；发布前先 `git pull`。
- **中间版处理**：`15428`（29 包）**不单独镜像**，由本轮最终完整快照覆盖。
- **最终快照（2026-09-12）**：develop 跑 `content:publish` → manifest **`f1571c989d97…`（29 包）**（本次含 TPO-03~06 的 build-sentence 修正，20 个包变更）；自动派发首次因 gh 不识别 SSH remote 失败（已修：`dispatchOssMirror` 加 `--repo`，develop `b3bebf3` / release `c0f2e0d`），手动补派 `content-oss-mirror` run `34708362025` **success**；复核 **29/29 `ossUrl` 匿名 200 且 size 一致**、OSS 指针 = `f1571c989d97…`。
- **今后流程**：任意窗口 `git pull` → `npm run content:publish` → 脚本未本机镜像时会**自动派发** mirror；看到 `Dispatched content-oss-mirror workflow` 即成功。该告警不再是“发布失败”。
- **2026-09-12 追加**：补齐 TPO-12/13 Listening+Speaking（`f21b29b`/`f506f80`）→ `content:publish` 变更 3 包（catalog、tpo-12、tpo-13）→ manifest **`5324e329c6dd…`（29 包）**；本次**自动派发成功**（`--repo` 修复生效），`content-oss-mirror` run `34710999509` success；29/29 `ossUrl` 200、指针已更新。

### 3.13 2026-09-13 — 修复「每次 push develop 的 Release run 必失败」（方案二）

- **现象**：每次发布内容（伴随 `git push origin develop`）都会收到 GitHub “Run failed” 邮件；打开 Release run：`verify`/三平台打包均 success，唯 `publish` 在 `Create GitHub Release` 失败，报 `no new commits since the last release`。
- **根因**：`release.yml` 对 develop push 会尝试产出 `-dev.N` 预发布，用了 `gh release create … --fail-on-no-commits`。该判断拿“**仓库最近一个 release**”比较，而频繁的内容发布会生成 `content-<hash>` 预发布（content 分支，`commit-tree` 独立历史）→ 每次都被判定“无新提交”而失败。dev 预发布 tag 早停在 `v1.7.1-dev.27`，此后长期未成功。
- **修复（方案二）**：`release.yml` 给 `package-windows/linux/macos` 与 `publish` 加 `if: startsWith(github.ref, 'refs/tags/')`；`verify` 保持无条件。删除各 job 的 `Set automatic develop version` 死代码，`Create GitHub Release` 仅保留 tag 路径。这样 **develop push 只跑 verify；三平台打包与发布只在 `v*` tag 时执行**。
- **同步**：`release.yml` 三线 develop/release/v1.7.5/master；`app-release-workflow.md` §1.1 写明该 CI 行为；本节。
- **影响**：不再有 develop 失败邮件，也不再为内容/文档提交白跑三平台打包；不再产出 `-dev.N` 预发布（如需可后续加 `workflow_dispatch` 手动入口；当前无此需求）。历史失败邮件无法追回。

### 3.14 2026-09-16 — 写作：8 月新格式（按日汇总）入库 + 每篇独立计时 + 全局题号

- **背景（形式变更）**：8 月购入的真题改为「按天汇总、题目一字排开」，不再有 Module 1/2；**写作当天只有 N 篇 Write an Email + M 篇 Academic Discussion，没有 Build a Sentence**。素材：`D:\托福真题word版\8.12-国内线下 / 8.19 / 8.22-国内线下`（`Writing.docx` 为文本型，含题干与师生发言；内嵌头像 4 张跨篇复用）。
- **呈现方案（复用旧结构、最小改动）**：仍用「日期文件夹 + 单 md + `##` 题型 + `### … – N`」，**题型内支持多题**；新增一行 `subtitle:` 承载话题标题（**仅 Markdown 记录、App 不渲染**）。**旧格式（日期真题 + TPO 01–13）原样保留，新旧并存**（数字编号 TPO 一律 ETS 官方样题，见 `question-organization-notes.md`）。
- **入库内容**：`assets/questions/writing/2026-08-12|08-19|08-22/writing-<date>.md`（分别 4+5、3+5、4+6 篇）。8.22 源无标题 → `subtitle` 由 AI 归纳（≤5 词，属**推测项**）；讨论头像用现有 `avatar-d-*`（随机、题内不重复）；邮件 `To` 从题干推断、`Subject` 源为空则留空；忽略源里的范文。
- **改动 1（parser）** `content-core/parsers/writing.js`：`metadataQuestion` → `metadataQuestions`（**迭代解析多道** Email/Discussion）；`subtitle` 列为**已知字段**（否则会落入"学生行"）；`parseWriting` 末尾 `.filter(task => task.questions.length > 0)` **跳过空 task**（规避 validate 的 `task has no questions`）。
- **改动 2（计时）** `src/vue/views/ExamView.vue`：`enterPage` 新增 writing 分支 —— 进入 `write-email`/`academic-discussion` 题目页时以**题目作用域**启动该题计时（Email 420s / Discussion 600s，`scopeId !== page.id` 守卫防重置）；`finishExpired` 中 Email/Discussion 到期 → **进入下一题**（末题→results），**Build 仍为 task 级**（10 题共享 347s，到期跳下一 intro/结束）。旧格式每 task 仅 1 题 → 每题独立计时与旧的 task 级**等价**，行为不变。
- **改动 3（题号）** `src/vue/exam/shared/flow.js` `questionDisplay`：writing 非 build 改为**全局编号**（`total = 该套所有 Email+Discussion 题数`，`number = 该题序号`，显示 `Question N of total`）；**不含 Build**（Build 仍 `N of 10` 恒不变）。旧格式：email `1 of 2`、discussion `2 of 2`（与改前**逐字一致**）；新格式 8.12 → `1..9`。
- **测试**：`tests/content/content.test.js` 新增「多 Email/Discussion + 无 Build + subtitle」用例；`tests/vue/exam-core.test.js` 更新旧 label 用例 + 新增全局编号用例；`tests/vue/exam-view.test.js` 新增写作多题 fixture（断言每篇独立计时 420/600、label `1..3 / 3`）。`npm run lint` 干净，`npm test` **196 pass**。
- **状态/待办**：本次**未 `content:publish`**（按分工交其他窗口；写作 md 已入库、`ELECTRON=true` 重建 dist、本地 Electron 预览通过）。**给其他窗口的通用结论**：① 题型内支持多题；② 无题目的 task 要跳过；③ 新增 `subtitle:` 视为已知字段、不渲染。

### 3.15 2026-09-16 — 发布 v1.10.0（App）+ 8 月真题内容（Content）

- **提交（develop，按功能/科目分笔）**：代码 5 笔（reading article `c0f7963`、listening lecture+subtitle `64a1b83`、speaking 多段 `9b8133f`、writing 多题+计时+题号 `769b1f3`、skills/首页状态 `6c3789e`）+ 测试 `95f584b`；内容 4 笔（reading `4bc6f89`、listening `39a6d85`、speaking `5410429`、writing `32b04fc`）+ 文档 `2490dd8` + 版本 `423270d`。
- **发布前自检**：`content:manifest` **116 documents**；媒体引用 2626 处、0 缺失；lint 全绿；node 248 pass/1 skip + vitest 200 pass。
- **App 先发**：`package.json` → **1.10.0**，`CONTENT_SCHEMA_MIN_APP_VERSION` → **1.10.0**；annotated tag `v1.10.0` → Release run `35185202634` **全绿**（verify + 三平台 + publish + OSS 镜像）；OSS feed = 1.10.0、exe/dmg/稳定副本 200。
- **Content 后发**：`content:publish` → manifest **`35f3735f7ce7…`（32 包）**，30 个包变更（parser 改动重编译了多数 pack）；自动派发 `content-oss-mirror` run `35186534415` **success**；复核 **32/32 `ossUrl` 匿名 200 且 size 一致**、指针已更新、`minAppVersion=1.10.0`。
- **顺序理由**：8 月写作新格式（多篇、无 Build、每题独立计时、全局题号）需要新版渲染器；`minAppVersion` 提升后 <1.10.0 客户端不会拉到该内容，避免显示错乱。旧格式（TPO 01–13、既有日期卷）行为不变。
- **release 线**：同步 `assets/questions` + `docs/DEV-LOG.md`（`7e8ee80`）；渲染器代码仍只在 develop（release 为无 license 历史线，views 与 develop 有 license 差异，不整文件覆盖）。
- **2026-09-17 追补**：修正 `listening/TPO-02` 答案键（`a616d1b`）→ `content:publish` 变更 2 包（catalog、tpo-02）→ manifest **`e8d0ebfd33c8…`（32 包）**；自动派发 `content-oss-mirror` run `35337227002` success；32/32 `ossUrl` 200、指针已更新。

### 3.16 2026-09-21 — 写作：7 月真题入库（7.4 / 7.8 / 7.11 旧格式 + 7.05 新格式）

- **源**：`D:\托福真题word版\` 下 `7.4新版真题 / 7.8新版真题 / 7.11新版真题`（写作 `写作.pdf` + `答案.pdf`）与 `7.05 国内线下\7.05 Writing.docx`。
- **入库**：`assets/questions/writing/2026-07-04 | 2026-07-08 | 2026-07-11`（**旧格式**：10 × Build a Sentence + 1 Write an Email + 1 Academic Discussion）；`assets/questions/writing/2026-07-05`（**新格式**：4 Email + 4 Discussion，无 Build）。旧文件未动，新旧并存。
- **字段映射（不新增字段）**：源 `Sentence Construction` → `## Build a Sentence`；`Context:` → `Speaker A:`；`Response:` → `Speaker B:`；`Word Bank:`（源内 ` | ` 分隔）→ `Candidates:`（改为 ` / ` 分隔）。因此 **parser / 前端均无需改动**。
- **Build 答案**：7.4 `答案.pdf` 给 Q4–Q10、7.11 给 Q7–Q10；缺口（7.4 Q1–3、7.11 Q1–6）按 `Word Bank` 瓦片 + `Response` 空位**推导还原**成完整句，文件内以 `<!-- 推测项 -->` 标注待人工核对。
- **7.8 的特殊处理**：`写作.pdf` 为**屏幕照片截图**（内嵌 1250×946），Tesseract（多 psm）与原生图 OCR 全部失败 → 改用**多模态视觉识别**逐图读取（10 Build + Email + Discussion）；个别长句/固定词仍标 `<!-- 推测项 -->`。
- **7.05 的特殊处理**：`7.05 Writing.docx` 为**图片型且题目与 参考答案/参考范文/参考思路 混排**（其内部标题为「2026年6月13 学术讨论写作 / 6.13 上午+下午 4 套」，但用户确认按**文件夹日期**归入 `2026-07-05`）→ 仅取「题目」，忽略全部范文；收录 4 Email + 4 Discussion。
- **subtitle**：按 8 月新规范，7 月这批**一律加** `subtitle:`（AI 归纳，≤5 词），确立为**标准流程**（仅 Markdown 记录、App 不渲染）。
- **头像**：Build 配 `avatar-bs-1..16`（随机、题内不重复）、Discussion 配 `avatar-d-*`；**仅把被引用**的头像复制进各日期文件夹。
- **校验**：`content:manifest` → **124 documents**、`warnings` 为空；`npm test` **200 pass**、`npm run lint` 干净。
- **状态/待办**：本次**未 `content:publish`**（按分工交其他窗口）；7.8 / 7.11 / 7.4 的 `<!-- 推测项 -->` 待用户核对。

### 3.17 2026-09-21 — 发布 7 月四套真题（四科全量快照）

- **提交（develop）**：reading `7c1b610`、listening `d0e499b`、speaking `c785ce2`（含 8.12/8.22 LAR 音频与 transcript 修正）、writing `d67082f`、测试/文档 `b082202`；release 线内容/文档同步 `b34e8be`。
- **内容**：`assets/questions/{reading,listening,speaking,writing}/2026-07-04|07-05|07-08|07-11`（7.4/7.8/7.11 旧格式 10×Build+1 Email+1 Discussion；7.05 新格式 4 Email+4 Discussion，无 Build）。**新旧并存**，parser/前端无需改动（沿用 8 月已支持的多题/多段能力）。
- **发布前自检**：`content:manifest` **132 documents**；媒体引用 3050 处、**0 缺失**；lint 干净；`npm test` node 264 pass/1 skip + vitest 200 pass（首跑 exam-view 一条偶发失败，复跑全绿）。
- **发布**：`content:publish` → 变更 **7 包**（catalog + 07-04/05/08/11 四个日期包 + speaking 08-12/08-22）→ manifest **`a3d9598dfccb…`（36 包，总计 695.3 MB）**；自动派发 `content-oss-mirror` run `35704686527` **success**（大音频包耗时约 18 分钟）。
- **验证**：**36/36 `ossUrl` 匿名 200 且 size 一致**；OSS 指针已更新为 `a3d9598dfccb…`；`minAppVersion` 仍为 1.10.0。
- **备注**：工作区遗留一个未跟踪的临时脚本 `_verify_listening.mjs`（其他窗口的校验工具），**未提交**。
- **2026-09-22 追补**：`listening/2026-07-11` 公告题由 19–22 拆分为 19–20 与 21–22（新音频、答案归位、后续图片统一 +1 重编号）（`8fc3172`）→ `content:publish` 变更 2 包（catalog、tpo-2026-07-11）→ manifest **`da04091837cd…`（36 包）**；自动派发 `content-oss-mirror` run `35718066458` success；36/36 `ossUrl` 200、指针已更新。**同时验证 `oss-mirror.yml` 修复生效**：本次内容不再触发桌面镜像工作流（无新 run）。

### 3.18 2026-09-21 — 修复 "Mirror Desktop updates to Aliyun OSS 全失败" 邮件

- **现象**：每次内容发布后收到 `Mirror Desktop updates to Aliyun OSS` 的失败邮件（"all job has failed"），与桌面发布无关。
- **根因**：`oss-mirror.yml` 仍带 `on: release: types:[published]` 触发器。桌面 release 由 `GITHUB_TOKEN` 创建不会级联；但**内容 release 由本地 `gh`（用户 token）创建**，会正常触发它 → 它去 `content-<hash>` release 下 `TOEFL-iBT-Practice-*`/`latest*.yml` 桌面资产 → `no assets match the file pattern` → 失败。桌面镜像其实由 release.yml 在正式 tag 时完成（已验证 v1.10.0 feed/副本 200）。
- **修复**：`oss-mirror.yml` 改为**仅 `workflow_dispatch` 手动触发**；`RELEASE_TAG` 只取 input；并新增守卫拒绝 `content-*` 标签。三线同步（develop/release/v1.7.5/master）。
- **文档**：`app-release-workflow.md §1.1` 补充说明。
- **效果**：内容发布不再触发该工作流，失败邮件消除；手动补镜像仍可用 `gh workflow run oss-mirror.yml -f releaseTag=vX.Y.Z`。

### 3.19 2026-10-08 — 写作：7 月中下旬真题入库（7.13/16/18/19/25/29，含图片型 / 混合型）

- **源**：`D:\托福真题word版\7.13新版真题 / 7.16新托福真题 / 7.18新托福真题 / 7.19新托福真题 / 7.25新版真题 / 7.29新版真题`。
- **六套均为「旧格式」**：10 × Build a Sentence + 1 Write an Email + 1 Academic Discussion，全部完整。
- **巡场结论（用户要求先报后做）**：
  - **标准形态（纯文本 docx）**：`7.13`（`写作.docx`）、`7.25`（`Writing.docx`）——`Context:/Response:/Word Bank:` 齐全、顺序正常。
  - **非标准形态**：`7.16`（图片 PDF，12 张干净截图、顺序正常）、`7.19`（图片 PDF、顺序正常）、`7.18`（图片 docx、**文件顺序被打乱**，按每张页眉 `Question N of 10` 归位）、`7.29`（**混合**：Q1–3 为文本且布局无标签 + Q4–10/Email/Disc 为图片）。
- **入库**：`assets/questions/writing/2026-07-13 | 16 | 18 | 19 | 25 | 29/writing-<date>.md`（各 10 Build + 1 Email + 1 Discussion）。
- **处理要点**：图片型**弃用 OCR、改用多模态视觉逐图录入**；`7.29` 文本部分归一为 `Speaker A / Speaker B / Candidates`；候选词全部**打乱**；Build 配 `avatar-bs-*`、Email/Discussion 加 `subtitle` + `avatar-d-*`；忽略所有范文。
- **答案核对（用户重点关切）**：以各套 `答案`（均含 Build 10 条）**逐题比对，全部一致**；`7.19` Q1/Q2 的 `prevented`/`destroyed` 系官方**干扰项**（非错配，保留）。**唯一缺料**：`7.18` Q1 截图候选词行被裁，按答案反推并标 `<!-- 推测项 -->`；`7.29` Q1–3 源为全小写，已规范大小写并标 `<!-- 推测项 -->`。
- **校验**：`content:manifest` **144 documents**、`warnings` 空（同名 reading 目录由其他窗口负责）；`npm test` **200 pass**、`npm run lint` 干净。
- **状态/待办**：本次**未 `content:publish`**（按分工交其他窗口）。

### 3.20 2026-10-08 — 修复 Build a Sentence「答案与候选池匹配不上」（移植网页端 content-core）

- **现象/根因**：`content-core` 的 `solveAnswerOrder` 用的是**严格字符串匹配**（`renderSentence == answer`，且区分标点/缩写）。只要题干末标点与答案不一致（如题干 `____.`、答案是问句 `?`）、空格数 ≠ 所需瓦片数、或答案里含题干固定词/缩写差异 → 判为"无解" → 结果页**推导不出正确答案（空白）**，也无法判对。
- **网页端已修**（`D:\toefl-web\packages\content-core`，用户说的"他帮你修复过了"）：`scoring.js` 新增 `normalizeWords`（NFKC+小写+**缩写展开**+**剔除标点**）、`buildSentenceMatches`（**容忍标点/缩写/题干固定词**），`solveAnswerOrder` 改用它并**返回候选下标**，新增 `canonicalBuildSentence`；`parsers/writing.js` 新增**无解预警**（`console.warn`，打包门禁）。
- **本次移植回桌面仓库**（外科式，避免覆盖其他窗口对 `content-core` 的改动）：
  - `content-core/scoring.js`：新增 `escapeRegExp` / `CONTRACTIONS` / `normalizeWords` / `promptLiteralParts` / `answerCandidateWords` / `buildSentenceMatches` / `canonicalBuildSentence`；`solveAnswerOrder` 改为**返回下标** + 容错匹配；`isCorrectAnswer` 的 build-sentence 分支改用 `buildSentenceMatches`。
  - `content-core/parsers/writing.js`：加 `solveAnswerOrder` 引入 + 无解预警。
  - `content-core/index.js`：导出 `normalizeWords` / `canonicalBuildSentence`。
  - **消费者同步**：`src/vue/exam/results/WritingResults.vue` 的 `expectedSentence` 由"把 `solveAnswerOrder` 当字符串"改为**按返回下标取候选**；`src/vue/exam/sections/writing/writingLogic.js` 增补再导出。
  - **测试**：`tests/vue/writing-speaking.test.js` 更新旧断言（字符串→下标）+ 新增「容忍末标点/缩写」用例。
- **验证**：全库 `solveAnswerOrder` 扫描 **350/350 通过（0 无解）**（移植前旧核心有 **18 道**失败，含我上一批已发布的 `2026-07-04 Q3/Q6/Q7`、`2026-07-08 Q9`）；`content:manifest` **150 documents**、`warnings` 空、解析器无无解预警；`npm test` **201 pass**；`npm run lint` 干净。
- **方案 B（数据订正，用户要求）**：订正 **18 道**题干/候选/答案不自洽的 Build 题（`2026-02-01(2) Q3/Q7`、`2026-02-02(2) Q10`、`2026-02-08 Q5`、`2026-02-08(2) Q5`、`2026-02-23 Q9`、`2026-07-04 Q3/Q6/Q7`、`2026-07-08 Q9`、`TPO-02 Q8/Q9`、`TPO-04 Q10`、`TPO-05 Q3/Q9`、`TPO-06 Q2`、`TPO-09 Q1`、`TPO-11 Q1`）——修正句末标点、瓦片内标点/大小写（`no`→`no,`、`no,I`→`no, I`、`for beginners?`→`for beginners`）、固定词位置（`7.08 Q9`、`TPO-02 Q8/Q9`）。订正后全库 Build **严格自洽（0 DIFF）**。**规范固化**：`docs/question-organization-notes.md` 新增 **§5.3「Build a Sentence 数据一致性要求（防复发规则）」**。
- **待办**：本次**未 `content:publish`**（属判分/展示逻辑修复 + 数据订正，不改内容 schema，`minAppVersion` 不变）。

### 3.21 2026-10-10 — 恢复缺失音频 + 发布 v1.10.1（App）+ 7 月 13–29 内容（Content）

- **背景**：7 月 13/16/18/19/25/29 六套（四科）已入库并提交；本次同时含 **Build a Sentence 判分容错**（软件更新）与**题库更新**，按约定**先发 App 再发 Content**。
- **修复媒体缺失（发布硬阻断）**：`listening/2026-02-04|02-08|02-25` 的 **M1** 引用 `listening-talk1.m4a`/`talk2.m4a`，磁盘只有 M2 的 `m2talk*` → 另从**已发布内容包**恢复（`tpo-2026-02-02`、`tpo-2026-02-04`、`tpo-2026-02-08`、`tpo-2026-02-25`）；恢复后媒体扫描 **0 缺失**。同类问题已发回网页端核查（M1 talk 音频遗漏/改名），源头需保持一致。
- **提交（develop）**：subtitle 编辑 `82f6100`、版本 `61e225b`；代码/内容/订正在前序提交（`478aea0`…`0c134ca`）。预检：156 docs、lint 干净、node 288 pass/1 skip + vitest 201 pass。
- **App 先发**：`package.json` → **1.10.1** + CHANGELOG；annotated tag `v1.10.1` → Release run `38038392290` **全绿**；OSS feed = 1.10.1，exe/dmg/稳定副本 200。
- **Content 后发**：`content:publish` → manifest **`db05fe24269a…`（42 包，约 830MB）**（29 个包变更）；期间遭遇 github DNS 瞬时失败、大上传超时，删 Draft 后**后台重跑成功**；自动派发 `content-oss-mirror` run `38044595471` **success**；复核 **42/42 `ossUrl` 匿名 200 且 size 一致**、指针已更新、`minAppVersion=1.10.0`（兼容 1.10.0 客户端）。

### 3.22 2026-10-10 — 写作：9 月真题入库（9.02 标准形态 + 9.05 国内线下非标准形态）

- **源**：`D:\托福真题word版\9.02 / 9.05-国内线下`。
- **入库**：
  - `assets/questions/writing/2026-09-02`（**标准形态**：10 × Build a Sentence + 1 Email + 1 Discussion）。源 `Writing.docx` 为**纯文本**，Email/Discussion 位于 docx 表格内。
  - `assets/questions/writing/2026-09-05`（**非标准形态**：**4 Email + 4 Discussion**，无 Build；用户口头说的"5+5"以实际文件为准）。源 `Writing.pdf` 为**纯图片**（8 页，每页 1 题、**带标题**）。
- **答案核对/推导（用户重点）**：
  - `9.02/Answers.pdf` 为**图片**，仅含阅读/听力/口语答案 + 邮件/讨论**范文**，**没有 Build 的 10 条答案** → 按「Context + Response 空格 + Word Bank」**推导**答案，并做**三者交叉验证**（空格数=用到的瓦片数、`renderSentence(题干, 正确瓦片顺序)==[ANSWER]`、编译无解预警）。
  - 源自洽性：9.02 Q3 的 `did` 为官方**干扰项**（8 瓦片/7 空，保留）；Q10 源 Response 误标 **5 空**、Word Bank 仅 **4 瓦片** → 已订正为 4 空（`<!-- 推测项 -->`）。9.05 全为 Email/Discussion，无 Build。
  - `9.05/Answers.pdf`（图片，26 页）为各题范文，按规则**忽略**。
- **处理**：9.05 用**多模态视觉逐图录入**；`subtitle` 直接采用源标题（9.05），9.02 无标题 → **AI 归纳**；候选词全部**打乱**；Build 配 `avatar-bs-*`、Email/Discussion 配 `avatar-d-*`；忽略范文。
- **校验**：`content:manifest` **158 documents**、无无解预警；`npm test` node **292 pass/1 skip** + vitest **201 pass**（首跑曾因并发隔离令 2 条 HomeView 计数用例偶发失败，复跑全绿）；`npm run lint` 干净。
- **状态/待办**：本次**未 `content:publish`**（按分工交其他窗口）。

### 3.23 2026-10-11 — 发布 2026-09-02 / 09-05 真题（仅内容）

- **提交（develop）**：reading `4952851`、listening `9987418`、speaking `1b7fc77`、writing `0442a04`；文档/测试 `7af6404`、听力 subtitle 清理 `1531063`。预检：`content:manifest` **164 documents**、无无解预警；媒体引用 3912 处、**0 缺失**；lint 干净；node 296 pass/1 skip + vitest 201 pass。
- **发布**：`content:publish` → 变更 **7 包**（catalog + 09-02、09-05 两个日期包 + 07-05/07-11/07-13/07-25 听力 subtitle 修正）→ manifest **`f770b902e3f8…`（44 包，约 890MB）**；自动派发 `content-oss-mirror` run `38110734365` **success**。
- **验证**：**44/44 `ossUrl` 匿名 200 且 size 一致**；指针已更新；`minAppVersion=1.10.0`（兼容 1.10.0 客户端）。
- **备注**：本次**仅内容更新**（无 App 代码改动，不发新版）。
- **2026-10-11 追补**：发布后另一窗口对 `2026-09-02/05` 听力 subtitle 做了规范化（去前缀/改大小写，如 `ComputerFreezing`→`Computer Freezing`、`Lecture 1 …`→标题）（`8404c1f`）→ 重新 `content:publish` 变更 3 包 → manifest **`a6b03c195163…`（44 包）**；`content-oss-mirror` run `38111792028` success；44/44 `ossUrl` 200、指针已更新。

### 3.24 2026-10-11 — 写作：9 月真题入库（9.13 国内线下「采集型」+ 9.19 海外线下「标准型」）

- **源**：`D:\托福真题word版\9.13-国内线下 / 9.19-海外线下`（各含 `Writing.pdf` + `Answers.pdf`，**均为纯图片 PDF**）。
- **入库**：
  - `assets/questions/writing/2026-09-13`（**采集／非标准形态**：**4 Email + 3 Discussion**，无 Build；7 页，**每题自带标题**）。沿用先例 `2026-09-05` 的结构。
  - `assets/questions/writing/2026-09-19`（**标准旧格式**：10 × Build a Sentence + 1 Email + 1 Discussion；4 页 = Q1-5 / Q6-10 / Email / Discussion）。
- **答案核对（用户重点关切）**：
  - `9.13/Answers.pdf`（图片，22 页）写作部分**仅范文**（无 Build）→ 按规则**忽略**。
  - `9.19/Answers.pdf`（图片，9 页）写作答案为**一个表格**，OCR 仅稳定识别 4 条（Q4/Q5/Q9/Q10）→ Build 答案按 `Word Bank` 瓦片 + `Response` 空格**推导**，并与表格**交叉核对一致**（10/10）。
  - 源自洽：9.19 十题均为「空格数 = 用到的瓦片数」，**无干扰项**。
- **处理**：两套均**多模态视觉逐图录入**（弃 OCR）；`subtitle` 直接采用**源标题**（9.13）；9.13 Email 填源 `To/Subject`，Email 3/4 源无 bullet → Requirements 由题干归纳并标 `<!-- 推测项 -->`；9.19 按旧格式配 `avatar-bs-*`；Discussion 配 `avatar-d-*`；候选词全部**打乱**；忽略全部范文。
- **校验**：`content:manifest` **166 documents**、`warnings` 空；`npm test` **201 pass**、`npm run lint` 干净。
- **状态/待办**：本次**未 `content:publish`**（按分工交其他窗口）；9.13 Email 3/4 的 Requirements 系归纳，待人工核对。

### 3.25 2026-10-12 — 发布 9 月两套真题（四科）+ listening 时间戳规范化

- **提交（develop）**：reading `a20b4a4`、listening `5b496d0`、speaking `da76a99`、writing `2dadc1d`（9 月两套四科）；`fix(listening): normalize play timestamps to M:SS across banks` `06b170b`（TPO-01~08 + 2026-01-28/02-01(2)/02-02/02-02(2)/02-10/07-04/07-08）；测试/文档 `dc06961`。release 线内容/文档同步 `2f05def`。
- **内容**：`assets/questions/{reading,listening,speaking,writing}/2026-09-13|09-19`（写作 9.13 采集型 4 Email+3 Discussion、9.19 标准旧格式 10 Build+Email+Discussion，见 §3.24）；同时把全库 listening `>> play:` 时间戳由 `00:43-00:48` 规范化为 `0:41-0:46`（去前导零并按素材重对，**仅内容**，parser 的 `\d+:\d+` 与 `seconds()` 兼容）。
- **发布前自检**：`content:manifest` **172 documents**；媒体 4148 引用、**0 缺失**；lint 干净；`npm test` node 304 pass/1 skip + vitest 201 pass。
- **发布**：`content:publish` → 变更 **22 包** → manifest **`e8643249afbb…`（46 包，约 884MB）**；自动派发 `content-oss-mirror` run `38139807437` **success**。
- **验证**：**46/46 `ossUrl` 匿名 200 且 size 一致**；指针已更新；`minAppVersion` 仍为 1.10.0（**纯内容更新，无需 App 版本**）。
- **备注**：工作区仍遗留未跟踪的 `_verify_listening.mjs`（未提交）。

### 3.26 2026-10-12 — 写作：8 月两套真题入库（8.26 国内线下「标准型」+ 8.30 国内线下「采集型」）

- **源**：`D:\托福真题word版\8.26-国内线下 / 8.30-国内线下`。
- **入库**：
  - `assets/questions/writing/2026-08-26`（**标准旧格式**：10 × Build a Sentence + 1 Email + 1 Discussion）。源 `Writing.docx` 为**纯文本**（Build 以「Sentence Construction」命名；Email/Discussion 位于 docx 表格内）。
  - `assets/questions/writing/2026-08-30`（**采集型/非标准**：**5 Email + 5 Discussion**，无 Build）。源 `Writing.pdf` 为**纯图片**（10 页，每题一页、**带标题**）。
- **答案核对/推导（用户重点）**：
  - `8.26/Answers.pdf`（图片，7 页）仅含阅读/听力答案 + 写作**范文**，**无 Build 答案表** → Build 10 题按 `Context + Response 空格 + Word Bank` **推导**，并以 `solveAnswerOrder` 自洽校验（全部有解、无预警）。
  - 源 Word Bank 缺陷**已订正**（推测项）：Q1/Q9 多含瓦片「no」（与应答首词 No 重复，保留为干扰项）；Q4 前缀误含瓦片「I wasn't」、Q5 前缀误含瓦片「was」→ 题干只留非瓦片前缀（I / She）；**Q2** 瓦片「the room that」与「in the」重叠 → 改「room that」；**Q9** 瓦片「able」缺 to（拼不出 able to）→ 改「able to」。
  - `8.30/Answers.pdf`（图片，26 页）写作部分**仅范文** → 按规则**忽略**（5 Email + 5 Discussion 无客观答案）。
- **处理**：8.30 用**多模态视觉逐页录入**；`subtitle` 采用源标题（8.26 Email 无标题 → **AI 归纳**）；Build 配 `avatar-bs-*`、Discussion 配 `avatar-d-*`；候选词全部**打乱**；忽略全部范文。
- **校验**：`content:manifest` **176 documents**、`warnings` 空（**无 build 无解预警**）；`npm test` **201 pass**、`npm run lint` 干净。
- **状态/待办**：本次**未 `content:publish`**（按分工交其他窗口）；8.26 的 5 处瓦片订正与 8.30 视觉录入文本建议人工抽查。

### 3.27 2026-10-12 — 发布 8/26、8/30 两套真题（四科全量快照）

- **提交（develop）**：reading `2d170f6`、listening `630a284`、speaking `f7ffdaa`、writing `4ae1274`（8.26/8.30 四科）；测试/文档 `712524b`。release 线内容/文档同步 `432eb43`。
- **内容**：`assets/questions/{reading,listening,speaking,writing}/2026-08-26|08-30`（写作 8.26 标准旧格式 10 Build+Email+Discussion、8.30 采集型 5 Email+5 Discussion，见 §3.26）；**纯内容，无 App 代码改动**。
- **发布前自检**：`content:manifest` **180 documents**；媒体 4368 引用、**0 缺失**（扫描中 `reading/2026-08-30` 的 `audio:audio`/`image:image` 为 `[ANSWER]` 答案行，非媒体引用）；lint 干净；node 测试 312 pass/1 skip + vitest 201 pass（首次整跑 `npm test` 出现一次超时挂起，拆分复跑均全绿）。
- **发布**：`content:publish` → 变更 **3 包**（catalog、tpo-2026-08-26、tpo-2026-08-30）→ manifest **`12ade505012f…`（48 包，约 923MB）**；自动派发 `content-oss-mirror` run `39015961378` **success**。
- **验证**：**48/48 `ossUrl` 匿名 200 且 size 一致**；指针已更新；`minAppVersion` 仍 1.10.0（**纯内容更新，无需 App 版本**）。

### 3.28 2026-10-17 — v1.10.2：Official Tests 排序切换 + 题库更新提示

- **背景（用户实测反馈）**：内容已更新到 48 套，但 Official Tests 列表默认升序、10 套/页，新日期（8/26、8/30）落在第 3 页 → 用户误以为“没更新/一直挂着”。
- **功能**：
  - Official Tests 默认**最新在前**（日期降序；同一天场次升序），标题右侧新增切换按钮「最新在前/最早在前」，**偏好写入 settings（跨重启保存）**；Practice/TPO 保持升序。
  - 切换排序时 Official 分页回第 1 页并滚顶。
  - 后台题库更新完成：刷新 catalog 后**顶部居中提示**「题库已更新：最新 MM-DD（共 N 套真题）」，6s 自动消失、可关闭、**exam 路由不显示**、**首次安装不显示**；若处于降序则 Official 分页回第 1 页（升序保持当前页）。
- **实现**：`HomeView.vue`（排序/切换/分页重置）、`settings.js`（`officialSort` 持久化）、`ContentNotice.vue`（新组件，样式与 UpdateNotice 同一设计语言）、`updates.js`（notice 状态+定时器）、`App.vue`（激活后判定后台更新并提示）、`home.css`（排序按钮样式）。
- **测试**：新增 `settings-sort.test.js`、`content-notice.test.js`，补充 home-view/home-pagination 排序/分页重置用例；lint 干净；node 312 pass/1 skip + vitest **207 pass**。
- **发布**：`package.json` → **1.10.2**；annotated tag `v1.10.2` → Release run `39035198835` **全绿**（verify + 三平台 + publish + OSS 镜像）；OSS feed = **1.10.2**，exe/dmg/稳定副本均 200。
- **内容侧不变**：manifest 仍 `12ade505012f…`（48 包，`minAppVersion=1.10.0`）。

### 3.29 2026-10-17 — 写作：6 月两套真题入库（6.24 / 6.29，标准旧格式）

- **源**：`D:\托福真题word版\6.24 / 6.29`（`Writing_with_Samples.docx` + `Answers.docx`，**实为 .docx**，纯文本、0 图片）。
- **入库**：`assets/questions/writing/2026-06-24`、`2026-06-29`（各 **10 Build + 1 Email + 1 Discussion**，标准旧格式）。
- **答案**：Build 10 题答案均在 `Answers.docx`「Writing Answers」中**原文给出**（无需推导），已逐条录入并以 `solveAnswerOrder` 校验**全部有解、0 预警**。
- **处理**：
  - 候选词全部**打乱**（源里 6.24 Q4–Q10、6.29 全部 10 题的 Word Bank 就是答案顺序）。
  - **6.24**：Email = 瑜伽课时间建议（To: Mr. Davis）；Discussion = the arts（Dr. Gupta / Claire + Paul），**与 2026-09-19 逐字重复**，已在文件内注明。Email 的 `To/Subject` 源未给 → 归纳。
  - **6.29**：Build 的 Context 源为元描述（如 "Mia and Ben are discussing a lunch plan."）→ **改写为对话原句**（10 条，推测项）；Discussion 源无教授姓名 → `Instructor: Dr. Lee`（推测项）；Email = 写作中心反馈（To: Ms. Garcia）。
  - 忽略全部 Sample（Email/Discussion 范文）。
- **校验**：`content:manifest` **184 documents**、`warnings` 空（无 build 无解预警）；`npm test` **207 pass**；`npm run lint` 干净。
- **状态/待办**：未 `content:publish`（按分工交其他窗口）；6.29 的 10 条 Context 改写 + 教授名、两套归纳的 To/Subject 建议人工抽查。

### 3.30 2026-10-19 — 6/24、6/29 听力/口语修订重发（manifest 2b73ade64d77）

- **背景**：6/24、6/29 首次发布（`3ae0e124daef`）后，整理窗口又修订了时间戳与听力音频结构；已发布版本未包含这些修订。
- **修订内容**：
  - `listening/2026-06-24`、`listening/2026-06-29`：Listen and Choose a Response 改为**逐题音频**（`listening-q*.m4a` / `listening-m2q*.m4a`），并校正各题/长文时间戳（如 06-24 trompe-l'oeil 由 `13:58–15:51` → `13:58–17:14`）。
  - `listening/2026-07-11`：1 处时间戳修正。
  - `speaking/2026-06-24`、`speaking/2026-07-04`：LAR / Interview 时间戳校正（含 07-04 的 Interview 起点由 `4:02` → `3:31` 等）。
- **提交**：develop `0c8bb09`（listening）、`21445b4`（speaking）；release 线内容同步 `7fbf38d`。
- **预检**：`content:manifest` **188 documents**；媒体 4546 引用、0 缺失（`reading/2026-08-30` 的 `audio:audio`/`image:image` 仍为答案行误报）；lint 干净；node 320 pass/1 skip + vitest 207 pass。
- **发布**：`content:publish` → 变更 **5 包**（catalog + 06-24、06-29、07-04、07-11）→ manifest **`2b73ade64d77…`（50 包，约 950.5MB）**；`content-oss-mirror` run `39145226892` success；**50/50 `ossUrl` 200 且 size 一致**，指针已更新。
- **客户端**：本机 `Tofu Practice` userData 已同步到 `2b73ade64d77…`（50 包），测试窗口已重新拉起。
- **回答用户疑问**：此前发布的确为未修订测试版；现已把修订版发布并同步，线上与工作区一致。

### 3.31 2026-10-19 — 写作：6 月三套真题入库（6.7 / 6.8 / 6.22）

- **源**：`D:\托福真题word版\6.7 / 6.8 / 6.22-已经修复`（`Writing.docx` + `Answers.docx`，纯文本；6.8/6.22 的 Email/Discussion 位于 docx 表格/文本框内）。
- **结构**：三套均为**标准旧格式**（10 Sentence Construction + 1 Email + 1 Discussion）；Build 答案均在 `Answers.docx`「Writing Answers」中**原文给出**（无需推导），逐条录入并以 `solveAnswerOrder` 校验**全部有解**。
- **重复盘点（重点）**：
  - **6.7 = 2026-07-25 整份完全一致**（10 Build + Email + Discussion 逐字相同，已逐条比对）→ 按用户要求**直接由 2026-07-25 复制**为 `2026-06-07`，两日期并存。
  - **6.8 = 2026-07-11 整份完全一致** → 同样由 `2026-07-11` 复制为 `2026-06-08`。
  - **6.22 为新增内容**；例外：Build Q2（`The invitation I received had the wrong address`）与 06-24 / 07-04 / 07-18 重复。
- **处理**：6.22 候选词已**打乱**（源里多数为答案顺序）；Build 配 `avatar-bs-*`、Discussion 配 `avatar-d-*`；忽略全部 Sample（Email/Discussion 范文）。
- **校验**：`content:manifest` **191 documents**、`warnings` 空（无 build 无解预警）；`npm test` **207 pass**；`npm run lint` 干净。
- **状态/待办**：未 `content:publish`（按分工交其他窗口）；6.7/6.8 为整份重复，如需下架其一请告知。

### 3.32 2026-10-19 — 发布 6/07、6/08、6/22 三套真题（含未提交修订）

- **提交（develop）**：reading `c3d4d00`、listening `12d3028`（含 06-29/07-11 修订）、speaking `bd82e19`（含 02-01/07-11/08-12 修订）、writing `0a490eb`；测试/文档 `7f417d9`。release 线内容/文档同步 `162a10f`。
- **内容**：新增 `assets/questions/{reading,listening,speaking,writing}/2026-06-07|06-08|06-22`；同时把工作区已有的 6/29、7/11 听力与 2/01、7/11、8/12 口语时间戳修订一并纳入快照。
- **预检**：`content:manifest` **200 documents**；媒体 4834 引用、**0 真实缺失**（`reading/2026-08-30` 的 `audio:audio`/`image:image` 仍为答案行误报）；lint 干净；node 332 pass/1 skip + vitest 207 pass。
- **发布**：`content:publish` → 变更 **8 包**（catalog + 06-07/08/22 + 06-29/07-11/02-01/08-12 修订）→ manifest **`651226bf1868…`（53 包，约 999.8MB）**；自动派发 `content-oss-mirror` run `39300194488` **success**；**53/53 `ossUrl` 匿名 200 且 size 一致**；OSS 指针已更新。
- **客户端**：线上 manifest 已是最新，客户端下次启动/内容检查即可获取；本次未再额外启动测试窗口。
- **备注**：6/07 与 07-25、6/08 与 07-11 为整份重复内容（见 §3.31），如需下架其一再处理。

### 3.33 2026-10-19 — 写作：补入 8/08 真题（此前遗漏，生产缺失）

- **背景**：8 月真题此前整理时漏掉 8/08，导致生产 / Electron 客户端缺这一套（用户反馈）。
- **源**：`D:\托福真题word版\8.08`（`Writing.docx` 纯文本 + `Answers.pdf` 图片，第 8 页为 Writing Answers）。
- **入库**：`assets/questions/writing/2026-08-08`（标准旧格式 **10 Build + 1 Email + 1 Discussion**）。
- **答案**：Build 10 题答案取自 `Answers.pdf`「Writing Answers」（多模态视觉录入），并以 `solveAnswerOrder` 校验**全部有解、0 预警**。
- **处理**：
  - 候选词全部**打乱**（源多为答案顺序）。
  - 源 Word Bank 缺陷**已订正**（推测项）：**Q2** 多含 `have/you`（与题干首词重复）→ 空位订正为 3；**Q10** 多含 `the gym`（与题干首词重复）→ 空位订正为 5。
  - Email = 校园健身房器材维护（To: Mr. Adams / Subject: Concerns About Equipment）；Discussion = art history（Dr. Gupta / Claire + Paul）。
  - 重复项：Build Q3 = 2026-06-22 Q9；Discussion 与 07-05 / 07-18 / 09-05 重复。
  - 忽略全部 Sample。
- **校验**：`content:manifest` **202 documents**、`warnings` 空（无 build 无解预警）；`npm test` **207 pass**；`npm run lint` 干净。
- **状态/待办**：未 `content:publish`（按分工交其他窗口）；发布后需确认客户端能拉到 8/08。

### 3.34 2026-10-19 — 写作：5 月两套真题入库（5.24 / 5.29）

- **源**：`D:\托福真题word版\5.24\写作\托福5.24-邮件写作与学术讨论-7套题.docx`（纯文本）、`5.29\5.29 写作.docx`（**13 张屏幕照片，纯图片**）+ `5.29\5.29 答案.docx`。
- **形态**：
  - `2026-05-24`：**采集型**（**7 Email + 7 Academic Discussion**，无 Build）。
  - `2026-05-29`：**标准旧格式**（**10 Build + 1 Email + 1 Discussion**）。
- **答案/来源**：5.29 的 Build 10 题答案取自 `5.29 答案.docx`「写作」段（原文小写，已规范大小写），并以 `solveAnswerOrder` 校验**全部有解、0 预警**；5.24 只有 Email/Discussion（无客观答案）。
- **处理**：
  - 5.24 源每套 Email 都带一句模板「Write an email to the seminar coordinator.」（对第 2–7 套并不适用）→ 已按实际场景替换为正确收件人；`To / Subject / subtitle` 由题干归纳（推测项）。第 2 套「field tip」笔误 → 「field trip」。
  - 5.24 第 2 / 3 套 Discussion **完全重复**（源如此，均保留）。
  - 5.29 纯图片 → **多模态视觉逐图录入**；Q9 答案键不含 `that` → 空位取 6、候选词多出的 `that` 作干扰项。
  - 5.29 Discussion（technology in education）与 **5.24 第 6 套重复**。
  - 候选词全部**打乱**；忽略全部范文。
- **校验**：`content:manifest` **206 documents**、`warnings` 空（无 build 无解预警）；`npm test` **207 pass**；`npm run lint` 干净。
- **状态/待办**：未 `content:publish`（按分工交其他窗口）；5.24 的 To/Subject/subtitle 与 5.29 视觉录入文本建议人工抽查。

### 3.35 2026-10-19 — 写作：9 月两套真题入库（9.23 / 9.30）

- **源**：`D:\托福真题word版\9.23-国内线下\Writing.pdf`（**图片型，13 页**）、`9.30-国内线下\Writing.pdf`（**图片型，10 页**）+ 各自 `Answers.pdf`（写作范文，按规则忽略）。
- **形态**（均采集型，无 Build）：
  - `2026-09-23`：**7 Email + 6 Academic Discussion**。
  - `2026-09-30`：**5 Email + 5 Academic Discussion**。
- **处理**：
  - 纯图片 → **多模态视觉 + OCR 交叉**逐页录入。
  - 9.23 的 Email 3–7、Discussion 6 源码标「Reconstructed from recollection」（按回忆整理）；9.30 的 Email 2/3/5、Discussion 2 源码标「按回忆整理 非 PPT 原题」→ 已在 md 头注明。
  - 缺 `Subject` 的（9.23 Email 6/7；9.30 Email 2/3/5）→ 由题干归纳（推测项）；9.30 Email 5 收件人源为「Cooking instructor (name not recalled)」→ 记作 `Cooking Instructor`。
  - 忽略全部范文。
- **校验**：`content:manifest` **210 documents**、`warnings` 空；`npm test` **207 pass**；`npm run lint` 干净。
- **状态/待办**：未 `content:publish`（按分工交其他窗口）；两套均为图片录入 + 部分回忆题，建议人工抽查。

### 3.36 2026-10-19 — 发布 5 月两套 + 9 月两套 + 补发 8/08（含阅读完形修正）

- **提交（develop）**：`fix(reading)` 完形下划线数量修正 `5846b1a`（覆盖 TPO-07~13 与 06-24、07-04/05/08/16/18/25/29、09-02/05/13/19，共 19 个包）；新增 5 天四科：reading `2472eae`、listening `10cdc49`、speaking `f2c7e00`、writing `8d034e5`；测试/文档 `3c0b454`。release 线内容/文档同步 `a5ff762`。
- **内容**：新增 `2026-05-24`、`2026-05-29`、`2026-08-08`（补发此前遗漏）、`2026-09-23`、`2026-09-30`（各四科），并同步修正既有 reading 完形空位。
- **预检**：`content:manifest` **220 documents**；媒体 5431 引用、0 真实缺失（`reading/2026-08-30` 的两处仍为答案行误报）；lint 干净；node 352 pass/1 skip + vitest 207 pass。
- **发布**：`content:publish` → 变更 **25 包**（catalog + 5 个新日期 + 19 个阅读修正包）→ manifest **`93fc3c9691d0…`（58 包，约 1098.6MB）**；自动派发 `content-oss-mirror` run `41301242429` **success**；**58/58 `ossUrl` 匿名 200 且 size 一致**；OSS 指针已更新。
- **客户端**：线上已是最新；客户端下次启动/内容检查即可获取，本次未再启动测试窗口。

### 3.37 2026-10-19 — 写作：10 月三套真题入库（10.14 / 10.17 / 10.25）

- **源**：`10.14—国内线下`、`10.17-国内线下`、`10.25国内线下`（各 `Writing.pdf` 图片型 11/9/13 页，**Recall Collection**）+ `Answers.pdf`（范文，按规则忽略）。
- **形态**（均采集型，无 Build）：
  - `2026-10-14`：**5 Email + 6 Academic Discussion**。
  - `2026-10-17`：**5 Email + 4 Academic Discussion**。
  - `2026-10-25`：**6 Email + 7 Academic Discussion**。
- **处理**：
  - 纯图片 → **多模态视觉 + OCR 交叉**逐页录入。
  - 10.17 Discussion 4 源参与者标为「Student 1 / Student 2」→ 改用 `Student A / Student B`（数字名会被写作解析器丢弃）；该题教授源未给姓名 → `Instructor: Professor`。
  - **大量跨套重复**（已在各 md 头注明）：10.14 的 Catering / Charity Volunteer Email、Multitasking、Technology in Education；10.17 的 Technology Conference Email、Borrowing Class Notes、Company Strategy、Social Norms；10.25 的 Charity Event、Sunny Cafe、International Organizations、Technology Integration、Career Factors、Brand Loyalty。
  - 忽略全部范文。
- **校验**：`content:manifest` **223 documents**、`warnings` 空；`npm test` **207 pass**；`npm run lint` 干净。
- **状态/待办**：未 `content:publish`（按分工交其他窗口）；图片录入 + 回忆版，建议人工抽查。

### 3.38 2026-10-19 — 发布 10 月三套真题（10/14、10/17、10/25）

- **提交（develop）**：`fix(speaking)` 09-23 时间戳 `6c90730`；新增四科：reading `8491eb6`、listening `1e70f82`、speaking `72cf197`、writing `d727802`；测试/文档 `8bc7fe1`。release 线内容/文档同步 `8753904`。
- **内容**：新增 `assets/questions/{reading,listening,speaking,writing}/2026-10-14|10-17|10-25`（均采集型，写作 5/6、5/4、6/7 篇 Email+Discussion）。
- **预检**：`content:manifest` **232 documents**；媒体 5981 引用、0 真实缺失（`reading/2026-08-30` 两处仍为答案行误报）；lint 干净；node 364 pass/1 skip + vitest 207 pass。
- **发布**：`content:publish` → 变更 **5 包**（catalog + 10-14/17/25 + 09-23 修正）→ manifest **`0b5262075f65…`（61 包，约 1152.4MB）**；自动派发 `content-oss-mirror` run `43615050645` **success**；**61/61 `ossUrl` 匿名 200 且 size 一致**；OSS 指针已更新。
- **客户端**：线上已是最新；客户端下次启动/内容检查即可获取，本次未启动测试窗口。

### 3.39 2026-12-24 — 口语 L&R 转写校正 + 听力媒体校验脚本收尾

- **提交（develop）**：`fix(speaking)` 同步 12 套真题口语 L&R 转写（与 `D:\托福题库\口语` 源文本一致）并恢复 2 段独立音频引用（07-19 q3 `digital-textbooks.mp3`、07-29 q7 `q7-pretty-ribbon.mp3`）；`feat(scripts)` 将根目录临时脚本收编为 `scripts/verify-listening.js`（`npm run content:verify-listening`）；文档提交本条记录。
- **范围**：07-05、07-08、07-13、07-16、07-18、07-19、07-29、08-22、09-05、10-14、10-17、10-25 的 `speaking-*.md`，共 23 行转写修正，全部与源盘口语文本逐句比对一致；新增引用的 2 个 mp3 在对应目录已存在。
- **校验**：`content:manifest` **232 documents**、`warnings` 空；`node --test tests/content/content.test.js` **260 pass**；`npm run lint` 干净；`verify-listening` 抽查目标日期均 `errors 0 / missing 0`。
- **状态/待办**：未 `content:publish`（本次只收尾源码与脚本，线上内容包待发布窗口执行）。

### 3.40 2026-12-24 — 发布口语 L&R 转写校正（manifest 809b3003cbf7）

- **背景**：§3.39 的口语转写校正（12 套、23 行）与 2 段独立音频引用已入库但未发布；本次打包上线。
- **预检**：`content:manifest` **232 documents**；`content:verify-listening` 全部日期 `errors 0 / missing 0`；媒体 5983 引用、0 真实缺失（`reading/2026-08-30` 两处仍为答案行误报）；lint 干净；node 364 pass/1 skip + vitest 207 pass。
- **发布**：`content:publish` → 变更 **13 包**（catalog + 07-05/07-08/07-13/07-16/07-18/07-19/07-29/08-22/09-05/10-14/10-17/10-25 口语包）→ manifest **`809b3003cbf7…`（61 包）**；自动派发 `content-oss-mirror` run `51532823171` **success**；**61/61 `ossUrl` 匿名 200 且 size 一致**；OSS 指针已更新。
- **客户端**：线上已是最新；客户端下次启动/内容检查即可获取。

### 3.41 2026-12-25 — TPO-04 四科内容核对与运行素材修复

- **背景**：用户反馈 TPO-04 未出现在题库，怀疑整理外围题库时丢失；要求先从 `D:\托福题库` 核对整理并重建，再进行 license/保存/发布记录三项修复。
- **内容核对**：托福题库中有 **47 条 TPO-04 关联条目**（阅读 6、写作 12、听力 27、口语 2），逐条对应桌面端四科 25 个任务组、**103 道题**（阅读 35、听力 45、口语 11、写作 12）；题目/选项/答案/口语转写 102 题逐字一致，剩余 1 题（`dl-090` 第 2 题 A 选项）题库为 "Learn new languages"，桌面端现有源为更通顺的 "Learning new languages"；题库条目还存在末选项带 Markdown 分隔符等格式问题。结论：**桌面端现有 TPO-04 源内容完整且不劣于题库，不能用题库文本覆盖降级**，本次保留源文本与既有 compiled，不新增导入工具。
- **根因**：`assets/questions/speaking/TPO-04/avatar.svg` 在 2026-09-12 重排 TPO 时被重命名移走，当前只剩 TPO-07…13 有各自头像；`scripts/check-bundle-size.js` 必需的 TPO-04 运行时头像缺失，导致 `npm run build` 在 bundle check 失败（源题并非丢失）。
- **修复**：从 Git 历史 `c4c7074^` 按原 blob 恢复 `assets/questions/speaking/TPO-04/avatar.svg`（266 bytes，与 TPO-09 现有头像同 blob）；`npm run content:manifest` 重新生成 **232 documents**，四份 TPO-04 compiled 哈希无变化。
- **验证**：`npm run lint` 通过；`npm test` node **364 pass / 1 skip** + vitest **207 pass**；`npm run build` 通过（Vite 136 modules，bundle check 确认运行时素材完整）。
- **提交**：`6e6c4f7` `fix(content): restore TPO-04 speaking avatar`（develop，未 push）。

### 3.42 2026-12-25 — 许可证后台续期持续调度修复

- **问题**：`electron/services/license.js` 的 `start()` 只在启动后安排一次 6 小时定时检查，回调执行后不再安排下一次；长期不重启的客户端无法按协议 §4 的执行时 + 每 ~6h 节律续期（重启、唤醒或手动刷新仍可恢复，非数据损坏）。
- **修复**：将定时检查改为每次回调后重新安排下一次 6 小时检查；用独立 `started` 标记保证 `start()` 幂等、`stop()` 后停止续排，保留定时器 `unref`。不改 7 天续期门槛、30 天离线宽限或收费/激活规则。
- **测试**：补充 `tests/electron/license.test.js` 两个用例：连续触发检查后仍有下一次定时且距上次成功满 7 天会续期；重复 start 只保留一个定时器、stop 可取消。`node --test tests/electron/license.test.js tests/electron/license-integration.test.js` 37 pass。
- **验证**：`npm run lint` 通过；`npm test` node **366 pass / 1 skip** + vitest **207 pass**；`npm run build` 通过（bundle check passed）。
- **提交**：`fb5ca23` `fix(license): keep background renewal checks scheduled`（develop，未 push）。

### 3.43 2026-12-25 — 桌面端交卷快照落盘与失败重试修复

- **问题**：桌面端交卷只创建一次性的 `attempt:finalize` 异步写入，完成草稿仍留在 renderer 的 300ms 防抖缓存中；若 finalize 失败会提示「落盘失败」但已完成的缓存被清掉、也没有重试，下一次保存草稿可能覆盖恢复数据。主进程 finalize 先写不可变 pending 再删 active 草稿，两步不在同一个事务中，删除失败会留下已完成但恢复时仍显示进行中的草稿。
- **契约（文档先行）**：在 `docs/database-design-v2.md` §20.2.1 明确：交卷先立即保存含最新答案的完整完成快照；`attempt:finalize` 在一个 SQLite 事务中幂等写 pending 并只删除同 `session_key` + `client_attempt_id` 的草稿（保留较新重做草稿）；renderer 冻结待落盘 attempt 快照，失败退避重试，成功后仅在当前仍是同 attempt 时清缓存；`flushLocalWrites` 必须立即重试未成功的 finalize，失败不得向下报告成功。强制终止仍可恢复全部答案，但不保证回到 completed；云端上传不在该本地事务范围内。
- **修复**：`src/vue/platform/localPersistence.js` 新增按 `client_attempt_id` 的待 finalize 队列（1/3/10/30s 退避、同 attempt 复用 in-flight Promise、停止定时器但重试 flush 时立即尝试）；`src/vue/stores/exam.js` 的 `complete()` 先保存完成快照再入队，重复 complete 不重写完成时间，成功后按 attempt 校验清缓存；`electron/services/database-worker.js` 将 pending INSERT 和条件 DELETE 包进同一事务。无新表、无迁移。
- **测试**：`tests/vue/exam-core.test.js` 新增四个用例（首次失败后的 completed 快照保留与定时重试、显式 flush 失败不报成功且可恢复、重复 complete 幂等、旧 attempt 重试不误删新尝试）；`tests/electron/database.test.js` 新增 completed 草稿恢复后应成为 pending、旧 finalize 不得删除同会话较新草稿两用例。针对修复前代码先确认 RED，再实现转绿。
- **验证**：`pnpm lint` 通过；`pnpm test` node **368 pass / 1 skip / 0 fail**、vitest **211 pass**（20 个测试文件）；`pnpm build` 通过（manifest 232 documents，Vite 136 modules，bundle check passed）。
- **提交**：`54bec1f` `fix(persistence): make desktop attempt finalization durable`（develop，未 push）。

### 3.44 2026-12-25 — 更新说明异常数字实体的容错修复

- **问题**：`electron/services/app-updater.js` 的 `normalizeReleaseNotes()` 只要数字字符引用是安全整数就调用 `String.fromCodePoint()`；`&#99999999;` 这类超出 Unicode 范围的输入会抛 `RangeError: Invalid code point 99999999`。该异常发生在 `update-available` 处理中，更新状态会被置为错误而不是显示可用更新。
- **修复**：抽出字符引用解码函数，只对 `0 < codePoint <= 0x10FFFF` 且不属于 UTF-16 代理区的 Unicode 标量调用 `String.fromCodePoint()`；无效数字引用按现有未知实体的做法替换为空格。有效的十进制/十六进制字符及既有命名实体保持原样，语法不完整的引用继续保留为字面文本。
- **测试**：`tests/electron/app-updater.test.js` 新增三例：超范围、代理区、零值引用不抛异常并正常拼成文字；有效十进制/十六进制字符及 `&quot;`/`&apos;` 正常解码；带异常数字引用的更新说明仍进入 `available` 且 `notice` 为真。修复前定向测试为 2 failed（`RangeError`、控制器状态为 `error`），修复后 17 pass。
- **验证**：`pnpm lint` 通过；`pnpm test` node **371 pass / 1 skip / 0 fail**、vitest **211 pass**（20 个测试文件）；`pnpm build` 通过（manifest 232 documents，Vite 136 modules，bundle check passed）。
- **提交**：`40619ab` `fix(updater): tolerate invalid release note entities`（develop，未 push）。

### 3.45 2026-12-26 — CI 自动验证对齐 develop 集成分支

- **问题**：仓库实际开发/发布线为 `develop`（`release.yml` 也由 `develop` 触发），但通用 CI 的 push / pull_request 筛选仍只包含已过时的 `master`。推送到 `develop` 或对其开 PR 时，自动 lint/test/build 检查不会触发。
- **修复**：`.github/workflows/ci.yml` 的 `on.pull_request.branches` 与 `on.push.branches` 从 `[master]` 改为 `[develop]`；不改作业步骤、依赖或权限。
- **验证**：`npm run lint` 通过；`npm test` node **371 pass / 1 skip / 0 fail** + vitest **211 pass**；`npm run build` 通过（232 documents，bundle check passed）。本次为本地验证，未 push 触发 GitHub Actions。
- **提交**：`578a85c` `fix(ci): verify the develop integration branch`（develop，未 push）。

### 3.46 2026-12-26 — 桌面端题库与统一真值题库全量对齐

- **背景**：`D:\托福题库` 已经删减并校订过，桌面端 `assets/questions` 仍是旧快照。复核确认两边仍是同样的 58 套（TPO-01~13 + 45 个日期卷）和 232 份四科文档；同步后在题数从 7,854 变为 7,857，差异正是用户确认的 2026-05-24 阅读 Module 1 Task 4（Supply and Demand）9→10 空和 Task 6（Lonesome George）8→10 空。
- **同步结果**：按 canonical 逐题对齐阅读、听力、写作、口语的题面、选项/答案、写作要求与范文、口语题图、听力原文/表格等；覆盖写入全部 232 份题库 Markdown，并复制源目录匹配媒体到 `assets/questions`（4,520 个、共 1,496,292,543 字节，沿用已有 `canon-*` 命名，媒体为本地忽略文件，由内容发布流程打包上传，未提交 Git）。共引用 1,978 个 canonical 条目，保留既有 1,653 个模块任务及桌面端 set id / 学习进度结构。
- **工具与守卫**：新增 `scripts/question-bank-content.js`（canonical 解析/映射辅助）、`scripts/question-bank-mapping.json`（逐槽位对应）、`scripts/question-bank-sync.js`（同步与只读校验）及 `tests/content/question-bank-sync.test.js`。`scripts/question-bank-sync-baseline.json` 保存同步前桌面端结构；仅在题量已批准修正或题号范围顺移时重排后续题号，旧卷仍保留原题号的 `question.id`，不破坏历史进度。`package.json` 增加 `content:sync-bank`（写）与 `content:verify-bank`（只读）；`docs/content-publishing.md` 新增更新规程。
- **验证**：`npm run content:verify-bank` 返回 `verified: true`，58 日期卷、232 文档、7,857 题、4,520 文件（大小与 SHA-256 全部匹配）；`npm run lint` 通过；`npm test` Node **374 pass / 1 skip / 0 fail**、Vitest **211 pass**；`npm run build` 通过（232 documents，bundle check passed）。未执行 `content:publish`，未打包/发布，未 push。
- **提交**：`b34af4d` `feat(content): align desktop bank with canonical sources`（develop，未 push）；本日志单独提交。

### 3.47 2026-12-26 — 题库内容包与 v1.11.0 桌面应用正式发布

- **推送与内容包**：用户明确授权推送、打包更新并替换旧版本后，先将本轮 `develop`（`93121af` 之前）推送到 `origin/develop`，再运行 `npm run content:publish`。新 manifestId 为 `3ee592a38ad1abdf482e0b4bec99362a00aa02828d16120ae5f6f6dfd62a1dbc`（GitHub `content` 分支最终 `cf16b8e`）；内容 release 为 `content-3ee592a38ad1`，本次上传 59 个变更包（1,359,568,205 字节），其余 2 包按哈希复用旧资产。合计 61 个 pack：58 个 TPO/日期卷、1 个 catalog、1 个 vocabulary、1 个 typing，含 TPO-04。
- **OSS 镜像复核**：内容发布脚本因本地无 ossutil 自动派发 `Mirror content packs to Aliyun OSS`（run `51958723455`，success）。核对 GitHub `content` 分支、Aliyun OSS `/releases/content/manifest.json` 与本地 `.content-media-state.json` 的 manifestId 完全一致；61/61 个 pack 的 `ossUrl` 均为 HTTP 200 且 Content-Length 等于声明 size（总大小 1,372,358,826 字节），修正后的镜像清单已带全部 `ossUrl`。
- **应用版本**：`package.json` 从 `1.10.2` 升至 `1.11.0`，`CHANGELOG.md` 新增 1.11.0（2026-12-26）条目，汇总 2026 新真题内容更新及许可证续期调度、交卷持久化、更新说明容错、TPO-04 头像与听力/口语转写修正。发布提交 `93121af` `release: v1.11.0 recent exams and desktop reliability fixes` 已推送 `origin/develop`；注解 tag `v1.11.0`（tag 对象 `35283ff`）已推送。
- **验证**：发布前本地 `npm run release:notes -- v1.11.0` 通过；`npm run lint` 通过；`npm test` Node **374 pass / 1 skip / 0 fail**、Vitest **211 pass（20 文件）**；`npm run build` 通过（bundle check passed）。GitHub Actions：develop CI run `51959383606` success；tag Release run `51959401612` success（verify → package-windows / package-linux / package-macos → publish 全部成功）。GitHub `v1.11.0` 为 Latest 正式 release，13 个资产包含三平台安装包、blockmap、`hashes.sha256` 和三份更新清单。
- **客户端更新源复核**：OSS 匿名 GET `releases/latest/latest.yml`、`latest-mac.yml`、`latest-linux.yml` 的 version 均为 `1.11.0`；三平台六份安装包在 OSS `/releases/latest/` 均 200 且大小与 GitHub release 资产逐项相同；根路径三个 `justtofu-*-latest` 稳定下载链接均为 200 且已指向 1.11.0 对应大小。
- **旧版处理**：`releases/latest/` 的 feed 与稳定下载链接已由 1.10.2 覆盖为 1.11.0，旧版不再是 Latest。按发布/内容文档的回滚约定，未物理删除历史 GitHub release、tag、OSS 版本文件或 content 包目录；文档只给出误发 release 的删除流程，没有日常清理旧版本的指令。

### 3.48 2026-12-27 — 按共享图池恢复全部桌面听力配图

- **问题与题库约定**：标准题库不把图片逐条绑定到听力条目，统一由 `D:\托福题库\听力\images\_manifest.json` 的 27 张代表图组成共享池，消费端自行保存分配；因此上一轮题库同步没有为桌面端生成 `image:` 字段，58 套听力卷面缺少配图。已在题库（非 Git 工作区）更新 `听力/images/_说明.md`、`整理与命名规范.md` §23/§26、`_build/make_listening_image_pool.py` 及 manifest 的 note，明确池取用、旧格式落位、打包和校验规则；27 张池图的 MD5 逐一复核通过与 manifest 一致。
- **恢复映射**：按同步前提交 `d4f4f71` 的 58 份旧听力 Markdown，将 1,288 个旧 slot 的 PNG MD5 与池 manifest 的 `members[].md5` 对齐到旧视觉组的池代表，保存为消费者自己的 `scripts/question-bank-listening-images.json`（58 套、1,288 个槽、27 个池文件名；不修改题库逐题绑定，也不在运行时随机选图）。listen-response 使用 `m<module>.t<task>.q<number>` 题级图片；其他任务使用 `m<module>.t<task>.task`，其题目继承任务图片。
- **实现**：`scripts/question-bank-sync.js` 校验映射与池文件名，确定性生成 `image:` 字段并把池图按 `canon-listening-image-<pool-name>.png` 复制到对应套目录；strict verifier 对所有槽位核对生成的 task/question 图片名和媒体大小、哈希。保留既有 `content:sync-bank` / `content:verify-bank` 命令与 58 套、7,857 题内容。`docs/content-publishing.md` 增补映射与发布说明。
- **同步结果**：`npm run content:sync-bank` 通过，58 份听力 Markdown 更新，新增 1,070 个被引用的池图副本（163,207,399 字节，同套同图复用）；全部媒体 5,590 文件、1,659,499,942 字节。媒体保持 ignored `canon-*` 文件名，不提交 Git，随内容包上传。
- **验证**：`tests/content/question-bank-sync.test.js` 增两个用例，检查 58 套/1,288 槽/27 池文件，并实测解析全部同步后 Markdown 的每个配图槽与映射一致。`node --test tests/content/question-bank-sync.test.js` 5 pass；`npm run lint` 通过；`npm test` Node **376 pass / 1 skip / 0 fail**（377 tests）、Vitest **211 pass（20 文件）**；`npm run content:verify-bank` 通过（58 套、232 文档、7,857 题、5,590 媒体）；`npm run build` 通过（bundle check passed）。
- **提交**：`1851adc` `fix(content): restore canonical listening illustrations`（develop，未 push）；本日志单独提交。

### 3.49 2026-12-27 — 发布听力配图修复的内容包

- **发布**：听力配图修复提交 `1851adc` 和开发日志 `6da9427` 已先推送到 `origin/develop`。随后运行 `npm run content:publish`，发布新 manifestId `3416a72247c9b7cc1a63285e36ea07bf8c9f02e2167c63ca54eca775ea018d10` 和 GitHub Prerelease `content-3416a72247c9`；本次上传 59 个变更 ZIP（1,522,830,882 字节），合计 61 个 pack（58 套整卷、catalog、vocabulary、typing），复用未变化的旧包。
- **OSS 镜像**：发布脚本自动派发 `Mirror content packs to Aliyun OSS`（run `52124897086`，success）；镜像完成后 `origin/content` 为 `8b29a85`。远端 `content` 分支 manifest、公开 OSS `/releases/content/manifest.json` 与本地 `.content-media-state.json` 的 manifestId 一致，61 个 pack 的哈希和大小无差异；61/61 个 `ossUrl` 均带镜像地址，匿名 HTTP HEAD 全为 200，且 Content-Length 等于声明 size。
- **更新范围**：本轮只有题库 Markdown、同步工具、测试和文档变化，运行时应用代码未变，因此已安装的 v1.11.0 无需重新下载安装包；下次内容检查会从上述 manifest 获取包含 58 套听力配图的更新包。历史 content 目录与旧包按发布文档保留，不覆盖或删除不可变资产。

---

## 4. 附：分支 / 版本 / 内容 速查

| 分支 | 定位 | package.json version | HEAD |
|---|---|---|---|
| `develop` | 完整开发线（含 license，正式发布线） | 1.10.2 | 8bc7fe1（+ 文档提交） |
| `release/v1.7.5` | 可发布线（无 license，历史） | 1.7.8 | 内容/文档同步 |
| `master` | 默认分支（含 OSS CI workflow） | 1.7.1 | 392d7d6 |
| `content` | 内容 manifest（自动生成，勿手改；已带 ossUrl） | — | 809b3003cbf7 manifestId（61 packs，minApp 1.10.0） |

| tag | 日期 | 内容摘要 |
|---|---|---|
| v1.10.2 | 2026-10-17 | Official Tests 最新在前/最早在前切换（偏好持久化）+ 题库更新提示（从 develop，含 license）|
| v1.10.1 | 2026-10-10 | Build a Sentence 判分容错（标点/缩写/题干固定词）（从 develop，含 license）|
| v1.10.0 | 2026-09-16 | 8 月真题（Read an Article、写作多篇+独立计时、口语多段）+ 技能页状态恢复（从 develop，含 license）|
| v1.9.1 | 2026-09-10 | Read a Course Description 帮助文案/指令（从 develop，含 license）|
| v1.9.0 | 2026-09-07 | 内容更新 OSS 优先 + mac 手动下载 OSS 优先（从 develop，含 license）|
| v1.8.0 | 2026-09-05 | license 激活首发 + OSS 更新源（从 develop）|
| v1.8.1 | 2026-09-05 | B4 国内自动更新闭环验证（含自动 OSS 镜像）|
| v1.7.8 | 2026-09-02 | 题库分页 10 套/页 |
