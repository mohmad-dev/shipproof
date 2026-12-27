import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkDocs } from '../src/checks/docs.js';

const tempDirs: string[] = [];

function createTempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'shipproof-docs-'));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('checkDocs', () => {
  it('flags missing README.md and LICENSE', () => {
    const dir = createTempDir();
    const findings = checkDocs(dir);
    const ids = findings.map((f) => f.id);
    expect(ids).toContain('docs.missing-readme');
    expect(ids).toContain('docs.missing-license');
    expect(ids).not.toContain('docs.missing-install-or-usage');
  });

  it('warns when README.md has neither an install nor a usage heading', () => {
    const dir = createTempDir();
    writeFileSync(
      join(dir, 'README.md'),
      [
        '# Example',
        '',
        'This ordinary prose mentions installation and usage.',
        '',
        '## UsageStats',
        '',
        '```markdown',
        '## Installation',
        '```',
        '',
        '    ## Usage',
      ].join('\n'),
    );

    const findings = checkDocs(dir).filter((f) => f.id === 'docs.missing-install-or-usage');

    expect(findings).toHaveLength(1);
    expect(findings[0]).toMatchObject({ check: 'docs', severity: 'warn', file: 'README.md' });
  });

  it.each(['## InStAlL', '## iNStAlLaTiOn', '### CLI UsaGe', 'Usage\n-----'])(
    'accepts a README.md with heading %s',
    (heading) => {
      const dir = createTempDir();
      writeFileSync(join(dir, 'README.md'), `# Example\n\n${heading}\n\nRun the example.\n`);

      expect(checkDocs(dir).map((f) => f.id)).not.toContain('docs.missing-install-or-usage');
    },
  );

  it('warns when the only matching heading is inside an HTML comment', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'README.md'), '# Example\n\n<!--\n## Usage\n-->\n');

    expect(checkDocs(dir).map((f) => f.id)).toContain('docs.missing-install-or-usage');
  });

  it.each([
    'Installation\nand deployment\n---',
    '~~~text\n<!--\n~~~\n\n## Usage',
    '<!--\n## Installation\n-->\n\n## Usage',
  ])('recognizes genuine headings in %s', (body) => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'README.md'), `# Example\n\n${body}\n`);

    expect(checkDocs(dir).map((f) => f.id)).not.toContain('docs.missing-install-or-usage');
  });

  it.each([
    '## Overview <!-- Usage -->',
    '## Overview [details](./usage.md)',
    'Installation happens elsewhere.\n***\n---',
  ])('warns when this Markdown has no visible matching heading: %s', (body) => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'README.md'), `# Example\n\n${body}\n`);

    expect(checkDocs(dir).map((f) => f.id)).toContain('docs.missing-install-or-usage');
  });

  it.each([
    '## Usage <!-- overview -->',
    '## <!-- overview --> Installation',
    '## [Usage](./details.md)',
  ])(
    'recognizes a visible heading keyword in %s',
    (heading) => {
      const dir = createTempDir();
      writeFileSync(join(dir, 'README.md'), `# Example\n\n${heading}\n`);

      expect(checkDocs(dir).map((f) => f.id)).not.toContain('docs.missing-install-or-usage');
    },
  );

  it('flags unresolved placeholders in README.md with exact line numbers', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
    writeFileSync(
      join(dir, 'README.md'),
      [
        '# Demo Tool',
        '',
        'Install via npm or check https://github.com/YOUR_USERNAME/demo',
        'Test count: [REPLACE_AFTER_PUBLISH: count]',
        'More documentation coming soon so this README exceeds one hundred characters cleanly.',
      ].join('\n'),
    );

    const findings = checkDocs(dir);
    const placeholderFindings = findings.filter((f) => f.id === 'docs.unresolved-placeholder');
    expect(placeholderFindings).toHaveLength(2);
    expect(placeholderFindings[0]?.line).toBe(3);
    expect(placeholderFindings[1]?.line).toBe(4);
  });

  it('warns when CHANGELOG.md is missing or empty', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'CONTRIBUTING.md'), '# Contributing\n');
    writeFileSync(join(dir, 'SECURITY.md'), '# Security\n');
    writeFileSync(join(dir, 'CODE_OF_CONDUCT.md'), '# Code of Conduct\n');
    writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
    writeFileSync(
      join(dir, 'README.md'),
      '# Clean Project\n\n## Usage\n\nComplete documentation explaining installation, CLI flags, API usage, and verification steps.\n',
    );

    const missingFindings = checkDocs(dir, { projectVersion: '1.0.0' });
    expect(missingFindings).toHaveLength(1);
    expect(missingFindings[0]?.id).toBe('docs.missing-changelog');
    expect(missingFindings[0]?.severity).toBe('warn');
    expect(missingFindings[0]?.message).toContain('CHANGELOG.md');

    writeFileSync(join(dir, 'CHANGELOG.md'), '   \n');
    const emptyFindings = checkDocs(dir, { projectVersion: '1.0.0' });
    expect(emptyFindings).toHaveLength(1);
    expect(emptyFindings[0]?.id).toBe('docs.missing-changelog');
    expect(emptyFindings[0]?.severity).toBe('warn');
  });

  it('warns when CHANGELOG.md exists without the current projectVersion', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'CONTRIBUTING.md'), '# Contributing\n');
    writeFileSync(join(dir, 'SECURITY.md'), '# Security\n');
    writeFileSync(join(dir, 'CODE_OF_CONDUCT.md'), '# Code of Conduct\n');
    writeFileSync(join(dir, 'LICENSE.md'), 'MIT License\n');
    writeFileSync(
      join(dir, 'README.md'),
      '# Clean Project\n\n## Usage\n\nComplete documentation explaining installation, CLI flags, API usage, and verification steps.\n',
    );
    writeFileSync(join(dir, 'CHANGELOG.md'), '## 0.9.0\n- Initial beta\n');

    const findings = checkDocs(dir, { projectVersion: '1.0.0' });
    expect(findings).toHaveLength(1);
    expect(findings[0]?.id).toBe('docs.changelog-stale');
    expect(findings[0]?.severity).toBe('warn');
  });

  it('passes when README.md, LICENSE, CONTRIBUTING.md, SECURITY.md, CODE_OF_CONDUCT.md, and matching CHANGELOG.md exist', () => {
    const dir = createTempDir();
    writeFileSync(join(dir, 'CONTRIBUTING.md'), '# Contributing\n');
    writeFileSync(join(dir, 'SECURITY.md'), '# Security\n');
    writeFileSync(join(dir, 'CODE_OF_CONDUCT.md'), '# Code of Conduct\n');
    writeFileSync(join(dir, 'LICENSE'), 'MIT License\n');
    writeFileSync(
      join(dir, 'README.md'),
      '# Clean Project\n\n## Usage\n\nComplete documentation explaining installation, CLI flags, API usage, and verification steps.\n',
    );
    writeFileSync(join(dir, 'CHANGELOG.md'), '## 1.0.0\n- Stable release\n');

    const findings = checkDocs(dir, { projectVersion: '1.0.0' });
    expect(findings).toHaveLength(0);
  });

  it('warns when CONTRIBUTING.md is in neither the project root nor .github', () => {
    const contributing = (dir: string) => checkDocs(dir).filter((f) => f.id === 'docs.missing-contributing');

    const missing = contributing(createTempDir());
    expect(missing).toHaveLength(1);
    expect(missing[0]?.severity).toBe('warn');
    expect(missing[0]?.check).toBe('docs');
    expect(missing[0]?.message).toContain('CONTRIBUTING.md');

    const inRoot = createTempDir();
    writeFileSync(join(inRoot, 'CONTRIBUTING.md'), '# Contributing\n');
    expect(contributing(inRoot)).toHaveLength(0);

    const inGithub = createTempDir();
    mkdirSync(join(inGithub, '.github'));
    writeFileSync(join(inGithub, '.github', 'CONTRIBUTING.md'), '# Contributing\n');
    expect(contributing(inGithub)).toHaveLength(0);
  });

  it('warns when SECURITY.md is in neither the project root nor .github', () => {
    const security = (dir: string) => checkDocs(dir).filter((f) => f.id === 'docs.missing-security');

    const missing = security(createTempDir());
    expect(missing).toHaveLength(1);
    expect(missing[0]?.severity).toBe('warn');
    expect(missing[0]?.check).toBe('docs');
    expect(missing[0]?.message).toContain('SECURITY.md');

    const inRoot = createTempDir();
    writeFileSync(join(inRoot, 'SECURITY.md'), '# Security\n');
    expect(security(inRoot)).toHaveLength(0);

    const inGithub = createTempDir();
    mkdirSync(join(inGithub, '.github'));
    writeFileSync(join(inGithub, '.github', 'SECURITY.md'), '# Security\n');
    expect(security(inGithub)).toHaveLength(0);
  });

  it('warns when CODE_OF_CONDUCT.md is in neither the project root nor .github', () => {
    const conduct = (dir: string) => checkDocs(dir).filter((f) => f.id === 'docs.missing-code-of-conduct');

    const missing = conduct(createTempDir());
    expect(missing).toHaveLength(1);
    expect(missing[0]?.severity).toBe('warn');
    expect(missing[0]?.check).toBe('docs');
    expect(missing[0]?.message).toContain('CODE_OF_CONDUCT.md');

    const inRoot = createTempDir();
    writeFileSync(join(inRoot, 'CODE_OF_CONDUCT.md'), '# Code of Conduct\n');
    expect(conduct(inRoot)).toHaveLength(0);

    const inGithub = createTempDir();
    mkdirSync(join(inGithub, '.github'));
    writeFileSync(join(inGithub, '.github', 'CODE_OF_CONDUCT.md'), '# Code of Conduct\n');
    expect(conduct(inGithub)).toHaveLength(0);
  });
});
