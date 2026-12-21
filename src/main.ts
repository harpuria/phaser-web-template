import Phaser from 'phaser';
import { App, storageKeys } from './app';
import { gameConfig } from './config/game';
import { watchUncaughtErrors } from './core/errors';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { GameScene, MenuScene } from './game/scenes';
import { Shell } from './ui/Shell';
import { createPlatform } from './services/bootstrap';
import { resolveStrings } from './game/strings';
import './style.css';

const { locale, text } = resolveStrings(
  gameConfig.locale,
  gameConfig.fallbackLocale,
);
document.title = gameConfig.title;
document.documentElement.lang = locale;
let disposed = false;
let teardown = () => {};
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    disposed = true;
    teardown();
  });

async function start() {
  const context = await createPlatform({
    ...gameConfig.services,
    development: import.meta.env.DEV,
    storageKeys: Object.values(storageKeys),
  });
  if (disposed) {
    context.platform.destroy();
    return;
  }
  let app: App;
  try {
    app = new App(context);
  } catch (error) {
    // App이 만들어지지 않으면 teardown도 없으므로 SDK 연결을 여기서 정리한다.
    context.platform.destroy();
    throw error;
  }
  const shell = new Shell(app);
  const stopWatchingErrors = watchUncaughtErrors((message) => {
    app.fail(message);
  });
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: gameConfig.width * app.renderScale,
    height: gameConfig.height * app.renderScale,
    backgroundColor: gameConfig.background,
    pixelArt: gameConfig.pixelArt,
    scale: {
      mode: Phaser.Scale.EXPAND,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      fullscreenTarget: 'stage',
    },
    physics: { default: 'arcade', arcade: { debug: app.debug } },
    input: {
      activePointers: 2,
      gamepad: true,
      keyboard: { target: document.getElementById('game')! },
    },
    scene: [
      new BootScene(app),
      new PreloadScene(app),
      new MenuScene(app),
      new GameScene(app),
    ],
  });

  // Keep hot module replacement from accumulating canvases, timers and DOM listeners.
  teardown = () => {
    stopWatchingErrors();
    shell.destroy();
    app.destroy();
    game.destroy(true);
  };
}

void start().catch((error: unknown) => {
  if (disposed) return;
  console.error('[Startup]', error);
  const root = document.getElementById('app')!;
  root.textContent = text.system.startupFailed;
  root.setAttribute('role', 'alert');
  // 개발 서버에서는 원인(예: data/tuning.csv 검증 문제 목록)을 화면에도 보여 준다.
  if (import.meta.env.DEV) {
    const detail = document.createElement('pre');
    detail.className = 'startup-error';
    detail.textContent = error instanceof Error ? error.message : String(error);
    root.append(detail);
  }
});
