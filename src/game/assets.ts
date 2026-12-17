import type Phaser from 'phaser';

/** asset 키를 한곳에 모아 장면·UI에서 문자열을 반복하지 않는다. */
export const assetKeys = {
  player: 'player',
  star: 'star',
  music: 'music',
  collect: 'collect',
} as const;

/**
 * Queue game-specific assets here. Paths stay relative to Vite's deployment base.
 * SVG는 렌더 배율(k)만큼 크게 래스터화하고, 장면에서 `setScale(1 / k)`로 원래 크기에 맞춘다.
 * 픽셀 아트 PNG(`gameConfig.pixelArt: true`)는 원본 크기 그대로 불러와 `setScale(1)`(또는 2·3 같은 정수배)로 쓴다.
 * 카메라 zoom k가 정수라 도트 한 칸이 k×k 화소로 고르게 그려진다. @2x 파일을 만들지 않는다.
 * 고해상도 PNG(pixelArt: false)는 k배(@2x 등) 원본을 준비해 SVG와 같은 방식으로 쓴다.
 */
export function queueAssets(load: Phaser.Loader.LoaderPlugin, k = 1) {
  load.setPath(`${import.meta.env.BASE_URL}assets/demo/`);
  load.svg(assetKeys.player, 'player.svg', { width: 52 * k, height: 52 * k });
  load.svg(assetKeys.star, 'star.svg', { width: 36 * k, height: 36 * k });
  load.audio(assetKeys.collect, 'collect.wav');
  // 배경음처럼 긴 소리는 압축해 둔다. 브라우저가 재생할 수 있는 첫 파일을 고르므로 Ogg를 못 읽는 Safari는 m4a(AAC)를 받는다.
  load.audio(assetKeys.music, ['music.ogg', 'music.m4a']);
}
