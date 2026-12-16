import { parseCsv } from './csv';

/**
 * 조정값 표(`data/tuning.csv`)를 검증해 `{ id: 숫자 }`로 돌려준다.
 *
 * - 열: `id,value,min,max,unit,notes`. `min`·`max`는 비워 둘 수 있고, 채우면 범위를 검사한다.
 * - `ids`는 코드가 쓰는 id 전체다. 표에 없는 id, 코드가 모르는 id, 중복 id, 숫자가 아닌 값, 범위 밖 값은 모두 오류다.
 * - `overrides`(`config/tuning_overrides.json`)는 표 값 위에 덮어쓴다. 모르는 id나 범위 밖 값도 오류다.
 *
 * 오류는 문제를 모두 모아 한 번에 던진다. 게임은 시작 시 이 함수를 호출하므로 잘못된 수치로는 실행되지 않고,
 * 같은 검증을 단위 테스트가 실제 데이터 파일로 돌려 `npm run check`에서 먼저 잡는다.
 */
export function parseTuning<Id extends string>(
  csv: string,
  ids: readonly Id[],
  overrides: Readonly<Record<string, unknown>> = {},
): Record<Id, number> {
  const problems: string[] = [];
  const known = new Set<string>(ids);
  const rows = new Map<string, { value: number; min?: number; max?: number }>();
  const number = (raw: string | undefined, where: string) => {
    if (raw === undefined || raw === '') return undefined;
    const value = Number(raw);
    if (!Number.isFinite(value))
      problems.push(`${where}: "${raw}" is not a number`);
    return value;
  };
  let table: Record<string, string>[] = [];
  try {
    table = parseCsv(csv);
  } catch (error) {
    problems.push(error instanceof Error ? error.message : String(error));
  }
  for (const row of table) {
    const id = row.id ?? '';
    if (!id) {
      problems.push('row without id');
      continue;
    }
    if (rows.has(id)) problems.push(`${id}: duplicate id`);
    if (!known.has(id))
      problems.push(`${id}: unknown id (not used by the code)`);
    const value = number(row.value, `${id}.value`);
    if (value === undefined) problems.push(`${id}: value is empty`);
    rows.set(id, {
      value: value ?? NaN,
      min: number(row.min, `${id}.min`),
      max: number(row.max, `${id}.max`),
    });
  }
  for (const [id, raw] of Object.entries(overrides)) {
    const row = rows.get(id);
    if (!known.has(id) || !row) {
      problems.push(`override ${id}: unknown id`);
      continue;
    }
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      problems.push(`override ${id}: ${JSON.stringify(raw)} is not a number`);
      continue;
    }
    row.value = raw;
  }
  const result = {} as Record<Id, number>;
  for (const id of ids) {
    const row = rows.get(id);
    if (!row) {
      problems.push(`${id}: missing from the tuning table`);
      continue;
    }
    const { value, min, max } = row;
    if (min !== undefined && value < min)
      problems.push(`${id}: ${value} < min ${min}`);
    if (max !== undefined && value > max)
      problems.push(`${id}: ${value} > max ${max}`);
    result[id] = value;
  }
  if (problems.length)
    throw new Error(
      `Invalid tuning data:\n- ${[...new Set(problems)].join('\n- ')}`,
    );
  return result;
}
