// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const SOURCE_ROOT = path.resolve(process.cwd(), 'src');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const fullPath = path.join(dir, entry);
    if (statSync(fullPath).isDirectory()) return sourceFiles(fullPath);
    if (!/\.(ts|tsx)$/.test(entry) || /\.test\.(ts|tsx)$/.test(entry)) return [];
    return [fullPath];
  });
}

describe('static dangerous-sink scan', () => {
  it('finds no HTML injection, eval, dynamic code, document.write or postMessage sinks in app source', () => {
    const forbidden: Array<{ name: string; pattern: RegExp }> = [
      { name: 'dangerouslySetInnerHTML', pattern: /\bdangerouslySetInnerHTML\b/ },
      { name: 'innerHTML assignment', pattern: /\.(?:innerHTML|outerHTML)\s*=/ },
      { name: 'document.write', pattern: /\bdocument\.write(?:ln)?\s*\(/ },
      { name: 'eval', pattern: /(?:^|[^.\w])eval\s*\(/ },
      { name: 'new Function', pattern: /\bnew\s+Function\s*\(/ },
      { name: 'postMessage', pattern: /\bpostMessage\s*\(/ },
      { name: 'console.log', pattern: /\bconsole\.log\s*\(/ },
      { name: 'window.open', pattern: /\bwindow\.open\s*\(/ },
      { name: 'javascript URL', pattern: /javascript:/i },
    ];

    const findings: string[] = [];
    for (const file of sourceFiles(SOURCE_ROOT)) {
      const relative = path.relative(SOURCE_ROOT, file).replaceAll('\\', '/');
      const content = readFileSync(file, 'utf8');
      for (const { name, pattern } of forbidden) {
        if (pattern.test(content)) findings.push(`${relative}: ${name}`);
      }
    }

    expect(findings).toEqual([]);
  });

  it('keeps dynamic imports literal so code cannot be selected by user input', () => {
    const dynamicImports: string[] = [];
    for (const file of sourceFiles(SOURCE_ROOT)) {
      const relative = path.relative(SOURCE_ROOT, file).replaceAll('\\', '/');
      const content = readFileSync(file, 'utf8');
      for (const match of content.matchAll(/\bimport\s*\(/g)) {
        const next = content.slice(match.index ?? 0, (match.index ?? 0) + 80);
        if (!/^import\s*\(\s*['"`]/.test(next)) dynamicImports.push(`${relative}: ${next.split('\n')[0]}`);
      }
    }
    expect(dynamicImports).toEqual([]);
  });
});
