import Phaser from 'phaser';
import type { App } from '../app';
import { gameConfig } from '../config/game';

export class BootScene extends Phaser.Scene {
  constructor(private app: App) {
    super('Boot');
  }
  create() {
    if (gameConfig.pixelArt)
      // Phaser의 pixelArt는 캔버스 CSS까지 nearest(pixelated)로 바꾼다. 캔버스는 정수 배율 k로 이미 선명하게
      // 그렸으므로, 화면 크기에 맞추는 마지막 확대·축소는 부드럽게 해야 소수 비율에서도 도트 크기가 고르다.
      Phaser.Display.Canvas.CanvasInterpolation.setBicubic(this.game.canvas);
    this.app.attach(this.game);
    this.scene.start('Preload');
  }
}
