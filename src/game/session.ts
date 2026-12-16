/**
 * 한 판 길이(ms). 기본값은 조정값 `round_seconds`(`data/tuning.csv`)다.
 * `?round=초`로 짧게 줄일 수 있다(기본값보다 길게는 못 늘린다). E2E 테스트 계약(`tests/e2e/ui.ts`의 `quickRound`)이라
 * 배포 빌드 검사(`E2E_PREVIEW=1`)에서도 쓰므로 배포 빌드에서도 읽는다. 판을 줄이기만 해 보상·랭킹을 늘리지는 못한다.
 * 보상·랭킹을 늘릴 수 있는 조정값을 새로 만들면 `import.meta.env.DEV`일 때만 읽는다.
 */
export function roundMs(
  roundSeconds: number,
  search = location.search,
): number {
  const seconds = Number(new URLSearchParams(search).get('round'));
  return (seconds > 0 ? Math.min(seconds, roundSeconds) : roundSeconds) * 1000;
}

export type Mode = 'menu' | 'playing' | 'result';

/** 예제 게임의 진행 중 상태. 저장하지 않는 값만 둔다(저장 값은 save.ts). */
export class Session {
  mode: Mode = 'menu';
  score = 0;
  /** 보상형 광고로 얻은 다음 판 추가 시간(초). 판을 시작할 때 쓰고 0으로 돌린다. */
  bonusSeconds = 0;
}
