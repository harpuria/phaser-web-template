import type { FrameLocator, Page } from '@playwright/test';

/**
 * 공통 검사(contract·crazygames·embed·responsive·standalone·sdk)와 게임 사이의 테스트 계약.
 * 검사는 요소를 이 파일로만 찾고(문구가 아니라 id라 언어를 바꿔도 유지된다), 판을 짧게 끝낼 때 `quickRound`를 쓴다.
 *
 * 데모 Shell·장면을 교체할 때 게임이 지켜야 할 것:
 * 1. 아래 요소 id를 새 UI에 맞춘다. 없앤 요소를 쓰는 검사(예: 보상형 광고를 안 쓰면 `reward` 검사)는 지운다.
 * 2. `play`를 누르면 `mode`가 `PLAYING`이 되고, 판이 끝나면 `RESULT`가 되며 `rounds`가 1 늘어난다.
 * 3. `quickRound(초)` 주소로 열면 그 시간 안에 판이 끝난다. 배포 빌드 검사(`E2E_PREVIEW=1`)도 쓰므로 배포 빌드에서도 동작해야 한다.
 *    판 길이가 없는 게임은 `quickRound`가 같은 효과를 내는 주소를 돌려주도록 바꾼다.
 */
export function ui(root: Page | FrameLocator) {
  const id = (value: string) => root.locator(`#${value}`);
  return {
    app: id('app'),
    game: id('game'),
    canvas: root.locator('#game canvas'),
    /** 'MENU' | 'PLAYING' | 'RESULT' | 'PAUSED' (언어와 무관) */
    mode: id('mode-label'),
    play: id('play'),
    /** aria-pressed="true"면 수동 일시정지 상태 */
    pause: id('pause'),
    home: id('home'),
    fullscreen: id('fullscreen'),
    exitFullscreen: id('exit-fullscreen'),
    settings: id('settings'),
    settingsDialog: id('settings-dialog'),
    settingsDone: id('settings-done'),
    muted: id('muted'),
    reducedMotion: id('reducedMotion'),
    resetSave: id('reset'),
    resetSettings: id('reset-settings'),
    retrySave: id('retry-save'),
    best: id('best'),
    /** 버튼 줄의 짧은 기록 요약(최고 점수 · 판 수) */
    compactStats: id('compact-stats'),
    rounds: id('rounds'),
    storageKind: id('storage-kind'),
    /** data-state: 'ready' | 'retrying' | 'protected' | 'session-only' | 'platform-unavailable' */
    storageStatus: id('storage-status'),
    /** 잠깐 보이는 안내. 보상형 광고 결과 코드(completed 등)를 그대로 포함한다. */
    notice: id('notice'),
    pauseOverlay: id('pause-overlay'),
    errorOverlay: id('error-overlay'),
    reload: id('reload'),
    consent: id('consent'),
    outcome: id('outcome'),
    reward: id('reward'),
    /** 설정 창 안의 광고 제거 구매 버튼과 결과(구매 결과 코드를 그대로 포함한다) */
    purchase: id('purchase'),
    purchaseStatus: id('purchase-status'),
    /** 설정 창 안의 Mock 서비스 조절(동의·결과 선택). 로컬 Mock에서만 보인다. */
    mockServices: id('mock-services'),
  };
}

/**
 * 판을 `seconds`초 안에 끝내는 주소. 데모는 `?round=초`를 읽는다(`src/game/session.ts`의 `roundMs`).
 * 내 게임이 다른 방법으로 판을 짧게 끝낸다면 이 함수만 바꾼다.
 */
export const quickRound = (seconds: number) => `/?round=${seconds}`;

/** 데모 asset 경로. asset 실패 검사가 사용한다. 내 게임의 asset 경로로 바꾼다. */
export const gameAssetPattern = '**/assets/demo/**';

/** 저장 키 접두사(`gameConfig.storagePrefix`). 새 게임에서 같은 값으로 바꾼다. */
export const storagePrefix = 'phaser-web-template';
