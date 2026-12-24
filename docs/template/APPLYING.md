# 템플릿 적용 절차

이 템플릿으로 새 게임을 시작하거나, 이후 템플릿 버전을 올릴 때 따르는 절차다. 버전별 변경은 [변경 기록](CHANGELOG.md)을 참고한다.

템플릿 저장소: <https://github.com/harpuria/phaser-web-template> (버전 0.5.0)

## 새 게임 시작하기

아래 중 하나로 git 이력 없이 템플릿 파일만 가져온다.

```bash
# 저장소가 GitHub 템플릿이면: 웹에서 "Use this template" 선택
npx degit harpuria/phaser-web-template my-game   # 공개 저장소일 때
git clone --depth 1 https://github.com/harpuria/phaser-web-template my-game && rm -rf my-game/.git
```

초기 설정 순서:

1. `npm ci` 후 `npm run dev`로 데모 실행을 확인한다(오프라인 환경은 `npm run dev:standalone`).
2. [게임 문서](../game/README.md)에 게임 개요를 적고, **출처** 표에 저장소 URL·버전·commit hash·적용 날짜를 기록한다.
3. [교체 체크리스트](../DEVELOPMENT.md#데모를-내-게임으로-바꾸기)를 따라 이름·저장 키·문구·장면·asset·UI를 바꾼다. CrazyGames 입점 게임은 [SDK 안내](../CRAZYGAMES.md)의 Progress Save와 gameplay 신호 연결도 확인한다.
4. `npm run check`와 E2E 테스트를 실행한다. 공통 검사(`contract`·`crazygames`·`embed`·`responsive`)를 그대로 쓰려면 `tests/e2e/ui.ts`의 테스트 계약(요소 ID, 시작→플레이→결과 흐름, `quickRound`로 판을 짧게 끝내기)을 새 게임이 지켜야 한다. 쓰지 않는 기능(예: 보상형 광고)의 검사는 지운다([E2E 테스트 계약](../DEVELOPMENT.md#e2e-테스트-계약)).

기존 프로젝트에 병합할 때는 파일을 덮어쓰지 말고 필요한 `core/`·`services/` 모듈만 가져온다.

## 템플릿 버전 업데이트

1. 기록해 둔 commit과 최신 템플릿의 diff에서 `core/`, `services/`, `scenes/`, 관련 테스트만 검토한다.
2. 게임의 `config/`, `game/`(schema·규칙), UI, `docs/game/`은 유지한다.
3. 저장 schema에 영향이 있으면 migration 테스트를 추가하고, [게임 문서](../game/README.md)의 템플릿 버전·commit을 갱신한다.

### 버전별 업그레이드 참고

- **CrazyGames 연동 추가 시**: `App` 생성 전에 `createPlatform()` 완료를 기다린다. 이미 입점한 게임의 로컬 데이터는 별도 SDK Data 이관이 필요하다.
- **앱인토스 대상 추가 시**: `src/services/appsintoss*`, `src/core/backNavigation.ts`, `apps-in-toss.config.ts`, `scripts/verify-platform-builds.mjs`를 가져오고 `bootstrap.ts`·`platform.ts`·`app.ts`(`storageKeys`, `exit()`)·`main.ts`·`system.ts`·`config/platform.ts`·`config/game.ts`(`services.appsInToss`)·`style.css`(`--safe-area-*`, `--platform-reserve-*`)·`strings.ts`(종료 확인·토스 저장 문구)·`package.json` 스크립트와 의존성을 맞춘다. 게임이 저장 키를 더 쓰면 `storageKeys`에 넣는다. 자세한 내용은 [앱인토스 안내](../APPSINTOSS.md).
- **플랫폼별 빌드 추가 시**: `src/config/platform.ts`, Vite 플랫폼 검증·`define`, npm 스크립트를 함께 반영하고 `gameConfig`의 `platform`·SDK 설정을 연결한다. 오류 감시는 `app.fail(message)`로 넘긴다.
- **0.4.0 반영 시**:
  - `src/ui/system.ts`를 추가해 게임 UI에서 `render()`를 호출하고 조작 버튼에 `data-game-control`을 붙인다.
  - 사용자 문구는 `src/game/strings.ts`로 옮기고 `PlatformContext.warning`의 `'platform-unavailable'` 코드 변경을 반영한다.
  - `npm run build`는 플랫폼 미지정 시 중단되므로 배포 스크립트가 `build:crazygames` 또는 `build:standalone`을 쓰는지 확인한다.

- **0.5.0 반영 시**:
  - 게임 수치를 `data/tuning.csv`와 `src/game/data/index.ts`의 `tuningIds`로 옮기고 `app.data.tuning`으로 읽는다. `roundMs()`를 쓰고 있었다면 첫 인자로 판 길이(초)를 넘긴다.
  - `pixelArt` 기본값이 true가 되었다. 고해상도 아트 게임은 `false`로 되돌린다. 픽셀 아트 게임은 `setScale`을 정수배로 맞춘다.
  - 직접 만든 `PlatformAdapter`에 `entitlements()`를 추가한다(미지원이면 `{ status: 'unavailable' }`). `gameConfig.services.removeAdsProduct`를 추가한다.
  - `src/style.css`의 body에 `user-select: none`을 추가한다.
  - 공통 E2E 검사가 요소를 `tests/e2e/ui.ts`로만 찾고 짧은 판은 `quickRound()`로 연다. 게임 쪽 검사에 `#id`·`?round=`를 직접 썼다면 `ui.ts`로 옮긴다([E2E 테스트 계약](../DEVELOPMENT.md#e2e-테스트-계약)).
  - CrazyGames 광고 오류 코드 `adsDisabled`(예전 `adsDisabledBasicLaunch`)를 `unavailable`로 처리한다. `src/services/crazygames.ts`를 가져온다.
  - 파일 안내가 `docs/CODE_MAP.md`로 옮겨졌다. 게임 파일을 추가했다면 코드 지도에도 적는다.

`docs/template/`는 템플릿 이력이다. 파생 게임의 기획·검증 기록은 `docs/game/`에 둔다.
