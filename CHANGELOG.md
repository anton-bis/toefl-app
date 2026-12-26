# Changelog

## [1.11.0] - 2026-12-26

### Added

- The official-test library now includes the recent 2026 exam sets across reading, listening,
  speaking and writing, with their images and per-question audio available through content updates.

### Fixed

- Background license renewal checks now keep scheduling the next six-hour check, so a desktop
  install that stays open no longer stops renewing after the first check.
- Completed exam attempts are saved as a full snapshot before the database write, retried after a
  transient failure, and flushed before the window closes. A failed write no longer discards the
  final answers or reports success prematurely.
- Update notes containing out-of-range numeric character references no longer fail to parse and
  hide an otherwise valid application update.
- Restored the TPO-04 speaking avatar required by the runtime asset check, and corrected listening
  and speaking timestamps, transcripts and audio references in the updated question bank.

## [1.10.2] - 2026-10-17

### Added

- Official Tests can be sorted newest-first (default) or oldest-first with a toggle beside the panel
  title; the choice is remembered across restarts.
- A dismissible notice appears at the top of the window after a question-bank update is applied in
  the background (it auto-hides after six seconds and is suppressed during exams).

### Changed

- When a background content update lands while newest-first is selected, Official Tests returns to
  the first page so newly published exams are immediately visible. Practice/TPO ordering is
  unchanged (ascending).

## [1.10.1] - 2026-10-10

### Fixed

- Build a Sentence grading now tolerates sentence-final punctuation, contractions (`I'm` vs `I am`)
  and prompt literal words, so the correct order can be derived (and answers judged) even when the
  prompt's fixed words or punctuation differ from the stored answer. The writing parser now warns
  when a Build a Sentence item has no valid solution (content guard). Answer order resolution
  returns candidate indices, and the results view maps them back to the word bank.

## [1.10.0] - 2026-09-16

### Added

- Reading: new "Read an Article" daily-life subtype with its instruction and question help, used by
  the 2026-08 real exams. Numbered prompts that carry an answer block (click-the-sentence tasks) are
  now detected as questions.
- Speaking: a single exam file may now contain several "Listen and Repeat" and "Take an Interview"
  sections; each becomes its own task.
- Listening: lectures are recognized as academic talks, and task `subtitle:` lines are parsed as
  metadata (not rendered).
- Skills: the typing and vocabulary workspaces remember the page, scroll position and (for
  vocabulary) the selected subject, and the home page keeps its selected practice/official pages.

### Changed

- Writing: an exam may now contain several Write an Email and Academic Discussion questions. Each
  response question gets its own timer (Email 420s / Discussion 600s) and expires into the next
  question; response numbering is global across the exam (`Question N of total`) while Build a
  Sentence keeps its task-level timer and N-of-10 numbering. Old-format exams keep their previous
  labels and timing.
- Content schema minimum app version raised to 1.10.0 so clients older than this release do not
  install the incompatible August writing/reading formats.

### Content

- Adds the 2026-08-12 / 2026-08-19 / 2026-08-22 real exams (reading, listening, speaking, writing)
  and refreshes the 2026-01-27 / 2026-01-28 / 2026-02-10 speaking banks.

## [1.9.1] - 2026-09-10

### Added

- Reading daily-life tasks now support the "Read a Course Description" type introduced by the
  2026-02-28 real exam: the question instruction ("Read a course description") and the in-app
  question help copy are displayed. The task renders through the existing generic daily-life
  card, so no new layout was added.

## [1.9.0] - 2026-09-07

### Changed

- Question-bank (content) updates now download from Aliyun OSS first and fall back to the GitHub
  `content` branch automatically, so mainland users discover and install new real-exam packs
  without a proxy. The content-branch manifest carries an additive `ossUrl` per pack; every pack
  archive and the latest-manifest pointer are mirrored to
  `justtofu-downloads.oss-cn-hangzhou.aliyuncs.com/releases/content/`. `manifestId` is unchanged,
  so older clients keep working and the installed-content hash validation is untouched. OSS
  failures are retried once before falling back to GitHub; a broken OSS source never blocks content.
- Manual macOS DMG downloads (used when the auto-updater cannot install in place) also prefer the
  OSS mirror before the GitHub proxy fallback.
- Publish-side: `npm run content:publish` now mirrors changed archives plus the manifest to OSS
  (`--acl public-read`, never blocking the GitHub publish); a dispatchable `content-oss-mirror`
  workflow mirrors packs that still lack an `ossUrl` after any publish.

## [1.8.1] - 2026-09-05

### Changed

- Desktop update feed now points at the Aliyun OSS mirror for all installers; releases are
  mirrored to OSS automatically by the release pipeline. This version validates the
  mainland auto-update loop (electron-updater pulls from the OSS `releases/latest/` feed).

## [1.8.0] - 2026-09-05

### Added

- Serial number activation (License Protocol v1) now ships in this release: official real exams
  unlock with a code purchased on the Web platform (justtofu.com). Practice tests and skills stay
  free. Activation supports up to two devices, periodic refresh, unbind, and a 30-day offline grace.
- Desktop update feed (electron-updater) now points at the Aliyun OSS mirror
  (`releases/latest/`), giving mainland users direct downloads without a GitHub proxy. GitHub
  releases remain the single publish source; a mirror workflow syncs every release to OSS and
  publishes stable `*-latest.exe` / `*-latest.dmg` download links.
- Home page banner now links to the live Web platform (www.justtofu.com).

### Fixed

- Content pack ids are sanitized to `[a-z0-9-]` so GitHub uploads of same-day second-session
  question banks (e.g. `2026-02-08 (2)`) keep manifest URLs valid.

## [1.7.1] - 2026-08-22

### Highlights

- Rebuilt all four section results pages around concise, in-page answer review cards.
- Extended question-status visibility across reading, listening, speaking, and writing without weakening sequential test rules.
- Added the 2026-02-01 real-exam question bank (reading, listening, speaking, writing) with AI-narrated audio.

### Added

- 2026-02-01 real exam four-section question bank (Official Tests panel).
- Folded Module / Task answer cards showing the submitted answer and the correct answer where applicable.
- Results-page playback and transcripts for listening and speaking prompts, plus on-demand playback of recorded speaking responses.
- Status-only Questions panels for listening, speaking, Write Email, and Academic Discussion; these panels cannot navigate or mark questions.
- Reading and Listening results restore a per-question status grid (grey unanswered / green correct / red incorrect); clicking a cell scrolls to and expands the matching answer card.

### Changed

- Reading and Build a Sentence retain Questions-panel navigation within their valid Module / Task scope.
- Daily-life cards generalize title and page headings for any subtype (label / receipt / advertisement / notice / poster / instructions / form).
- Non-fill question prompts, answer choices, passages, and writing context use larger responsive type; Complete Words sizing remains unchanged.
- Results review uses compact typography and answer rows, keeps prompts and transcripts in the expandable summary instead of repeating them in the body, and balances Module, Task, question, and option spacing.
- Results expose only the 6-point display score while retaining question counts and accuracy.
- Segment audio can be paused and replayed from its exact start without playing beyond its configured end.
- Write an Email and Academic Discussion widen their prompt, context, and response containers (max-width 1600px, left column 42%) so lines hold more words and scroll less.

### Fixed

- Retaking a completed section now clears the in-memory session so it restarts from Question 1 instead of bouncing back to the results page.
- Electron refuses a dist bundle with absolute `/assets/...` paths (a stale `npm run build` without `ELECTRON=true`), showing an error dialog instead of a blank window.
- Closing the window no longer hangs when the renderer failed to load; flush is skipped until the renderer reports ready.
- Manual macOS updates accept the proxied absolute asset URLs published in `latest-mac.yml` (extracting the plain `.dmg` file name) instead of failing with "does not contain a valid DMG".

### Removed

- Removed the navigable result-page question grid that jumped back into the exam, the separate Review Answers / Detailed Review flow, and completed-attempt question-page navigation.
- Removed obsolete completed-page compatibility branches, read-only question props, answer-reveal styling, and related header actions.

## [1.7.0] - 2026-08-18

### Highlights

- Added the 2026-01-28 real-exam question bank (reading, listening, speaking, writing) with enhanced audio.
- Root-cause fixes for reading daily-life rendering: subtype-aware parsing and automatic title extraction.

### Added

- 2026-01-28 real exam four-section question bank (Official Tests panel).
- Reading parser now rejects unknown daily-life subtypes at parse time instead of silently mis-rendering them.
- Label / Receipt / Advertisement cards automatically use the first content line as their title; receipt keeps its date line in the body.
- Advertisement gets an explicit rendering branch with a grey header (matches label style).
- Social-media posts render inside the phone container (consistent with text-chain).

### Changed

- Listening and speaking audio are loudness-normalized and presence-enhanced (EQ + soft limit), keeping original durations and timestamps.
- Listening M2 Q6-7 conversation uses an AI-narrated audio track.

### Fixed

- Reading page instruction now shows "Read a label" / "Read a receipt" instead of falling back to "Read a passage".
- Electron production bundle is built with a relative asset base so the app no longer opens a blank window.

## [1.6.0] - 2026-08-16

### Highlights

- Added the 2026-01-27 real-exam question bank with AI-narrated per-question audio.
- Split the home catalog into Practice Tests and Official Tests panels.
- Restored missing listening/speaking audio for TPO-05/06/07.

### Added

- Official real-exam questions (TPO 01-27) with per-question AI audio (Edge TTS).
- Official Tests catalog panel; date-based exam folders are indexed alongside TPO folders.
- docs/question-submission-workflow.md and avatar-library conventions.

### Changed

- Speaking/listening parsers support per-question audio (whole-file + timestamps, or per-question files).
- Academic-discussion layout: professor avatar and student avatars rendered as images.
- Reading fixes: announcement passage no longer truncated by numbered lists; title metadata; paragraph-scoped phrase highlighting; complete-words blank counts follow answers.
- Results page navigation for grouped complete-words questions.

### Fixed

- Speaking exit/restart: recordingRepository.removeAttempt replaces the missing removeSession call.
- Listening and speaking section media referenced by markdown is now restored and packaged.

## [1.5.2] - 2026-07-27

### Fixed

- Restored finite audio durations and seeking for question prompts and recorded responses in packaged desktop builds.
- Allowed packaged renderer requests to load installed question-bank files through the secure custom content protocol.
- Kept question-catalog loading failures recoverable without reloading the app or downloading valid content again.

### Changed

- Renamed the reading completion task to “Fill in the missing letters,” removed its repeated passage introduction, and enlarged its desktop reading layout.
- Replaced the unstyled first-run question-bank status text with a responsive download, preparation, and retry experience.
- Refined question-bank wording and balanced the update notification's action and dismiss controls.

## [1.5.1] - 2026-07-26

### Highlights

- Reduced desktop download and build sizes without removing learning features or Chinese content support.

### Fixes

- Selected the correct Intel or Apple Silicon DMG when downloading a manual macOS update.

### Build and Packaging Improvements

- Stopped copying independently published question-bank media into Electron's intermediate `dist` directory.
- Kept only the actively used `en-US` Chromium locale; Chinese text, filenames, input methods, and native system dialogs remain provided by the operating system.
- Replaced the universal macOS package with smaller x64 and arm64 downloads and generated architecture-aware SHA-512 update metadata.

## [1.5.0] - 2026-07-26

### Highlights

- Separated the question bank from desktop installers into content-addressed GitHub Release packs.
- Added automatic first-launch installation and background question-bank updates with no user commands or manual content versions.
- Reworked desktop application updates around a persistent, retryable state model with automatic recovery after connectivity and power-state changes.

### Fixes

- Fixed compiled question metadata validation when opening exams from the home catalog.
- Kept the desktop header and navigation stable while scrolling the TPO content pane.
- Deferred validated content activation until an active exam closes and preserved usable local content across network failures.
- Made desktop update checks recover promptly after offline, minimized, and system-sleep periods without creating duplicate timers.
- Preserved update state across renderer reloads, added actionable retries, and saved current practice data before installing an app update.
- Prevented application installation while an exam is active, kept update notices out of exam screens, and bounded release-note content shown in the app.
- Coalesced overlapping checks, preserved downloaded-update state, and prevented update events from targeting a closed renderer.

### Build and Packaging Improvements

- Kept macOS releases available without a paid Apple account by downloading the DMG inside the app, verifying its SHA-512 hash, and opening it for prompted manual installation.
- Removed browser-facing repository links and packaged repository metadata while retaining GitHub-backed application and question-bank delivery.
- Added automatic macOS installation guidance to release notes and made unsigned builds explicit when no Apple credentials are configured.
- Updated vulnerable transitive build dependencies to patched versions without changing production runtime dependencies.

## [1.4.2] - 2026-07-18

### Highlights

- Refined exam and practice navigation, layouts, instructions, and results across the reading, listening, speaking, and writing sections.
- Added an extensible AI scoring foundation for speaking and writing while preserving the TOEFL scoring references.
- Made question content faster and safer to load and update, moved desktop learning data to SQLite, and reduced unnecessary renderer and background work.

### Fixes

- Corrected reading question numbering and kept passages stable while moving between questions.

### Build and Packaging Improvements

- Rebuilt release packaging for consistent Windows, Linux, and universal macOS artifacts, automatic updates, and SHA-256 verification.
- Moved bundled content outside the ASAR and made optional signing safe for universal macOS packaging.
- Simplified the application architecture, removed obsolete code and assets, and expanded automated coverage for the main runtime and release paths.

[Unreleased]: https://github.com/anton-bis/toefl-app/compare/v1.5.2...HEAD
[1.5.2]: https://github.com/anton-bis/toefl-app/compare/v1.5.1...v1.5.2
[1.5.1]: https://github.com/anton-bis/toefl-app/compare/v1.5.0...v1.5.1
[1.5.0]: https://github.com/anton-bis/toefl-app/compare/v1.4.2...v1.5.0
[1.4.2]: https://github.com/anton-bis/toefl-app/compare/v1.4.1...v1.4.2
