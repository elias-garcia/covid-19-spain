import { ParsingError } from "../domain/parsing.error";
import { ReportData, Report } from "../../../shared/domain/report.interface";

export { parseReport };

function parseNumericValue(value: string): number {
  return Number(value.replace(".", "").replace(",", "."));
}

function normalizeString(value: string): string {
  return value.normalize("NFD").replace(/[^a-zA-Z0-9-.\s\n\r]/g, "");
}

function normalizeWhiteSpaces(value: string): string {
  return value.replace(/\s{2,}/g, " ");
}

function slugifyAutonomousCommunityName(name: string[]): string {
  return name.join("-").replace(".", "");
}

function parseRowValues(values: number[]): ReportData["values"] {
  switch (values.length) {
    case 2: {
      return {
        cases: values[0],
        deaths: values[1],
        hospitalized: null,
        icu: null,
        recovered: null
      };
    }
    case 3: {
      return {
        cases: values[0],
        deaths: values[2],
        hospitalized: null,
        icu: null,
        recovered: null
      };
    }
    case 4: {
      return {
        cases: values[0],
        deaths: values[3],
        hospitalized: null,
        icu: values[2],
        recovered: null
      };
    }
    case 6: {
      return {
        cases: values[0],
        deaths: values[4],
        hospitalized: values[2],
        icu: values[3],
        recovered: null
      };
    }
    case 7: {
      return {
        cases: values[0],
        deaths: values[4],
        hospitalized: values[2],
        icu: values[3],
        recovered: values[5]
      };
    }
    default: {
      throw new ParsingError(
        `I can only parse tables with 4 columns. This has ${values.length}`
      );
    }
  }
}

function parseTableRows(tableRows: string[]): ReportData[] {
  return tableRows.map((tableRow: string) => {
    const rowColumns: string[] = tableRow.split(" ");
    const [name, rowValues] = rowColumns.reduce<[string[], number[]]>(
      (acc: [string[], number[]], currentValue: string) => {
        const [totalName, totalRowValues] = acc;
        const parsedValue = parseNumericValue(currentValue);

        return Number.isNaN(parsedValue)
          ? [[...totalName, currentValue], totalRowValues]
          : [totalName, [...totalRowValues, parsedValue]];
      },
      [[], []]
    );

    return {
      autonomousCommunity: slugifyAutonomousCommunityName(name),
      values: parseRowValues(rowValues)
    };
  });
}

function groupRowsData(tableData: string[]): string[] {
  const tableRows: string[] = [];
  let i = 0;

  while (i < tableData.length) {
    const value: string = tableData[i];

    if (Number.isNaN(parseNumericValue(value)) === true) {
      let missingValues: string = value;
      let j = i + 1;

      while (
        j < tableData.length &&
        Number.isNaN(parseNumericValue(tableData[j])) === true
      ) {
        missingValues += `-${tableData[j]}`;
        j++;
      }
      while (
        j < tableData.length &&
        Number.isNaN(parseNumericValue(tableData[j])) === false
      ) {
        missingValues += ` ${tableData[j]}`;
        j++;
      }
      i = j;
      tableRows.push(missingValues);
    } else {
      i++;
    }
  }

  return tableRows;
}

function parseTable(text: string): string[] {
  const lowerCaseText: string = normalizeString(text).toLowerCase();
  const textWithoutBeginning = lowerCaseText.slice(
    lowerCaseText.indexOf("andalucia"),
    text.length
  );
  const tableData = normalizeWhiteSpaces(textWithoutBeginning).split(" ");
  const groupedRowsData = groupRowsData(tableData);

  return groupRowsData(tableData).slice(
    0,
    groupedRowsData.findIndex((value: string) => value.includes("la-rioja")) + 1
  );
}

function formatDayOrMonth(value: string): string {
  return value.length === 1 ? `0${value}` : value;
}

function formatYear(value: string): string {
  return value.length === 2 ? `20${value}` : value;
}

function formatDate(date: string): string {
  const [day, month, year] = date.split(".");

  return `${formatYear(year)}-${formatDayOrMonth(month)}-${formatDayOrMonth(
    day
  )}T00:00:00Z`;
}

function parseDate(text: string): string {
  const regExpMatch: RegExpMatchArray | null = text.match(
    /[0-9]{1,2}.[0-9]{1,2}.[0-9]{2,4}/g
  );

  if (regExpMatch === null) {
    throw new ParsingError("I couldn't find the date in the report");
  }

  const reportDate = formatDate(regExpMatch[0]);
  // Report 509 is dated like the one before it: a report can't be older than
  // the data it holds.
  const consolidationMatch: RegExpMatchArray | null = text.match(
    /consolidados\s+a\s+las\s+[0-9:]+\s+horas\s+del\s+([0-9]{1,2}\.[0-9]{1,2}\.[0-9]{4})/
  );
  const consolidationDate =
    consolidationMatch === null
      ? reportDate
      : formatDate(consolidationMatch[1]);

  return consolidationDate > reportDate ? consolidationDate : reportDate;
}

function parseCombinedTable(text: string): ReportData[] {
  return parseTableRows(parseTable(text));
}
// From report 77 on, the figures are split across several tables: cases in
// the first one, and hospitalizations, ICU admissions, deaths and recoveries
// in others. Each table is found by its rows (one per autonomous community)
// and told apart by its heading.

const AUTONOMOUS_COMMUNITIES: ReadonlyArray<[string, string[]]> = [
  ["andalucia", ["andalucia"]],
  ["aragon", ["aragon"]],
  ["asturias", ["asturias"]],
  ["baleares", ["baleares", "illes balears", "islas baleares"]],
  ["canarias", ["canarias"]],
  ["cantabria", ["cantabria"]],
  [
    "castilla-la-mancha",
    ["castilla la mancha", "castilla-la mancha", "castilla - la mancha"]
  ],
  ["castilla-y-leon", ["castilla y leon"]],
  ["cataluna", ["cataluna"]],
  ["ceuta", ["ceuta"]],
  [
    "c-valenciana",
    [
      "c. valenciana",
      "c valenciana",
      "comunidad valenciana",
      "comunitat valenciana"
    ]
  ],
  ["extremadura", ["extremadura"]],
  ["galicia", ["galicia"]],
  ["madrid", ["madrid"]],
  ["melilla", ["melilla"]],
  ["murcia", ["murcia"]],
  ["navarra", ["navarra"]],
  ["pais-vasco", ["pais vasco"]],
  ["la-rioja", ["la rioja"]]
];

const FIRST_AUTONOMOUS_COMMUNITY = AUTONOMOUS_COMMUNITIES[0][0];
const HEADING_WORDS = 45;
const LONG_HEADING_WORDS = 110;
const CASES_WITH_DEATHS_COLUMNS = 9;
const DEATHS_COLUMNS = 3;

interface Cell {
  readonly value: number | null;
  readonly isWholeNumber: boolean;
  // The cell has a footnote mark of its own, like the totals that aren't
  // comparable and so come without the figure for the new ones.
  hasMark: boolean;
}

interface TableRow {
  readonly position: number;
  readonly autonomousCommunity: string;
  readonly cells: Cell[];
}

interface Table {
  readonly heading: string;
  readonly longHeading: string;
  readonly rows: Map<string, Cell[]>;
}

function splitInWords(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/\s+/)
    .filter((word: string) => word !== "");
}

// "Galicia*" is "galicia" with a footnote.
function stripMarks(word: string): string {
  return word.replace(/[^a-z0-9.]+$/, "");
}

function isMark(word: string): boolean {
  return /^[^a-z0-9]+$/.test(word) && word !== "-";
}

function parseCell(word: string): Cell | null {
  const value = word.replace(/[*]+$/, "");

  if (["nd", "n.d.", "n.d", "-"].includes(value)) {
    return { value: null, isWholeNumber: true, hasMark: false };
  }

  if (!/^\d[\d.]*(,\d+)?%?$/.test(value)) {
    return null;
  }

  return {
    value: Number(
      value
        .replace("%", "")
        .replace(/\./g, "")
        .replace(",", ".")
    ),
    isWholeNumber: /^\d[\d.]*$/.test(value),
    hasMark: false
  };
}

function findAutonomousCommunity(
  words: string[],
  position: number
): [string, number] | null {
  let match: [string, number] | null = null;

  for (const [slug, names] of AUTONOMOUS_COMMUNITIES) {
    for (const name of names) {
      const nameWords = name.split(" ");
      const isMatch = nameWords.every(
        (nameWord: string, index: number) =>
          stripMarks(words[position + index] || "") === nameWord
      );

      if (isMatch && (match === null || nameWords.length > match[1])) {
        match = [slug, nameWords.length];
      }
    }
  }

  return match;
}

// A row is the name of an autonomous community followed by its figures,
// however the PDF's text breaks them into lines.
function findTableRows(words: string[]): TableRow[] {
  const tableRows: TableRow[] = [];
  let position = 0;

  while (position < words.length) {
    const match = findAutonomousCommunity(words, position);

    if (match === null) {
      position++;
      continue;
    }

    const [autonomousCommunity, length] = match;
    const cells: Cell[] = [];
    let next = position + length;

    while (next < words.length) {
      const cell = parseCell(words[next]);

      if (cell !== null) {
        cells.push(cell);
      } else if (isMark(words[next])) {
        // A mark before the first figure belongs to the name.
        if (cells.length > 0) {
          cells[cells.length - 1].hasMark = true;
        }
      } else {
        break;
      }

      next++;
    }

    if (cells.length > 0) {
      tableRows.push({ position, autonomousCommunity, cells });
    }

    position = next;
  }

  return tableRows;
}

function isCompleteTable(table: Table): boolean {
  return AUTONOMOUS_COMMUNITIES.every(([slug]) => table.rows.has(slug));
}

function findTables(words: string[]): Table[] {
  const tables: Table[] = [];
  // Two tables printed side by side come out with their rows interleaved, so
  // a block of rows can hold more than one table.
  let block: Table[] = [];
  let previous: string | null = null;
  let index = 0;
  let heading = "";
  let longHeading = "";

  for (const row of findTableRows(words)) {
    const { autonomousCommunity } = row;

    if (
      autonomousCommunity === FIRST_AUTONOMOUS_COMMUNITY &&
      previous !== FIRST_AUTONOMOUS_COMMUNITY
    ) {
      tables.push(...block);
      block = [];
      heading = words
        .slice(Math.max(0, row.position - HEADING_WORDS), row.position)
        .join(" ");
      longHeading = words
        .slice(Math.max(0, row.position - LONG_HEADING_WORDS), row.position)
        .join(" ");
    }

    index = autonomousCommunity === previous ? index + 1 : 0;
    previous = autonomousCommunity;

    if (block[index] === undefined) {
      block[index] = { heading, longHeading, rows: new Map<string, Cell[]>() };
    }

    if (!block[index].rows.has(autonomousCommunity)) {
      block[index].rows.set(autonomousCommunity, row.cells);
    }
  }

  tables.push(...block);

  return tables.filter(isCompleteTable);
}

// The number of cells most rows have: some rows leave cells empty.
function getColumnCount(table: Table): number {
  const counts = new Map<number, number>();

  table.rows.forEach((cells: Cell[]) => {
    counts.set(cells.length, (counts.get(cells.length) || 0) + 1);
  });

  return Array.from(counts.entries()).sort(
    ([, countA], [, countB]) => countB - countA
  )[0][0];
}

function hasOnlyWholeNumbers(table: Table): boolean {
  return Array.from(table.rows.values()).every((cells: Cell[]) =>
    cells.every((cell: Cell) => cell.isWholeNumber)
  );
}

// Hospitalizations (total, new), ICU admissions (total, new) and, in some
// periods, deaths (total, new) and recoveries (total, new).
function isSeverityTable(table: Table): boolean {
  return (
    [4, 6, 8].includes(getColumnCount(table)) &&
    hasOnlyWholeNumbers(table) &&
    table.longHeading.includes("hospitalizacion") &&
    table.longHeading.includes("uci")
  );
}

// Deaths (total, in the last 7 days) and, later, the case fatality rate.
function isDeathsTable(table: Table): boolean {
  const columnCount = getColumnCount(table);

  return (
    (columnCount === 2 || columnCount === 3) &&
    /fallecid|defuncion/.test(table.heading) &&
    !table.heading.includes("hospitalizacion") &&
    Array.from(table.rows.values()).every(
      (cells: Cell[]) => cells[0].isWholeNumber
    )
  );
}

// Cases (total, new, in the last 14 and 7 days) followed by deaths (total, in
// the last 7 days) and the case fatality rate.
function hasDeathsColumns(table: Table): boolean {
  return (
    getColumnCount(table) === CASES_WITH_DEATHS_COLUMNS &&
    table.heading.includes("fallecidos totales")
  );
}

// The severity table has pairs of columns: a total and the new ones. Some
// rows leave cells empty, and the text of the PDF doesn't say which ones.
// This looks for the only way to place the cells of a row that makes sense:
// a new figure needs its total and can't be greater than it, a total with a
// footnote mark comes without its new figure, and the totals should be in
// the same proportion to the hospitalizations as in the complete rows.

function getMedian(values: number[]): number {
  const sortedValues = [...values].sort((a: number, b: number) => a - b);

  return sortedValues.length === 0
    ? 0
    : sortedValues[Math.floor(sortedValues.length / 2)];
}

function getLogRatio(value: number | null, base: number | null): number {
  return Math.log(((value || 0) + 1) / ((base || 0) + 1));
}

// For each total after the first one, its usual proportion to the first.
function getUsualProportions(table: Table, columnCount: number): number[] {
  const completeRows = Array.from(table.rows.values()).filter(
    (cells: Cell[]) => cells.length === columnCount
  );
  const proportions: number[] = [];

  for (let column = 2; column < columnCount; column += 2) {
    proportions[column] = getMedian(
      completeRows.map((cells: Cell[]) =>
        getLogRatio(cells[column].value, cells[0].value)
      )
    );
  }

  return proportions;
}

function getCombinations(size: number, length: number): number[][] {
  if (length === 0) {
    return [[]];
  }

  if (size < length) {
    return [];
  }

  return [
    ...getCombinations(size - 1, length - 1).map((columns: number[]) => [
      ...columns,
      size - 1
    ]),
    ...getCombinations(size - 1, length)
  ];
}

function placeCells(
  cells: Cell[],
  columnCount: number,
  usualProportions: number[]
): (Cell | null)[] | null {
  if (cells.length === columnCount) {
    return cells;
  }

  let bestRow: (Cell | null)[] | null = null;
  let bestDistance = Infinity;

  for (const columns of getCombinations(columnCount, cells.length)) {
    const row: (Cell | null)[] = new Array(columnCount).fill(null);

    columns.forEach((column: number, index: number) => {
      row[column] = cells[index];
    });

    const first = row[0];

    if (first === null) {
      continue;
    }

    let isPossible = true;
    let distance = 0;

    for (let column = 0; column < columnCount; column += 2) {
      const total = row[column];
      const added = row[column + 1];

      if (total === null) {
        isPossible = isPossible && added === null;
        distance += 3;
        continue;
      }

      if (total.hasMark && added !== null) {
        isPossible = false;
      }

      if (
        added !== null &&
        added.value !== null &&
        total.value !== null &&
        added.value > total.value
      ) {
        isPossible = false;
      }

      if (column > 0) {
        distance += Math.abs(
          getLogRatio(total.value, first.value) - usualProportions[column]
        );
      }
    }

    if (isPossible && distance < bestDistance) {
      bestRow = row;
      bestDistance = distance;
    }
  }

  return bestRow;
}

function getValue(
  cells: (Cell | null)[] | null | undefined,
  column: number
): number | null {
  if (cells === null || cells === undefined) {
    return null;
  }

  const cell = cells[column];

  return cell === null || cell === undefined ? null : cell.value;
}

function parseSeparateTables(
  casesTable: Table,
  severityTable: Table | undefined,
  deathsTable: Table | undefined
): ReportData[] {
  const columnCount =
    severityTable === undefined ? 0 : getColumnCount(severityTable);
  const usualProportions =
    severityTable === undefined
      ? []
      : getUsualProportions(severityTable, columnCount);

  return AUTONOMOUS_COMMUNITIES.map(([autonomousCommunity]) => {
    const cases = getValue(casesTable.rows.get(autonomousCommunity), 0);
    const severity =
      severityTable === undefined
        ? null
        : placeCells(
            severityTable.rows.get(autonomousCommunity) as Cell[],
            columnCount,
            usualProportions
          );
    const casesCells = casesTable.rows.get(autonomousCommunity) as Cell[];
    const deaths =
      deathsTable !== undefined
        ? getValue(deathsTable.rows.get(autonomousCommunity), 0)
        : severityTable !== undefined
        ? getValue(severity, 4)
        : getValue(casesCells, casesCells.length - DEATHS_COLUMNS);

    if (cases === null || deaths === null) {
      throw new ParsingError(
        `I couldn't find the cases or the deaths of ${autonomousCommunity}`
      );
    }

    return {
      autonomousCommunity,
      values: {
        cases,
        deaths,
        hospitalized: getValue(severity, 0),
        icu: getValue(severity, 2),
        recovered: getValue(severity, 6)
      }
    };
  });
}

function parseReportData(text: string): ReportData[] {
  const tables = findTables(splitInWords(text));
  const [casesTable, ...otherTables] = tables;
  const severityTable = otherTables.find(isSeverityTable);
  const deathsTable = otherTables.find(isDeathsTable);
  const hasDeaths =
    deathsTable !== undefined ||
    (severityTable !== undefined && getColumnCount(severityTable) >= 6);

  if (hasDeaths) {
    return parseSeparateTables(casesTable, severityTable, deathsTable);
  }

  // In the last reports the deaths are in the table of the cases.
  if (casesTable !== undefined && hasDeathsColumns(casesTable)) {
    return parseSeparateTables(casesTable, undefined, undefined);
  }

  // Up to report 76 there is a single table with every figure.
  if (casesTable !== undefined && !casesTable.heading.includes("fallecid")) {
    throw new ParsingError("I couldn't find the table with the deaths");
  }

  return parseCombinedTable(text);
}

function parseReport(text: string): Report {
  const parsedDate: string = parseDate(text);
  const parsedreportData: ReportData[] = parseReportData(text);

  return {
    timestamp: new Date(parsedDate),
    data: parsedreportData
  };
}
