// 배포 대상별 빌드에 다른 대상의 SDK 코드가 섞이지 않았는지 확인한다(npm run build:verify 마지막 단계).
// 사용: node scripts/verify-platform-builds.mjs <빌드 폴더>  (그 안에 crazygames/ appsintoss/ standalone/)
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.argv[2];
if (!root) {
  console.error('usage: node scripts/verify-platform-builds.mjs <build dir>');
  process.exit(2);
}

// 각 SDK 코드에만 있는 표식. CrazyGames는 SDK 주소, 앱인토스는 SDK가 WebView에서 읽는 호스트 상수 이름.
const markers = {
  crazygames: 'sdk.crazygames.com',
  appsintoss: '__appsInTossConstants',
};
const expected = {
  crazygames: ['crazygames'],
  appsintoss: ['appsintoss'],
  standalone: [],
};

async function scripts(dir) {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return Promise.all(
    entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.js'))
      .map((entry) =>
        readFile(path.join(entry.parentPath, entry.name), 'utf8'),
      ),
  );
}

let failed = false;
for (const [target, included] of Object.entries(expected)) {
  const code = (await scripts(path.join(root, target))).join('\n');
  for (const [sdk, marker] of Object.entries(markers)) {
    const found = code.includes(marker);
    const want = included.includes(sdk);
    if (found !== want) {
      failed = true;
      console.error(
        `${target} build ${found ? 'contains' : 'is missing'} the ${sdk} SDK code (${marker})`,
      );
    }
  }
}
if (failed) process.exit(1);
console.log('Platform builds contain only their own SDK code.');
