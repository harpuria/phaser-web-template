# 개발 안내

첫 실행은 [README](../README.md), 파일 위치는 [코드 지도](CODE_MAP.md)를 참고한다. 기능별 구현 방법은 [자주 하는 작업](HOWTO.md)에 있다. 이 문서는 데모 교체, 화면 구성, 검증, 배포를 다룬다(모든 경로·명령은 저장소 루트 기준).

## 데모를 내 게임으로 바꾸기

별 모으기 예제는 사용법 데모다. 아래 순서대로 작업하면 공통 기능을 유지한 채 내 게임으로 교체할 수 있다.

| 순서 | 파일                                        | 할 일                                                                                                                                                                       |
| ---- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | `docs/game/README.md`                       | 게임 개요·조작·저장 항목·배포 대상과 템플릿 출처(버전·commit)를 기록한다                                                                                                    |
| 1    | `src/config/game.ts`                        | `title`, `storagePrefix`, 해상도, `pixelArt`, `orientation`, `maxRenderScale`, `startScene`, `pausableScenes`, `locale`, `services.removeAdsProduct`를 맞춘다               |
| 2    | `package.json`, `index.html`                | 패키지 이름·`version`(게임 버전으로 사용), `<title>`·`description`·`theme-color`, `public/favicon.svg`를 수정한다                                                           |
| 3    | `src/game/assets.ts`                        | `assetKeys`·`queueAssets`를 내 게임 asset으로 교체하고 `public/assets/demo/`를 삭제한다                                                                                     |
| 4    | `src/game/save.ts`                          | 저장 schema를 정의한다(새 게임이면 `version: 1`부터 시작)                                                                                                                   |
| 5    | `src/game/session.ts`                       | 저장하지 않는 진행 상태(`Mode`, 점수 등)를 정의한다                                                                                                                         |
| 5-1  | `data/tuning.csv`, `src/game/data/index.ts` | 데모 수치 행을 지우고 내 게임 수치를 행으로 넣은 뒤 `tuningIds`를 맞춘다([게임 수치 조정하기](HOWTO.md#게임-수치-조정하기)). `config/tuning_overrides.json`은 `{}`로 비운다 |
| 6    | `src/game/strings.ts`                       | 지원 언어의 게임·UI 문구를 채우고 쓰지 않는 언어는 `locales`에서 뺀다                                                                                                       |
| 7    | `src/game/scenes.ts`                        | 내 게임 장면으로 교체한다(장면별 파일 분리 가능)                                                                                                                            |
| 8    | `src/main.ts`                               | `scene` 목록에 내 장면을 등록한다(`Boot`, `Preload`는 맨 앞 유지)                                                                                                           |
| 9    | `src/ui/Shell.ts`                           | HTML 메뉴·HUD를 교체하거나 삭제한다(아래 참고). `src/ui/system.ts`는 유지한다                                                                                               |
| 10   | `tests/e2e/`                                | `demo.spec.ts`를 내 게임 검사로 바꾸고 `ui.ts`의 테스트 계약(ID·`quickRound`·asset 경로·저장 키)을 맞춘다(아래 [E2E 테스트 계약](#e2e-테스트-계약))                         |

**Shell을 교체·삭제할 때**:

- `<div id="game">`과 크기를 가진 부모 요소를 만들고, 전체화면을 쓰면 `main.ts`의 `fullscreenTarget`(기본 `'stage'`)을 그 부모 ID에 맞춘다.
- 캔버스 컨테이너에 `SystemUi`를 연결하고 `app.onState`에서 `system.render()`를 호출한다. 조작 버튼에 `data-game-control`을 붙이면 조작 차단과 오류·일시정지·회전 안내가 그대로 동작한다([구조와 계약](ARCHITECTURE.md#html-ui-계약)).
- 보상형 광고·광고 제거 예시를 쓰지 않으면 해당 버튼과 `reward_bonus_seconds` 행, `session.bonusSeconds`를 함께 지운다.

### 새 게임 시작 시 지우거나 교체할 데모 파일

데모는 아래 파일에만 있다. 새 게임을 시작하면 이 목록만 정리하고, 목록에 없는 공통 기반(`src/core/`, `src/services/`, `src/scenes/`, `src/ui/system.ts`, `src/app.ts`, `src/main.ts`의 구성, `tests/unit/`·`tests/e2e/`의 계약 검사)은 그대로 둔다.

| 파일                                                      | 데모가 보여 주는 것                                                  | 새 게임에서                                        |
| --------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------- |
| `public/assets/demo/`, `src/game/assets.ts`               | 이미지·효과음·배경음 불러오기                                        | 폴더를 지우고 내 asset으로 교체                    |
| `src/game/scenes.ts`                                      | 시작 화면(`MenuScene`), 게임 화면(`GameScene`), 결과 화면, 중간 광고 | 내 장면으로 교체(장면별 파일로 나눠도 됨)          |
| `src/game/session.ts`                                     | 저장하지 않는 진행 상태(점수, 보상 보너스)                           | 내 게임 상태로 교체                                |
| `src/game/save.ts`                                        | 최고 점수·판 수 저장과 migration                                     | 내 저장 항목으로 교체(`version: 1`부터)            |
| `data/tuning.csv`, `src/game/data/index.ts`               | 판 길이·속도·점수·보상 보너스 수치                                   | 데모 행을 지우고 내 수치로 교체                    |
| `src/game/strings.ts`                                     | 게임·UI 문구(한국어·영어)                                            | 내 문구로 교체(`system` 그룹은 유지)               |
| `src/ui/Shell.ts`, `src/style.css`                        | HTML 버튼 줄·설정 창, 보상형 광고·광고 제거 버튼                     | 내 UI로 교체하거나 그대로 다듬어 사용              |
| `tests/e2e/demo.spec.ts`, `tests/e2e/ui.ts`               | 예제 흐름 검사, 요소 ID·asset 경로·저장 키                           | 내 게임 흐름으로 교체, `ui.ts`의 ID를 새 UI에 맞춤 |
| `tests/unit/` 중 데모 수치·문구를 쓰는 검사               | `presentation.test.ts`의 데모 함수·문구 검사                         | 내 게임 값으로 수정                                |
| `docs/game/README.md`, `index.html`, `public/favicon.svg` | 게임 개요, 페이지 제목·아이콘                                        | 내 게임 정보로 교체                                |

## 화면 크기와 전체화면

Phaser `Scale.EXPAND` 모드를 쓴다. `gameConfig`의 `width`×`height`(기본 960×540)가 **안전 영역**이며, 화면 비율에 따라 남는 영역까지 캔버스가 확장된다.

- 장면 `create()`에서 `centerSafeArea(this, gameConfig.width, gameConfig.height)`를 호출하면 안전 영역이 중앙에 온다(예제는 `background()` 내부 호출).
- 점수·버튼·플레이 영역 등 필수 요소는 안전 영역 좌표(`0..width`, `0..height`) 안에 두고, 배경과 반투명 오버레이는 바깥까지 넉넉히 그린다(예제 결과 화면은 3배 크기).

HTML 레이아웃(`Shell`, `src/style.css`)은 하나다. 단독 탭과 iframe(CrazyGames, itch.io) 모두 게임 카드(제목 줄 + 캔버스 + 버튼 줄)가 창 전체를 채우고 문서가 스크롤되지 않는다.

| 화면 조건                               | 레이아웃                                                      |
| --------------------------------------- | ------------------------------------------------------------- |
| 기본                                    | 위에 제목 줄(기록·상태), 아래에 버튼 줄                       |
| 가로 화면이면서 높이 500px 이하(휴대폰) | 제목 줄 숨김, 게임이 화면 높이를 모두 쓰고 버튼은 오른쪽 세로 |
| 터치 기기에서 권장 방향이 아닐 때       | 회전 안내가 게임 화면을 덮음(전체화면이 아니어도)             |

- 기록은 제목 줄과 설정 창에, 저장 상태·광고 제거·Mock 조절은 설정 창에 있다. 알림은 게임 화면 위에 잠깐 뜨고, 저장 문제가 있으면 설정 버튼에 표시점이 붙는다.
- 브라우저가 iframe의 로컬 저장소를 차단하면 제목 줄에 "저장 불가"가 뜬다. 이번 세션 기록은 설정 창에서 볼 수 있지만 새로고침하면 설정 변경과 함께 사라진다.
- 세로 게임은 `width: 540, height: 960, orientation: 'portrait'`로 바꾼다. 안내 문구와 전체화면 회전 안내도 이 값을 따른다.
- 전체화면 버튼은 지원 브라우저에서만 보인다. `#stage`에 조작 버튼이 포함되어 전체화면을 유지한 채 시작·일시정지·재시작·메뉴 이동이 가능하며, 권장 방향이 아니면 회전 안내가 뜬다.

### 렌더 배율

고해상도 화면에서 흐려지지 않도록 `안전 영역 × k` 픽셀로 렌더링하고 카메라를 `k`배 zoom한다. 장면 좌표계는 그대로 960×540 단위다.

- `k`는 시작 시 한 번 계산한다(`devicePixelRatio × 안전 영역 배율`을 0.25 단위로 반올림, `1..maxRenderScale`, `src/core/renderScale.ts`).
- 픽셀 아트 모드는 `k`를 정수로 올림하고 상한도 정수로 올림한다(터치 기기 1.5 → 2). 마지막 화면 맞춤은 브라우저가 부드럽게 줄여 도트 크기가 고르다. 실기기에서 도트가 번져 보이면 `?debug`로 `k`를 확인한다.
- 기본 상한은 PC 2, 터치 기기 1.5다. GPU 픽셀 수는 `k²`(1.5배 → 2.25배, 2배 → 4배)로 늘어난다.
- `centerSafeArea`를 호출한 장면에서는 이후 추가되는 `Text`가 자동으로 `k`배 해상도로 그려진다(`Graphics`는 기본 선명).
- 저사양 폰에서 프레임이 떨어지면 `maxRenderScale.mobile`을 1.25나 1로 낮춘다. 같은 Wi-Fi 휴대폰에서 Network 주소에 `?debug`를 붙이면 왼쪽 위 `render ×k · fps`로 확인할 수 있다.
- `k`는 전체화면 기준이므로 페이지 안의 작은 캔버스에서는 실제 표시 크기보다 크게 렌더링될 수 있다(예: PC 1920×1080에서 `k=2`, 표시 폭 약 1062px).

## 디버그와 오류

- 개발 서버에서 `?debug`를 붙이면 Arcade 물리 충돌 영역과 렌더 배율·FPS가 보인다(배포 빌드에서는 무시).
- `?round=5`로 예제 판 길이를 5초로 줄일 수 있다. E2E 테스트 계약이라 배포 빌드에서도 읽는다(판을 줄이기만 한다). 보상·랭킹을 늘릴 수 있는 조정값을 새로 만들면 `import.meta.env.DEV`일 때만 읽는다.
- 예기치 않은 예외와 Promise 거부는 `app.fail(message)`로 처리한다. 첫 오류를 유지한 채 플레이·오디오·SDK gameplay·입력·자동 저장을 멈추고 새로고침 안내를 띄운다.
- 광고·SDK·브라우저 확장 등 다른 origin 스크립트 오류는 콘솔 경고(`[External error ignored]`)만 남기고 게임을 멈추지 않는다([구조와 계약](ARCHITECTURE.md#시작과-정리)).

## 검증

| 명령                             | 내용                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `npm run check`                  | 린트, 포맷, 문서 링크, 단위 테스트, 타입 검사, 세 대상 빌드와 SDK 코드 분리 확인 |
| `npm run test:e2e`               | 개발 서버 기준 Chromium·Firefox·WebKit 및 Pixel 7 Chromium E2E                   |
| `E2E_PREVIEW=1 npm run test:e2e` | CrazyGames 배포 빌드 기준 E2E (`dist/` 보존)                                     |
| `npm run test:e2e:standalone`    | 자체 호스팅용 배포 빌드에서 SDK 미요청·로컬 저장·복원 테스트                     |
| `npm run test:sdk`               | 공식 CDN SDK local의 초기화·음소거·광고·저장 복원 테스트                         |

**테스트 실행 구조**:

- **빌드·포트 분리**: 테스트 빌드는 `dist/` 대신 `test-results/builds/`에 생성하며 기존 서버를 재사용하지 않는다(포트: 개발 E2E `4273`, 배포 E2E `4274`, standalone `4175`, 공식 SDK `4176`).
- **결과 및 워커**: 결과는 `test-results/` 하위(`e2e/dev/`, `e2e/preview/`, `standalone/`, `sdk/`)에 저장한다. CPU·GPU 경합을 줄이기 위해 기본 worker는 1개다.
- **CI**: `check`, 개발·배포 E2E, `standalone` 테스트, 앱인토스 `.ait` 빌드를 자동 실행하며 실패 시 trace·스크린샷을 보관한다. 공식 CDN 테스트는 `workflow_dispatch`의 `sdk_smoke`로 수동 실행한다([SDK 안내](CRAZYGAMES.md#검증-범위와-공식-문서)).
- **테스트 파일**: `contract`(저장 보호·asset 실패·오류 정지·전체화면), `crazygames`(SDK 경계), `embed`(iframe·단독 탭 배치), `responsive`(화면 크기별 배치), `demo`(예제 흐름·광고·언어)로 나뉘며 요소는 `ui.ts` ID로 찾는다.
- **브라우저 한계**: 공통 흐름은 Chromium·Firefox·WebKit에서 돌리고, CDP 터치(`tests/e2e/touch.ts`)는 Pixel 7 전용이다. WebKit·모바일 에뮬레이션은 실제 Safari·실기기 검증을 대체하지 못한다.

### E2E 테스트 계약

공통 검사(`contract`·`crazygames`·`embed`·`responsive`, `tests/standalone/`, `tests/sdk/`)는 요소를 `tests/e2e/ui.ts`로만 찾고, 데모가 아닌 아래 약속에 기대어 돈다. 데모를 내 게임으로 바꿀 때 이 약속을 지키면 공통 검사를 고치지 않고 쓸 수 있다.

1. **요소 ID**: `ui.ts`의 ID를 새 UI에 맞춘다. 검사 파일에는 `#id`를 직접 쓰지 않는다.
2. **플레이 흐름**: `play`를 누르면 `mode`(`#mode-label`)가 `PLAYING`, 판이 끝나면 `RESULT`가 되고 `rounds`가 1 늘어난다.
3. **짧은 판**: `quickRound(초)` 주소로 열면 그 시간 안에 판이 끝난다. 데모는 `?round=초`(`roundMs`)로 구현했고 배포 빌드 검사(`E2E_PREVIEW=1`)도 쓰므로 배포 빌드에서도 읽는다. 판 길이가 없는 게임은 `quickRound`가 같은 효과를 내는 주소를 돌려주도록 바꾼다.
4. **쓰지 않는 기능**: 보상형 광고·광고 제거 버튼을 지웠다면 `crazygames.spec.ts`와 `tests/sdk/`에서 그 버튼(`reward`·`purchase`)을 쓰는 검사를 함께 지운다. 검사를 통과시키려고 기대값을 느슨하게 바꾸지 않는다.

`demo.spec.ts`는 데모 흐름(점수·보상 보너스·언어)만 보는 예시라 내 게임 검사로 교체한다.

실제 iPhone·Android에서는 아래 항목을 직접 확인하고 기기·OS·브라우저·결과를 기록한다.

- 터치 이동, 전체화면 지원 여부, 전체화면 내 일시정지·재시작
- 세로/가로 회전, 주소창 높이 변화, 노치와 버튼 가림 여부
- 첫 터치 후 오디오 시작, 백그라운드 복귀·광고 종료 후 오디오 재개
- 10분 이상 플레이 중 FPS·발열·메모리·입력 반응, 저장 복원

## 정적 배포

```bash
npm ci
npm run check
npm run build:standalone # 자체 호스팅용 최종 빌드 (CrazyGames 제출은 build:crazygames)
npm run preview          # 배포 전 dist 로컬 확인
```

배포 대상(`--mode` 또는 `VITE_PLATFORM`) 없이 `npm run build`를 실행하면 중단된다. 자체 호스팅에 CrazyGames 빌드를 올리면 광고 차단기 등으로 SDK가 막힐 때 저장이 실패하기 때문이다.

- `dist/` 전체(음원 포함)를 정적 서버에 올린다. `base: './'` 설정으로 하위 경로(`/my-game/`)와 itch.io(zip)에도 그대로 배포되며, iframe 안에서도 같은 전체 화면 배치로 열린다.
- CrazyGames 제출은 [CrazyGames 안내](CRAZYGAMES.md)를 따른다(기본 Basic Launch, Full Launch 승인 후 광고 활성화).
- 앱인토스 제출은 `npm run build:appsintoss`가 만든 `.ait` 파일을 쓴다([앱인토스 안내](APPSINTOSS.md)).
- `.env.local`의 `VITE_PLATFORM`으로 기본 대상을 정할 수 있다. 잘못된 값이거나 전용 명령의 `--mode`와 충돌하면 빌드가 중단되며, [Vite mode 규칙](https://vite.dev/guide/env-and-mode)상 `preview` 시점에 대상이 바뀌지는 않는다.
- 클라이언트 라우터가 없어 SPA rewrite 설정은 불필요하다. `index.html`을 파일로 직접 열지 말고 HTTP 서버로 연다.
- 해시가 붙은 JS·CSS는 장기 캐시해도 된다. `index.html`과 고정 이름 음원은 업데이트 시 캐시를 갱신한다.
- 환경 변수는 `.env.example`을 참고한다. `VITE_*` 값은 번들에 노출되므로 비밀키를 넣지 않는다.

## 출시 점검표

### 공통 점검

- [ ] `src/config/game.ts`의 `title`·`storagePrefix`와 `package.json`의 이름·버전, `index.html`의 제목·설명, `public/favicon.svg`가 게임 값이다.
- [ ] [데모 파일](#새-게임-시작-시-지우거나-교체할-데모-파일)을 모두 지우거나 교체했다.
- [ ] `npm run check`와 E2E를 통과했고, 배포 대상을 지정한 명령으로 최종 빌드를 만들었다.
- [ ] 신규 사용자 상태와 기존 저장 데이터 migration, 새로고침 후 저장 복원을 확인했다.
- [ ] 위 [검증](#검증)의 실제 iPhone·Android 항목을 확인했다.
- [ ] Mock 광고·결제의 성공이 실제 보상이나 거래로 처리되지 않는다.

### 플랫폼별 점검

- [ ] **CrazyGames:** [CrazyGames 점검](CRAZYGAMES.md#출시-점검표)을 마쳤다.
- [ ] **앱인토스:** [앱인토스 점검](APPSINTOSS.md#출시-점검표)을 마쳤다.
- [ ] **자체 호스팅·itch.io:** 실제 배포 주소(하위 경로·iframe 포함)에서 실행과 저장을 확인했고, `index.html`의 캐시 갱신을 확인했다.

### 기록할 것

[게임 문서](game/README.md)의 "검증·출시 기록"에 아래 내용을 남긴다.

- [ ] 날짜, 게임 버전과 commit, 사용한 엔진·도구 버전
- [ ] 직접 확인한 기기·OS·브라우저와 결과
- [ ] 확인하지 못한 항목과 이유
- [ ] 배포 대상과 빌드 명령, 플랫폼 요건을 다시 확인한 날짜

## 문제 해결

| 증상                                    | 확인 사항                                                                               |
| --------------------------------------- | --------------------------------------------------------------------------------------- |
| 빈 화면 또는 로딩 실패                  | 개발자 도구 Network 탭에서 asset 404·JS 오류 확인, HTTP 서버 실행 여부 확인             |
| 소리가 나지 않음                        | 플레이 버튼 클릭(사용자 상호작용) 여부, 브라우저·OS 음소거, 게임 음량 확인              |
| "저장 보호 모드" 표시                   | 손상 또는 미래 버전 데이터다. 필요하면 개발자 도구에서 백업 후 설정에서 초기화          |
| 휴대폰에서 접속 불가                    | 같은 Wi-Fi 연결, PC 방화벽, 터미널의 Network 주소 확인                                  |
| 방향키로 이동되지 않음                  | 게임 화면 클릭으로 포커스 부여, 설정 창·일시정지 상태 확인                              |
| 게임패드가 인식되지 않음                | 연결 후 버튼을 한 번 눌러야 브라우저가 게임패드를 인식한다                              |
| 배포 환경에서 광고·결제가 `unavailable` | CrazyGames Basic Launch, 광고 차단·빈 광고, 미지원 결제 확인([SDK 안내](CRAZYGAMES.md)) |
| `npm run dev`에서 "저장 불가" 표시      | 외부 네트워크 차단으로 SDK 로드 실패. `npm run dev:standalone`으로 실행                 |
| `npm run build`가 중단됨                | 배포 대상 명령(`build:crazygames`·`build:appsintoss`·`build:standalone`) 사용           |
| 문구가 예상과 다른 언어로 표시됨        | 브라우저 언어를 자동 감지한다. `gameConfig.locale`로 특정 언어에 고정 가능              |
