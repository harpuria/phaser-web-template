import Phaser from 'phaser';
import type { App } from '../app';
import { gameConfig } from '../config/game';
import { MoveInput } from '../core/input';
import { transition } from '../core/navigation';
import { centerSafeArea } from '../core/viewport';
import { assetKeys } from './assets';
import { roundMs } from './session';

/** 안전 영역(기본 해상도) 크기. 장면은 이 좌표로 배치한다. */
const { width: W, height: H } = gameConfig;

/** 격자는 안전 영역 바깥까지 그려 EXPAND로 늘어난 가장자리도 배경으로 채운다. */
function background(scene: Phaser.Scene) {
  centerSafeArea(scene, W, H);
  const grid = scene.add.graphics().lineStyle(1, 0x263448, 0.65);
  for (let x = -W; x < 2 * W; x += 48) grid.lineBetween(x, -H, x, 2 * H);
  for (let y = -H; y < 2 * H; y += 48) grid.lineBetween(-W, y, 2 * W, y);
  grid.lineStyle(2, 0x344458).strokeRoundedRect(26, 26, W - 52, H - 52, 20);
}

export class MenuScene extends Phaser.Scene {
  constructor(private app: App) {
    super('Menu');
  }
  create() {
    const cx = W / 2;
    this.app.setGameplay(false);
    this.app.session.mode = 'menu';
    this.app.onState();
    background(this);
    this.add
      .text(cx, 140, 'YOUR NEXT GAME', {
        fontFamily: 'monospace',
        fontSize: '18px',
        color: '#a3e635',
        letterSpacing: 5,
      })
      .setOrigin(0.5);
    const text = this.app.text.game;
    this.add
      .text(cx, 202, text.menuTitle, {
        fontFamily: 'sans-serif',
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#f8fafc',
      })
      .setOrigin(0.5);
    this.add
      .text(cx, 258, text.menuSubtitle, {
        fontFamily: 'sans-serif',
        fontSize: '20px',
        color: '#94a3b8',
      })
      .setOrigin(0.5);
    // 텍스처는 렌더 배율(k)만큼 크게 불러왔으므로 1/k로 줄여 원래 크기에 맞춘다.
    // 더 크게 보일 때는 정수배(2/k)로 키운다: 픽셀 아트 모드(nearest)에서 소수배는 도트가 고르지 않다.
    const k = this.app.renderScale;
    const player = this.add.image(cx, 363, assetKeys.player).setScale(2 / k);
    [cx - 120, cx + 120].forEach((x) =>
      this.add.image(x, 363, assetKeys.star).setScale(1 / k),
    );
    const hover = this.tweens.add({
      targets: player,
      y: 350,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
      paused: true,
    });
    const stopListening = this.app.listenSettings(({ reducedMotion }) => {
      if (reducedMotion) hover.pause();
      else hover.resume();
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, stopListening);
    this.cameras.main.fadeIn(this.app.transitionMs);
  }
  startGame() {
    transition(this, 'Game', this.app.transitionMs);
  }
}

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Image;
  private star!: Phaser.Physics.Arcade.Image;
  private controls!: MoveInput;
  private label!: Phaser.GameObjects.Text;
  private remaining = 0;
  private ended = false;

  constructor(private app: App) {
    super('Game');
  }
  create() {
    this.ended = false;
    this.remaining = roundMs(this.app.data.tuning.round_seconds);
    this.app.session.score = 0;
    this.app.session.mode = 'playing';
    this.app.onState();
    background(this);
    const k = this.app.renderScale;
    // 플레이 영역은 화면 배치(안전 영역 px)라 코드에 둔다. 게임 수치는 app.data.tuning에서 읽는다.
    this.physics.world.setBounds(46, 82, W - 92, H - 134);
    this.player = this.physics.add
      .image(W / 2, 300, assetKeys.player)
      .setScale(1 / k)
      .setCircle(23 * k, 3 * k, 3 * k) // 원 크기는 텍스처 화소 기준
      .setCollideWorldBounds(true);
    this.star = this.physics.add
      .image(650, 300, assetKeys.star)
      .setScale(1 / k)
      .setCircle(17 * k, k, k)
      .setImmovable(true);
    this.physics.add.overlap(this.player, this.star, () => this.collect());
    this.label = this.add.text(52, 44, '', {
      fontFamily: 'monospace',
      fontSize: '22px',
      color: '#e2e8f0',
    });
    this.controls = new MoveInput(this);
    this.app.audio?.playMusic(assetKeys.music);
    this.cameras.main.fadeIn(this.app.transitionMs);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () =>
      this.app.setGameplay(false),
    );
    this.app.setGameplay(true);
    if (this.app.pause.paused) this.scene.pause();
  }
  private collect() {
    if (this.ended) return;
    const { star_score, star_spawn_padding: pad } = this.app.data.tuning;
    const bounds = this.physics.world.bounds;
    this.app.session.score += star_score;
    this.star.setPosition(
      Phaser.Math.Between(bounds.left + pad, bounds.right - pad),
      Phaser.Math.Between(bounds.top + pad, bounds.bottom - pad),
    );
    this.app.audio?.sfx(assetKeys.collect);
    this.app.onState();
  }
  update(_time: number, delta: number) {
    if (this.ended) return;
    const direction = this.controls
      .move(this.player)
      .scale(this.app.data.tuning.player_speed);
    this.player.setVelocity(direction.x, direction.y);
    this.remaining = Math.max(0, this.remaining - delta);
    this.label.setText(
      `STARS  ${String(this.app.session.score).padStart(2, '0')}                         TIME  ${Math.ceil(this.remaining / 1000)}s`,
    );
    if (this.remaining === 0) this.finish();
  }
  finish() {
    if (this.ended) return;
    const score = this.app.session.score;
    this.ended = true;
    this.app.setGameplay(false);
    this.player.setVelocity(0, 0);
    this.app.save.update((data) => ({
      best: Math.max(data.best, score),
      rounds: data.rounds + 1,
    }));
    this.app.flush();
    this.app.platform.track('round_completed');
    this.app.session.mode = 'result';
    this.app.onState();
    this.add
      // 늘어난 가장자리까지 덮도록 안전 영역보다 크게 그린다.
      .rectangle(W / 2, H / 2, W * 3, H * 3, 0x101827, 0.92)
      .setDepth(10);
    this.add
      .text(W / 2, 230, this.app.text.game.result(score), {
        fontFamily: 'sans-serif',
        fontSize: '42px',
        fontStyle: 'bold',
        color: '#a3e635',
      })
      .setOrigin(0.5)
      .setDepth(11);
    const message =
      this.app.save.status === 'ready'
        ? this.app.text.game.saved
        : this.app.text.game.saveFailed;
    this.add
      .text(W / 2, 300, message, {
        fontFamily: 'sans-serif',
        fontSize: '21px',
        color: '#cbd5e1',
      })
      .setOrigin(0.5)
      .setDepth(11);
    // A natural break. Basic Launch is gated; SDK cooldown/unfilled errors are recoverable.
    if (!this.app.platform.isMock) void this.app.platform.midgame();
  }
  goHome() {
    transition(this, 'Menu', this.app.transitionMs);
  }
}
