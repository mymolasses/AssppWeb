# Changelog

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
