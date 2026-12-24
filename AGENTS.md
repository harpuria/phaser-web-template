# Phaser web template

게임 규칙·저장 schema·진행 상태·asset 목록·문구(`strings.ts`)는 `src/game/`에, 이름·해상도·언어·화면 방향·픽셀 아트·기능 스위치는 `src/config/game.ts`에 둔다.
게임 수치(속도·시간·점수 등)는 코드에 숫자로 쓰지 않고 `data/tuning.csv`에 행을 추가해 `app.data.tuning.<id>`로 읽는다(id 목록은 `src/game/data/index.ts`). 빠른 수치 조정은 `config/tuning_overrides.json`에 둔다.
`src/main.ts`와 `src/app.ts`는 구성 지점이다. `src/core/`와 `src/services/`는 게임 간 재사용 경계이며 `src/game/`이나 데모 asset 키를 import하지 않는다.
데모 UI인 `src/ui/Shell.ts`는 파생 게임에 맞게 교체할 수 있다. 교체해도 `src/ui/system.ts`(오류·광고 중 조작 차단, 일시정지·회전 안내)는 연결한다.
새 게임을 시작할 때 지우거나 교체할 데모 파일은 [개발 안내](docs/DEVELOPMENT.md#새-게임-시작-시-지우거나-교체할-데모-파일)에 모여 있다. 목록에 없는 공통 기반과 그 테스트는 지우지 않는다.

## 시작

- 코드 위치는 [코드 지도](docs/CODE_MAP.md)에서 먼저 찾는다. 파일을 추가·이동·삭제하면 코드 지도도 함께 고친다.
- `npm ci` 후 `npm run dev`(CrazyGames SDK local) 또는 `npm run dev:standalone`(외부 SDK 없음)을 실행한다. 외부 네트워크가 막힌 환경에서는 `dev:standalone`을 쓴다.
- 게임 기능 작업 전에 [게임 문서](docs/game/README.md)를 읽는다. 비어 있으면 기획 내용(장르·조작·판 구조·저장 항목·배포 대상)을 먼저 채운다.
- 배포 빌드는 대상을 명시한다: `npm run build:crazygames`, `npm run build:appsintoss` 또는 `npm run build:standalone`. `npm run build`는 대상이 없으면 중단한다. 대상별 SDK 코드는 `bootstrap.ts`의 빌드 상수 분기 안에서만 불러 다른 대상 번들에 섞이지 않게 한다([앱인토스 안내](docs/APPSINTOSS.md)).

## 규칙

- 공통 API/수명/저장/서비스를 수정할 때 [구조와 계약](docs/ARCHITECTURE.md)을 먼저 읽는다.
- 새 게임에 복사하거나 템플릿을 업데이트할 때 [템플릿 적용 절차](docs/template/APPLYING.md)를 따른다.
- 의존성을 변경할 때 정확한 버전과 lockfile을 갱신하고 [의존성과 라이선스](docs/DEPENDENCIES.md)에 근거를 남긴다. lockfile은 `.nvmrc`의 Node(Node 26, npm 11)로 갱신한다.
- 저장 schema 변경에는 이전 fixture migration 검사를 추가한다. 읽기 실패 후 원본을 자동으로 덮어쓰지 않는다.
- 실제 광고·결제 SDK는 Adapter로 감싼다. production에서 Mock 성공을 실제 거래/보상으로 사용하지 않는다.
- '광고 제거'는 `app.removeAds`(`buy()`·`restore()`·`owned`)로만 다룬다. 보유 중이면 강제 광고(`midgame`)가 막히고 보상형 광고는 유지된다. CrazyGames 결제는 아직 연결되지 않았다([CrazyGames 안내](docs/CRAZYGAMES.md#광고-제거-결제)). 공식 문서에 없는 SDK API를 만들어 쓰지 않는다.
- `gameConfig.pixelArt`(기본 true)면 렌더 배율이 정수다. 픽셀 아트 PNG는 원본 크기로 불러와 `setScale(1)`이나 정수배로만 키운다.
- 사용자에게 보이는 문구는 `src/game/strings.ts`에 모든 언어를 함께 추가한다. 검사는 문구가 아니라 id(`tests/e2e/ui.ts`)로 요소를 찾는다.

## 검증과 보고

- 검증은 `npm run check`, 관련 UI 변경은 `npm run test:e2e`로 수행한다. 배포 서비스 변경은 `E2E_PREVIEW=1 npm run test:e2e`, 배치 변경은 `embed.spec.ts`의 iframe 검사도 확인한다.
- 실제 실행한 검사와 미검증 브라우저/기기를 구분해 보고한다. Playwright 브라우저(Firefox·WebKit 등)를 설치하지 못해 일부 project만 실행했다면 실행한 project를 명시한다.
