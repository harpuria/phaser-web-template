import { parseTuning } from '../../core/tuning';
import tuningCsv from '../../../data/tuning.csv?raw';
import tuningOverrides from '../../../config/tuning_overrides.json';

/**
 * 게임이 쓰는 조정값 id 전체. `data/tuning.csv`의 행과 정확히 일치해야 한다(빠지거나 남으면 시작 실패).
 * 새 수치는 코드에 숫자로 쓰지 말고 표에 행을 추가한 뒤 여기에 id를 넣고 `app.data.tuning.<id>`로 읽는다.
 */
export const tuningIds = [
  'round_seconds',
  'player_speed',
  'star_score',
  'star_spawn_padding',
  'reward_bonus_seconds',
] as const;
export type TuningId = (typeof tuningIds)[number];

export interface GameData {
  /** `data/tuning.csv` 값 위에 `config/tuning_overrides.json`을 덮어쓴 결과 */
  readonly tuning: Readonly<Record<TuningId, number>>;
}

/**
 * 게임 데이터를 읽고 검증한다. `App` 생성 시 한 번 호출된다.
 * 인자는 테스트용이며, 생략하면 저장소의 실제 파일을 쓴다.
 */
export function loadGameData(
  csv: string = tuningCsv,
  overrides: Readonly<Record<string, unknown>> = tuningOverrides,
): GameData {
  return { tuning: Object.freeze(parseTuning(csv, tuningIds, overrides)) };
}
