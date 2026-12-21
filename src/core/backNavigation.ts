/**
 * 시스템 뒤로가기(앱인토스 `backEvent`)를 받았을 때 할 일. 플랫폼은 뒤로가기를 넘겨준 순간부터
 * 기본 동작(화면 닫기)을 하지 않으므로, 게임이 어느 화면에서든 결국 나갈 수 있게 해야 한다.
 *
 * 순서: 오류 상태면 바로 종료 → 광고 중이면 무시 → 열린 대화창(종료 확인 포함) 닫기
 * → 플레이 중이면 일시정지 → 그 밖(메뉴·결과·일시정지 화면)은 종료 확인.
 */
export type BackAction =
  'exit' | 'ignore' | 'close-dialog' | 'pause' | 'confirm-exit';

export interface BackState {
  /** 복구할 수 없는 오류 상태. 저장할 것이 없으므로 확인 없이 나간다. */
  fatal: boolean;
  /** 광고 요청·재생 중. 광고 화면은 호스트가 처리한다. */
  busy: boolean;
  /** 열린 대화창(설정·종료 확인 등)이 있는지. */
  dialogOpen: boolean;
  /** 조작 중인 플레이이고 아직 멈추지 않았는지. */
  playing: boolean;
}

export function decideBack(state: BackState): BackAction {
  if (state.fatal) return 'exit';
  if (state.busy) return 'ignore';
  if (state.dialogOpen) return 'close-dialog';
  if (state.playing) return 'pause';
  return 'confirm-exit';
}
