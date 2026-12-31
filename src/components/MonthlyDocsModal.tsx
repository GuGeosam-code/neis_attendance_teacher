import React, { useMemo, useState } from 'react';
import { format, addMonths, subMonths } from 'date-fns';
import {
  X,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  AlertTriangle,
  Copy,
  Check,
  Printer,
  Filter,
  FolderOpen,
  FileText,
} from 'lucide-react';
import { toast } from 'sonner';
import { AttendanceData, AttendanceRecordValue, AttendanceStatus, Student } from '../types';
import { ATTENDANCE_CATEGORIES } from '../constants';

interface MonthlyDocsModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate: Date;
  records: AttendanceData;
  students: Student[];
  classInfo: { grade: number; classNumber: number };
  missingDocKeys: string[];
  onToggleMissingDoc: (docKey: string) => void;
  onClearMonthMissingDocs: (monthPrefix: string) => void;
}

export interface DocGroupItem {
  docKey: string;
  studentId: number;
  studentName: string;
  isFieldTrip: boolean;
  status: AttendanceStatus;
  typeLabel: string;
  period: string;
  reason: string;
  startDay: number;
  endDay: number;
  days: number[];
  needsMedicalCert: boolean;
}

interface StudentMonthlyDocs {
  student: Student;
  groups: DocGroupItem[];
  fieldTripGroups: DocGroupItem[];
  fieldTripTotalDays: number;
}

const STATUS_LABEL_MAP = new Map<string, string>(
  ATTENDANCE_CATEGORIES.map((c) => [c.id, c.label])
);

function formatDayRange(monthNum: number, startDay: number, endDay: number, dayCount: number): string {
  if (startDay === endDay) return `${monthNum}/${startDay}`;
  return `${monthNum}/${startDay}~${endDay} (${dayCount}일)`;
}

function getDocDescription(g: DocGroupItem): string {
  if (g.isFieldTrip) {
    return '체험학습 신청서·보고서 사본';
  }
  if (g.status === 'disease_absence') {
    return g.needsMedicalCert
      ? '질병결석 서류 (출결신고서 + 진료확인서/진단서)'
      : '질병결석 서류 (출결신고서)';
  }
  if (g.status.startsWith('disease_')) {
    const compact = g.typeLabel.replace(/\s+/g, '');
    return `${compact}${g.period ? ` (${g.period}교시)` : ''} 서류 (출결신고서)`;
  }
  const compact = g.typeLabel.replace(/\s+/g, '');
  return `${compact} 서류${g.reason ? ` (${g.reason} 증빙)` : ' (출결신고서)'}`;
}

export function MonthlyDocsModal({
  isOpen,
  onClose,
  initialDate,
  records,
  students,
  classInfo,
  missingDocKeys,
  onToggleMissingDoc,
  onClearMonthMissingDocs,
}: MonthlyDocsModalProps) {
  const [selectedMonth, setSelectedMonth] = useState<Date>(initialDate);
  const [activeTab, setActiveTab] = useState<'personal' | 'fieldtrip'>('personal');
  const [filterMode, setFilterMode] = useState<'all' | 'missing' | 'non_fieldtrip'>('all');
  const [dayFilterInput, setDayFilterInput] = useState<string>('');
  const [copiedMode, setCopiedMode] = useState<'none' | 'missing' | 'obsidian'>('none');

  React.useEffect(() => {
    if (isOpen) {
      setSelectedMonth(initialDate);
    }
  }, [isOpen, initialDate]);

  const monthPrefix = format(selectedMonth, 'yyyy-MM');
  const monthNum = selectedMonth.getMonth() + 1;
  const yearNum = selectedMonth.getFullYear();

  const missingSet = useMemo(() => new Set(missingDocKeys), [missingDocKeys]);

  // Parse optional day filter (e.g. "30, 31" or "30 31")
  const targetDaySet = useMemo(() => {
    const nums = dayFilterInput
      .split(/[\s,/~-]+/)
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n) && n >= 1 && n <= 31);
    return nums.length > 0 ? new Set(nums) : null;
  }, [dayFilterInput]);

  const studentDocsList: StudentMonthlyDocs[] = useMemo(() => {
    const studentMap = new Map<number, Student>(students.map((s) => [s.id, s]));
    const rawByStudent = new Map<
      number,
      Array<{
        date: string;
        day: number;
        status: AttendanceStatus;
        typeLabel: string;
        period: string;
        reason: string;
        isFieldTrip: boolean;
      }>
    >();

    for (const [key, val] of Object.entries(records)) {
      const rec = val as AttendanceRecordValue;
      if (!rec || !rec.status) continue;
      if (!rec.status.startsWith('disease_') && !rec.status.startsWith('excused_')) continue;

      const dashIdx = key.indexOf('-');
      if (dashIdx === -1) continue;
      const studentId = Number(key.slice(0, dashIdx));
      const dateStr = key.slice(dashIdx + 1);
      if (!dateStr.startsWith(monthPrefix)) continue;

      const day = parseInt(dateStr.slice(8, 10), 10);
      if (isNaN(day)) continue;
      if (targetDaySet && !targetDaySet.has(day)) continue;

      const reason = (rec.note || '').trim();
      const period = rec.period !== undefined && rec.period !== null ? String(rec.period) : '';
      const isFieldTrip = rec.status.startsWith('excused_') && reason.includes('체험학습');
      const typeLabel = STATUS_LABEL_MAP.get(rec.status) || rec.status;

      if (!rawByStudent.has(studentId)) rawByStudent.set(studentId, []);
      rawByStudent.get(studentId)!.push({
        date: dateStr,
        day,
        status: rec.status,
        typeLabel,
        period,
        reason,
        isFieldTrip,
      });
    }

    const result: StudentMonthlyDocs[] = [];
    const sortedIds = Array.from(rawByStudent.keys()).sort((a, b) => a - b);

    for (const id of sortedIds) {
      const student = studentMap.get(id) || { id, name: `${id}번` };
      const items = rawByStudent.get(id)!.sort((a, b) => a.date.localeCompare(b.date));

      const groups: DocGroupItem[] = [];
      for (const it of items) {
        const groupKind = it.isFieldTrip
          ? 'fieldtrip'
          : `${it.status}|${it.period}|${it.reason}`;
        const prev = groups[groups.length - 1];
        const prevKind = prev
          ? prev.isFieldTrip
            ? 'fieldtrip'
            : `${prev.status}|${prev.period}|${prev.reason}`
          : '';

        if (prev && prevKind === groupKind && it.day === prev.endDay + 1) {
          prev.endDay = it.day;
          prev.days.push(it.day);
          prev.needsMedicalCert = prev.status === 'disease_absence' && prev.days.length >= 3;
          prev.docKey = `${monthPrefix}|${id}|${groupKind}|${prev.startDay}-${prev.endDay}`;
        } else {
          groups.push({
            docKey: `${monthPrefix}|${id}|${groupKind}|${it.day}-${it.day}`,
            studentId: id,
            studentName: student.name,
            isFieldTrip: it.isFieldTrip,
            status: it.status,
            typeLabel: it.typeLabel,
            period: it.period,
            reason: it.reason,
            startDay: it.day,
            endDay: it.day,
            days: [it.day],
            needsMedicalCert: it.status === 'disease_absence' && false,
          });
        }
      }

      const fieldTripGroups = groups.filter((g) => g.isFieldTrip);
      const fieldTripTotalDays = fieldTripGroups.reduce((acc, g) => acc + g.days.length, 0);

      result.push({
        student,
        groups,
        fieldTripGroups,
        fieldTripTotalDays,
      });
    }

    return result;
  }, [records, students, monthPrefix, targetDaySet]);

  const stats = useMemo(() => {
    let totalDocs = 0;
    let missingCount = 0;
    let nonFieldTripDocs = 0;
    let fieldTripStudents = 0;

    for (const s of studentDocsList) {
      if (s.fieldTripGroups.length > 0) fieldTripStudents++;
      for (const g of s.groups) {
        totalDocs++;
        if (!g.isFieldTrip) nonFieldTripDocs++;
        if (missingSet.has(g.docKey)) missingCount++;
      }
    }
    return { totalDocs, missingCount, nonFieldTripDocs, fieldTripStudents };
  }, [studentDocsList, missingSet]);

  const filteredStudentDocs = useMemo(() => {
    return studentDocsList
      .map((s) => {
        const filteredGroups = s.groups.filter((g) => {
          if (filterMode === 'missing') return missingSet.has(g.docKey);
          if (filterMode === 'non_fieldtrip') return !g.isFieldTrip;
          return true;
        });
        return { ...s, groups: filteredGroups };
      })
      .filter((s) => s.groups.length > 0);
  }, [studentDocsList, filterMode, missingSet]);

  const fieldTripOnlyStudents = useMemo(() => {
    return studentDocsList.filter((s) => s.fieldTripGroups.length > 0);
  }, [studentDocsList]);

  if (!isOpen) return null;

  const handleCopyMissingNotice = async () => {
    const lines: string[] = [];
    lines.push(`[${classInfo.grade}학년 ${classInfo.classNumber}반 ${monthNum}월 출결 서류 미제출 안내]`);
    let count = 0;
    for (const s of studentDocsList) {
      const missingItems = s.groups.filter((g) => missingSet.has(g.docKey));
      if (missingItems.length === 0) continue;
      count += missingItems.length;
      const details = missingItems
        .map((g) => `${formatDayRange(monthNum, g.startDay, g.endDay, g.days.length)} ${getDocDescription(g)}`)
        .join(', ');
      lines.push(`• ${s.student.id}번 ${s.student.name}: ${details}`);
    }
    if (count === 0) {
      toast.info('미제출로 표시된 서류가 없습니다.', {
        description: '안 낸 서류 항목을 클릭해 [미제출]로 표시한 뒤 복사해 주세요.',
      });
      return;
    }
    lines.push('');
    lines.push('위 출결 서류를 확인하여 제출 부탁드립니다.');
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedMode('missing');
    toast.success(`미제출 서류 ${count}건 안내 문구가 복사되었습니다.`);
    setTimeout(() => setCopiedMode('none'), 2000);
  };

  const handleCopyObsidian = async () => {
    const lines: string[] = [
      '---',
      `title: ${yearNum}년 ${monthNum}월 월출결 서류 제출 정리 (${classInfo.grade}학년 ${classInfo.classNumber}반)`,
      `date: ${format(new Date(), 'yyyy-MM-dd')}`,
      'tags:',
      '  - 학급업무',
      '  - 월출결',
      `  - ${classInfo.grade}학년${classInfo.classNumber}반`,
      '---',
      '',
      `# ${yearNum}년 ${monthNum}월 월출결 서류 제출 정리 (${classInfo.grade}학년 ${classInfo.classNumber}반)`,
      '',
      '> [!info] 제출 순서',
      '> 1. 월출결 서명',
      '> 2. 공문',
      '> 3. 학생 개인별 출결서류 (이름별 · 날짜별 정리 — 출결신고서, 진료확인서, 체험학습 신청서·보고서 사본)',
      '> 4. 체험학습 원본 (신청서 원본, 보고서 원본, 사진 및 증빙자료)',
      '',
      '## ✅ 1~2. 공통 서류',
      '- [ ] 1. 월출결 서명',
      '- [ ] 2. 공문',
      '',
      '## 📁 3. 학생 개인별 출결서류 (이름별 · 날짜별)',
    ];

    for (const s of studentDocsList) {
      lines.push('');
      lines.push(`### ${s.student.id}번 ${s.student.name}`);
      for (const g of s.groups) {
        const isMissing = missingSet.has(g.docKey);
        const checkbox = isMissing ? '- [ ]' : '- [x]';
        const dStr = formatDayRange(monthNum, g.startDay, g.endDay, g.days.length);
        const badge = isMissing ? ' 🔴 **미제출**' : '';
        const med = g.needsMedicalCert ? ' ⚠️(3일↑ 진료확인서/진단서)' : '';
        lines.push(`${checkbox} ${dStr} ${getDocDescription(g)}${med}${badge}`);
      }
    }

    lines.push('');
    lines.push('## 🎒 4. 체험학습 원본 묶음');
    for (const s of fieldTripOnlyStudents) {
      const ranges = s.fieldTripGroups
        .map((g) => (g.startDay === g.endDay ? `${monthNum}/${g.startDay}` : `${monthNum}/${g.startDay}~${g.endDay}`))
        .join(', ');
      lines.push(`- [ ] **${s.student.id}번 ${s.student.name}** (총 ${s.fieldTripTotalDays}일): ${ranges}`);
    }

    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedMode('obsidian');
    toast.success('옵시디언(Markdown) 체크리스트가 복사되었습니다.');
    setTimeout(() => setCopiedMode('none'), 2000);
  };

  const handlePrintChecklist = () => {
    const win = window.open('', '_blank', 'width=820,height=960');
    if (!win) {
      toast.error('팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.');
      return;
    }

    const rowsHtml = filteredStudentDocs
      .map((s) => {
        const itemsHtml = s.groups
          .map((g) => {
            const isMissing = missingSet.has(g.docKey);
            const dStr = formatDayRange(monthNum, g.startDay, g.endDay, g.days.length);
            return `<div style="margin:2px 0;${isMissing ? 'color:#be123c;font-weight:700;' : ''}">☐ ${dStr} ${getDocDescription(g)}${isMissing ? ' [미제출]' : ''}</div>`;
          })
          .join('');
        return `<tr>
          <td style="text-align:center;font-weight:700;width:44px;">${s.student.id}</td>
          <td style="text-align:center;font-weight:700;width:72px;">${s.student.name}</td>
          <td>${itemsHtml}</td>
        </tr>`;
      })
      .join('');

    win.document.write(`<!doctype html><html lang="ko"><head><meta charset="UTF-8"><title>${yearNum}년 ${monthNum}월 월출결 서류 체크표</title>
      <style>
        body { font-family: -apple-system, BlinkMacSystemFont, "Malgun Gothic", sans-serif; padding: 20px; color: #1e293b; font-size: 12px; }
        h1 { font-size: 18px; margin: 0 0 6px; }
        .sub { color: #64748b; margin-bottom: 14px; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; vertical-align: top; }
        th { background: #f1f5f9; }
      </style></head><body>
      <h1>${yearNum}년 ${monthNum}월 월출결 서류 정리표 (${classInfo.grade}학년 ${classInfo.classNumber}반)</h1>
      <div class="sub">제출 순서: ① 월출결 서명 → ② 공문 → ③ 개인별 출결서류(이름별·날짜별) → ④ 체험학습 원본</div>
      <table><thead><tr><th>번호</th><th>이름</th><th>제출 서류 (날짜순)</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="3" style="text-align:center;">해당 항목 없음</td></tr>'}</tbody></table>
      <script>window.onload = () => { window.print(); };</script>
    </body></html>`);
    win.document.close();
  };

  return (
    <div
      className="fixed inset-0 z-[120] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-3xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-gradient-to-r from-indigo-600 to-violet-600 text-white flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 bg-white/15 rounded-xl flex-shrink-0">
              <FileCheck2 size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="font-black text-base sm:text-lg leading-tight truncate">
                월출결 서류 정리
              </h3>
              <p className="text-[11px] sm:text-xs text-indigo-100 truncate">
                {classInfo.grade}학년 {classInfo.classNumber}반 · 안 낸 서류만 클릭해 [미제출] 표시
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/20 transition-colors cursor-pointer flex-shrink-0"
            aria-label="닫기"
          >
            <X size={20} />
          </button>
        </div>

        {/* Month Selector & Summary Bar */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setSelectedMonth((d) => subMonths(d, 1))}
              className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="이전 달"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="font-black text-sm sm:text-base text-slate-800 px-2 min-w-[104px] text-center">
              {yearNum}년 {monthNum}월
            </span>
            <button
              onClick={() => setSelectedMonth((d) => addMonths(d, 1))}
              className="p-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 cursor-pointer"
              title="다음 달"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-600">
              전체 {stats.totalDocs}건
            </span>
            <span
              className={`px-2.5 py-1 rounded-full border ${
                stats.missingCount > 0
                  ? 'bg-rose-50 border-rose-200 text-rose-600'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
            >
              미제출 {stats.missingCount}건
            </span>
            {stats.missingCount > 0 && (
              <button
                onClick={() => {
                  onClearMonthMissingDocs(monthPrefix);
                  toast.success(`${monthNum}월 미제출 표시를 모두 해제했습니다.`);
                }}
                className="text-[11px] text-slate-400 hover:text-rose-600 underline cursor-pointer"
              >
                초기화
              </button>
            )}
          </div>
        </div>

        {/* Tabs + Filters */}
        <div className="px-4 sm:px-6 pt-3 pb-2 border-b border-slate-100 flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveTab('personal')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'personal'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <FileText size={14} />
              <span>개인별 서류 ({studentDocsList.length}명)</span>
            </button>
            <button
              onClick={() => setActiveTab('fieldtrip')}
              className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'fieldtrip'
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <FolderOpen size={14} />
              <span>체험학습 원본 ({stats.fieldTripStudents}명)</span>
            </button>
          </div>

          {activeTab === 'personal' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setFilterMode('all')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    filterMode === 'all'
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  전체 ({stats.totalDocs})
                </button>
                <button
                  onClick={() => setFilterMode('missing')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    filterMode === 'missing'
                      ? 'bg-rose-600 text-white'
                      : 'bg-rose-50 text-rose-600 hover:bg-rose-100'
                  }`}
                >
                  미제출만 ({stats.missingCount})
                </button>
                <button
                  onClick={() => setFilterMode('non_fieldtrip')}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                    filterMode === 'non_fieldtrip'
                      ? 'bg-amber-600 text-white'
                      : 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                  }`}
                >
                  출결신고서만 ({stats.nonFieldTripDocs})
                </button>
              </div>

              <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1">
                <Filter size={12} className="text-slate-400" />
                <input
                  type="text"
                  value={dayFilterInput}
                  onChange={(e) => setDayFilterInput(e.target.value)}
                  placeholder="특정일 (예: 30, 31)"
                  className="bg-transparent text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none w-28"
                />
                {dayFilterInput && (
                  <button
                    onClick={() => setDayFilterInput('')}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 bg-slate-50/40">
          {activeTab === 'personal' ? (
            filteredStudentDocs.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-sm font-medium">
                {filterMode === 'missing'
                  ? '미제출로 표시된 서류가 없습니다. 🎉'
                  : `${monthNum}월에 제출이 필요한 질병·인정 출결 서류가 없습니다.`}
              </div>
            ) : (
              filteredStudentDocs.map((s) => (
                <div
                  key={s.student.id}
                  className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden"
                >
                  <div className="px-3.5 py-2 bg-slate-50/80 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-black">
                        {s.student.id}
                      </span>
                      <span className="font-black text-sm text-slate-800">{s.student.name}</span>
                    </div>
                    <span className="text-[11px] font-bold text-slate-400">
                      {s.groups.length}건
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {s.groups.map((g) => {
                      const isMissing = missingSet.has(g.docKey);
                      const dStr = formatDayRange(monthNum, g.startDay, g.endDay, g.days.length);
                      return (
                        <button
                          key={g.docKey}
                          type="button"
                          onClick={() => onToggleMissingDoc(g.docKey)}
                          className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                            isMissing
                              ? 'bg-rose-50/80 hover:bg-rose-100/70'
                              : 'bg-white hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-wrap">
                            <span
                              className={`text-xs font-black tabular-nums px-2 py-0.5 rounded-md flex-shrink-0 ${
                                g.isFieldTrip
                                  ? 'bg-teal-50 text-teal-700'
                                  : g.status.startsWith('disease_')
                                    ? 'bg-amber-50 text-amber-700'
                                    : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {dStr}
                            </span>
                            <span
                              className={`text-xs sm:text-sm font-bold ${
                                isMissing ? 'text-rose-700' : 'text-slate-700'
                              }`}
                            >
                              {getDocDescription(g)}
                            </span>
                            {g.needsMedicalCert && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orange-100 text-orange-700 text-[10px] font-black">
                                <AlertTriangle size={10} />
                                3일↑ 진료확인서
                              </span>
                            )}
                          </div>
                          <span
                            className={`px-2.5 py-1 rounded-full text-[11px] font-black flex-shrink-0 transition-all ${
                              isMissing
                                ? 'bg-rose-600 text-white shadow-xs'
                                : 'bg-slate-100 text-slate-400 hover:bg-slate-200 hover:text-slate-600'
                            }`}
                          >
                            {isMissing ? '미제출' : '제출됨'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )
          ) : fieldTripOnlyStudents.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm font-medium">
              {monthNum}월에 체험학습 기록이 있는 학생이 없습니다.
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200/80 divide-y divide-slate-100 overflow-hidden">
              <div className="px-4 py-2.5 bg-teal-50/70 text-teal-800 text-xs font-bold">
                체험학습 원본 묶음: 신청서 원본 · 보고서 원본 · 사진 및 증빙자료
              </div>
              {fieldTripOnlyStudents.map((s) => {
                const ranges = s.fieldTripGroups
                  .map((g) => (g.startDay === g.endDay ? `${monthNum}/${g.startDay}` : `${monthNum}/${g.startDay}~${g.endDay}`))
                  .join(', ');
                return (
                  <div
                    key={s.student.id}
                    className="px-4 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-teal-100 text-teal-700 text-xs font-black flex-shrink-0">
                        {s.student.id}
                      </span>
                      <div className="min-w-0">
                        <div className="font-black text-sm text-slate-800">
                          {s.student.name}{' '}
                          <span className="text-xs font-bold text-teal-600">
                            (총 {s.fieldTripTotalDays}일)
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 truncate">{ranges}</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleCopyMissingNotice}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition-all cursor-pointer shadow-xs"
            >
              {copiedMode === 'missing' ? <Check size={14} /> : <Copy size={14} />}
              <span>미제출 안내 복사 ({stats.missingCount})</span>
            </button>
            <button
              onClick={handleCopyObsidian}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-black transition-all cursor-pointer"
            >
              {copiedMode === 'obsidian' ? <Check size={14} /> : <Copy size={14} />}
              <span>옵시디언(MD) 복사</span>
            </button>
            <button
              onClick={handlePrintChecklist}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-black transition-all cursor-pointer"
            >
              <Printer size={14} />
              <span>체크표 인쇄</span>
            </button>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold cursor-pointer"
          >
            닫기
          </button>
        </div>
      </div>
    </div>
  );
}
