import { AttendanceData, AttendanceRecordValue, AttendanceStatus, Student } from '../types';
import { ATTENDANCE_CATEGORIES } from '../constants';
import type { HolidaySettings } from './koreanHolidays';

const TOKEN_STORAGE_KEY = 'gsheet_oauth_token_v1';
const SHEET_ID_PREFIX = 'gsheet_spreadsheet_id_v1_';
const APP_PROPERTY_KEY = 'app';
const APP_PROPERTY_VALUE = 'class-attendance-tracker';

export const SHEET_TABS = {
  RECORDS: '출결기록',
  STUDENTS: '학생명단',
  SETTINGS: '학급설정',
} as const;

export interface NeisOfficeInfo {
  code: string;
  name: string;
  shortName: string;
  neisUrl: string;
}

export const NEIS_OFFICES: NeisOfficeInfo[] = [
  { code: 'B10', name: '서울특별시교육청', shortName: '서울', neisUrl: 'https://sen.neis.go.kr' },
  { code: 'C10', name: '부산광역시교육청', shortName: '부산', neisUrl: 'https://pen.neis.go.kr' },
  { code: 'D10', name: '대구광역시교육청', shortName: '대구', neisUrl: 'https://dge.neis.go.kr' },
  { code: 'E10', name: '인천광역시교육청', shortName: '인천', neisUrl: 'https://ice.neis.go.kr' },
  { code: 'F10', name: '광주광역시교육청', shortName: '광주', neisUrl: 'https://gen.neis.go.kr' },
  { code: 'G10', name: '대전광역시교육청', shortName: '대전', neisUrl: 'https://dje.neis.go.kr' },
  { code: 'H10', name: '울산광역시교육청', shortName: '울산', neisUrl: 'https://use.neis.go.kr' },
  { code: 'I10', name: '세종특별자치시교육청', shortName: '세종', neisUrl: 'https://sje.neis.go.kr' },
  { code: 'J10', name: '경기도교육청', shortName: '경기', neisUrl: 'https://goe.neis.go.kr' },
  { code: 'K10', name: '강원특별자치도교육청', shortName: '강원', neisUrl: 'https://kwe.neis.go.kr' },
  { code: 'M10', name: '충청북도교육청', shortName: '충북', neisUrl: 'https://cbe.neis.go.kr' },
  { code: 'N10', name: '충청남도교육청', shortName: '충남', neisUrl: 'https://cne.neis.go.kr' },
  { code: 'P10', name: '전북특별자치도교육청', shortName: '전북', neisUrl: 'https://jbe.neis.go.kr' },
  { code: 'Q10', name: '전라남도교육청', shortName: '전남', neisUrl: 'https://jne.neis.go.kr' },
  { code: 'R10', name: '경상북도교육청', shortName: '경북', neisUrl: 'https://gbe.neis.go.kr' },
  { code: 'S10', name: '경상남도교육청', shortName: '경남', neisUrl: 'https://gne.neis.go.kr' },
  { code: 'T10', name: '제주특별자치도교육청', shortName: '제주', neisUrl: 'https://jje.neis.go.kr' },
];

export function getNeisUrlByOfficeCode(code?: string): string {
  const found = NEIS_OFFICES.find((o) => o.code === code);
  return found ? found.neisUrl : 'https://www.neis.go.kr';
}

export class GoogleSheetsAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'GoogleSheetsAuthError';
  }
}

interface StoredToken {
  token: string;
  expiresAt: number;
  email?: string;
}

export function saveGoogleAccessToken(token: string, email?: string | null, expiresInSec?: number | string): void {
  try {
    const parsedSec = Number(expiresInSec);
    const ttlMs = Number.isFinite(parsedSec) && parsedSec > 180
      ? (parsedSec - 120) * 1000
      : 55 * 60 * 1000;
    const payload: StoredToken = {
      token,
      expiresAt: Date.now() + ttlMs,
      email: email || undefined,
    };
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(payload));
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch (e) {
    console.warn('Failed to store Google access token:', e);
  }
}

export function getGoogleAccessToken(expectedEmail?: string | null): string | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    if (!parsed.token || Date.now() >= parsed.expiresAt) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      return null;
    }
    if (expectedEmail && parsed.email && parsed.email !== expectedEmail) {
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

export function getGoogleAccessTokenExpiresAt(expectedEmail?: string | null): number | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY) || sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredToken;
    if (!parsed.token || typeof parsed.expiresAt !== 'number') return null;
    if (expectedEmail && parsed.email && parsed.email !== expectedEmail) return null;
    return parsed.expiresAt;
  } catch {
    return null;
  }
}

export function clearGoogleAccessToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getSavedSpreadsheetId(email?: string | null): string | null {
  try {
    const key = SHEET_ID_PREFIX + (email || 'default');
    return localStorage.getItem(key) || null;
  } catch {
    return null;
  }
}

export function saveSpreadsheetId(spreadsheetId: string, email?: string | null): void {
  try {
    const key = SHEET_ID_PREFIX + (email || 'default');
    localStorage.setItem(key, spreadsheetId);
  } catch {
    // ignore
  }
}

export function clearSavedSpreadsheetId(email?: string | null): void {
  try {
    const key = SHEET_ID_PREFIX + (email || 'default');
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function getSpreadsheetUrl(spreadsheetId: string): string {
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
}

export async function getSpreadsheetModifiedTime(
  accessToken: string,
  spreadsheetId: string
): Promise<string | null> {
  const res = await googleApiFetch(
    `https://www.googleapis.com/drive/v3/files/${spreadsheetId}?fields=modifiedTime`,
    accessToken
  );
  if (!res.ok) return null;
  const data = await res.json();
  return typeof data?.modifiedTime === 'string' ? data.modifiedTime : null;
}

async function googleApiFetch(url: string, accessToken: string, options: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    clearGoogleAccessToken();
    throw new GoogleSheetsAuthError('구글 시트 인증이 만료되었습니다. 다시 연결해 주세요.');
  }
  return res;
}

async function ensureRequiredTabs(accessToken: string, spreadsheetId: string, existingTitles: string[]): Promise<void> {
  const required = [SHEET_TABS.RECORDS, SHEET_TABS.STUDENTS, SHEET_TABS.SETTINGS];
  const missing = required.filter((title) => !existingTitles.includes(title));
  if (missing.length === 0) return;

  const requests = missing.map((title) => ({
    addSheet: {
      properties: {
        title,
        gridProperties: { frozenRowCount: 1 },
      },
    },
  }));

  const res = await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({ requests }),
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`시트 탭 생성 실패 (${res.status}): ${text}`);
  }
}

export async function findOrCreateAttendanceSheet(
  accessToken: string,
  classInfo: { grade: number; classNumber: number },
  email?: string | null
): Promise<{ spreadsheetId: string; created: boolean; title: string }> {
  // 1. Check cached spreadsheetId in localStorage
  const cachedId = getSavedSpreadsheetId(email);
  if (cachedId) {
    try {
      const checkRes = await googleApiFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${cachedId}?fields=spreadsheetId,properties.title,sheets.properties.title`,
        accessToken
      );
      if (checkRes.ok) {
        const meta = await checkRes.json();
        const existingTitles = (meta.sheets || []).map((s: any) => s.properties?.title).filter(Boolean);
        await ensureRequiredTabs(accessToken, cachedId, existingTitles);
        return {
          spreadsheetId: cachedId,
          created: false,
          title: meta.properties?.title || '학급출첵 출결부',
        };
      } else if (checkRes.status === 404 || checkRes.status === 403) {
        clearSavedSpreadsheetId(email);
      }
    } catch (err) {
      if (err instanceof GoogleSheetsAuthError) throw err;
    }
  }

  // 2. Search Google Drive for an existing spreadsheet created by this app
  const q = encodeURIComponent(
    `mimeType='application/vnd.google-apps.spreadsheet' and trashed=false and appProperties has { key='${APP_PROPERTY_KEY}' and value='${APP_PROPERTY_VALUE}' }`
  );
  const searchRes = await googleApiFetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime desc&pageSize=5`,
    accessToken
  );

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    const files = Array.isArray(searchData.files) ? searchData.files : [];
    if (files.length > 0) {
      const found = files[0];
      const metaRes = await googleApiFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${found.id}?fields=spreadsheetId,properties.title,sheets.properties.title`,
        accessToken
      );
      if (metaRes.ok) {
        const meta = await metaRes.json();
        const existingTitles = (meta.sheets || []).map((s: any) => s.properties?.title).filter(Boolean);
        await ensureRequiredTabs(accessToken, found.id, existingTitles);
        saveSpreadsheetId(found.id, email);
        return {
          spreadsheetId: found.id,
          created: false,
          title: found.name || meta.properties?.title || '학급출첵 출결부',
        };
      }
    }
  } else if (searchRes.status === 403) {
    const errText = await searchRes.text();
    throw new Error(
      `Google Drive/Sheets API 권한 오류(403). Google Cloud 콘솔에서 Drive API와 Sheets API가 활성화되어 있는지 확인해 주세요. (${errText.slice(0, 120)})`
    );
  }

  // 3. Create a brand-new spreadsheet in the teacher's own Google Drive
  const title = `[학급출첵] ${classInfo.grade}학년 ${classInfo.classNumber}반 출결부`;
  const createRes = await googleApiFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title,
        locale: 'ko_KR',
        timeZone: 'Asia/Seoul',
      },
      sheets: [
        { properties: { title: SHEET_TABS.RECORDS, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.STUDENTS, gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: SHEET_TABS.SETTINGS, gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`구글 시트 생성 실패 (${createRes.status}): ${errText.slice(0, 180)}`);
  }

  const createdMeta = await createRes.json();
  const spreadsheetId: string = createdMeta.spreadsheetId;

  // Tag file with appProperties so it can be auto-discovered on any device
  await googleApiFetch(`https://www.googleapis.com/drive/v3/files/${spreadsheetId}`, accessToken, {
    method: 'PATCH',
    body: JSON.stringify({
      appProperties: { [APP_PROPERTY_KEY]: APP_PROPERTY_VALUE },
    }),
  }).catch(() => {});

  // Apply clean header styling (best-effort)
  const sheetIds: number[] = (createdMeta.sheets || []).map((s: any) => s.properties?.sheetId).filter((id: any) => typeof id === 'number');
  if (sheetIds.length > 0) {
    const styleRequests = sheetIds.map((sheetId) => ({
      repeatCell: {
        range: { sheetId, startRowIndex: 0, endRowIndex: 1 },
        cell: {
          userEnteredFormat: {
            backgroundColor: { red: 0.31, green: 0.27, blue: 0.9 },
            textFormat: { bold: true, foregroundColor: { red: 1, green: 1, blue: 1 } },
          },
        },
        fields: 'userEnteredFormat(backgroundColor,textFormat)',
      },
    }));
    await googleApiFetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, accessToken, {
      method: 'POST',
      body: JSON.stringify({ requests: styleRequests }),
    }).catch(() => {});
  }

  saveSpreadsheetId(spreadsheetId, email);
  return { spreadsheetId, created: true, title };
}

export interface SheetSyncPayload {
  records: AttendanceData;
  students: Student[];
  studentMemos: Record<number, string>;
  classInfo: { grade: number; classNumber: number };
  fieldTripLimit: number;
  memoQuickPresets: string[];
  holidaySettings: HolidaySettings;
  neisOfficeCode: string;
  missingDocKeys?: string[];
}

export interface LoadedSheetData {
  isEmpty: boolean;
  records: AttendanceData;
  students: Student[] | null;
  studentMemos: Record<number, string>;
  classInfo: { grade: number; classNumber: number } | null;
  fieldTripLimit: number | null;
  memoQuickPresets: string[] | null;
  holidaySettings: HolidaySettings | null;
  neisOfficeCode: string | null;
  missingDocKeys: string[] | null;
}

const STATUS_LABEL_MAP = new Map<string, string>(
  ATTENDANCE_CATEGORIES.map((cat) => [cat.id, cat.label])
);

export async function saveAllToGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  payload: SheetSyncPayload
): Promise<{ recordCount: number; studentCount: number }> {
  const studentNameMap = new Map<number, string>(payload.students.map((s) => [s.id, s.name]));

  // Tab 1: 출결기록
  const recordRows: string[][] = [
    ['키', '날짜', '번호', '이름', '출결유형', '유형코드', '교시', '사유'],
  ];

  const sortedRecordEntries = Object.entries(payload.records).sort(([keyA], [keyB]) => {
    const dashA = keyA.indexOf('-');
    const dashB = keyB.indexOf('-');
    const dateA = dashA > -1 ? keyA.slice(dashA + 1) : '';
    const dateB = dashB > -1 ? keyB.slice(dashB + 1) : '';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    const idA = dashA > -1 ? Number(keyA.slice(0, dashA)) : 0;
    const idB = dashB > -1 ? Number(keyB.slice(0, dashB)) : 0;
    return idA - idB;
  });

  for (const [key, val] of sortedRecordEntries) {
    const rec = val as AttendanceRecordValue;
    if (!rec || !rec.status || rec.status === 'attendance') continue;
    const dashIdx = key.indexOf('-');
    const studentId = dashIdx > -1 ? Number(key.slice(0, dashIdx)) : 0;
    const dateStr = dashIdx > -1 ? key.slice(dashIdx + 1) : '';
    const studentName = studentNameMap.get(studentId) || `${studentId}번`;
    const statusLabel = STATUS_LABEL_MAP.get(rec.status) || rec.status;
    const periodStr = rec.period !== undefined && rec.period !== null ? String(rec.period) : '';
    const noteStr = rec.note ? String(rec.note) : '';
    recordRows.push([
      key,
      dateStr,
      studentId ? String(studentId) : '',
      studentName,
      statusLabel,
      rec.status,
      periodStr,
      noteStr,
    ]);
  }

  // Tab 2: 학생명단
  const studentRows: string[][] = [['번호', '이름', '메모']];
  const sortedStudents = [...payload.students].sort((a, b) => a.id - b.id);
  for (const st of sortedStudents) {
    studentRows.push([String(st.id), st.name, payload.studentMemos[st.id] || '']);
  }

  // Tab 3: 학급설정
  const settingsRows: string[][] = [
    ['항목', '값'],
    ['classInfo', JSON.stringify(payload.classInfo)],
    ['fieldTripLimit', String(payload.fieldTripLimit)],
    ['memoQuickPresets', JSON.stringify(payload.memoQuickPresets)],
    ['holidaySettings', JSON.stringify(payload.holidaySettings)],
    ['neisOfficeCode', payload.neisOfficeCode || ''],
    ['missingDocKeys', JSON.stringify(payload.missingDocKeys || [])],
    ['updatedAt', new Date().toISOString()],
  ];

  // 1. Clear previous contents
  const clearRes = await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: [
          `${SHEET_TABS.RECORDS}!A:H`,
          `${SHEET_TABS.STUDENTS}!A:C`,
          `${SHEET_TABS.SETTINGS}!A:B`,
        ],
      }),
    }
  );
  if (!clearRes.ok) {
    const errText = await clearRes.text();
    throw new Error(`구글 시트 초기화 실패 (${clearRes.status}): ${errText.slice(0, 150)}`);
  }

  // 2. Write all 3 tabs in a single batchUpdate
  const updateRes = await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'RAW',
        data: [
          { range: `${SHEET_TABS.RECORDS}!A1`, values: recordRows },
          { range: `${SHEET_TABS.STUDENTS}!A1`, values: studentRows },
          { range: `${SHEET_TABS.SETTINGS}!A1`, values: settingsRows },
        ],
      }),
    }
  );
  if (!updateRes.ok) {
    const errText = await updateRes.text();
    throw new Error(`구글 시트 저장 실패 (${updateRes.status}): ${errText.slice(0, 150)}`);
  }

  return {
    recordCount: recordRows.length - 1,
    studentCount: studentRows.length - 1,
  };
}

export async function loadAllFromGoogleSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<LoadedSheetData> {
  const ranges = [
    encodeURIComponent(`${SHEET_TABS.RECORDS}!A2:H`),
    encodeURIComponent(`${SHEET_TABS.STUDENTS}!A2:C`),
    encodeURIComponent(`${SHEET_TABS.SETTINGS}!A2:B`),
  ]
    .map((r) => `ranges=${r}`)
    .join('&');

  const res = await googleApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values:batchGet?${ranges}`,
    accessToken
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`구글 시트 불러오기 실패 (${res.status}): ${errText.slice(0, 150)}`);
  }

  const json = await res.json();
  const valueRanges = Array.isArray(json.valueRanges) ? json.valueRanges : [];
  const recordValues: string[][] = valueRanges[0]?.values || [];
  const studentValues: string[][] = valueRanges[1]?.values || [];
  const settingValues: string[][] = valueRanges[2]?.values || [];

  const isEmpty = recordValues.length === 0 && studentValues.length === 0 && settingValues.length === 0;

  // Parse records
  const records: AttendanceData = {};
  for (const row of recordValues) {
    const key = (row[0] || '').trim();
    const statusCode = (row[5] || '').trim() as AttendanceStatus;
    if (!key || !statusCode) continue;

    const rawPeriod = (row[6] || '').trim();
    let period: number | string | undefined = undefined;
    if (rawPeriod !== '') {
      const asNum = Number(rawPeriod);
      period = !isNaN(asNum) && String(asNum) === rawPeriod ? asNum : rawPeriod;
    }

    const note = (row[7] || '').trim() || undefined;
    records[key] = {
      status: statusCode,
      ...(period !== undefined ? { period } : {}),
      ...(note !== undefined ? { note } : {}),
    };
  }

  // Parse students & memos
  let students: Student[] | null = null;
  const studentMemos: Record<number, string> = {};
  if (studentValues.length > 0) {
    const parsedStudents: Student[] = [];
    for (const row of studentValues) {
      const id = Number(row[0]);
      const name = (row[1] || '').trim();
      const memo = (row[2] || '').trim();
      if (!isNaN(id) && id > 0 && name) {
        parsedStudents.push({ id, name });
        if (memo) studentMemos[id] = memo;
      }
    }
    if (parsedStudents.length > 0) {
      students = parsedStudents;
    }
  }

  // Parse settings
  let classInfo: { grade: number; classNumber: number } | null = null;
  let fieldTripLimit: number | null = null;
  let memoQuickPresets: string[] | null = null;
  let holidaySettings: HolidaySettings | null = null;
  let neisOfficeCode: string | null = null;
  let missingDocKeys: string[] | null = null;

  for (const row of settingValues) {
    const k = (row[0] || '').trim();
    const v = (row[1] || '').trim();
    if (!k || !v) continue;
    try {
      if (k === 'classInfo') {
        const parsed = JSON.parse(v);
        if (typeof parsed?.grade === 'number' && typeof parsed?.classNumber === 'number') {
          classInfo = { grade: parsed.grade, classNumber: parsed.classNumber };
        }
      } else if (k === 'fieldTripLimit') {
        const num = parseInt(v, 10);
        if (!isNaN(num) && num > 0) fieldTripLimit = num;
      } else if (k === 'memoQuickPresets') {
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed)) {
          memoQuickPresets = parsed.filter((item) => typeof item === 'string' && item.trim());
        }
      } else if (k === 'holidaySettings') {
        const parsed = JSON.parse(v);
        if (parsed && typeof parsed === 'object') {
          holidaySettings = {
            neisSchool: parsed.neisSchool || null,
            neisApiKey: typeof parsed.neisApiKey === 'string' ? parsed.neisApiKey : '',
            neisHolidays: parsed.neisHolidays || {},
            customHolidays: parsed.customHolidays || {},
            removedHolidays: Array.isArray(parsed.removedHolidays) ? parsed.removedHolidays : [],
          };
        }
      } else if (k === 'neisOfficeCode') {
        neisOfficeCode = v;
      } else if (k === 'missingDocKeys') {
        const parsed = JSON.parse(v);
        if (Array.isArray(parsed)) {
          missingDocKeys = parsed.filter((item) => typeof item === 'string' && item.trim());
        }
      }
    } catch {
      // ignore malformed setting
    }
  }

  return {
    isEmpty,
    records,
    students,
    studentMemos,
    classInfo,
    fieldTripLimit,
    memoQuickPresets,
    holidaySettings,
    neisOfficeCode,
    missingDocKeys,
  };
}
