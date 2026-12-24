# 게임 문서

파생 게임의 기획과 결정 기록을 남기는 자리다(템플릿 자체 이력은 `docs/template/`).
게임 기능 작업 전에 사람과 AI가 먼저 읽는 문서이므로, 아래 항목을 채우고 바뀔 때마다 갱신한다.
GDD·시스템 표·MVP 범위 등 별도 문서가 있다면 이 폴더에 두고 하단 목록에 연결한다.

## 출처

| 항목                    | 값                                              |
| ----------------------- | ----------------------------------------------- |
| 템플릿 저장소           | https://github.com/harpuria/phaser-web-template |
| 템플릿 버전·태그        | (예: 0.5.0, 태그가 없으면 "태그 없음")          |
| 가져온 commit           | (commit hash)                                   |
| 적용 날짜               | (YYYY-MM-DD)                                    |
| 수정·제외한 템플릿 파일 | (없으면 "없음")                                 |

## 게임 개요

- 한 줄 소개:
- 장르와 플레이 감각(참고 작품):
- 배포 대상: CrazyGames / 앱인토스 / 자체 호스팅·itch.io (`npm run build:crazygames`, `build:appsintoss`, `build:standalone`)
- 화면 방향과 안전 영역: (예: 가로 960×540, `gameConfig.orientation`)
- 지원 언어: (예: en, ko — `src/game/strings.ts`, `gameConfig.locale`)

## 조작과 한 판의 구조

- 입력 방식: 사용할 입력(키보드·마우스·터치·게임패드)과 조작 방법
- 한 판의 흐름: 시작·종료 조건과 결과 화면 동작(재시작, 메뉴 이동 등)
- 일시정지가 필요한 화면(`gameConfig.pausableScenes`):

## 저장 데이터

| 항목 | 타입 | 의미 | 도입 버전 |
| ---- | ---- | ---- | --------- |
|      |      |      |           |

저장 schema를 변경할 때는 `src/game/save.ts`의 `version`을 올리고 이전 버전 fixture 테스트를 추가한다.

## 광고·보상

- midgame 광고 중단점:
- 보상형 광고 보상과 버튼 위치(보상 내용을 버튼에 명시):
- CrazyGames Launch 단계: Basic / Full (`services.crazyGames.launch`)
- 광고 제거 상품: 판매 여부, 상품 id(`services.removeAdsProduct`), 막는 광고(기본: 중간 광고만), 구매 버튼 위치

## 게임 수치

- 수치 표: `data/tuning.csv`(기획 CSV 원본 위치와 갱신 방법을 적는다)
- 덮어쓰기: `config/tuning_overrides.json`(남아 있는 키와 이유)
- 아트 방식: 픽셀 아트 / 고해상도 (`gameConfig.pixelArt`)

## MVP 범위와 이후

- MVP에 포함:
- 이후로 미룸:

## 결정 기록

| 날짜 | 결정 | 이유 |
| ---- | ---- | ---- |
|      |      |      |

## 검증·출시 기록

| 날짜 | 게임 버전·commit | 환경(기기·OS·브라우저) | 확인한 것 | 남은 것 |
| ---- | ---------------- | ---------------------- | --------- | ------- |
|      |                  |                        |           |         |

## 관련 문서

- (GDD, 시스템 표 등 이 폴더의 다른 파일)
