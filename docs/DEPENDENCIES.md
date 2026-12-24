# 의존성과 라이선스

확인일: npm 의존성 2026-11-04(`@types/node`·ESLint·typescript-eslint 2026-12-02, Vite·Vitest·Prettier·Playwright 2026-12-06, 앱인토스 SDK 2026-12-21), CI action 2026-10-07, CrazyGames SDK 2026-10-21(광고 오류 코드 2026-12-16). 전이 의존성은 `package-lock.json` 기준이다.

| 구성                        | 고정 버전            | 라이선스                   | 역할                                 |
| --------------------------- | -------------------- | -------------------------- | ------------------------------------ |
| Phaser                      | 4.2.1                | MIT                        | 게임 런타임                          |
| TypeScript                  | 6.0.3                | Apache-2.0                 | 정적 타입 검사                       |
| Vite                        | 8.4.0                | MIT                        | 개발 서버·번들                       |
| Vitest                      | 5.1.2                | MIT                        | 단위 테스트                          |
| ESLint / @eslint/js         | 10.16.0 / 10.0.1     | MIT                        | 린트                                 |
| typescript-eslint           | 8.74.0               | MIT                        | TypeScript 린트                      |
| Prettier                    | 3.10.1               | MIT                        | 포맷                                 |
| @playwright/test            | 1.65.1               | Apache-2.0                 | 브라우저 E2E 테스트                  |
| @types/node                 | 26.6.11              | MIT                        | 도구 설정의 Node 타입                |
| CrazyGames HTML5 SDK        | v3 공식 CDN endpoint | CrazyGames Developer Terms | 플랫폼·광고·Data 저장                |
| @apps-in-toss/web-framework | 3.13.0               | Apache-2.0                 | 앱인토스 WebView SDK·`ait` 빌드 도구 |

### 런타임·SDK·실행 환경

- **npm 의존성**: 런타임 의존성은 Phaser와 앱인토스 SDK다. 앱인토스 SDK는 앱인토스 빌드에서만 번들에 들어간다(다른 대상은 `build:verify`가 확인). 나머지는 `devDependencies`다.
- **CrazyGames SDK**: 외부 스크립트(`https://sdk.crazygames.com/crazygames-sdk-v3.js`)로 로드하므로 npm·lockfile 변경은 없다. 공급자가 직접 갱신하는 v3 endpoint이므로 버전이 바뀌면 Preview에서 재검증한다.
- **광고 오류 코드 확인(2026-12-16)**: [Video ads 공식 문서](https://docs.crazygames.com/sdk/video-ads/)의 `adError` 코드는 `adsDisabled`·`unfilled`·`adblock`·`adCooldown`·`other`다. `adsDisabled`가 예전 `adsDisabledBasicLaunch`를 대체했으므로 Adapter는 두 이름을 모두 `unavailable`로 처리한다.
- **SDK 확인 기록(2026-10-21)**: v3 endpoint 유지와 실행 버전 **3.8.0**을 확인했다([SDK 공식 문서](https://docs.crazygames.com/sdk/intro/), [Developer Terms](https://files.crazygames.com/documents/developer_terms_20250818.pdf)).
  - 당시 식별값(버전 고정·무결성 강제 아님): `Last-Modified` `2026-10-12T07:32:41Z`, SHA-256 `d4c44671cafbb694a0fd054078303242681bdf1b5908d6fb9f766d1de3f25911`
- **Node.js와 CI**: 지원 범위는 `^22.13.0 || ^24.0.0 || >=26.0.0`, 권장 버전은 `.nvmrc`의 26(Active LTS)이다. CI는 `.nvmrc`(26)에서 `check`와 세 엔진 E2E를, Node 22.13.0과 24에서 `npm ci --engine-strict` 후 `npm run check`를 실행하며 `actions/checkout`·`setup-node`·`upload-artifact` 모두 v7을 사용한다.

## 2026-12-21 추가 — 앱인토스 SDK 3.13.0

- 앱인토스 빌드 대상을 위해 `@apps-in-toss/web-framework` **3.13.0**(npm `latest`, 2026-12-11)을 `dependencies`에 정확한 버전으로 추가했다. [SDK 3.x 마이그레이션 문서](https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x)가 WebView는 3.x를 쓰라고 안내한다.
- 코드는 3.13.0 타입 정의의 이름을 쓴다(`Ads.loadFullScreenAd`·`Ads.showFullScreenAd`·`Storage`·`SafeArea`·`Screen.close`·`graniteEvent`·`User.getAnonymousKey`·`Environment.environment`). 문서에 남은 예전 이름(`loadFullScreenAd`·`closeView`·`SafeAreaInsets`)은 3.x에서 사용 중단 표시가 붙었다. SDK는 import만으로는 부수효과가 없고, 토스 WebView 밖에서 호출하면 예외를 던지며, 브리지 호출에 timeout이 없어 템플릿이 timeout을 둔다.
- 전이 의존성은 lockfile 기준 134개가 늘었다. 대부분 빌드 도구 `@apps-in-toss/cli`(jscodeshift·Babel 등)에서 오며 번들에는 들어가지 않는다. 번들에 들어가는 것은 SDK 본체와 `@webview-bridge/web`·`valibot`·`semver`다(앱인토스 번들의 SDK 청크 약 65KB, gzip 20KB).
- `@apps-in-toss/ait-format` 1.0.0의 engines가 `node >=24`다. 템플릿 지원 범위(`^22.13.0`)보다 좁아 Node 22에서 `npm ci --engine-strict`가 실패하므로 CI의 Node 22.13.0 job은 engine 검사 없이 설치한다(24·26은 그대로 `--engine-strict`). 이 환경의 Node 22.24에서는 `ait build`까지 동작했지만 앱인토스 번들은 권장 Node(26)에서 만든다.
- `protobufjs`(전이 의존성)에 설치 스크립트가 있다. npm 11은 허용 목록에 없다고 경고만 하고 실행하지 않으며, 템플릿 빌드에는 필요하지 않았다.
- lockfile은 npm 11.21.3으로 갱신했고 전체 `npm audit`은 0건이다. 문제가 생기면 이 의존성을 빼고 `appsintoss` 대상만 쓰지 않으면 된다(다른 대상은 SDK를 import하지 않는다).

## 2026-12-06 갱신 — Dependabot dev-tools 그룹(#11)

- Vite 8.3.5 → **8.4.0**, Vitest 5.1.0 → **5.1.2**, Prettier 3.9.10 → **3.10.1**, Playwright 1.64.1 → **1.65.1**. 모두 minor·patch다.
- 전이 의존성은 rolldown 1.2.16 → 1.3.4, `@oxc-project/types` 0.156.0 → 0.160.0 등이 바뀐다.
- Playwright 브라우저도 바뀌므로 새 환경에서는 `npx playwright install chromium firefox webkit`을 다시 실행한다.
- 전체 `npm audit`은 0건이다. 문제가 생기면 위 이전 버전으로 되돌린다.

## 2026-12-02 갱신 — 권장 Node 26

- Node 26이 Active LTS(26.14.0, 2026-11-30)가 되어 `.nvmrc`를 24에서 **26**으로 올렸다. `engines`(`^22.13.0 || ^24.0.0 || >=26.0.0`)는 이미 26을 허용하며, lockfile의 모든 패키지 `engines.node`도 26을 허용한다.
- `@types/node`를 실행 Node major에 맞춰 24.19.2에서 **26.6.11**(2026-11-26)로 올렸다. 전이 의존성 `undici-types`는 7.24.6에서 8.9.0으로 바뀐다. Dependabot 제외 범위도 `>=27`로 올렸다.
- 22·24에서는 Node 26 전용 API가 타입 검사를 통과해도 실행되지 않을 수 있다. CI의 Node 22.13.0·24 job이 `check`로 이를 확인한다.
- lockfile은 Node 26.14.0(npm 11.21.3)으로 갱신했다. npm 12로 갱신하지 않는다.

### 같은 날 `npm audit` 정리

- 갱신 전 전체 `npm audit`은 10건(critical 1, moderate 9)이었다. 모두 개발 도구인 ESLint 계열의 전이 의존성에서 나왔다. `npm audit --omit=dev`는 갱신 전에도 0건이었다.
  - critical: `cross-spawn` 7.0.6([GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m), Windows에서 batch 파일 실행 시 명령 주입, `<7.1.0`)
  - moderate: `minimatch` 10.2.6([GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) `<11.0.1`, [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) `<=11.0.7`)와 이를 쓰는 ESLint·typescript-eslint 패키지 8건
- ESLint 10.14.0 → **10.16.0**, typescript-eslint 8.72.1 → **8.74.0**으로 올렸다. 두 패키지가 `minimatch@^11`을 쓰면서 lockfile이 `minimatch` 11.0.10, `cross-spawn` 7.1.2, `@eslint/config-array` 0.23.7, `brace-expansion` 5.1.2로 바뀌었다. 갱신 후 전체 `npm audit`은 0건이다.
- 새 전이 의존성 `@isaacs/nonrecursive-glob-match` 1.1.0(BlueOak-1.0.0, `minimatch`와 같은 라이선스)이 추가됐다.
- typescript-eslint 8.74.0의 peer 범위도 `typescript <6.1.0`이라 TypeScript 6.0.3 유지 근거는 같다.
- ESLint 10.16.0(2026-11-27)과 `cross-spawn` 7.1.x(2026-11-28~29)는 배포 1주 이내 버전이다. 문제가 생기면 ESLint 10.15.0으로 되돌린다. `cross-spawn`은 수정된 7.x가 7.1.x뿐이라 되돌리면 critical 항목이 다시 생긴다.

## 2026-11-04 갱신

- npm `latest` 기준으로 Vite 8.3.5, Vitest 5.1.0, ESLint 10.14.0, typescript-eslint 8.72.1, Prettier 3.9.10, Playwright 1.64.1로 올렸다. Phaser 4.2.1은 최신 안정판 유지(4.3.0은 master 미배포).
- Vitest 5.1.0(2026-11-02)과 ESLint 10.14.0(2026-10-30)은 배포 1주 이내 버전이라 문제 시 5.0.5 / 10.13.0으로 되돌린다.
- `@types/node`는 26에서 **24.x**로 내렸다. 실행 Node(당시 `.nvmrc` 24, 최소 22.13.0)에 없는 최신 API가 타입 검사에서 통과되지 않도록 막기 위해서다. `.nvmrc` major 상향 시 Dependabot 제외 범위와 함께 올린다(2026-12-02에 26으로 상향).
- **TypeScript 7.0.2 보류**: `typescript-eslint` 8.72.1의 peer 범위(`<6.1.0`) 때문에 6.0.3을 유지한다. 7 지원 시 함께 올리며 Dependabot도 major 갱신을 제외했다.
- `npm audit --omit=dev`는 0건이다. 전체 `npm audit`의 moderate 1건(GHSA-g3hv-75wg-m249)은 ESLint 계열 개발 도구의 `minimatch@10.2.6`에서 발생하며 상위 패키지가 `minimatch@11`을 허용하면 해소된다(`npm audit fix --force`는 ESLint를 깨뜨리므로 금지). 2026-12-02에 해소했다(위 항목).
- lockfile은 npm 11(당시 Node 24, 현재 Node 26)로 갱신한다(npm 10은 optional 패키지의 `libc` 필드를 삭제해 불필요한 diff 생성).
- Playwright 갱신 시 브라우저 버전도 바뀌므로 새 환경에서는 `npx playwright install chromium firefox webkit`을 다시 실행한다.
- `.github/dependabot.yml`이 npm과 GitHub Actions를 월 1회 PR로 제안한다. 병합 전에 아래 [업데이트 절차](#업데이트-절차)대로 검사하고 이 표를 갱신한다.

## Phaser 선택 근거

- [공식 릴리스](https://github.com/phaserjs/phaser/releases/tag/v4.2.1)와 npm `latest` 모두 4.2.1(2026-07-09)이며 현행 LTS 채널이 없어 정확한 버전으로 고정했다.
- v4는 렌더러가 크게 바뀌었으므로 Phaser 3 예제의 렌더링 코드는 설치된 타입과 소스로 확인한 뒤 사용한다.

## Asset과 서비스

- `public/assets/demo/`의 SVG와 `public/favicon.svg`는 직접 제작한 벡터 이미지다. 효과음(WAV)과 배경음은 사인파로 합성했고 배경음은 Ogg Vorbis와 AAC(m4a)로 압축해 두었다. 외부 이미지·음원·폰트 없이 시스템 폰트를 쓴다.
- CrazyGames SDK는 `sdk.crazygames.com`에서 로드하며 활성 환경의 플랫폼 이벤트·광고·Data 저장을 처리한다. 별도 결제·분석 SDK는 없다([CrazyGames 안내](CRAZYGAMES.md)).
- 파생 게임은 실제 사용하는 의존성·asset의 라이선스 고지와 SDK 약관을 직접 관리해야 한다.

## 업데이트 절차

1. 공식 changelog와 Node 지원 범위를 확인한다.
2. 정확한 버전으로 설치하고 `package-lock.json`을 함께 커밋한다.
3. `npm run check`, `npm run test:e2e`, `E2E_PREVIEW=1 npm run test:e2e`를 실행한다.
4. 이 표를 갱신하고, 실행한 검사와 결과는 PR 설명에 남긴다(파생 게임은 `docs/game/`에 기록).
