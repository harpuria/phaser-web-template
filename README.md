# phaser-web-template

Project: phaser-web-template  
Phaser: 4.2.1  
Language: TypeScript (Vite)  
Targets: 데스크톱·모바일 웹 브라우저  
Distribution: CrazyGames / 앱인토스 / 자체 호스팅·itch.io  
Template Version: 0.5.0

**Phaser 4.2.1 웹 게임용 시작 템플릿**이다.
저장, 설정, 오디오, 일시정지, 입력, 전체화면 같은 공통 기능을 제공하며 게임 코드는 `src/game/`에 작성한다.

- **CrazyGames:** SDK v3(초기화·플레이 이벤트·광고·클라우드 저장)를 연동했다.
- **앱인토스:** 저장·광고·뒤로가기를 연동했고 `.ait` 번들을 만드는 빌드 명령을 제공한다.
- **자체 호스팅:** 외부 SDK 없는 정적 빌드를 제공하며 itch.io에도 그대로 올릴 수 있다.
- 실제 결제 연동은 아직 없다(광고 제거 자리와 Mock만 있음).

## 1. 먼저 실행하기

1. Node.js **26.x**(`.nvmrc` 기준, Active LTS)를 설치한다(22.13.0 이상, 24.x, 26.0.0 이상 지원).
2. 프로젝트를 내려받는다(ZIP이면 압축 해제).
3. 프로젝트 루트에서 아래 명령을 실행한다.

```bash
npm ci
npm run dev
```

4. 터미널의 Local 주소(기본 `http://localhost:5173`)를 연다.

`플레이 시작`을 눌러 30초 별 모으기 예제가 시작되면 성공이다.

- **휴대폰 확인:** 같은 Wi-Fi 휴대폰에서는 Network 주소를 사용한다. 개발 서버는 휴대폰 확인을 위해 같은 네트워크에 열리므로, 카페 등 공용 Wi-Fi에서는 `npx vite --mode crazygames`처럼 `--host` 없이 실행한다.
- **개발 모드:** 기본값은 CrazyGames다. SDK 없이 개발하거나 오프라인 환경에서는 `npm run dev:standalone`을 쓴다.

## 2. 공통 기능 둘러보기

예제는 방향키·WASD·게임패드나 화면 터치(누른 방향)로 움직인다. **Mock**은 실제 광고·결제 없이 동작을 시험하는 개발용 가상 구현이다.

| 기능                                              | 위치                                                            |
| ------------------------------------------------- | --------------------------------------------------------------- |
| Boot → Preload → 시작 장면 흐름과 페이드 전환     | `src/scenes/`, `src/core/navigation.ts`                         |
| 키보드·마우스·터치·게임패드 통합 이동 입력        | `src/core/input.ts`                                             |
| 버전 관리·순차 migration·손상 데이터 보호 저장소  | `src/core/store.ts`, `src/game/save.ts`                         |
| 게임 수치 표(CSV)·덮어쓰기·로드 시 검증           | `data/tuning.csv`, `config/`, `src/game/data/`                  |
| 픽셀 아트 모드(정수 렌더 배율, 기본 켜짐)         | `src/config/game.ts`, `src/core/renderScale.ts`                 |
| 음소거·전체/BGM/SFX 음량, 움직임 줄이기 설정      | `src/core/settings.ts`, `src/core/audio.ts`                     |
| 중첩 일시정지(수동·설정창·탭 숨김)                | `src/core/pause.ts`                                             |
| 반응형 화면(EXPAND 안전 영역), 전체화면·회전 안내 | `src/core/viewport.ts`, `src/core/screen.ts`, `src/ui/Shell.ts` |
| 창 전체를 채우는 게임 카드(iframe·단독 탭 공통)   | `src/ui/Shell.ts`, `src/style.css`                              |
| 한·영 다국어 문구와 브라우저 언어 자동 선택       | `src/game/strings.ts`, `src/core/locale.ts`                     |
| 오류 안내 화면(외부 스크립트 오류 제외)           | `src/core/errors.ts`, `src/ui/system.ts`                        |
| 광고·결제·분석 Adapter와 개발용 Mock              | `src/services/platform.ts`                                      |
| '광고 제거' 구매·복원 자리(중간 광고 차단)        | `src/services/removeAds.ts`                                     |
| CrazyGames SDK v3(플레이 이벤트·광고·Data 저장)   | `src/services/crazygames.ts`, `src/services/bootstrap.ts`       |
| 린트·포맷·타입 검사, 단위·E2E 테스트, CI          | `npm run check`, `npm run test:e2e`                             |

- **CrazyGames 참고:** 기본 설정은 Basic Launch다. Full Launch 승인 후 광고를 켜고, 제출 시 **Progress Save에서 SDK Data 사용을 선택**한다([CrazyGames 안내](docs/CRAZYGAMES.md)).
- **미포함:** 실제 결제 연동(광고 제거 자리와 Mock만 있음, [연결 절차](docs/CRAZYGAMES.md#광고-제거-결제)), 로그인 UI, 리더보드, PWA/오프라인 모드(로컬 SDK 광고·Mock은 테스트용이며 실제 보상·결제가 아니다).

## 3. 내 게임 시작하기

1. [템플릿 적용 절차](docs/template/APPLYING.md)에 따라 새 프로젝트를 만든다.
2. [게임 문서](docs/game/README.md)에 기획과 템플릿 출처를 적는다.
3. [`src/config/game.ts`](src/config/game.ts)에서 이름·해상도·언어·화면 방향·픽셀 아트·기능 스위치를 게임에 맞게 수정한다.
4. [교체 체크리스트](docs/DEVELOPMENT.md#데모를-내-게임으로-바꾸기)를 따라 데모의 장면·asset·문구·저장 항목을 교체한다.
5. `npm run dev`로 실행을 확인하고 `npm run check`를 통과시킨 뒤 게임을 제작한다.

게임 규칙은 `src/game/`, 게임 수치는 `data/tuning.csv`에 둔다. 장면·입력·저장·오디오를 추가하는 방법은 [자주 하는 작업](docs/HOWTO.md)에 정리되어 있다.

## 4. 빌드와 배포

| 배포 대상           | 명령                       | 올릴 파일    |
| ------------------- | -------------------------- | ------------ |
| 자체 호스팅·itch.io | `npm run build:standalone` | `dist/` 전체 |
| CrazyGames          | `npm run build:crazygames` | `dist/` 전체 |
| 앱인토스            | `npm run build:appsintoss` | `.ait` 파일  |

- `npm run preview`로 생성된 `dist/`를 로컬에서 확인한다.
- 플랫폼 없이 `npm run build`를 실행하면 오배포 방지를 위해 중단된다. `.env.local`의 `VITE_PLATFORM` 설정과 세부 절차는 [정적 배포](docs/DEVELOPMENT.md#정적-배포)를 참고한다.
- 제출 전에는 [CrazyGames 안내](docs/CRAZYGAMES.md) 또는 [앱인토스 안내](docs/APPSINTOSS.md)의 확인 항목을 따른다.

## 5. 검증하기

코드나 설정을 바꾼 뒤 저장소 루트에서 실행한다. 검사 범위와 실기기 확인 항목은 [검증](docs/DEVELOPMENT.md#검증)에 있다.

```bash
npm run check                   # 린트·포맷·문서 링크·단위 테스트·타입 검사·대상별 빌드 확인
npx playwright install chromium firefox webkit # E2E 첫 실행 전 1회 설치
npm run test:e2e                # Chromium·Firefox·WebKit·모바일 Chromium E2E
E2E_PREVIEW=1 npm run test:e2e  # CrazyGames 배포 빌드 E2E
npm run test:e2e:standalone     # 자체 호스팅 빌드 E2E(SDK 미요청·로컬 저장)
npm run test:sdk                # 공식 CDN SDK local 테스트(외부 네트워크 필요)
```

`npm run dev` 주소에 `?debug`를 붙이면 충돌 영역이 표시된다. 자동 검사는 실제 휴대폰과 플랫폼 제출 환경 검증을 대신하지 않는다.

## 문제 해결

| 증상                               | 확인 사항                                                                   |
| ---------------------------------- | --------------------------------------------------------------------------- |
| `npm run dev`에서 "저장 불가" 표시 | 외부 네트워크 차단으로 SDK 로드 실패. `npm run dev:standalone`으로 실행     |
| `npm run build`가 중단됨           | 배포 대상을 지정한 명령(`build:standalone` 등) 사용                         |
| 휴대폰에서 접속 불가               | 같은 Wi-Fi 연결, PC 방화벽, 터미널의 Network 주소 확인                      |
| 빈 화면 또는 로딩 실패             | 개발자 도구 Network 탭에서 asset 404·JS 오류 확인, HTTP 서버 실행 여부 확인 |

소리·입력·저장·광고 관련 증상은 [개발 안내의 문제 해결](docs/DEVELOPMENT.md#문제-해결)을 참고한다.

## Dependency BOM

고정 버전 목록이다. 버전은 자동으로 올리지 않는다.

| 구성                                         | 버전                                            | 라이선스 · 상태                                        |
| -------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------ |
| Phaser                                       | 4.2.1                                           | MIT, 게임 런타임                                       |
| 이 템플릿                                    | 0.5.0 ([변경 기록](docs/template/CHANGELOG.md)) | [MIT](LICENSE), 자체 TypeScript 코드                   |
| CrazyGames HTML5 SDK                         | v3 (공식 CDN)                                   | CrazyGames Developer Terms, CrazyGames 빌드에서만 로드 |
| 앱인토스 SDK (`@apps-in-toss/web-framework`) | 3.13.0                                          | Apache-2.0, 앱인토스 빌드에만 포함                     |

TypeScript·Vite·테스트 도구 등 개발 의존성의 버전과 선정 이유는 [의존성과 라이선스](docs/DEPENDENCIES.md)를 참고한다.

## 문서 안내

**개발 안내**

| 문서                             | 내용                                                    |
| -------------------------------- | ------------------------------------------------------- |
| [개발 안내](docs/DEVELOPMENT.md) | 데모 교체, 화면 구성, 검증, 배포, 문제 해결             |
| [자주 하는 작업](docs/HOWTO.md)  | 장면, 입력, 저장, 사운드, 번역, asset, 게임 수치        |
| [게임 문서](docs/game/README.md) | 파생 게임의 기획·출처·결정·검증 기록(게임 작업 전 작성) |

**플랫폼·배포**

| 문서                                  | 내용                                                 |
| ------------------------------------- | ---------------------------------------------------- |
| [CrazyGames 안내](docs/CRAZYGAMES.md) | CrazyGames 설정, 광고·저장 연동, 제출 전 확인        |
| [앱인토스 안내](docs/APPSINTOSS.md)   | 앱인토스 빌드, 저장·광고·뒤로가기 연동, 출시 전 확인 |

**구조·템플릿 관리**

| 문서                                          | 내용                                           |
| --------------------------------------------- | ---------------------------------------------- |
| [코드 지도](docs/CODE_MAP.md)                 | 작업별 수정 파일과 파일 역할                   |
| [구조와 계약](docs/ARCHITECTURE.md)           | `core/`·`services/`·`app.ts` 수정 전 설계 규칙 |
| [의존성과 라이선스](docs/DEPENDENCIES.md)     | 패키지 버전, 선정 이유, 라이선스               |
| [템플릿 적용 절차](docs/template/APPLYING.md) | 새 게임 적용, 출처 기록, 버전 업데이트         |
| [변경 기록](docs/template/CHANGELOG.md)       | 템플릿 버전별 변경 내용                        |
| [AI 작업 규칙](AGENTS.md)                     | AI 에이전트가 따르는 저장소 지침               |
