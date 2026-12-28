# Changelog

## [1.5.1] - 2026-12-29

### Fixed

- Dual ESM/CJS types in the `exports` map (`import` -> `dist/index.d.ts`,
  `require` -> `dist/index.d.cts`), so CommonJS TypeScript consumers under
  `moduleResolution: node16`/`nodenext` get CJS-flavored declarations.
- Added `sideEffects: false` so bundlers can tree-shake safely.

## [1.5.0] - 2026-12-29

### Added

- Docs check warns (`docs.missing-install-or-usage`) when README.md has
  no Installation or Usage heading (#13).
- GitLab CI example (#18).

### Fixed

- `SHIPPROOF_VERSION`, the CLI `--version` output, and receipt versions
  now derive from `package.json` instead of a hardcoded copy that had
  drifted (1.4.0 reported while the package was 1.4.1).

## v1.4.1 — 2026-12-28

- Docs/metadata: expanded npm keywords and description, and added
  Related packages cross-links for discoverability. No runtime changes.

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).


## [1.4.0] - 2026-12-27

### Added

- Release checks: lockfile, engines/packageManager, scripts, repository URLs, license consistency, and publish config.

### Fixed

- The missing-CI-workflow finding now names every recognized CI config. Thanks @SaltGardenia for this contribution in #17!

## [1.3.0] - 2026-12-27

### Added

- Warn when SECURITY.md is missing. Thanks @karabarez for this contribution in #8!
- Warn when CODE_OF_CONDUCT.md is missing. Thanks @senarais for this contribution in #10!

## [1.2.0] - 2026-12-26

### Added

- Warn when CONTRIBUTING.md is missing. Thanks @karabarez for this contribution in #6!

## [1.1.0] - 2026-12-25

### Added

- GitLab CI config detection. Thanks @gavloz-dev for this contribution in #3!
- Warn on missing or empty `CHANGELOG.md`. Thanks @Akash-C17 for this contribution in #4!

## [1.0.0] - 2026-12-24

### Added

- Initial release.
