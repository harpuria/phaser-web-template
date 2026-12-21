import type Phaser from 'phaser';
import { gameConfig } from './config/game';
import { AudioService } from './core/audio';
import { PauseState } from './core/pause';
import { settingsSchema, type Settings } from './core/settings';
import { Store } from './core/store';
import { progressSchema, type Progress } from './game/save';
import { chooseRenderScale } from './core/renderScale';
import { bindFullscreenOrientation } from './core/screen';
import { loadGameData } from './game/data';
import { Session } from './game/session';
import { resolveStrings } from './game/strings';
import type { PlatformContext } from './services/bootstrap';
import {
  purchasesSchema,
  RemoveAds,
  type Purchases,
} from './services/removeAds';

/** 저장 키. 비동기 저장소(앱인토스)는 시작 전에 이 키들을 미리 읽는다(`main.ts` → `createPlatform`). */
export const storageKeys = {
  save: `${gameConfig.storagePrefix}:save`,
  settings: `${gameConfig.storagePrefix}:settings`,
  purchases: `${gameConfig.storagePrefix}:purchases`,
} as const;

export class App {
  readonly save: Store<Progress>;
  readonly settings: Store<Settings>;
  /** 구매 기록 캐시(진행 저장과 별도 키). 직접 쓰지 말고 `removeAds`를 거친다. */
  readonly purchases: Store<Purchases>;
  /** '광고 제거' 구매·복원·보유 상태. 보유 중이면 강제 광고(midgame)를 요청하지 않는다. */
  readonly removeAds: RemoveAds;
  readonly platform;
  readonly storageKind;
  readonly platformWarning;
  readonly pause = new PauseState(
    (paused) => {
      for (const key of gameConfig.pausableScenes) {
        if (paused && this.game?.scene.isActive(key))
          this.game.scene.pause(key);
        else if (!paused && this.game?.scene.isPaused(key))
          this.game.scene.resume(key);
      }
    },
    () => {
      // An ad request blocks controls; audio is muted only once the ad starts.
      this.audio?.suspend(this.pause.hasOtherThan('service'));
      this.syncGameplay();
      this.onState();
    },
  );
  /** 렌더 배율. 게임은 기본 해상도 × 이 값으로 그리고 카메라 zoom으로 맞춘다. 시작 시 한 번 정한다. */
  readonly renderScale = chooseRenderScale({
    dpr: window.devicePixelRatio || 1,
    screenWidth: screen.width,
    screenHeight: screen.height,
    baseWidth: gameConfig.width,
    baseHeight: gameConfig.height,
    coarse: matchMedia('(pointer: coarse)').matches,
    max: gameConfig.maxRenderScale,
    pixelArt: gameConfig.pixelArt,
  });
  /** 개발 서버에서 `?debug`: 물리 충돌 영역과 렌더 배율·FPS 표시. 배포 빌드에서는 항상 false. */
  readonly debug =
    import.meta.env.DEV && new URLSearchParams(location.search).has('debug');
  /** 사용자에게 보여줄 언어와 문구(`src/game/strings.ts`). 시작 시 한 번 정한다. */
  readonly strings = resolveStrings(
    gameConfig.locale,
    gameConfig.fallbackLocale,
  );
  readonly locale = this.strings.locale;
  readonly text = this.strings.text;
  /**
   * 게임 데이터(조정값 등, `src/game/data/`). 시작 시 한 번 읽고 검증하며, 잘못되면 생성이 실패해 시작 오류 안내가 뜬다.
   * 장면은 숫자를 코드에 쓰지 않고 `app.data.tuning.<id>`로 읽는다.
   */
  readonly data = loadGameData();
  /** 게임이 정의한 진행 중 상태(점수, 화면 모드 등). 저장하지 않는다. */
  readonly session = new Session();
  game?: Phaser.Game;
  audio?: AudioService;
  /** Preload가 필수 asset을 모두 불러오면 true. */
  ready = false;
  /** 사용자에게 보여줄 asset 로딩 실패 또는 처리되지 않은 오류. */
  loadingError = '';
  private fatalMessage = '';
  onState = () => {};
  private cleanup: (() => void)[] = [];
  private playing = false;
  private settingsListeners = new Set<(settings: Readonly<Settings>) => void>();
  private storage: PlatformContext['storage'];

  constructor(context: PlatformContext) {
    this.platform = context.platform;
    this.storage = context.storage;
    this.storageKind = context.storageKind;
    this.platformWarning = context.warning;
    this.save = new Store(context.storage, storageKeys.save, progressSchema);
    this.settings = new Store(
      context.storage,
      storageKeys.settings,
      settingsSchema(matchMedia('(prefers-reduced-motion: reduce)').matches),
    );
    this.purchases = new Store(
      context.storage,
      storageKeys.purchases,
      purchasesSchema,
    );
    this.removeAds = new RemoveAds(
      this.platform,
      this.purchases,
      gameConfig.services.removeAdsProduct,
    );
    this.removeAds.onChange = () => this.onState();
    void this.removeAds.restore();
    this.platform.onAdState = (state) => {
      this.audio?.setExternalMute('advertisement', state === 'playing');
      this.pause.set('service', state !== 'idle');
    };
  }

  /** Scenes report controllable gameplay, independent of the demo's session model. */
  setGameplay(active: boolean) {
    this.playing = active;
    this.syncGameplay();
  }
  /** 장면이 `setGameplay(true)`로 알린 조작 가능한 플레이 중인지. 일시정지 여부와 무관하다. */
  get gameplayActive() {
    return this.playing;
  }
  private syncGameplay() {
    // CrazyGames handles visibility/focus itself; only intentional breaks are reported.
    this.platform.setGameplay(
      this.playing && !this.fatalError && !this.pause.hasOtherThan('hidden'),
    );
  }

  get fatalError() {
    return this.fatalMessage;
  }
  /** Keep the first failure latched until reload; failed state must not be saved. */
  fail(message: string) {
    if (this.fatalError) return;
    this.fatalMessage = message || this.text.system.unknownError;
    if (this.game) this.game.input.enabled = false;
    this.pause.set('fatal', true);
  }

  attach(game: Phaser.Game) {
    this.game = game;
    this.audio = new AudioService(game.sound, this.settings.data);
    this.audio.suspend(this.pause.hasOtherThan('service'));
    if (this.fatalError) game.input.enabled = false;
    this.cleanup.push(
      this.platform.listenMute((muted) =>
        this.audio?.setExternalMute('platform', muted),
      ),
      bindFullscreenOrientation(game.scale, gameConfig.orientation),
    );
    const visibility = () => {
      if (document.hidden) this.flush();
      this.pause.set('hidden', document.hidden);
    };
    const flush = () => this.flush();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', flush);
    const timer = window.setInterval(flush, gameConfig.autosaveMs);
    this.cleanup.push(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', flush);
    });
    visibility();
  }
  flush() {
    if (this.fatalError) return;
    this.save.flush();
    this.settings.flush();
    this.purchases.flush();
    this.onState();
  }
  /**
   * 저장을 마치고 게임 화면을 닫는다(앱인토스). 닫을 수 없는 환경(웹)이면 아무것도 하지 않고 false.
   * 비동기 저장소는 쓰기가 끝나기를 최대 `exitSaveWaitMs`까지 기다린다.
   */
  async exit(exitSaveWaitMs = 3_000): Promise<boolean> {
    if (!this.platform.canExit) return false;
    this.flush();
    const written = this.storage?.whenWritten?.();
    if (written) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        written.catch(() => false),
        new Promise((resolve) => (timer = setTimeout(resolve, exitSaveWaitMs))),
      ]);
      clearTimeout(timer);
    }
    try {
      return await this.platform.exit();
    } catch (error) {
      console.warn('[Exit]', error);
      return false;
    }
  }
  get transitionMs() {
    return this.settings.data.reducedMotion ? 0 : gameConfig.transitionMs;
  }
  /** Apply settings to live consumers after updating or resetting the store. */
  applySettings() {
    const settings = this.settings.data;
    this.audio?.apply(settings);
    this.settingsListeners.forEach((listener) => listener(settings));
    this.onState();
  }
  listenSettings(listener: (settings: Readonly<Settings>) => void): () => void {
    this.settingsListeners.add(listener);
    listener(this.settings.data);
    return () => {
      this.settingsListeners.delete(listener);
    };
  }
  destroy() {
    this.flush();
    this.cleanup.forEach((fn) => fn());
    this.settingsListeners.clear();
    this.platform.destroy();
    this.audio?.destroy();
  }
}
