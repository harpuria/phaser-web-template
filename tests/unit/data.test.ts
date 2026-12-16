import { describe, expect, it } from 'vitest';
import { parseCsv } from '../../src/core/csv';
import { parseTuning } from '../../src/core/tuning';
import { loadGameData, tuningIds } from '../../src/game/data';

describe('parseCsv', () => {
  it('reads quoted cells, CRLF, BOM and blank lines', () => {
    const csv =
      '\uFEFFid,value,notes\r\na,1,"one, two"\r\n\r\nb, 2 ,"say ""hi""\nnext"\n';
    expect(parseCsv(csv)).toEqual([
      { id: 'a', value: '1', notes: 'one, two' },
      { id: 'b', value: '2', notes: 'say "hi"\nnext' },
    ]);
  });

  it('rejects rows with the wrong column count and unclosed quotes', () => {
    expect(() => parseCsv('id,value\na,1,2')).toThrow(/line 2/);
    expect(() => parseCsv('id,value\na,"1')).toThrow(/unclosed quote/);
  });
});

describe('parseTuning', () => {
  const ids = ['speed', 'lives'] as const;
  const csv =
    'id,value,min,max,unit,notes\nspeed,200,50,500,px/s,\nlives,3,1,,,\n';

  it('returns values by id and applies overrides', () => {
    expect(parseTuning(csv, ids)).toEqual({ speed: 200, lives: 3 });
    expect(parseTuning(csv, ids, { speed: 260 })).toEqual({
      speed: 260,
      lives: 3,
    });
  });

  it.each([
    ['missing id', 'id,value\nspeed,1\n', {}, /lives: missing/],
    ['unknown id', `${csv}jump,4,,,,\n`, {}, /jump: unknown id/],
    ['duplicate id', `${csv}lives,2,,,,\n`, {}, /lives: duplicate/],
    ['not a number', csv.replace('200', 'fast'), {}, /not a number/],
    ['empty value', csv.replace('200', ''), {}, /value is empty/],
    ['below min', csv.replace('200', '10'), {}, /speed: 10 < min 50/],
    ['above max', csv, { speed: 900 }, /speed: 900 > max 500/],
    ['unknown override', csv, { jump: 1 }, /override jump: unknown/],
    ['override not a number', csv, { speed: '9' }, /not a number/],
  ])('fails loudly on %s', (_name, table, overrides, message) => {
    expect(() => parseTuning(table, ids, overrides)).toThrow(message);
  });
});

it('the shipped data files are valid and cover every id the game uses', () => {
  const data = loadGameData();
  expect(Object.keys(data.tuning).sort()).toEqual([...tuningIds].sort());
  expect(Object.isFrozen(data.tuning)).toBe(true);
});
