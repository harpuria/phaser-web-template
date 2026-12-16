/**
 * RFC 4180 형식 CSV를 행 객체 배열로 바꾼다(첫 줄은 열 이름).
 * 따옴표 안의 쉼표·줄바꿈·`""`, CRLF, UTF-8 BOM, 빈 줄을 처리한다. 값은 앞뒤 공백을 지운 문자열이다.
 * 열 수가 머리글과 다른 행이 있으면 줄 번호와 함께 오류를 던진다.
 */
export function parseCsv(text: string): Record<string, string>[] {
  const rows = splitRows(text.replace(/^\uFEFF/, ''));
  const header = rows.shift();
  if (!header) return [];
  const names = header.cells.map((name) => name.trim());
  if (names.some((name) => !name))
    throw new Error('CSV header has an empty column name');
  return rows.map(({ cells, line }) => {
    if (cells.length !== names.length)
      throw new Error(
        `CSV line ${line}: expected ${names.length} columns, got ${cells.length}`,
      );
    return Object.fromEntries(
      names.map((name, i) => [name, (cells[i] ?? '').trim()]),
    );
  });
}

function splitRows(text: string) {
  const rows: { cells: string[]; line: number }[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let rowLine = 1;
  const endRow = () => {
    cells.push(cell);
    if (cells.length > 1 || cells[0]!.trim() !== '')
      rows.push({ cells, line: rowLine });
    cells = [];
    cell = '';
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else {
        if (char === '\n') line++;
        cell += char;
      }
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      cells.push(cell);
      cell = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      endRow();
      line++;
      rowLine = line;
    } else cell += char;
  }
  if (quoted) throw new Error(`CSV line ${rowLine}: unclosed quote`);
  if (cell !== '' || cells.length > 0) endRow();
  return rows;
}
