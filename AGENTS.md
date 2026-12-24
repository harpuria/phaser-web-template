# 저장소 작업 규칙

## 시작

- 코드 위치는 [코드 지도](docs/CODE_MAP.md)에서 먼저 찾는다. 파일을 추가·이동·삭제하면 코드 지도도 함께 고친다.
- `npm ci` 후 `npm run dev`(CrazyGames SDK local) 또는 `npm run dev:standalone`(외부 SDK 없음)을 실행한다. 외부 네트워크가 막힌 환경에서는 `dev:standalone`을 쓴다.
- 게임 기능 작업 전에 [게임 문서](docs/game/README.md)를 읽는다. 비어 있으면 기획 내용(장르·조작·판 구조·저장 항목·배포 대상)을 먼저 채운다.
- 배포 빌드는 대상을 명시한다: `npm run build:crazygames`, `npm run build:appsintoss` 또는 `npm run build:standalone`. `npm run build`는 대상이 없으면 중단한다. 대상별 SDK 코드는 `bootstrap.ts`의 빌드 상수 분기 안에서만 불러 다른 대상 번들에 섞이지 않게 한다([앱인토스 안내](docs/APPSINTOSS.md)).
- 새 게임에 복사하거나 템플릿을 업데이트할 때 [템플릿 적용 절차](docs/template/APPLYING.md)를 따른다.

## 경계

- 게임 규칙·저장 schema·진행 상태·asset 목록·문구(`strings.ts`)는 `src/game/`에, 이름·해상도·언어·화면 방향·픽셀 아트·기능 스위치는 `src/config/game.ts`에 둔다.
- 게임 수치(속도·시간·점수 등)는 코드에 숫자로 쓰지 않고 `data/tuning.csv`에 행을 추가해 `app.data.tuning.<id>`로 읽는다(id 목록은 `src/game/data/index.ts`). 빠른 수치 조정은 `config/tuning_overrides.json`에 둔다.
- `src/main.ts`와 `src/app.ts`는 구성 지점이다. `src/core/`와 `src/services/`는 게임 간 재사용 경계이며 `src/game/`이나 데모 asset 키를 import하지 않는다.
- 데모 UI인 `src/ui/Shell.ts`는 파생 게임에 맞게 교체할 수 있다. 교체해도 `src/ui/system.ts`(오류·광고 중 조작 차단, 일시정지·회전 안내)는 연결한다.
- 새 게임을 시작할 때 지우거나 교체할 데모 파일은 [개발 안내](docs/DEVELOPMENT.md#새-게임-시작-시-지우거나-교체할-데모-파일)에 모여 있다. 목록에 없는 공통 기반과 그 테스트는 지우지 않는다.
- 공통 API/수명/저장/서비스를 수정할 때 [구조와 계약](docs/ARCHITECTURE.md)을 먼저 읽는다.
- 실제 광고·결제 SDK는 Adapter로 감싼다. production에서 Mock 성공을 실제 거래/보상으로 사용하지 않는다.
- '광고 제거'는 `app.removeAds`(`buy()`·`restore()`·`owned`)로만 다룬다. 보유 중이면 강제 광고(`midgame`)가 막히고 보상형 광고는 유지된다. CrazyGames 결제는 아직 연결되지 않았다([CrazyGames 안내](docs/CRAZYGAMES.md#광고-제거-결제)). 공식 문서에 없는 SDK API를 만들어 쓰지 않는다.

## 게임 작업 순서

1. 아래 프로젝트 정보, [코드 지도](docs/CODE_MAP.md), [게임 문서](docs/game/README.md)를 읽는다. 게임 문서가 비어 있거나 요청이 문서에 없는 규칙을 바꾸면 코딩 전에 문서를 채우거나 고친다.
2. [자주 하는 작업](docs/HOWTO.md)을 참고해 `src/game/`에 기능을 만든다. 조정할 수치는 `data/tuning.csv`에 둔다.
3. 저장 schema를 바꾸면 `src/game/save.ts`의 `version`과 migration, 이전 버전 fixture 검사를 함께 추가한다.
4. 새로 만들거나 바꾼 게임 규칙마다 `tests/unit/` 검사를, 화면 흐름은 `tests/e2e/` 검사를 추가하거나 고친다.
5. 아래 의존성과 검증의 검사를 실행하고, 코드와 문서에 적힌 문서를 갱신한다.

## 완료 기준

- `npm run dev`(또는 `dev:standalone`)로 연 첫 화면에서 요청한 동작이 일시정지·설정·저장을 포함해 작동한다.
- `npm run check`가 통과하고, UI 변경은 관련 E2E도 통과한다. 콘솔에 새 오류가 없다.
- 게임 문서, 코드 지도(파일을 옮겼을 때), 의존성 기록(의존성을 바꿨을 때)이 코드와 맞는다.
- 보고에 확인한 것과 확인하지 못한 것(실기기, 다른 브라우저, 플랫폼 Preview, 실제 광고 등)을 구분해 적는다.

## 의존성과 검증

- 의존성을 변경할 때 정확한 버전과 lockfile을 갱신하고 [의존성과 라이선스](docs/DEPENDENCIES.md)에 근거를 남긴다. lockfile은 `.nvmrc`의 Node(Node 26, npm 11)로 갱신한다.
- 검증은 `npm run check`, 관련 UI 변경은 `npm run test:e2e`로 수행한다. 배포 서비스 변경은 `E2E_PREVIEW=1 npm run test:e2e`, 배치 변경은 `embed.spec.ts`의 iframe 검사도 확인한다.
- 실제 실행한 검사와 미검증 브라우저/기기를 구분해 보고한다. Playwright 브라우저(Firefox·WebKit 등)를 설치하지 못해 일부 project만 실행했다면 실행한 project를 명시한다.

## 코드와 문서

- 저장 schema 변경에는 이전 fixture migration 검사를 추가한다. 읽기 실패 후 원본을 자동으로 덮어쓰지 않는다.
- `gameConfig.pixelArt`(기본 true)면 렌더 배율이 정수다. 픽셀 아트 PNG는 원본 크기로 불러와 `setScale(1)`이나 정수배로만 키운다.
- 사용자에게 보이는 문구는 `src/game/strings.ts`에 모든 언어를 함께 추가한다. 검사는 문구가 아니라 id(`tests/e2e/ui.ts`)로 요소를 찾는다.
- 게임 기획·결정·검증 기록은 `docs/game/`에 둔다. `docs/template/`은 템플릿 이력과 절차이며 게임 문서를 두지 않는다.

## 프로젝트 정보

파생 게임은 이 절을 자기 값으로 바꾸고 최신으로 유지한다.

- 게임: 없음. 이 저장소는 템플릿 자체다.
- 게임 문서: `docs/game/README.md`(개요, 템플릿 출처, 결정 기록, 검증·출시 기록).
- 게임 검사: `tests/unit/`, `tests/e2e/demo.spec.ts`(데모 흐름, 내 게임 검사로 교체).
- 템플릿 출처: `docs/game/README.md`의 출처 표에 기록한다([템플릿 적용 절차](docs/template/APPLYING.md)).
