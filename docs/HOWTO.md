# 자주 하는 작업

게임 제작 중 자주 다루는 작업을 단계별로 정리했다. 모든 경로는 저장소 루트 기준이며, 데모 교체·검증·배포는 [개발 안내](DEVELOPMENT.md)에서 확인할 수 있다.

- [첫 장면 바꾸기](#첫-장면-바꾸기)
- [입력 추가하기](#입력-추가하기)
- [일시정지 처리하기](#일시정지-처리하기)
- [진행 저장과 세이브 구조 변경](#진행-저장과-세이브-구조-변경)
- [사용자 설정 다루기](#사용자-설정-다루기)
- [사운드 재생하기](#사운드-재생하기)
- [장면 전환하기](#장면-전환하기)
- [다국어 번역 추가하기](#다국어-번역-추가하기)
- [asset 추가하기](#asset-추가하기)
- [게임 수치 조정하기](#게임-수치-조정하기)

## 첫 장면 바꾸기

1. `src/game/`에 장면을 만든다(아래 예시).
2. `src/main.ts`의 `scene` 목록에 등록한다(`Boot`, `Preload`는 맨 앞 유지).
3. `src/config/game.ts`의 `startScene`과 `pausableScenes`를 새 장면 이름으로 바꾼다.

데모 전체를 교체하는 순서는 [데모를 내 게임으로 바꾸기](DEVELOPMENT.md#데모를-내-게임으로-바꾸기)에 있다.

공통 서비스가 필요한 장면은 생성자로 `App`을 받는다.

```ts
// src/game/MyGame.ts
import Phaser from 'phaser';
import type { App } from '../app';
import { gameConfig } from '../config/game';
import { MoveInput } from '../core/input';
import { centerSafeArea } from '../core/viewport';
import { assetKeys } from './assets';

export class MyGame extends Phaser.Scene {
  private controls!: MoveInput;
  private player!: Phaser.Physics.Arcade.Image;

  constructor(private app: App) {
    super('MyGame'); // gameConfig.startScene / pausableScenes 와 같은 이름
  }
  create() {
    centerSafeArea(this, gameConfig.width, gameConfig.height); // DEVELOPMENT.md의 화면 크기와 전체화면 참고
    // 시작 위치는 화면 배치(안전 영역 px)라 코드에 둔다.
    this.player = this.physics.add
      .image(gameConfig.width / 2, gameConfig.height / 2, assetKeys.player)
      .setScale(1); // 픽셀 아트 PNG는 원본 크기 그대로(정수배만 허용)
    this.controls = new MoveInput(this);
    this.app.audio?.playMusic(assetKeys.music);
    if (this.app.pause.paused) this.scene.pause(); // 일시정지 중에 시작된 경우
  }
  update() {
    // 속도는 data/tuning.csv의 player_speed 행에서 읽는다.
    const v = this.controls
      .move(this.player)
      .scale(this.app.data.tuning.player_speed);
    this.player.setVelocity(v.x, v.y);
  }
}
```

위 예시는 기본값(`pixelArt: true`)의 픽셀 아트 PNG 기준이다. 데모(`src/game/assets.ts`)처럼 SVG나 고해상도 PNG를 쓰면 텍스처를 `k`배로 불러오므로 `setScale(1 / this.app.renderScale)`로 줄인다([asset 추가하기](#asset-추가하기)).

## 입력 추가하기

`MoveInput`은 키보드(방향키·WASD), 게임패드(D-pad·왼쪽 스틱), 캔버스 터치/클릭 방향을 하나의 이동 벡터로 합친다.
기본 키 변경은 두 번째 인자로 `MoveBindings`를 넘기며, HTML 버튼·슬라이더에 포커스가 있는 동안 키보드 입력은 무시된다.
점프·확인 같은 버튼 입력은 `scene.input.keyboard.addKey()`와 게임패드 버튼(`pad1.A` 등)을 묶어 별도로 추가한다.

## 일시정지 처리하기

- 인벤토리 등 게임 UI로 멈출 때는 `app.pause.set('inventory', true)`, 닫을 때 `false`를 넘긴다. 모든 이유가 해제되어야 재개되므로 탭 전환이 수동 일시정지를 풀지 않는다.
- 조작 가능한 장면 시작 시 `app.setGameplay(true)`, 결과·메뉴·`shutdown` 시 `app.setGameplay(false)`를 호출한다. 수동 정지와 광고 일시정지는 `App`이 자동 반영한다.

## 진행 저장과 세이브 구조 변경

`src/game/save.ts`가 저장 schema 원본이다. 구조를 바꿀 때는 `version`을 올리고 이전 버전별 migration 함수를 추가한다.
예: v1 `{ best, rounds }`에 v2 `coins`를 추가할 때

```ts
import { isRecord, type Schema } from '../core/store';

export interface Progress {
  best: number;
  rounds: number;
  coins: number;
}
const isCount = (n: unknown) =>
  typeof n === 'number' && Number.isSafeInteger(n) && n >= 0;
const isV1 = (v: unknown): v is { best: number; rounds: number } =>
  isRecord(v) && isCount(v.best) && isCount(v.rounds);

export const progressSchema: Schema<Progress> = {
  version: 2,
  defaults: () => ({ best: 0, rounds: 0, coins: 0 }),
  validate: (v): v is Progress => isV1(v) && isCount((v as Progress).coins),
  migrations: {
    // 키는 "변환 전 버전". 실패하면 throw → 원본은 그대로 보호된다.
    1: (old) => {
      if (!isV1(old)) throw new Error('Invalid v1 save');
      return { ...old, coins: 0 };
    },
  },
};
```

schema를 바꿀 때마다 구버전 데이터를 fixture로 넣은 단위 테스트를 `tests/unit/`에 추가한다.

```ts
it('migrates a v1 save', () => {
  const storage = new MemoryStorage();
  storage.setItem('save', '{"version":1,"data":{"best":7,"rounds":3}}');
  const store = new Store(storage, 'save', progressSchema);
  expect(store.status).toBe('ready');
  expect(store.data).toEqual({ best: 7, rounds: 3, coins: 0 });
});
```

게임 코드에서는 다음과 같이 사용한다.

```ts
this.app.save.update((data) => ({ ...data, best: Math.max(data.best, score) }));
const persisted = this.app.save.flush(); // false면 "저장됨"이라고 표시하지 않는다
```

- 매 프레임 저장하지 말고 판 종료 같은 중요 시점에만 `flush()`한다. 그 외 변경은 주기적 저장·탭 숨김 시 자동 저장된다.
- 정상 읽기 후 일시적인 쓰기 실패는 `canRetry === true`가 되며, 다음 자동 저장이나 "저장 다시 시도"로 복구한다. 초기 읽기 실패·손상·미래 버전은 원본 보호를 위해 재시도하지 않는다.
- `reset()`은 원본을 삭제하므로 사용자가 명시적으로 확인한 경우에만 호출한다.
- CrazyGames에서는 SDK Data에 저장된다. 제출 시 Progress Save에서 SDK Data 사용을 켜야 한다([CrazyGames 안내](CRAZYGAMES.md)).

## 사용자 설정 다루기

- 커스텀 설정 UI는 `app.settings.update()` / `reset()` 뒤 `app.applySettings()`를 호출한다.
- `app.listenSettings(listener)`는 현재 설정을 즉시 전달하고 변경 시 다시 호출된다. 반환된 해제 함수를 장면 `shutdown`에 연결하며, 메뉴 tween·CSS 전환도 움직임 줄이기 설정을 즉시 따른다.
- 설정 항목을 추가하려면 `src/core/settings.ts`의 schema를 고친다. 저장된 설정이 있는 게임이면 진행 저장과 같은 방식으로 `version`과 migration을 함께 올린다.

## 사운드 재생하기

- `app.audio?.playMusic(key)`, `sfx(key)`, `stopMusic()`을 사용한다. 설정 UI의 음량·음소거 변경은 즉시 반영된다.
- 브라우저 자동재생 정책상 첫 소리는 클릭·터치 이후 재생된다. 메뉴 버튼 동작에서 배경음악을 시작한다.
- 소리 파일 형식은 [asset 추가하기](#asset-추가하기)를 따른다.

## 장면 전환하기

장면 전환은 `transition(this, 'Result', this.app.transitionMs)`를 쓴다. 중복 전환을 막고, 움직임 줄이기 설정 시 페이드를 생략한다.

## 다국어 번역 추가하기

사용자 문구는 `src/game/strings.ts`에 언어별로 정리하고, 장면·UI는 `this.app.text`에서 읽는다.

```ts
// strings.ts의 ko·en 객체에 같은 키를 추가한 뒤
this.add.text(x, y, this.app.text.game.menuTitle, style);
```

- `gameConfig.locale: 'auto'`는 `navigator.languages`에서 지원 언어를 고르고 없으면 `fallbackLocale`(기본 `en`)을 쓴다. 고정하려면 `'ko'`처럼 지정한다.
- 새 언어는 `ko`와 같은 구조로 `locales`에 추가한다. 타입 검사와 `tests/unit/presentation.test.ts`가 누락된 키를 검출한다.
- HTML에 문구를 넣을 때는 `escape()`(`src/ui/system.ts`)를 쓴다. 웹 글꼴을 쓸 때는 아래 [asset 추가하기](#asset-추가하기) 글꼴 로드 방식을 따른다.
- E2E 테스트는 문구 대신 요소 ID와 `data-state`를 보므로 문구나 언어를 바꿔도 깨지지 않는다.

## asset 추가하기

`src/game/assets.ts`의 `queueAssets`에서 Phaser loader를 사용하고 키는 `assetKeys`에 모은다.
`load.setPath`에 `import.meta.env.BASE_URL`이 붙어 있어 하위 경로 배포에서도 그대로 동작한다.

```ts
load.spritesheet('hero', 'hero.png', { frameWidth: 32, frameHeight: 32 });
load.atlas('ui', 'ui.png', 'ui.json'); // TexturePacker 등에서 만든 atlas
load.bitmapFont('pixel', 'pixel.png', 'pixel.xml');
```

- **렌더 배율(k)**: 고해상도 선명도를 위해 게임을 `k`배로 그린다([렌더 배율](DEVELOPMENT.md#렌더-배율)). SVG는 크기에 `k`를 곱해 불러오고, PNG는 `@2x` 원본을 쓴 뒤 장면에서 `setScale(1 / k)`로 줄인다. 물리 충돌 크기는 텍스처 픽셀 기준이므로 `setCircle(r * k)`처럼 `k`를 곱한다.
- **픽셀 아트**(`gameConfig.pixelArt = true`, 기본값): PNG를 원본 크기로 불러와 `setScale(1)`로 쓰고, 크게 보일 때는 2·3 같은 정수배로만 키운다. `k`가 정수라 `@2x` 파일이 필요 없고 도트 크기가 고르다([렌더 배율](DEVELOPMENT.md#렌더-배율)). 고해상도 일러스트 게임은 `false`로 바꾼다.
- **소리 포맷**: 배경음처럼 긴 소리는 압축해서 넣는다. Safari(iOS 포함)는 Ogg를 못 읽을 수 있으므로 `load.audio(key, ['bgm.ogg', 'bgm.m4a'])`처럼 Ogg와 AAC(m4a)를 함께 두면 Phaser가 재생 가능한 첫 파일을 고른다. 0.2초 안팎의 짧은 효과음은 WAV도 괜찮다. AAC는 1024샘플 단위로 저장해 남는 길이만큼 끝에 무음이 붙으므로, 반복 재생 배경음의 m4a는 샘플 수(길이×표본화율)가 1024의 배수가 되게 만든다. 데모의 4초 곡은 32kHz로 128,000샘플이다(`ffmpeg -i bgm.wav -ar 32000 -c:a aac -b:a 32k bgm.m4a`, `ffmpeg -i bgm.wav -c:a libvorbis -q:a 4 bgm.ogg`).
- 웹 글꼴을 Phaser 텍스트에 쓰면 로드 전에 그려질 수 있다. `document.fonts.load('16px MyFont')` 완료 후 장면을 시작하거나 bitmap font를 쓴다.
- 필수 asset 중 하나라도 불러오지 못하면 `Preload`가 다음 장면으로 넘어가지 않고 오류 안내를 띄운다.

## 게임 수치 조정하기

속도·시간·점수·확률처럼 기획이 조정하는 숫자는 코드에 쓰지 않고 `data/tuning.csv`에 둔다. 게임은 시작 시 표를 읽어 검증하고 `app.data.tuning.<id>`로 꺼내 쓴다.

```csv
id,value,min,max,unit,notes
player_speed,290,50,1000,px/s,플레이어 이동 속도(안전 영역 단위)
```

1. `data/tuning.csv`에 행을 추가한다. `min`·`max`는 비워도 되며, 채우면 범위 밖 값을 막는다.
2. `src/game/data/index.ts`의 `tuningIds`에 같은 id를 추가한다.
3. 장면·규칙에서 `this.app.data.tuning.player_speed`로 읽는다. 공식은 수치를 인자로 받는 이름 있는 함수로 만든다(예: `roundMs(roundSeconds)`).

- **빠른 조정**: `config/tuning_overrides.json`(`{"player_speed": 320}`)이 표 값 위에 덮어쓴다. 기획 CSV에 반영되면 해당 키를 지운다.
- **검증**: 표에 없는 id, 코드가 모르는 id, 중복 id, 숫자가 아닌 값, 범위 밖 값, 모르는 덮어쓰기 id는 모두 시작 실패다(문제를 한 번에 모아 보여 준다). 같은 검사를 `tests/unit/data.test.ts`가 실제 파일로 돌려 `npm run check`에서 먼저 잡는다.
- **코드에 남겨도 되는 숫자**: 화면 배치(안전 영역 px), 배열 크기, 수학 상수. 이유를 주석으로 적는다.
- 숫자가 아닌 표(적 목록·웨이브 등)는 `src/core/csv.ts`의 `parseCsv`로 읽고 `src/game/data/`에 전용 검증을 추가한다.
