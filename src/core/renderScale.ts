export interface RenderScaleInput {
  /** window.devicePixelRatio */
  dpr: number;
  /** 화면(전체화면 기준) CSS 크기 */
  screenWidth: number;
  screenHeight: number;
  /** 안전 영역(gameConfig.width/height) */
  baseWidth: number;
  baseHeight: number;
  /** 터치 위주 기기(휴대폰·태블릿)인지 */
  coarse: boolean;
  /** 기기 종류별 상한. GPU가 칠하는 화소 수는 배율의 제곱으로 늘어난다. */
  max: { desktop: number; mobile: number };
  /** 픽셀 아트 모드(`gameConfig.pixelArt`). 정수 배율만 고른다. */
  pixelArt?: boolean;
}

/**
 * 렌더 배율 k를 고른다. 게임은 width·k × height·k 화소로 그리고 카메라 zoom k로 보여 주므로
 * 장면 좌표는 그대로 안전 영역 단위다. 전체화면에서 실제 화소(`dpr × 화면 배율`)에 가까운 값을 목표로 한다.
 *
 * - 일반 모드: 1 이상, 기기별 상한 이하로 0.25 단위 반올림한다.
 * - 픽셀 아트 모드: 텍스처 한 화소가 캔버스 k×k 화소로 고르게 그려지도록 정수만 고른다.
 *   실제 화소보다 작지 않은 정수로 올림하고(브라우저가 캔버스를 줄여 표시하므로 도트 크기가 고르다),
 *   상한도 정수로 올림한다(예: 1.5 → 2).
 */
export function chooseRenderScale(input: RenderScaleInput): number {
  const long = Math.max(input.screenWidth, input.screenHeight);
  const short = Math.min(input.screenWidth, input.screenHeight);
  const baseLong = Math.max(input.baseWidth, input.baseHeight);
  const baseShort = Math.min(input.baseWidth, input.baseHeight);
  const fit = Math.min(long / baseLong, short / baseShort);
  const cap = Math.max(input.coarse ? input.max.mobile : input.max.desktop, 1);
  const target = input.dpr * fit;
  if (input.pixelArt) {
    // 0.05 여유: 부동소수 오차(1.0000001 등) 때문에 한 단계 크게 고르지 않는다.
    const raw = Math.ceil(target - 0.05);
    return Math.min(Math.max(raw || 1, 1), Math.ceil(cap));
  }
  const raw = Math.round(target * 4) / 4;
  return Math.min(Math.max(raw || 1, 1), cap);
}
