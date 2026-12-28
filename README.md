# ShipProof

Zero-dependency pre-ship release readiness gate, secret/manifest/CI auditor, and verifiable SHA-256 proof receipt generator for Node.js, TypeScript, and PHP/Composer repositories.

[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](package.json)

## Why ShipProof?

Packages break right at release time for predictable reasons:

- Uncommitted files or detached `HEAD` slipping into a tag/publish.
- `package.json` or `composer.json` missing `main`/`bin`/`types` build outputs, invalid SemVer, or missing metadata.
- Unresolved template placeholders or draft markers left in `README.md`, or missing `LICENSE`.
- Committed `.env` files, `APP_DEBUG=true`, leftover `debugger;` statements, or leaked API tokens.
- Missing CI configuration or automated tests.

**ShipProof** audits all five gates in one offline, zero-dependency CLI & library call and produces a deterministic `sha256` receipt (`pretty`, `json`, `markdown`, or `sarif` 2.1.0).

## Quick Start

```bash
# Run directly with npx
npx @mohmad-dev/shipproof check .

# Or install as a dev dependency
npm install -D @mohmad-dev/shipproof
```

Initialize an optional config file (`shipproof.config.json`):

```bash
npx @mohmad-dev/shipproof init
```

## CLI Usage

```text
shipproof check [dir] [options]   Audit a repository and print a release receipt (default command)
shipproof init [dir]              Create a default shipproof.config.json in [dir]
```

| Option | Description | Default |
| :--- | :--- | :--- |
| `-f, --format <type>` | Output format: `pretty`, `json`, `markdown`, or `sarif` | `pretty` |
| `-o, --output <file>` | Write the formatted receipt to a file | — |
| `-c, --config <file>` | Custom config file path | `shipproof.config.json` |
| `--strict` | Fail on warnings as well as errors | `false` |
| `--allow-dirty` | Downgrade uncommitted git changes from `error` to `warn` | `false` |
| `--skip <checks>` | Comma-separated checks to skip: `git,manifest,docs,security,ci` | — |
| `--run <command>` | Run a verification command and include its exit code/timing in the receipt (repeatable) | — |
| `-v, --version` | Print version | — |
| `-h, --help` | Show CLI help | — |

### Examples

```bash
# Run full check including test and build verification commands
shipproof check . --run "npm test" --run "npm run build" --format markdown --output shipproof-receipt.md

# Generate SARIF 2.1.0 for GitHub Code Scanning
shipproof check . --format sarif --output shipproof.sarif

# Allow dirty working tree during local pre-commit inspection
shipproof check . --allow-dirty
```

## Programmatic API

```ts
import { runShipProof, formatMarkdown, formatSarif } from '@mohmad-dev/shipproof';

const receipt = runShipProof('.', {
  strict: true,
  commands: ['npm test', 'npm run build'],
});

if (!receipt.passed) {
  console.error(formatMarkdown(receipt));
  process.exit(1);
}

console.log('Verified receipt hash:', receipt.receiptHash);
```

## GitHub Action

Use the bundled composite action (`action.yml`) in `.github/workflows/release-gate.yml`:

```yaml
name: Release Gate

on:
  pull_request:
    branches: [main]

jobs:
  shipproof:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: mohmad-dev/shipproof@v1.0.0
        with:
          format: markdown
          strict: 'true'
```

## GitLab CI

There is no published GitLab component; run the CLI directly in a
`.gitlab-ci.yml` job and keep the receipt as an artifact:

```yaml
shipproof:
  image: node:22
  script:
    - npx --yes @mohmad-dev/shipproof check . --strict --format markdown --output shipproof-receipt.md
  artifacts:
    when: always
    paths:
      - shipproof-receipt.md
```

`--strict` fails the job on warnings as well as errors; drop it if you
only want errors to block the pipeline. Swap `markdown` for `sarif`
(and the output filename) if you prefer a SARIF receipt.

## Checks Performed

1. **Git (`git`)**: Verifies clean working tree, named branch (warns on detached `HEAD`), and valid commit history.
2. **Manifest (`manifest`)**: Validates `package.json` (SemVer, `name`, `description`, `license`, `repository`/`homepage`, `main`/`module`/`types`/`bin`, and `files`) and `composer.json` (`vendor/package` naming, `description`, `license`).
3. **Docs (`docs`)**: Checks `README.md` presence and minimum length, warns when it has no Markdown heading containing Install, Installation, or Usage (case-insensitive), catches unresolved template placeholders, ensures `LICENSE`/`LICENSE.md` exists, warns when `CHANGELOG.md` is missing or empty, warns when `CONTRIBUTING.md`, `SECURITY.md`, or `CODE_OF_CONDUCT.md` is in neither the project root nor `.github/`, and verifies `CHANGELOG.md` mentions the current version when present.
4. **Security (`security`)**: Flags committed `.env*` files (allowing `.env.example`, `.env.sample`, `.env.template`, `.env.dist`), `APP_DEBUG=true` in non-example env files, leftover `debugger;` statements in `src/`, and high-confidence secret patterns (AWS, GitHub, Stripe, Slack, PEM private keys) with automatic redaction (`****` masked).
5. **CI & Tests (`ci`)**: Verifies a GitHub Actions workflow (`.github/workflows/*.yml` or `.github/workflows/*.yaml`) or a root GitLab CI file (`.gitlab-ci.yml` or `.gitlab-ci.yaml`) exists, and checks for automated test files.

## Sample Outputs

### Pretty Receipt

```text
ShipProof v1.0.0 — PASS
Target:  @mohmad-dev/shipproof@1.0.0
Git:     main @ a1b2c3d (clean)
Summary: 0 error(s), 0 warning(s), 0 info(s)
Receipt: sha256:9c8e...
```

### JSON & SARIF 2.1.0

- `--format json` outputs the full `ShipProofReceipt` object including `summary`, `findings`, `commands`, and deterministic `receiptHash`.
- `--format sarif` outputs OASIS SARIF 2.1.0 JSON compatible with GitHub Code Scanning.

## Verification

Verified locally with `tsc --noEmit`, `tsup` dual ESM/CJS/DTS build, and Vitest (`6` test files, `22` passing tests).

## Related packages

- [`@mohmad-dev/webhook-verify`](https://www.npmjs.com/package/@mohmad-dev/webhook-verify) — webhook signature verification for Stripe, GitHub, Shopify, Slack & more (Edge-ready)
- [`@mohmad-dev/rtlguard`](https://www.npmjs.com/package/@mohmad-dev/rtlguard) — RTL / CSS logical-properties / bidi checker for CI (Next.js, React, Laravel)
- [`@mohmad-dev/bidi-guard`](https://www.npmjs.com/package/@mohmad-dev/bidi-guard) — Arabic i18n & bidi QA for CI: locale drift, CLDR plurals, digit mix-ups
- [`@mohmad-dev/egypt-id-js`](https://www.npmjs.com/package/@mohmad-dev/egypt-id-js) — parse & validate 14-digit Egyptian National IDs (الرقم القومي)
- [`@mohmad-dev/arabic-helpers-js`](https://www.npmjs.com/package/@mohmad-dev/arabic-helpers-js) — Arabic text & Egyptian/Saudi data helpers: phones, dates, slugs, EGP money, plurals

## License

[MIT](LICENSE) © 2026 mohmad-dev
