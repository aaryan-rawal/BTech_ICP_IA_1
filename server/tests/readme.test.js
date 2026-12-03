import { describe, expect, it } from 'vitest';
import { cleanReadme, isLikelyEnglish, readmeQuality } from '../src/services/readme.service.js';

describe('readme.service', () => {
  it('strips badges, HTML tags, comments, and collapses whitespace', () => {
    const raw = `
<!-- secret comment -->
[![Build Status](https://img.shields.io/github/actions/workflow/status/user/repo/ci.yml)](https://github.com/user/repo/actions)
![Coverage](https://codecov.io/gh/user/repo/branch/main/graph/badge.svg)
<div align="center">
  <h1>My Tool</h1>
  <p>Fast CLI utility &amp; library.</p>
</div>

## Installation
\`\`\`bash
npm install my-tool
\`\`\`
`;

    const cleaned = cleanReadme(raw);
    expect(cleaned).not.toContain('img.shields.io');
    expect(cleaned).not.toContain('codecov.io');
    expect(cleaned).not.toContain('<div');
    expect(cleaned).not.toContain('secret comment');
    expect(cleaned).toContain('My Tool');
    expect(cleaned).toContain('Fast CLI utility & library.');
    expect(cleaned).toContain('## Installation');
  });

  it('truncates cleaned README to at most 6000 characters', () => {
    const huge = 'word '.repeat(2500);
    const cleaned = cleanReadme(huge);
    expect(cleaned.length).toBeLessThanOrEqual(6000);
  });

  it('scores badges-only or empty READMEs as 0 and rich READMEs near 1.0', () => {
    expect(readmeQuality('')).toBe(0);
    expect(readmeQuality(null)).toBe(0);
    expect(
      readmeQuality(
        '[![NPM](https://img.shields.io/npm/v/foo.svg)](https://npmjs.com/package/foo)'
      )
    ).toBe(0);

    const rich = `# Project Alpha
![Screenshot](https://example.com/screen.png)

## Overview
${'This library solves distributed coordination cleanly. '.repeat(28)}

## Installation
\`\`\`bash
npm install project-alpha
\`\`\`

## Usage
Import and initialize the client.`;

    expect(readmeQuality(rich)).toBe(1);
  });

  it('distinguishes English prose from non-English or empty text', () => {
    expect(
      isLikelyEnglish(
        'This is an open-source CLI tool for parsing logs and generating fast terminal reports.'
      )
    ).toBe(true);
    expect(isLikelyEnglish('分散システムとコンセンサスアルゴリズムの個人メモです。テスト用の文章。')).toBe(
      false
    );
    expect(isLikelyEnglish('')).toBe(false);
  });
});
