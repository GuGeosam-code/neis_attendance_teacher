import { format } from 'date-fns';

// 오프라인/폴백용 대한민국 법정공휴일, 대체공휴일, 공직선거일 (2025 ~ 2028)
const BUILTIN_KOREAN_HOLIDAYS: Record<string, string> = {
  // 2025년
  '2025-01-01': '신정',
  '2025-01-27': '임시공휴일',
  '2025-01-28': '설날 연휴',
  '2025-01-29': '설날',
  '2025-01-30': '설날 연휴',
  '2025-03-01': '삼일절',
  '2025-03-03': '대체공휴일(삼일절)',
  '2025-05-05': '어린이날·부처님오신날',
  '2025-05-06': '대체공휴일',
  '2025-06-03': '대통령선거일',
  '2025-06-06': '현충일',
  '2025-08-15': '광복절',
  '2025-10-03': '개천절',
  '2025-10-05': '추석 연휴',
  '2025-10-06': '추석',
  '2025-10-07': '추석 연휴',
  '2025-10-08': '대체공휴일(추석)',
  '2025-10-09': '한글날',
  '2025-12-25': '성탄절',

  // 2026년
  '2026-01-01': '신정',
  '2026-02-16': '설날 연휴',
  '2026-02-17': '설날',
  '2026-02-18': '설날 연휴',
  '2026-03-01': '삼일절',
  '2026-03-02': '대체공휴일(삼일절)',
  '2026-05-05': '어린이날',
  '2026-05-24': '부처님오신날',
  '2026-05-25': '대체공휴일(부처님오신날)',
  '2026-06-03': '지방선거일',
  '2026-06-06': '현충일',
  '2026-08-15': '광복절',
  '2026-08-17': '대체공휴일(광복절)',
  '2026-09-24': '추석 연휴',
  '2026-09-25': '추석',
  '2026-09-26': '추석 연휴',
  '2026-10-03': '개천절',
  '2026-10-05': '대체공휴일(개천절)',
  '2026-10-09': '한글날',
  '2026-12-25': '성탄절',

  // 2027년
  '2027-01-01': '신정',
  '2027-02-06': '설날 연휴',
  '2027-02-07': '설날',
  '2027-02-08': '설날 연휴',
  '2027-02-09': '대체공휴일(설날)',
  '2027-03-01': '삼일절',
  '2027-05-05': '어린이날',
  '2027-05-13': '부처님오신날',
  '2027-06-06': '현충일',
  '2027-08-15': '광복절',
  '2027-08-16': '대체공휴일(광복절)',
  '2027-09-14': '추석 연휴',
  '2027-09-15': '추석',
  '2027-09-16': '추석 연휴',
  '2027-10-03': '개천절',
  '2027-10-04': '대체공휴일(개천절)',
  '2027-10-09': '한글날',
  '2027-10-11': '대체공휴일(한글날)',
  '2027-12-25': '성탄절',
  '2027-12-27': '대체공휴일(성탄절)',

  // 2028년
  '2028-01-01': '신정',
  '2028-01-26': '설날 연휴',
  '2028-01-27': '설날',
  '2028-01-28': '설날 연휴',
  '2028-03-01': '삼일절',
  '2028-04-12': '국회의원선거일',
  '2028-05-02': '부처님오신날',
  '2028-05-05': '어린이날',
  '2028-06-06': '현충일',
  '2028-08-15': '광복절',
  '2028-10-02': '추석 연휴',
  '2028-10-03': '추석·개천절',
  '2028-10-04': '추석 연휴',
  '2028-10-05': '대체공휴일(추석)',
  '2028-10-09': '한글날',
  '2028-12-25': '성탄절',
};

const FIXED_SOLAR_HOLIDAYS: Record<string, string> = {
  '01-01': '신정',
  '03-01': '삼일절',
  '05-05': '어린이날',
  '06-06': '현충일',
  '08-15': '광복절',
  '10-03': '개천절',
  '10-09': '한글날',
  '12-25': '성탄절',
};

export interface NeisSchoolInfo {
  officeCode: string; // ATPT_OFCDC_SC_CODE
  officeName: string; // ATPT_OFCDC_SC_NM
  schoolCode: string; // SD_SCHUL_CODE
  schoolName: string; // SCHUL_NM
  address?: string;   // ORG_RDNMA
}

export interface HolidaySettings {
  neisSchool?: NeisSchoolInfo | null;
  neisApiKey?: string;
  neisHolidays: Record<string, string>;   // YYYY-MM-DD -> 학사일정 휴업일/공휴일명
  customHolidays: Record<string, string>; // YYYY-MM-DD -> 교사 수동 추가 휴일명
  removedHolidays: string[];              // YYYY-MM-DD[] -> 수동으로 휴일 해제한 날짜
}

export const EMPTY_HOLIDAY_SETTINGS: HolidaySettings = {
  neisSchool: null,
  neisApiKey: '',
  neisHolidays: {},
  customHolidays: {},
  removedHolidays: [],
};

// 연도별 한국 공휴일 자동 불러오기 (holidays.hyunbin.page -> nager.at 폴백 -> 7일 캐시)
export async function fetchAnnualKoreanHolidays(year: number): Promise<Record<string, string>> {
  const cacheKey = `kr_holidays_api_cache_${year}`;
  try {
    const cachedRaw = localStorage.getItem(cacheKey);
    if (cachedRaw) {
      const cached = JSON.parse(cachedRaw);
      if (cached && cached.ts && Date.now() - cached.ts < 7 * 24 * 60 * 60 * 1000 && cached.data) {
        return cached.data;
      }
    }
  } catch (_) {}

  // 1순위: 한국천문연구원 특일정보 기반 공개 JSON (임시공휴일·대체공휴일 포함)
  try {
    const res = await fetch(`https://holidays.hyunbin.page/${year}.json`);
    if (res.ok) {
      const raw = await res.json();
      const map: Record<string, string> = {};
      Object.entries(raw || {}).forEach(([dateStr, names]) => {
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
          const label = Array.isArray(names) ? names.join('·') : String(names || '');
          if (label.trim()) map[dateStr] = label.trim();
        }
      });
      if (Object.keys(map).length > 0) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: map }));
        } catch (_) {}
        return map;
      }
    }
  } catch (_) {}

  // 2순위: Nager.Date 공개 공휴일 API
  try {
    const res = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/KR`);
    if (res.ok) {
      const arr = await res.json();
      const map: Record<string, string> = {};
      if (Array.isArray(arr)) {
        arr.forEach((item: any) => {
          if (item?.date && item?.localName) {
            map[item.date] = String(item.localName).trim();
          }
        });
      }
      if (Object.keys(map).length > 0) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), data: map }));
        } catch (_) {}
        return map;
      }
    }
  } catch (_) {}

  return {};
}

// 나이스 교육정보 개방 포털: 학교 검색
export async function searchNeisSchools(keyword: string, apiKey?: string): Promise<NeisSchoolInfo[]> {
  const q = keyword.trim();
  if (!q) return [];
  const params = new URLSearchParams({
    Type: 'json',
    pIndex: '1',
    pSize: '20',
    SCHUL_NM: q,
  });
  if (apiKey && apiKey.trim()) {
    params.set('KEY', apiKey.trim());
  }
  const res = await fetch(`https://open.neis.go.kr/hub/schoolInfo?${params.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const rows = data?.schoolInfo?.[1]?.row;
  if (!Array.isArray(rows)) return [];
  return rows.map((r: any) => ({
    officeCode: String(r.ATPT_OFCDC_SC_CODE || ''),
    officeName: String(r.ATPT_OFCDC_SC_NM || ''),
    schoolCode: String(r.SD_SCHUL_CODE || ''),
    schoolName: String(r.SCHUL_NM || ''),
    address: String(r.ORG_RDNMA || ''),
  }));
}

// 나이스 교육정보 개방 포털: 학교 학사일정 중 공휴일·휴업일 불러오기
export async function fetchNeisSchoolHolidays(
  officeCode: string,
  schoolCode: string,
  year: number,
  apiKey?: string
): Promise<{ holidays: Record<string, string>; totalFound: number; limitedWithoutKey: boolean }> {
  const hasKey = Boolean(apiKey && apiKey.trim());
  const holidays: Record<string, string> = {};
  let totalFound = 0;

  if (hasKey) {
    // 인증키가 있으면 1년 전체 학사일정을 1회 요청으로 완전 수집 (최대 1,000건)
    const params = new URLSearchParams({
      KEY: apiKey!.trim(),
      Type: 'json',
      pIndex: '1',
      pSize: '1000',
      ATPT_OFCDC_SC_CODE: officeCode,
      SD_SCHUL_CODE: schoolCode,
      AA_FROM_YMD: `${year}0101`,
      AA_TO_YMD: `${year}1231`,
    });
    const res = await fetch(`https://open.neis.go.kr/hub/SchoolSchedule?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rows = data?.SchoolSchedule?.[1]?.row || [];
    for (const r of rows) {
      const sbtr = String(r.SBTR_DD_SC_NM || '').trim();
      const ymd = String(r.AA_YMD || '').trim();
      const evName = String(r.EVENT_NM || '').trim();
      if ((sbtr === '공휴일' || sbtr === '휴업일') && /^\d{8}$/.test(ymd)) {
        const iso = `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
        holidays[iso] = evName || sbtr;
        totalFound++;
      }
    }
    return { holidays, totalFound, limitedWithoutKey: false };
  }

  // 인증키 없이 호출할 경우(1회 최대 5건 제한): 1~12월을 월별로 조회해 가능한 휴업일·공휴일 수집
  const monthPromises = Array.from({ length: 12 }, (_, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    const lastDay = new Date(year, idx + 1, 0).getDate();
    const params = new URLSearchParams({
      Type: 'json',
      pIndex: '1',
      pSize: '5',
      ATPT_OFCDC_SC_CODE: officeCode,
      SD_SCHUL_CODE: schoolCode,
      AA_FROM_YMD: `${year}${mm}01`,
      AA_TO_YMD: `${year}${mm}${String(lastDay).padStart(2, '0')}`,
    });
    return fetch(`https://open.neis.go.kr/hub/SchoolSchedule?${params.toString()}`)
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null);
  });

  const results = await Promise.all(monthPromises);
  for (const data of results) {
    const rows = data?.SchoolSchedule?.[1]?.row || [];
    for (const r of rows) {
      const sbtr = String(r.SBTR_DD_SC_NM || '').trim();
      const ymd = String(r.AA_YMD || '').trim();
      const evName = String(r.EVENT_NM || '').trim();
      if ((sbtr === '공휴일' || sbtr === '휴업일') && /^\d{8}$/.test(ymd)) {
        const iso = `${ymd.slice(0, 4)}-${ymd.slice(4, 6)}-${ymd.slice(6, 8)}`;
        holidays[iso] = evName || sbtr;
        totalFound++;
      }
    }
  }
  return { holidays, totalFound, limitedWithoutKey: true };
}

export function getKoreanHolidayName(
  date: Date | string,
  apiHolidays?: Record<string, string>,
  settings?: HolidaySettings
): string | null {
  const dateStr = typeof date === 'string' ? date : format(date, 'yyyy-MM-dd');

  // 1. 사용자가 수동으로 휴일 해제한 날짜는 정상 수업일로 취급
  if (settings?.removedHolidays?.includes(dateStr)) {
    return null;
  }

  // 2. 사용자가 수동으로 추가한 휴일 (재량휴업일, 임시휴업일 등)
  if (settings?.customHolidays?.[dateStr]) {
    return settings.customHolidays[dateStr];
  }

  // 3. 나이스 학교 학사일정에서 불러온 공휴일·휴업일
  if (settings?.neisHolidays?.[dateStr]) {
    return settings.neisHolidays[dateStr];
  }

  // 4. 온라인 자동 조회된 한국 법정공휴일 (임시공휴일 포함)
  if (apiHolidays?.[dateStr]) {
    return apiHolidays[dateStr];
  }

  // 5. 오프라인 기본 내장 공휴일
  if (BUILTIN_KOREAN_HOLIDAYS[dateStr]) {
    return BUILTIN_KOREAN_HOLIDAYS[dateStr];
  }

  const year = parseInt(dateStr.slice(0, 4), 10);
  if (year < 2025 || year > 2028) {
    const mmdd = dateStr.slice(5);
    return FIXED_SOLAR_HOLIDAYS[mmdd] || null;
  }
  return null;
}

export function isKoreanHoliday(
  date: Date | string,
  apiHolidays?: Record<string, string>,
  settings?: HolidaySettings
): boolean {
  return getKoreanHolidayName(date, apiHolidays, settings) !== null;
}
