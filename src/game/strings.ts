import { pickLocale } from '../core/locale';

/**
 * 사용자에게 보이는 문구. 새 언어는 `ko`와 같은 모양의 객체를 추가하고 `locales`에 등록한다.
 * `system`은 템플릿 공통 UI(오류·일시정지·회전 안내), `shell`은 데모 HTML UI(교체 대상), `game`은 예제 장면 문구다.
 */
const ko = {
  system: {
    loadingProgress: (percent: number) => `준비 중… ${percent}%`,
    loadFailed: '파일을 불러오지 못했습니다. 새로고침해 다시 시도해 주세요.',
    startupFailed: '게임을 시작하지 못했습니다. 새로고침해 다시 시도해 주세요.',
    unknownError: '알 수 없는 오류',
    errorTitle: '문제가 발생했습니다',
    reload: '새로고침',
    pausedTitle: '잠시 쉬어가는 중',
    pausedHint: '계속하기를 누르면 다시 시작합니다.',
    rotateTitle: (orientation: 'landscape' | 'portrait') =>
      `기기를 ${orientation === 'landscape' ? '가로' : '세로'}로 돌려 주세요`,
    rotateHint: '권장 방향으로 돌리면 더 크게 플레이할 수 있습니다.',
    exitFullscreen: '전체화면 나가기',
    platformUnavailable:
      '플랫폼에 연결하지 못해 기록을 저장할 수 없습니다. 새로고침해 다시 시도해 주세요.',
    exitTitle: '게임을 종료할까요?',
    exitMessage: '닫기 전에 기록을 저장합니다.',
    exitConfirm: '종료',
    exitCancel: '계속하기',
  },
  shell: {
    gameLabel:
      '별 모으기 게임. 방향키, WASD, 게임패드로 이동하거나 화면을 누르세요.',
    moveHint: '이동 · 화면을 눌러 이동',
    fullscreen: '전체화면',
    pause: '일시정지',
    resume: '계속하기',
    home: '메뉴',
    play: '플레이 시작',
    replay: '다시 플레이',
    settings: '설정',
    best: '최고 기록',
    rounds: '플레이 횟수',
    compactStats: (best: number, rounds: number) =>
      `최고 ${best} · ${rounds}판`,
    retrySave: '저장 다시 시도',
    reward: (seconds: number) => `광고 보고 +${seconds}초`,
    removeAds: '광고 제거',
    adsRemoved: '광고가 제거되었습니다. 중간 광고가 나오지 않습니다.',
    storage: {
      sdkLocal: '이 브라우저에 SDK 데모 기록이 저장됩니다.',
      crazygames:
        'CrazyGames에 자동으로 저장됩니다. 로그인하면 기기 간 동기화됩니다.',
      appsintoss:
        '이 기기의 토스 앱에 자동으로 저장됩니다. 토스 앱을 지우면 기록도 지워집니다.',
      local: '이 브라우저에 자동으로 저장됩니다.',
      sessionOnlyLabel: '저장 불가',
      sessionOnly:
        '이 화면에서는 브라우저 저장소에 접근할 수 없습니다. 계속 플레이할 수 있지만 새로고침하면 이번 플레이 기록과 설정 변경이 사라집니다.',
      retrying:
        '저장하지 못했습니다. 진행 상태를 유지하며 자동으로 다시 시도합니다. 저장 다시 시도 버튼으로 즉시 저장할 수도 있습니다.',
      protectedMode: (save: string, settings: string) =>
        `저장 보호 모드 · 기록: ${save}, 설정: ${settings}. 설정에서 초기화할 수 있습니다.`,
    },
    mockTitle: '개발용 Mock (실제 광고·결제 없음)',
    consent: 'Mock 분석·광고 동의',
    outcomeLabel: 'Mock 결과',
    outcomes: { completed: '성공', cancelled: '취소', error: '오류' },
    settingsTitle: '게임 설정',
    closeSettings: '설정 닫기',
    muted: '전체 음소거',
    master: '전체 음량',
    music: '배경음',
    sfx: '효과음',
    reducedMotion: '화면 움직임 줄이기',
    resetNote: '플레이 기록 초기화는 설정을 유지합니다.',
    reset: '플레이 기록 초기화',
    resetSettings: '설정 초기화 / 저장 오류 복구',
    done: '완료',
    confirmReset: '플레이 기록을 지울까요? 이 작업은 되돌릴 수 없습니다.',
    confirmResetSettings: '저장된 설정을 초기화할까요?',
    notices: {
      savedAll: '진행 상태와 설정을 저장했습니다.',
      notSavedYet: '아직 저장하지 못했습니다. 진행 상태는 유지됩니다.',
      resetDone: '플레이 기록을 초기화했습니다.',
      settingsReset: '설정을 초기화했습니다.',
      storageInaccessible: '저장 공간에 접근할 수 없습니다.',
      requesting: '요청 처리 중…',
      rewardLabel: '보상형 광고',
      purchaseLabel: '광고 제거 구매',
      mockNote: ' (Mock · 실제 보상/결제 없음)',
      bonusReady: (seconds: number) => ` · 다음 판 +${seconds}초`,
    },
  },
  game: {
    menuTitle: '작은 시작, 새로운 세계',
    menuSubtitle: '별을 모으는 짧은 게임으로 템플릿을 둘러보세요.',
    result: (stars: number) => `${stars}개의 별을 모았어요`,
    saved: '기록을 저장했습니다. 다시 도전해 보세요!',
    saveFailed: '기록을 저장하지 못했습니다. 저장 상태를 확인해 주세요.',
  },
};

export type Strings = typeof ko;

const en: Strings = {
  system: {
    loadingProgress: (percent) => `Loading… ${percent}%`,
    loadFailed: 'Some files could not be loaded. Please reload to try again.',
    startupFailed: 'The game could not start. Please reload to try again.',
    unknownError: 'Unknown error',
    errorTitle: 'Something went wrong',
    reload: 'Reload',
    pausedTitle: 'Paused',
    pausedHint: 'Press Resume to continue.',
    rotateTitle: (orientation) => `Please rotate your device to ${orientation}`,
    rotateHint: 'The game plays larger in the recommended orientation.',
    exitFullscreen: 'Exit fullscreen',
    platformUnavailable:
      'Could not connect to the platform, so progress cannot be saved. Please reload to try again.',
    exitTitle: 'Quit the game?',
    exitMessage: 'Your progress is saved before closing.',
    exitConfirm: 'Quit',
    exitCancel: 'Keep playing',
  },
  shell: {
    gameLabel:
      'Star collecting game. Move with the arrow keys, WASD or a gamepad, or press and hold the screen.',
    moveHint: 'Move · hold the screen to move',
    fullscreen: 'Fullscreen',
    pause: 'Pause',
    resume: 'Resume',
    home: 'Menu',
    play: 'Play',
    replay: 'Play again',
    settings: 'Settings',
    best: 'Best',
    rounds: 'Rounds',
    compactStats: (best, rounds) => `Best ${best} · ${rounds} rounds`,
    retrySave: 'Retry saving',
    reward: (seconds) => `Watch an ad: +${seconds}s`,
    removeAds: 'Remove ads',
    adsRemoved: 'Ads removed. Midgame ads are off.',
    storage: {
      sdkLocal: 'SDK demo progress is saved in this browser.',
      crazygames:
        'Progress is saved to CrazyGames automatically and syncs across devices when you log in.',
      appsintoss:
        'Progress is saved in the Toss app on this device automatically. Deleting the Toss app deletes it too.',
      local: 'Progress is saved in this browser automatically.',
      sessionOnlyLabel: 'Saving unavailable',
      sessionOnly:
        'Browser storage is unavailable here. You can keep playing, but reloading will discard progress and settings changes from this session.',
      retrying:
        'Saving failed. Your progress is kept and saving will be retried automatically. You can also press Retry saving.',
      protectedMode: (save, settings) =>
        `Save protection mode · progress: ${save}, settings: ${settings}. You can reset it in Settings.`,
    },
    mockTitle: 'Development mock (no real ads or payments)',
    consent: 'Mock analytics and ads consent',
    outcomeLabel: 'Mock result',
    outcomes: { completed: 'Success', cancelled: 'Cancelled', error: 'Error' },
    settingsTitle: 'Settings',
    closeSettings: 'Close settings',
    muted: 'Mute all',
    master: 'Master volume',
    music: 'Music',
    sfx: 'Sound effects',
    reducedMotion: 'Reduce motion',
    resetNote: 'Resetting records keeps your settings.',
    reset: 'Reset records',
    resetSettings: 'Reset settings / recover from save errors',
    done: 'Done',
    confirmReset: 'Delete your records? This cannot be undone.',
    confirmResetSettings: 'Reset saved settings?',
    notices: {
      savedAll: 'Progress and settings saved.',
      notSavedYet: 'Not saved yet. Your progress is kept.',
      resetDone: 'Records reset.',
      settingsReset: 'Settings reset.',
      storageInaccessible: 'Storage is not accessible.',
      requesting: 'Processing request…',
      rewardLabel: 'Rewarded ad',
      purchaseLabel: 'Remove ads',
      mockNote: ' (Mock · no real reward or payment)',
      bonusReady: (seconds) => ` · next round +${seconds}s`,
    },
  },
  game: {
    menuTitle: 'A small start, a new world',
    menuSubtitle: 'Collect stars in a short round to explore the template.',
    result: (stars) => `You collected ${stars} star${stars === 1 ? '' : 's'}`,
    saved: 'Record saved. Try again!',
    saveFailed: 'Your record could not be saved. Please check the save status.',
  },
};

export const locales = { ko, en } satisfies Record<string, Strings>;
export type Locale = keyof typeof locales;

/** `setting`이 'auto'면 브라우저 언어에서 지원하는 첫 언어를, 없으면 `fallback`을 고른다. */
export function resolveStrings(
  setting: 'auto' | Locale,
  fallback: Locale,
  preferred: readonly string[] = browserLanguages(),
): { locale: Locale; text: Strings } {
  const locale =
    setting === 'auto'
      ? pickLocale(Object.keys(locales) as Locale[], preferred, fallback)
      : setting;
  return { locale, text: locales[locale] };
}

function browserLanguages(): readonly string[] {
  if (typeof navigator === 'undefined') return [];
  return navigator.languages?.length
    ? navigator.languages
    : [navigator.language];
}
