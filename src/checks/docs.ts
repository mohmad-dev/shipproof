import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Finding } from '../types.js';

const PLACEHOLDER_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'REPLACE_AFTER_PUBLISH', regex: /\[REPLACE_AFTER_PUBLISH[^\]]*\]/i },
  { label: 'YOUR_USERNAME', regex: /\bYOUR_USERNAME\b/ },
  { label: 'TODO:', regex: /\bTODO:/i },
  { label: 'TBD', regex: /\bTBD\b/ },
];

function hasInstallOrUsageText(text: string): boolean {
  const visible = text
    .replace(/<!--.*?-->/g, '')
    .replace(/\[([^\[\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1');
  return /\b(?:install(?:ation)?|usage)\b/i.test(visible);
}

function hasInstallOrUsageHeading(lines: string[]): boolean {
  let fence: string | undefined;
  let inComment = false;
  let paragraphMatches = false;

  for (const line of lines) {
    const fenceLine = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    const marker = fenceLine?.[1];
    if (fence) {
      if (marker?.startsWith(fence) && !fenceLine?.[2]?.trim()) fence = undefined;
      continue;
    }
    if (inComment || /^ {0,3}<!--/.test(line)) {
      inComment = !line.includes('-->');
      paragraphMatches = false;
      continue;
    }
    if (marker) {
      fence = marker;
      paragraphMatches = false;
      continue;
    }

    const atxHeading = /^ {0,3}#{1,6}[ \t]+(.*)$/.exec(line)?.[1];
    if (atxHeading !== undefined && hasInstallOrUsageText(atxHeading)) return true;

    const setextUnderline = /^ {0,3}(?:=+|-+)[ \t]*$/.test(line);
    if (setextUnderline && paragraphMatches) return true;

    const blockPrefix = /^ {0,3}(?:>|(?:[-+*]|\d+[.)])[ \t])/.test(line);
    const thematicBreak = /^ {0,3}(?:(?:\*[ \t]*){3,}|(?:_[ \t]*){3,}|(?:-[ \t]*){3,})$/.test(line);
    const paragraphLine =
      atxHeading === undefined && !setextUnderline && !blockPrefix && !thematicBreak && /^ {0,3}\S/.test(line);
    paragraphMatches = paragraphLine && (paragraphMatches || hasInstallOrUsageText(line));
  }
  return false;
}

export function checkDocs(targetDir: string, options: { projectVersion?: string } = {}): Finding[] {
  const findings: Finding[] = [];

  const readmePath = join(targetDir, 'README.md');
  if (!existsSync(readmePath)) {
    findings.push({
      id: 'docs.missing-readme',
      check: 'docs',
      severity: 'error',
      message: 'README.md is missing.',
      fixHint: 'Add a README.md documenting installation, usage, and verification.',
    });
  } else {
    const content = readFileSync(readmePath, 'utf8');
    if (content.trim().length < 100) {
      findings.push({
        id: 'docs.short-readme',
        check: 'docs',
        severity: 'warn',
        file: 'README.md',
        message: `README.md is too short (${content.trim().length} chars; expected >= 100 chars).`,
        fixHint: 'Document installation, quick start, and API/CLI examples in README.md.',
      });
    }

    const lines = content.split(/\r?\n/);
    if (!hasInstallOrUsageHeading(lines)) {
      findings.push({
        id: 'docs.missing-install-or-usage',
        check: 'docs',
        severity: 'warn',
        file: 'README.md',
        message: 'README.md has no installation or usage heading.',
        fixHint: 'Add an Installation or Usage heading with instructions for getting started.',
      });
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      for (const pattern of PLACEHOLDER_PATTERNS) {
        if (pattern.regex.test(line)) {
          findings.push({
            id: 'docs.unresolved-placeholder',
            check: 'docs',
            severity: 'error',
            file: 'README.md',
            line: i + 1,
            message: `Unresolved documentation placeholder (${pattern.label}) found in README.md.`,
            fixHint: 'Replace template placeholders with verified values before release.',
          });
        }
      }
    }
  }

  const hasLicense = existsSync(join(targetDir, 'LICENSE')) || existsSync(join(targetDir, 'LICENSE.md'));
  if (!hasLicense) {
    findings.push({
      id: 'docs.missing-license',
      check: 'docs',
      severity: 'error',
      message: 'LICENSE or LICENSE.md file is missing.',
      fixHint: 'Add an open-source LICENSE file (e.g., MIT).',
    });
  }

  const changelogPath = join(targetDir, 'CHANGELOG.md');
  if (!existsSync(changelogPath)) {
    findings.push({
      id: 'docs.missing-changelog',
      check: 'docs',
      severity: 'warn',
      message: 'CHANGELOG.md is missing.',
      fixHint: 'Add a CHANGELOG.md documenting release notes before shipping.',
    });
  } else {
    const changelog = readFileSync(changelogPath, 'utf8');
    if (changelog.trim().length === 0) {
      findings.push({
        id: 'docs.missing-changelog',
        check: 'docs',
        severity: 'warn',
        file: 'CHANGELOG.md',
        message: 'CHANGELOG.md is empty.',
        fixHint: 'Add release notes to CHANGELOG.md before shipping.',
      });
    } else if (options.projectVersion && !changelog.includes(options.projectVersion)) {
      findings.push({
        id: 'docs.changelog-stale',
        check: 'docs',
        severity: 'warn',
        file: 'CHANGELOG.md',
        message: `CHANGELOG.md does not mention current version ${options.projectVersion}.`,
        fixHint: `Add release notes for ${options.projectVersion} in CHANGELOG.md.`,
      });
    }
  }

  const hasContributing =
    existsSync(join(targetDir, 'CONTRIBUTING.md')) || existsSync(join(targetDir, '.github', 'CONTRIBUTING.md'));
  if (!hasContributing) {
    findings.push({
      id: 'docs.missing-contributing',
      check: 'docs',
      severity: 'warn',
      message: 'CONTRIBUTING.md is missing (looked in the project root and .github/).',
      fixHint: 'Add a CONTRIBUTING.md explaining setup, tests, and pull request rules.',
    });
  }

  const hasSecurity =
    existsSync(join(targetDir, 'SECURITY.md')) || existsSync(join(targetDir, '.github', 'SECURITY.md'));
  if (!hasSecurity) {
    findings.push({
      id: 'docs.missing-security',
      check: 'docs',
      severity: 'warn',
      message: 'SECURITY.md is missing (looked in the project root and .github/).',
      fixHint: 'Add a SECURITY.md explaining how to report a vulnerability privately.',
    });
  }

  const hasCodeOfConduct =
    existsSync(join(targetDir, 'CODE_OF_CONDUCT.md')) || existsSync(join(targetDir, '.github', 'CODE_OF_CONDUCT.md'));
  if (!hasCodeOfConduct) {
    findings.push({
      id: 'docs.missing-code-of-conduct',
      check: 'docs',
      severity: 'warn',
      message: 'CODE_OF_CONDUCT.md is missing (looked in the project root and .github/).',
      fixHint: 'Add a CODE_OF_CONDUCT.md describing expected community behavior.',
    });
  }

  return findings;
}
