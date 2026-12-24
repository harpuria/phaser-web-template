# 앱인토스 안내

토스 앱 안의 게임 미니앱(WebView)으로 내보내는 배포 대상이다. 게임 코드는 SDK를 직접 부르지 않고 `app.platform`을 거치므로, 같은 게임을 `--mode appsintoss`로 빌드만 바꾸면 된다.
SDK는 `@apps-in-toss/web-framework` 3.x(npm 의존성)이며 API 이름은 3.13.0 타입 정의 기준이다. 공식 문서: [WebView 튜토리얼](https://developers-apps-in-toss.toss.im/ai-vibe-coding/en/tutorials/webview), [SDK 3.x 마이그레이션](https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x), [게임 출시 체크리스트](https://developers-apps-in-toss.toss.im/landing-page/landing-page-en/checklist/app-game).

## 배포 대상 선택

| 배포 대상   | 개발 서버                | 배포 빌드                  |
| ----------- | ------------------------ | -------------------------- |
| 앱인토스    | `npm run dev:appsintoss` | `npm run build:appsintoss` |
| CrazyGames  | `npm run dev:crazygames` | `npm run build:crazygames` |
| 자체 호스팅 | `npm run dev:standalone` | `npm run build:standalone` |

- `build:appsintoss`는 `vite build --mode appsintoss && ait build`다. `dist/`를 만든 뒤 `ait build`가 `apps-in-toss.config.ts`를 읽어 `<appName>.ait` 번들을 만든다(`.gitignore`에 포함). 콘솔에는 이 `.ait` 파일을 올린다.
- 대상별 코드는 빌드 상수(`import.meta.env.VITE_PLATFORM`)로 나뉘어, 앱인토스 번들에는 CrazyGames 로더가, CrazyGames·자체 호스팅 번들에는 토스 SDK가 들어가지 않는다. `npm run build:verify`(`npm run check`에 포함)가 세 빌드를 만들어 확인한다.
- `ait build`의 의존성(`@apps-in-toss/ait-format`)은 Node 24 이상을 요구한다(engines). Node 22에서는 `npm ci`가 경고만 내며, 앱인토스 번들은 권장 Node(`.nvmrc`, 26)에서 만든다.

## 새 게임에서 바꿀 곳

| 위치                                       | 바꿀 값                                                                                 |
| ------------------------------------------ | --------------------------------------------------------------------------------------- |
| `apps-in-toss.config.ts`                   | `appName`: 앱인토스 콘솔에 등록한 앱 이름. 권한이 필요하면 `permissions`                |
| `src/config/game.ts` `services.appsInToss` | `rewardedAdGroupId`·`midgameAdGroupId`: 콘솔의 광고 그룹 ID(빈 문자열이면 그 광고를 끔) |
| `src/config/game.ts` `storagePrefix`       | 게임마다 고유한 값(토스 저장 키에도 쓰인다)                                             |

광고 그룹 ID 기본값은 공식 테스트 ID(`ait-ad-test-rewarded-id`, `ait-ad-test-interstitial-id`)다. 테스트 ID의 광고 완료는 `mock: true`로 오므로 저장하는 보상에 쓰이지 않는다. 출시 전에 실제 ID로 바꾼다.

## 환경별 동작

| 실행 환경                                      | 동작                                                                                      |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 토스 앱(콘솔 QR 테스트·출시)                   | 토스 `Storage` 저장, 토스 광고, 시스템 뒤로가기·종료 확인, Safe Area 적용                 |
| 일반 브라우저(`dev:appsintoss`, 빌드 미리보기) | 토스 WebView가 아니라 SDK를 쓰지 않는다. 자체 호스팅처럼 `localStorage`, 개발 빌드만 Mock |
| 토스 앱에서 SDK 준비 실패(10초 시간 초과 포함) | 메모리 전용 플레이(저장·광고 중지, 다시 시작 안내). 기존 원본은 덮어쓰지 않음             |

- 토스 WebView 여부는 SDK의 `Environment.environment`(토스 앱이 페이지보다 먼저 넣는 값)를 읽을 수 있는지로 판단한다.
- 광고는 토스 앱 안에서만 나온다. 샌드박스 앱에서는 광고가 지원되지 않으므로 콘솔 QR 테스트로 확인한다.

## 시작 순서와 저장

`main.ts` → `createPlatform()`이 아래 순서를 마친 뒤에 `App`을 만든다. 저장값을 읽기 전에 기본값으로 원본을 덮어쓰는 일이 없게 하기 위해서다.

1. SDK를 동적 import로 불러오고 토스 WebView인지 확인한다.
2. 사용자 식별자 `User.getAnonymousKey()`를 확인한다(체크리스트: 사용자 식별 후 시작). 받지 못하면 저장 불가로 시작한다.
3. `App`이 쓰는 저장 키(`storageKeys`: `:save`, `:settings`, `:purchases`)를 모두 미리 읽는다.

- 토스 `Storage`는 비동기라 `AppsInTossStorage`(`src/services/appsintoss-storage.ts`)가 동기 `StoragePort`로 맞춘다. 읽기는 미리 읽은 캐시에서, 쓰기는 캐시를 바꾸고 직렬 큐로 보낸다. 그래서 `flush()`의 성공은 "쓰기 요청을 받음"이다(CrazyGames Data와 같다).
- 뒤에서 보낸 쓰기가 실패하면 그 값을 남겨 두고 점점 긴 간격(최대 1분)으로 다시 보낸다. 그동안 다음 저장은 한 번 실패로 알려 "저장 다시 시도" 버튼이 뜬다.
- 실제 저장 키는 `<사용자 키>:<storagePrefix>:save` 꼴이다. 같은 기기에서 다른 토스 계정으로 들어와도 기록이 섞이지 않는다. 새 저장 키를 추가하면 `src/app.ts`의 `storageKeys`에 넣는다(미리 읽지 않은 키는 원본 보호로 `unavailable`).
- 토스 앱을 지우면 `Storage`도 지워진다. 기기 간 동기화는 없다.

## 뒤로가기·종료·Safe Area

- 플랫폼이 뒤로가기를 넘겨주면(`graniteEvent` `backEvent`) 토스의 기본 동작(화면 닫기)이 막힌다. `SystemUi`가 `core/backNavigation.ts`의 순서로 처리한다: 오류 상태면 바로 종료 → 광고 중이면 무시 → 열린 대화창 닫기 → 플레이 중이면 일시정지 → 그 밖에는 종료 확인 창(`#exit-dialog`).
- 종료 확인에서 "종료"를 누르면 `app.exit()`가 저장을 요청하고 쓰기가 끝나기를 최대 3초 기다린 뒤 `Screen.close()`로 닫는다.
- 데모 Shell을 바꿔도 `SystemUi`를 연결하면 위 동작이 유지된다. 대화창은 `<dialog>`로 만들어야 뒤로가기로 닫힌다.
- 오른쪽 위 닫기(X)·더보기 버튼은 토스가 게임 위에 그린다. 게임 UI가 겹치면 반려될 수 있다. `style.css`의 `--platform-reserve-top`·`--platform-reserve-right`(앱인토스에서 48px·96px)만큼 제목 줄 오른쪽과 가로 화면의 버튼 줄 위쪽을 비운다. 버튼 크기는 공식 문서에 수치가 없어 넉넉히 잡은 값이므로 실기기에서 확인한다. Phaser 화면의 HUD도 오른쪽 위를 피해 둔다.
- Safe Area는 `SafeArea.get()`·`subscribe()` 값을 `<html>`의 CSS 변수 `--safe-area-top/right/bottom/left`로 둔다. 웹 대상은 이 변수가 없어 `env(safe-area-inset-*)`를 그대로 쓴다.
- 앱인토스에서는 웹 전체화면 버튼을 숨긴다(호스트가 이미 전체 화면으로 띄운다).

## 광고

- 보상형·전면 광고를 그룹별로 시작 때 미리 불러오고(`Ads.loadFullScreenAd`), 보여 준 뒤(`Ads.showFullScreenAd`) 다시 불러온다. 불러오기가 실패하면 30초 뒤 다시 시도한다.
- 광고가 아직 준비되지 않았으면 최대 5초 기다리고, 그래도 없으면 `unavailable`이다(버튼은 다시 누를 수 있다).
- 보상형은 `userEarnedReward`를 받은 경우에만 `completed`다. 받지 못하고 닫히면 `cancelled`(닫힘 뒤 0.5초 안에 오는 보상 이벤트는 인정). `failedToShow`·`onError`·180초 시간 초과는 `error`다.
- `show` 이벤트부터 광고 시작으로 보고 음소거한다(`PlatformServices`가 처리).
- 광고 정책(인트로·로딩·컷신·팝업 중 금지, 배너는 위·아래만)은 게임이 지킨다. 템플릿 데모는 결과 화면의 보상형 버튼과 판 종료 후 전면 광고만 쓴다. 배너는 아직 없다.
- 광고를 지원하지 않는 토스 앱 버전이면 광고 capability가 꺼진다.

## 아직 없는 것

- **결제**: `purchase()`·`entitlements()`는 `unavailable`(광고 제거 버튼 숨김). 토스 IAP(`IAP.createOneTimePurchaseOrder`, `getPendingOrders`)는 다음 단계에서 연결한다. 기기가 바뀌어도 구매를 유지하려면 서버나 토스 로그인이 필요할 수 있다.
- **리더보드**: 게임 SDK 안내에서 필수로 분류된다(`Game.setLeaderboardScore`). 게임마다 추가한다.
- **게임 내비게이션 바 설정**: SDK 3.x에서 2.x의 `webViewProps.type: 'game'`이 없어졌다. 3.x에서 게임용 내비게이션 바를 켜는 방법은 문서에서 확인하지 못했다(콘솔 설정으로 추정). 출시 전 확인한다.
- **로컬 devtools**: 일반 브라우저에서 토스 API를 흉내 내는 `@apps-in-toss/devtools`는 넣지 않았다. 토스 기능은 콘솔 QR로 실기기에서 확인한다.

## 출시 점검표

공통 점검과 기록할 것은 [개발 안내의 출시 점검표](DEVELOPMENT.md#출시-점검표)를 따른다. 앱인토스에서는 아래를 추가로 확인한다. 실기기 항목은 콘솔 QR로 확인한다.

- [ ] `apps-in-toss.config.ts`의 `appName`과 광고 그룹 ID를 실제 값으로 바꿨다.
- [ ] 첫 화면이 10초 이내에 뜨고, 재실행 후에도 진행 저장이 유지된다.
- [ ] 뒤로가기(대화창·플레이 중·메뉴)와 종료 확인 후 닫힘이 동작한다.
- [ ] X 버튼과 UI가 겹치지 않고 Safe Area가 적용된다.
- [ ] 백그라운드 전환 시 소리가 즉시 멈추고 복귀 시 다시 재생된다.
- [ ] 보상형·전면 광고가 동작한다.
- [ ] 다른 플랫폼으로 보내는 링크·문구가 없다.
- [ ] 번들 크기가 압축 해제 후 100MB 이하이고 `eval` 등 외부 코드 실행이 없다.
- [ ] 게임 SDK 안내의 필수 기능(리더보드 등)과 내비게이션 바 설정을 확인했다([아직 없는 것](#아직-없는-것)).
