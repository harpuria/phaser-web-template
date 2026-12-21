import type { App } from '../app';
import { gameConfig } from '../config/game';
import { fullscreenAvailable } from '../core/screen';
import { GameScene, MenuScene } from '../game/scenes';
import { MockAdapter } from '../services/platform';
import { escape as e, SystemUi } from './system';

/**
 * 예제 HTML UI(조작 버튼 줄, 기록, 설정 창). 파생 게임에 맞게 교체한다.
 * 교체할 때도 `SystemUi`(오류·광고 중 조작 차단, 일시정지·회전 안내)는 그대로 연결한다.
 *
 * 게임 카드가 창 전체를 채우고 페이지 스크롤이 없다(CrazyGames·itch.io iframe과 단독 탭 공통).
 * 서비스 사용 예시: 보상형 광고(`#reward`, 메뉴·결과 화면), 광고 제거 구매(설정 창 `#purchase`).
 * 중간 광고(midgame)는 판이 끝날 때 `GameScene.finish()`가 요청한다.
 */
export class Shell {
  private controller = new AbortController();
  private root: HTMLElement;
  private system: SystemUi;
  private noticeTimer?: number;

  constructor(private app: App) {
    this.root = document.querySelector<HTMLElement>('#app')!;
    this.root.innerHTML = this.stageMarkup() + this.dialogMarkup();
    this.system = new SystemUi(app, {
      container: this.root.querySelector<HTMLElement>('.canvas-wrap')!,
      gameElement: this.element('game'),
      scope: this.root,
    });
    this.bind();
    app.onState = () => this.render();
    this.render();
  }

  private get text() {
    return this.app.text.shell;
  }

  private stageMarkup() {
    const t = this.text;
    return `<section class="stage-card" id="stage" data-orientation="${gameConfig.orientation}">
        <div class="stage-heading"><span id="compact-stats"></span><span id="mode-label">MENU</span></div>
        <div class="canvas-wrap"><div id="game" tabindex="0" aria-label="${e(t.gameLabel)}"></div><p id="notice" class="toast" role="status" aria-live="polite" hidden></p></div>
        <div class="game-toolbar"><p><kbd>W A S D</kbd> / <kbd>↑ ↓ ← →</kbd> ${e(t.moveHint)}</p><div>
          <button id="fullscreen" class="secondary" data-game-control hidden>${e(t.fullscreen)}</button>
          <button id="pause" class="secondary" data-game-control hidden>${e(t.pause)}</button>
          <button id="home" class="secondary" data-game-control hidden>${e(t.home)}</button>
          <button id="settings" class="secondary" data-game-control>${e(t.settings)}</button>
          <button id="retry-save" class="secondary" data-game-control hidden>${e(t.retrySave)}</button>
          <button id="reward" class="secondary" data-game-control hidden>${e(t.reward(this.app.data.tuning.reward_bonus_seconds))}</button>
          <button id="play" class="primary" data-game-control>${e(t.play)}</button>
        </div></div>
      </section>`;
  }

  private dialogMarkup() {
    const t = this.text;
    const range = (id: 'master' | 'music' | 'sfx') =>
      `<label class="range-label">${e(t[id])}<input id="${id}" type="range" min="0" max="1" step="0.05" /></label>`;
    return `<dialog id="settings-dialog" aria-labelledby="settings-title"><form method="dialog"><div class="panel-title"><h2 id="settings-title">${e(t.settingsTitle)}</h2><span class="tag" id="storage-kind">LOCAL SAVE</span><button id="settings-close" class="icon-button" aria-label="${e(t.closeSettings)}">✕</button></div>
      <p class="caption" id="storage-status"></p>
      <p class="caption">${e(t.best)} <strong id="best">0</strong> · ${e(t.rounds)} <strong id="rounds">0</strong></p>
      <label class="check"><input id="muted" type="checkbox" /> ${e(t.muted)}</label>${range('master')}${range('music')}${range('sfx')}<label class="check"><input id="reducedMotion" type="checkbox" /> ${e(t.reducedMotion)}</label>
      <button id="purchase" type="button" class="secondary wide" data-game-control hidden>${e(t.removeAds)}</button><p class="caption" id="purchase-status" role="status"></p>
      <fieldset id="mock-services" hidden><legend>${e(t.mockTitle)}</legend><label class="check"><input id="consent" type="checkbox" /> ${e(t.consent)}</label><select id="outcome" aria-label="${e(t.outcomeLabel)}">${(['completed', 'cancelled', 'error'] as const).map((value) => `<option value="${value}">${e(t.outcomes[value])}</option>`).join('')}</select></fieldset>
      <hr /><p class="caption">${e(t.resetNote)}</p><button id="reset" type="button" class="danger wide">${e(t.reset)}</button><button id="reset-settings" type="button" class="secondary wide">${e(t.resetSettings)}</button><button id="settings-done" class="primary wide">${e(t.done)}</button></form></dialog>`;
  }

  private element<T extends HTMLElement = HTMLElement>(id: string) {
    return this.root.querySelector<T>(`#${id}`)!;
  }
  private on(id: string, event: string, handler: () => void) {
    this.element(id).addEventListener(event, handler, {
      signal: this.controller.signal,
    });
  }
  /** 게임 화면 위에 짧은 알림을 잠깐 띄운다. */
  private notify(message: string) {
    const notice = this.element('notice');
    notice.textContent = message;
    notice.hidden = false;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = window.setTimeout(() => (notice.hidden = true), 4000);
  }
  private bind() {
    const app = this.app;
    const t = this.text;
    this.on('game', 'pointerdown', () => this.element('game').focus());
    this.on('game', 'blur', () => {
      for (const scene of app.game?.scene.getScenes(false) ?? [])
        scene.input?.keyboard?.resetKeys();
    });
    this.on('play', 'click', () => {
      const mode = app.session.mode;
      if (!app.game?.scene.isActive('Menu') && mode !== 'result') return;
      if (mode === 'menu')
        (app.game!.scene.getScene('Menu') as MenuScene).startGame();
      else app.game!.scene.getScene('Game').scene.restart();
      this.element('game').focus({ preventScroll: true });
    });
    this.on('pause', 'click', () => {
      app.pause.set('manual', !app.pause.has('manual'));
      this.element('game').focus();
    });
    this.on('home', 'click', () => {
      app.pause.set('manual', false);
      (app.game?.scene.getScene('Game') as GameScene).goHome();
    });
    this.on('fullscreen', 'click', () => {
      app.game?.scale.toggleFullscreen();
    });
    const settingFields = [
      'master',
      'music',
      'sfx',
      'muted',
      'reducedMotion',
    ] as const;
    this.on('settings', 'click', () => {
      const settings = app.settings.data;
      for (const key of settingFields) {
        const value = settings[key];
        const input = this.element<HTMLInputElement>(key);
        if (typeof value === 'boolean') input.checked = value;
        else input.value = String(value);
      }
      app.pause.set('settings', true);
      this.element<HTMLDialogElement>('settings-dialog').showModal();
    });
    this.on('settings-dialog', 'close', () => {
      app.pause.set('settings', false);
      app.flush();
    });
    for (const key of settingFields) {
      this.on(key, 'input', () => {
        const input = this.element<HTMLInputElement>(key);
        app.settings.update((settings) => ({
          ...settings,
          [key]:
            input.type === 'checkbox' ? input.checked : Number(input.value),
        }));
        app.applySettings();
        this.render();
      });
      // 슬라이더는 끄는 동안 input이 계속 오므로 값이 정해질 때(change)만 저장한다.
      this.on(key, 'change', () => app.settings.flush());
    }
    this.on('retry-save', 'click', () => {
      app.flush();
      this.notify(
        app.save.status === 'ready' && app.settings.status === 'ready'
          ? t.notices.savedAll
          : t.notices.notSavedYet,
      );
    });
    this.on('reset', 'click', () => {
      if (!confirm(t.confirmReset)) return;
      this.notify(
        app.save.reset() ? t.notices.resetDone : t.notices.storageInaccessible,
      );
      this.render();
    });
    this.on('reset-settings', 'click', () => {
      if (!confirm(t.confirmResetSettings)) return;
      this.notify(
        app.settings.reset()
          ? t.notices.settingsReset
          : t.notices.storageInaccessible,
      );
      app.applySettings();
      this.element<HTMLDialogElement>('settings-dialog').close();
      this.render();
    });
    // 개발용 Mock 조작(설정 창, Mock 환경에서만 보인다). 실제 플랫폼에서는 동의·결과를 플랫폼이 정한다.
    this.on('consent', 'change', () => {
      app.platform.consent = this.element<HTMLInputElement>('consent').checked;
    });
    this.on('outcome', 'change', () => {
      if (app.platform.adapter instanceof MockAdapter)
        app.platform.adapter.outcome = this.element<HTMLSelectElement>(
          'outcome',
        ).value as MockAdapter['outcome'];
    });
    // 보상형 광고 예시: 끝까지 본 경우(completed)에만 다음 한 판에 시간을 더한다.
    // 이 보상은 저장하지 않는다. 재화처럼 저장하는 보상이라면 `result.mock`이 true일 때 저장하지 않는다(removeAds.ts 참고).
    this.on('reward', 'click', () => {
      void (async () => {
        if (app.pause.has('service')) return;
        this.notify(t.notices.requesting);
        const result = await app.platform.rewarded();
        const seconds = app.data.tuning.reward_bonus_seconds;
        if (result.status === 'completed') app.session.bonusSeconds = seconds;
        // 결과 코드(completed, unavailable 등)는 언어와 관계없이 그대로 표시한다.
        const detail =
          result.status === 'completed'
            ? (result.mock ? t.notices.mockNote : '') +
              t.notices.bonusReady(seconds)
            : '';
        this.notify(`${t.notices.rewardLabel}: ${result.status}${detail}`);
        this.render();
      })();
    });
    // 광고 제거 예시: 구매는 `app.removeAds.buy()`로만 한다. 보유 중이면 중간 광고가 나오지 않는다.
    this.on('purchase', 'click', () => {
      void (async () => {
        const status = this.element('purchase-status');
        status.textContent = t.notices.requesting;
        const result = await app.removeAds.buy();
        const mock =
          result.status === 'completed' && result.mock
            ? t.notices.mockNote
            : '';
        const removed = app.removeAds.owned ? ` · ${t.adsRemoved}` : '';
        status.textContent = `${t.notices.purchaseLabel}: ${result.status}${mock}${removed}`;
        this.render();
      })();
    });
    document.addEventListener(
      'keydown',
      (event) => {
        if (
          app.fatalError ||
          event.code !== 'Escape' ||
          event.repeat ||
          this.element<HTMLDialogElement>('settings-dialog').open ||
          app.session.mode !== 'playing'
        )
          return;
        app.pause.set('manual', !app.pause.has('manual'));
      },
      { signal: this.controller.signal },
    );
  }
  render() {
    const app = this.app;
    const t = this.text;
    this.root.dataset.reducedMotion = String(app.settings.data.reducedMotion);
    const mode = app.session.mode;
    const { best, rounds } = app.save.data;
    const set = (id: string, value: string) => {
      this.element(id).textContent = value;
    };
    set('best', String(best));
    set('rounds', String(rounds));
    const sessionOnly =
      app.storageKind === 'local' &&
      [app.save, app.settings].every(
        (store) => store.status === 'unavailable' && !store.canRetry,
      );
    set(
      'compact-stats',
      sessionOnly ? t.storage.sessionOnlyLabel : t.compactStats(best, rounds),
    );

    const ready =
      app.save.status === 'ready' && app.settings.status === 'ready';
    const localSdk = app.platform.environment === 'local';
    set(
      'storage-kind',
      localSdk
        ? 'SDK LOCAL SAVE'
        : app.storageKind === 'crazygames'
          ? 'CRAZYGAMES SAVE'
          : app.storageKind === 'appsintoss'
            ? 'TOSS SAVE'
            : app.storageKind === 'local' && !sessionOnly
              ? 'LOCAL SAVE'
              : 'SAVE UNAVAILABLE',
    );
    const canRetry = app.save.canRetry || app.settings.canRetry;
    this.element('retry-save').hidden = !canRetry;
    // data-state는 문구와 관계없이 저장 상태를 나타낸다(검사·다른 UI에서 사용).
    const storageState =
      app.platformWarning ||
      (sessionOnly
        ? 'session-only'
        : ready
          ? 'ready'
          : canRetry
            ? 'retrying'
            : 'protected');
    const storageStatus = this.element('storage-status');
    storageStatus.dataset.state = storageState;
    storageStatus.textContent = {
      'platform-unavailable': app.text.system.platformUnavailable,
      'session-only': t.storage.sessionOnly,
      ready: localSdk
        ? t.storage.sdkLocal
        : app.storageKind === 'crazygames'
          ? t.storage.crazygames
          : app.storageKind === 'appsintoss'
            ? t.storage.appsintoss
            : t.storage.local,
      retrying: t.storage.retrying,
      protected: t.storage.protectedMode(app.save.status, app.settings.status),
    }[storageState];
    this.element('settings').dataset.alert = String(storageState !== 'ready');
    this.element<HTMLButtonElement>('reset').disabled = sessionOnly;
    this.element<HTMLButtonElement>('reset-settings').disabled = sessionOnly;

    this.element('mode-label').textContent = app.pause.paused
      ? 'PAUSED'
      : mode.toUpperCase();
    this.element('pause').hidden = mode !== 'playing';
    const manual = app.pause.has('manual');
    this.element('pause').textContent = manual ? t.resume : t.pause;
    this.element('pause').setAttribute('aria-pressed', String(manual));
    this.element('home').hidden = mode === 'menu';
    this.element('play').hidden = mode === 'playing';
    this.element('play').textContent = mode === 'result' ? t.replay : t.play;
    // 앱인토스는 호스트가 이미 전체 화면으로 띄우므로 웹 전체화면 버튼을 두지 않는다.
    this.element('fullscreen').hidden = !(
      app.ready &&
      app.game &&
      gameConfig.platform !== 'appsintoss' &&
      fullscreenAvailable(app.game)
    );
    // 서비스 버튼은 쓸 수 있는 환경에서만 보인다(광고 없는 Basic Launch, 결제 미연결 등에서는 숨김).
    this.element('reward').hidden =
      mode === 'playing' ||
      !app.platform.adsAvailable ||
      app.session.bonusSeconds > 0;
    const owned = app.removeAds.owned;
    this.element('purchase').hidden = owned || !app.platform.billingAvailable;
    const purchaseStatus = this.element('purchase-status');
    if (owned && !purchaseStatus.textContent)
      set('purchase-status', t.adsRemoved);
    this.element('mock-services').hidden = !app.platform.isMock;

    // 공통 계약(준비·광고·오류 상태의 조작 차단, 오버레이)을 마지막에 적용한다.
    this.system.render();
  }
  destroy() {
    clearTimeout(this.noticeTimer);
    this.system.destroy();
    this.controller.abort();
    this.app.onState = () => {};
  }
}
