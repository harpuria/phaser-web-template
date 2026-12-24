// 저장소 Markdown의 상대 링크·heading anchor와 README 버전 표기를 검사한다(npm run docs:check).
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const skip = new Set([
  '.git',
  'node_modules',
  'dist',
  'coverage',
  'test-results',
  'playwright-report',
]);

async function markdownFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(
    entries
      .filter((entry) => !skip.has(entry.name))
      .map((entry) => {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) return markdownFiles(file);
        return entry.name.endsWith('.md') ? [file] : [];
      }),
  );
  return nested.flat();
}

const withoutCode = (text) => text.replace(/^\s*```[\s\S]*?^\s*```/gm, '');

/** GitHub heading anchor 규칙의 근사치: 소문자, 기호 제거, 공백→하이픈. */
const slug = (heading) =>
  heading
    .trim()
    .toLowerCase()
    .replace(/[`*_]/g, '')
    .replace(/[^\p{L}\p{N}\- ]/gu, '')
    .replaceAll(' ', '-');

async function anchors(file) {
  const text = withoutCode(await readFile(file, 'utf8'));
  return new Set(
    [...text.matchAll(/^#+\s+(.*)$/gm)].map((match) => slug(match[1])),
  );
}

const errors = [];
const files = await markdownFiles(root);
for (const file of files) {
  const text = withoutCode(await readFile(file, 'utf8'));
  for (const [, link] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^[a-z]+:/.test(link)) continue;
    const [target, anchor] = link.split('#');
    const resolved = target ? path.resolve(path.dirname(file), target) : file;
    const where = path.relative(root, file);
    if (!existsSync(resolved)) errors.push(`${where}: missing ${link}`);
    else if (
      anchor &&
      resolved.endsWith('.md') &&
      !(await anchors(resolved)).has(anchor)
    )
      errors.push(`${where}: missing anchor ${link}`);
  }
}

// 파생 게임은 README와 package.json version을 자기 값으로 바꾸므로, 표기가 있을 때와 템플릿 저장소일 때만 비교한다.
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
const readme = await readFile(path.join(root, 'README.md'), 'utf8');
const expected = { Phaser: pkg.dependencies.phaser };
if (pkg.name === 'phaser-web-template')
  expected['Template Version'] = pkg.version;
for (const [label, want] of Object.entries(expected)) {
  const found = readme.match(new RegExp(`^${label}: (\\S+)`, 'm'))?.[1];
  if (found && found !== want)
    errors.push(`README.md ${label}: ${found} (expected ${want})`);
}

for (const error of errors) console.error(error);
console.log(
  `Checked ${files.length} Markdown files, ${errors.length} problems`,
);
if (errors.length > 0) process.exit(1);
