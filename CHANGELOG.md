# Changelog

## 1.3.16 — 2026-12-17

- Fix Tailwind CSS v4 cascade layer override where unlayered `button, input, select, textarea { font: inherit }` in `index.css` beat `@layer utilities`, causing `<button>` elements (`16px` regular) and `<a>` link pills (`12px` medium) on the same row to render with mismatched font sizes and weights: move all base element resets inside `@layer base` so `<button>` and `<a>` share identical `13px`/`14px` `font-medium` typography across the entire app, and harmonize icons across all 6 action pills on Download cards and Package Detail.
- Restore native system share sheet / iOS AirDrop link sharing (`navigator.share` + clipboard copy) on the `Share` button while keeping the dedicated `QR Code` button (on both Download cards and Package Detail) for opening the scannable QR Code Share modal (`PackageQrModal`).

## 1.3.15 — 2026-12-17

- Unify button typography, heights, weights (`font-medium`), and pill styles across every page and modal: establish two strict Apple Light Bento 2.0 button size tiers (`2.75rem / 14px` standard page/modal actions and `2.5rem / 12–13px` `bento-btn-sm` multi-button card/toolbar pills) plus unified semantic variants (`bento-btn-primary`, `bento-btn-secondary`, `bento-btn-tint`, `bento-btn-danger`, `bento-btn-danger-solid`), upgrading all remaining legacy `rounded-md`/`rounded-lg`/mixed-weight controls across Home, Accounts, Search, Product Detail, AppStoreLink, Downloads, Package Detail, Upload IPA, Settings, and Auth gates.
- Add dedicated QR Code Share modal (`PackageQrModal`) with top-level `createPortal` rendering: clicking `Share` or `QR Code` opens an AirDrop-style scannable OTA installation QR code dialog with one-tap `Copy Link` and `Save QR` (PNG export) actions across mobile and desktop, and replace the redundant `Package Details` button on completed Store IPA download cards with `QR Code` while making the card header directly open Package Details.

## 1.3.14 — 2026-12-14

本版本重点修复 iOS / iPadOS 浏览器（Safari 及添加到主屏幕的独立 PWA）中选择账号加密备份文件后没有任何反应、不弹出密码输入框的问题，并增强加密备份跨端导入的兼容性与交互体验。

### 修复内容

- **修复 iOS Safari / PWA 选择备份文件后静默失败**：将 `input.value = ''` 重置操作推迟到 `FileReader` 异步读取彻底完成（`finally`）之后再执行，避免 iOS WebKit 在读取完成前提前释放系统文件选择器返回的临时安全作用域文件引用而触发 `NotReadableError`。
- **修复隐藏文件输入框与复杂扩展名过滤导致的回调丢失**：将「导入账号」按钮改为 `<label>` 包裹的透明全覆盖直触 `<input type="file">`（保持 Apple Light Bento 2.0 胶囊按钮视觉样式），移除 `display: none` 合成 `.click()` 触发方式及限制性的混合 `accept` 属性，兼容 iOS 文件 App 对 `.enc` 加密备份的动态 UTI 与原生 Asspp 类型声明。
- **补充文件读取异常反馈与弹窗内重选能力**：选中文件后立即打开导入密码弹窗并展示当前文件名，支持在弹窗内直接重新选择备份文件；当文件为空或读取失败时，在弹窗内与 Toast 中给出明确错误提示，不再静默无响应。
- **支持键盘回车提交与大小写不敏感账号去重**：导入与导出密码弹窗均改用 `<form>` 提交，支持 iOS 软键盘「前往 / 回车」直接确认；导入冲突检测与覆盖按邮箱大小写不敏感匹配，避免因大小写差异在 IndexedDB 中产生重复账号记录。

### 兼容性与多语言

- **加密备份格式兼容**：解密前自动剔除 UTF-8 BOM（`\uFEFF`）与首尾空白/换行符，继续完整兼容当前 `asspp.accounts` v1 备份信封格式（含客户端 Asspp 与 AssppWeb 互导、`authMethod` 与 `nativeState` 状态）以及旧版原始账号数组格式，同时兼容 `cookies` / `cookie` 字段。
- **样式与多语言补齐**：排除全局输入框 `min-height` 规则对 `input[type="file"]` 的干扰，并在简体中文、繁体中文、英语、日语、韩语、俄语 6 个语言包中补齐备份文件选择、读取中、读取失败与导出失败提示词条。
- **既有能力保留**：已购/下架应用发现与恢复、Apple Light Bento 2.0 界面、预热 VM 池与低延迟 Store 链路、`QUICK_LINKS` 首页入口、共享软件包、收藏免清理、14 天保留期、商店地区记录及本地 IPA 密码保护均保持不变。

### 上游同步状态

- 本次为针对前端账号导入交互与跨端兼容性的修复版本，上游 `Lakr233/AssppWeb`（`485be0b`）与 `ipatool`（`3b02b4c`）无新增变更。

### 验证与已知限制

- 新增 `SettingsAccountImport.test.tsx` 回归测试，覆盖直触文件控件渲染、iOS `FileReader` 异步读取完成前不清空 `input.value` 时序、文件读取失败提示、含 BOM/换行的加密备份表单提交导入以及大小写冲突覆盖逻辑。
- 前端单元测试套件、后端单元测试套件、TypeScript 类型检查、Vite 生产构建以及 Go helper 校验均通过（发布流水线仅构建 `linux/amd64` 镜像并在通过全部校验后自动发布 Release）。
- 账号备份解密依赖浏览器 Web Crypto API（`crypto.subtle`），需在 HTTPS 或 `localhost` 安全上下文中访问站点。

## 1.3.13 — 2026-12-08

- Keep the three action pills (`Get License` / `Download` / `Version History`) strictly single-line without character wrapping on narrow mobile viewports in Product Detail and Add Download, and suppress `select::picker-icon` in Customizable Select engines.

## 1.3.12 — 2026-12-08

- Refine mobile button and toolbar layouts across the app: align the three action buttons (`Re-authenticate` / `Back` / `Delete Account`) on a single row in Account Detail with a dedicated confirmation bar, place the Search button inline to the right of the search input, merge Region and Device selectors onto one row on Search and Add Download, align Device ID randomize and Sign-in/Cancel rows on Add Account, and pair Export/Import modal actions side-by-side.
- Add Purchased & Delisted App discovery and recovery: browse and filter an Apple ID's full Cloud Purchase history (including delisted apps) via native `owned-apps` DAAP lookup on Search, and support direct numeric App ID / App Store URL redownload recovery across Search, Product Detail, and Add Download with automatic metadata backfill from Apple's signed download payload.
- Default-collapse the Downloads action row (`Check Updates` / `New Download` / `Upload IPA`) and `Source / Account / Region / Sort` filter card behind a compact header toggle pill, and add direct one-tap links from downloaded Store IPA items and Package Detail straight to this site's App Detail (`/search/:appId`) and Version History pages.
- Reduce Login, Get License (`purchase`), and Download latency: expand the race-free idle warm `AppleMediaServices` VM pool to 2 slots (`OpenForWorker` in both `StoreAMDHeaders` and `backend.execute`), replace the VM-backed `purchase` bag fetch with cached direct Keep-Alive HTTPS (`LoadCachedPurchaseBag`), share Keep-Alive TLS connections and memoize storefront country lookups in `asspp-sap-auth`, decouple `prepare-ipa` from the single worker queue, collapse `ChunkedDownloader` `HEAD` + `Range` into a single `bytes=0-0` probe reusing the resolved CDN URL across parallel chunks, overlap artwork fetching with IPA download, and cache `/api/settings` download limits on the frontend.

## 1.3.11 — 2026-12-06

- Support optional `QUICK_LINKS` server environment configuration exposed via `/api/settings`, rendering a Bento quick-jump portal section on the Home page for external services (such as Cloudflare Tunnel endpoints) without hardcoding personal domains in source control.

## 1.3.10 — 2026-12-06

- Completely reimagine the application shell and visual language in Apple Light Bento 2.0: replace the legacy left sidebar with a floating frosted-glass top navigation pill bar on desktop and a floating rounded pill dock on mobile, over a spacious `#F2F2F5` alabaster Bento canvas.
- Redesign every page, filter bar, button, and card from scratch: Keynote dark-contrast hero + nested live stat Bento tiles on Home, 2-column Bento Account cards, Spotlight pill search bar with inline device segmented toggle, segmented Source/View filter controls on Downloads, unified pill action bars across Package Quick Actions and Settings modals, and fix double-chevron native `<select>` rendering.

## 1.3.9 — 2026-12-06

- Add a race-free, single-slot idle warm VM (`PrimeWorkerSlot` / `OpenForWorker`) in `asspp-sap-auth` that only refills under the worker permit when no foreground request is queued or running, recovering the ~1s `emulator.Open` latency without CPU contention.
- Optimize remote iOS IPA metadata reading with a suffix Range probe (`bytes=-65557`) and cached tail window (with automatic `bytes=0-0` fallback), removing one Apple CDN round trip per version lookup.
- Redesign the entire frontend in an Apple-style Light Bento aesthetic (`#F5F5F7` canvas, `rounded-3xl` white bento tiles with hairline borders, `#0071E3` Apple Blue accents, frosted-glass navigation chrome, and asymmetric 12-column Bento grids across Home, Accounts, Search, Product Detail, Version History, Downloads, Package Detail, and Settings) while preserving all existing functionality and dark mode support.

## 1.3.8 — 2026-12-06

- Fix the `v1.3.7` 20-second regression on Apple Store version history and metadata lookups: remove `/wa/ent/download` from direct HTTP bypass and restrict direct bypass strictly to bodyless public `GET`/`HEAD` catalog requests so `XMLPayload` commerce POSTs are always plist-encoded by upstream `AppleMediaServices`.
- Fix `bag.xml` cache region-poisoning and truncation edge cases by only caching unscoped device bags without `X-Apple-Store-Front` or `Set-Cookie` headers.
- Remove the racy background Unicorn VM warm pool and `Do()` redirect-breaking bypass, and cap `asspp-sap-auth` worker concurrency to 1 with proper `warmup` readiness handshake, response ID validation, and abort cleanup to eliminate CPU/memory contention on 2-vCPU hosts.
- Route native version history directly through `nativeStore('versions')`, remove the duplicate `sendDownloadProduct` fallback in iOS version metadata lookup, reuse resolved CDN URLs across ZIP Range reads, and prevent stale `VersionHistory` cookie writebacks from clobbering rotated `nativeState`.

## 1.3.7 — 2026-12-06

- Bypass the redundant second `AppleMediaServices` VM on `ent/download` requests (which already carry Go-computed `X-Apple-AMD`, `kbsync`, and `X-Token` headers), cutting ~2.5-3s per version list, metadata, and download-info call.
- Pre-spawn and keep 1 warm `asspp-sap-auth --worker` alive on backend startup to eliminate first-request cold-start latency after restarts or idle periods.

## 1.3.6 — 2026-12-06

- Pre-warm up to 2 clean `AppleMediaServices` VMs in the background inside `asspp-sap-auth --worker` so Store requests pop a fresh VM with zero open latency and zero dirty-state reuse.
- Bypass ARM64 VM execution for public Apple catalog lookups (`uclient-api.itunes.apple.com`, `apps.apple.com`, `itunes.apple.com`) and CDN `transfer` requests, and cache `bag.xml` in-process for 10 minutes.
- Read historical IPA `Info.plist` metadata via native Node.js `/api/apple/version-metadata` after obtaining the signed package URL from `nativeStore`, eliminating 3-5 extra VM invocations per version lookup.
- Remove the unreliable Browser SAP mode selector from Account add/detail forms so accounts consistently use Server Anisette.

## 1.3.5 — 2026-12-06

- Fix fake auth-expiration (`2034`/`2042`) errors on downloads and version history for Server Anisette (`native`) accounts by restoring direct `nativeStore` execution instead of attempting unsigned browser Wisp Store requests first.

## 1.3.4 — 2026-12-06

- Use a hybrid fast Store path for Server Anisette (`native`) accounts: keep Server Anisette as the default sign-in method for reliable Apple 2FA authentication, while routing version history, version metadata, and download-info through the fast browser Wisp path first (with automatic native Store fallback when Apple requires AMD/native recovery).

## 1.3.3 — 2026-12-06

- Default new and legacy account sign-in to fast Browser SAP mode instead of server-side ARM64 Anisette emulation (~1-2s vs ~40s on VPS), with clear mode labels and no silent fallback.
- Redesign Account, Download, Product Detail, Version History, Package Detail, and Settings pages with unified button hierarchy, harmonized filter bar and segmented view toggle, `rounded-xl` cards, `tabular-nums` alignment, and WCAG AA contrast.

## 1.3.2 — 2026-12-06

- Refine overall UI visual hierarchy, contrast (WCAG AA+), spacing, and typography: replace purple-blue gradients on Home and Accounts with a restrained Apple developer-tool palette, add `tabular-nums` alignment for metrics/versions/progress, and unify `rounded-xl` cards and dashed empty-state containers.

## 1.3.1 — 2026-12-06

- Default locally uploaded IPAs to favorited (`favorite: true`) so they are excluded from automatic time and space cleanup unless explicitly unfavorited.
- Add persistent `--worker` mode to `asspp-sap-auth` and a pooled worker manager in the backend to keep runtime assets, profiles, and connections warm across Apple authentication, version lookup, metadata, purchase, and download requests.
- Add in-memory TTL caching and HTTP keep-alive for `/api/bag` and in-memory caching for resolved historical version metadata on the frontend.

## 1.3.0 — 2026-11-18

- Integrate the official Browser SAP implementation, authentication URL/retry fixes, shared download recovery and already-owned license feedback.
- Add explicit Browser SAP and Server Anisette account modes, with no silent fallback. Preserve GUIDs, 2FA continuity and encrypted account backups.
- Pin ipatool after v2.8.1 at 3b02b4c: current local Anisette provisioning, framework Store signing, delisted recovery, dynamic storefronts, purchase terms/storefront repair, range hardening and runtime performance fixes.
- Reuse native upstream Store operations in server mode; return rotated authentication state to the browser without server persistence.
- Show loading dialogs for sign-in, licenses, downloads and historical queries, including elapsed time and browser authentication retry status.
- Preserve existing shared packages, favorites, retention settings, saved regions and local IPA protection.


## 1.2.1 — 2026-10-29

- Persist normalized download storefront IDs and provenance with package records,
  including across restarts and public sharing without exposing owner identities.
- Show saved regions and region-specific App Store links on other devices;
  region filters include public packages. Missing/unrecognized regions show Unknown.
- Recover explicit storefront metadata from existing IPA files at startup.
  Devices with matching saved accounts also backfill missing regions in the
  background; account-derived regions are labelled as inferred in details.
- Preserve saved regions over later account changes. Keep favorites, sharing,
  original retention timestamps and local IPA protection unchanged.

## 1.2.0 — 2026-10-29

- Backport ipatool 7578671: when iOS catalogs confirm HTTP 404, allow one
  same-account redownload without a version pin. Keep identity checks, bounded
  requests, structured auth/license errors, and explicit historical version pins.
- Backport ipatool 1b9ff28: accept legacy iOS IPAs with a missing platform
  declaration. Reject empty, malformed, or incompatible declarations and wrong
  bundle IDs before publishing a downloaded package.
- Keep the server-side SAP login helper pinned at ipatool 2.7.0; retain favorites,
  14-day cleanup/grace, global visibility, local IPA gating and existing accounts.
- Show the package version on Home and Settings and expose it through settings.
  Shared app cards remain in Downloads and are removed from Home.
- Publish versioned/latest images only from version tags, with complete Linux
  frontend/backend/SAP validation required before the image build.

## 1.1.1 — 2026-10-20

- Read historical app version numbers from the selected IPA's main
  `Payload/*.app/Info.plist` using bounded HTTP Range requests, supporting XML
  and binary plists without downloading the complete IPA.
- Always use that ZIP entry's modification timestamp for historical dates.
  Ignore Store metadata and plist `releaseDate`/`ReleaseDate` fields, which can
  describe another version. Label the date as “IPA ZIP modified date” and show
  its UTC calendar date consistently across browser time zones.
- Match Go's ZIP timestamp handling for extended Unix, NTFS, and DOS timestamps,
  including unsigned Unix timestamps after 2038. Report unreadable metadata
  instead of substituting another date source.
- Record the required Codex author and committer identity in `AGENTS.md`.

Validation includes real ZIP fixtures with XML/binary plists, conflicting and
invalid release dates, ZIP timestamp formats, Range response and redirect
checks, and browser-side version query fallbacks. Frontend/backend unit suites,
TypeScript checks and production builds, plus Go helper tests/build are run.
Live Apple account downloads are outside the automated fixture tests.

## 1.1.0 — 2026-10-19

- Pin the SAP helper to the official ipatool 2.7.0 release.
- Add browser-side ent/download requests with native kbsync generation,
  account/device-scoped memory caching, and one-time rejected-cache recovery.
- Unify downloads and version queries around bounded volumeStore, redownload,
  and updateProduct fallbacks, preserving session cookies and historical versions.
- Resolve current iOS versions through enterprise and consumer catalogs,
  including the public App Store catalog fallback for Apple Arcade apps.
- Validate download app/version identity and prevent token-bearing requests
  from following redirects. Add bounded Store requests and cancellation guards.

Apple Store TLS continues to terminate in the browser through Wisp. The backend
kbsync operation receives only DSID and device ID and does not persist blobs.
Real-account Apple downloads and native StoreAgent execution require deployment
validation; automated protocol tests use fixtures and injected generators.
