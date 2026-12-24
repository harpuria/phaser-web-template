# 코드 지도

어떤 파일을 고쳐야 하는지 찾을 때 먼저 읽는 목록이다. 각 부분의 규칙과 계약은 [구조와 계약](ARCHITECTURE.md), 기능별 사용법은 [자주 하는 작업](HOWTO.md), 데모 교체·검증·배포는 [개발 안내](DEVELOPMENT.md)에 있다.
파일을 추가·이동·삭제하면 이 목록도 같은 변경에서 고친다.

## 게임을 만들 때 고치는 곳

```text
src/config/game.ts        이름, 버전(package.json), 언어, 화면 방향, 저장 키 접두사, 해상도, 픽셀 아트, 시작/일시정지 장면, 기능 스위치, 앱인토스 광고 그룹 ID
data/tuning.csv           게임 수치 표(id,value,min,max,unit,notes). 기획 CSV를 복사해 두는 자리
config/tuning_overrides.json  표 값 위에 덮어쓰는 빠른 수치 조정({"id": 값})
src/game/                 게임 전용: 장면, 저장 schema, 진행 상태(session), asset 목록, 문구(strings)
  scenes.ts                 데모 장면(MenuScene, GameScene). 내 장면으로 교체
  save.ts session.ts        저장 schema와 migration, 저장하지 않는 진행 상태
  assets.ts strings.ts      asset 키·불러오기, 모든 언어의 문구
  data/index.ts             조정값 id 목록과 로더(`app.data`)
src/ui/Shell.ts           예제 HTML 버튼 줄·설정 창·보상형 광고·광고 제거(교체 대상)
src/style.css             HTML UI 스타일
public/assets/demo/       데모 asset(새 게임에서 지움)
index.html                페이지 제목·설명·theme-color, `#app` 루트
docs/game/README.md       게임 개요, 템플릿 출처, 검증·출시 기록
```

## 공통 기반(게임 간 재사용, 보통 고치지 않음)

```text
src/main.ts               Phaser 설정, 장면 등록, 오류 감시, HMR 정리
src/app.ts                저장·설정·오디오·일시정지·서비스 수명 소유
src/config/platform.ts    배포 대상 검증(Vite 설정과 game 설정 공유)
src/core/                 게임과 무관한 공통 모듈
  store.ts settings.ts      버전 있는 저장소, 설정 schema
  audio.ts pause.ts         음량 적용, 이유별 중첩 일시정지
  input.ts navigation.ts    이동 입력 통합, 장면 전환
  backNavigation.ts         시스템 뒤로가기 처리 순서(대화창 닫기 → 일시정지 → 종료 확인, 순수 함수)
  screen.ts viewport.ts     전체화면·방향 고정, EXPAND 안전 영역 카메라·zoom
  renderScale.ts            고해상도 렌더 배율 계산(Phaser 없는 순수 함수, 픽셀 아트는 정수)
  csv.ts tuning.ts          CSV 파서, 조정값 표 검증(id·숫자·범위·덮어쓰기)
  locale.ts                 브라우저 언어 선택(순수 함수)
  errors.ts                 예기치 않은 오류 감시(다른 origin 오류 제외)
src/services/platform.ts  광고·결제·보유 조회·분석·뒤로가기·종료·Safe Area 계약, capability gate, 광고 제거 시 midgame 차단, Mock, unavailable
src/services/removeAds.ts '광고 제거' 구매·복원·보유 상태와 구매 기록 캐시 schema
src/services/bootstrap.ts 배포 대상별 SDK 초기화와 저장소 선택(App 생성 전 완료, 빌드 상수로 대상 분기)
src/services/crazygames*  CrazyGames v3 타입·로더·Adapter
src/services/appsintoss*  앱인토스 SDK 3.x 타입·로더(-sdk), 비동기 저장소 캐시(-storage), Adapter·플랫폼 준비
src/scenes/               공통 Boot / Preload 장면
src/ui/system.ts          HTML 공통 계약: 오류·광고 중 조작 차단, 일시정지·회전·오류 안내, 뒤로가기·종료 확인, Safe Area 변수(유지)
```

## 검사와 설정

```text
tests/unit/               공통 경계 단위 테스트(npm run check에 포함). data.test.ts는 실제 수치 표를, appsintoss.test.ts는 가짜 SDK로 앱인토스 Adapter를 검증
tests/e2e/ui.ts           E2E 테스트 계약: 요소 ID, quickRound, asset 경로, 저장 키
tests/e2e/                contract·crazygames·embed·responsive(공통 검사), demo(데모 흐름, 교체 대상)
tests/standalone/         자체 호스팅 빌드 검사(npm run test:e2e:standalone)
tests/sdk/                공식 CDN SDK 검사(npm run test:sdk, 수동)
playwright*.config.ts     E2E 설정(개발·배포 4273/4274, standalone 4175, SDK 4176)
vite.config.ts            배포 대상(--mode)·define, 빌드 설정
apps-in-toss.config.ts    앱인토스 앱 이름·권한·웹 번들 폴더(ait build가 읽음)
scripts/verify-platform-builds.mjs  세 대상 빌드에 다른 대상 SDK 코드가 없는지 확인(build:verify)
scripts/check-docs.mjs    문서 상대 링크와 README 버전 표기 검사(docs:check)
eslint.config.js          core/services → game import 차단 규칙
.github/workflows/ci.yml  CI(check, 세 엔진 E2E, 배포 E2E, standalone, 수동 SDK)
docs/template/            템플릿 적용 절차(APPLYING), 변경 기록
```
