import { Student, AttendanceCategory } from './types';

export const STUDENTS: Student[] = Array.from({ length: 25 }, (_, i) => ({
  id: i + 1,
  name: `${i + 1}번 학생`,
}));

export const ATTENDANCE_CATEGORIES: AttendanceCategory[] = [
  { id: 'attendance', label: '출석', shortLabel: '출', color: 'text-slate-600', bgColor: 'bg-slate-50' },
  
  // 질병 (Disease) - Top priority as requested
  { id: 'disease_absence', label: '질병 결석', shortLabel: '질결', color: 'text-orange-600', bgColor: 'bg-orange-50' },
  { id: 'disease_tardy', label: '질병 지각', shortLabel: '질지', color: 'text-orange-600', bgColor: 'bg-orange-50' },
  { id: 'disease_early', label: '질병 조퇴', shortLabel: '질조', color: 'text-orange-600', bgColor: 'bg-orange-50' },
  { id: 'disease_result', label: '질병 결과', shortLabel: '질과', color: 'text-orange-600', bgColor: 'bg-orange-50' },

  // 미인정 (Unexcused) - Second priority
  { id: 'unexcused_absence', label: '미인정 결석', shortLabel: '미결', color: 'text-red-600', bgColor: 'bg-red-50' },
  { id: 'unexcused_tardy', label: '미인정 지각', shortLabel: '미지', color: 'text-red-600', bgColor: 'bg-red-50' },
  { id: 'unexcused_early', label: '미인정 조퇴', shortLabel: '미조', color: 'text-red-600', bgColor: 'bg-red-50' },
  { id: 'unexcused_result', label: '미인정 결과', shortLabel: '미과', color: 'text-red-600', bgColor: 'bg-red-50' },
  
  // 인정 (Excused) - Third priority
  { id: 'excused_absence', label: '인정 결석', shortLabel: '인결', color: 'text-blue-600', bgColor: 'bg-blue-50' },
  { id: 'excused_tardy', label: '인정 지각', shortLabel: '인지', color: 'text-blue-600', bgColor: 'bg-blue-50' },
  { id: 'excused_early', label: '인정 조퇴', shortLabel: '인조', color: 'text-blue-600', bgColor: 'bg-blue-50' },
  { id: 'excused_result', label: '인정 결과', shortLabel: '인과', color: 'text-blue-600', bgColor: 'bg-blue-50' },

  // 기타 (Other) - Added back for report structure but can be filtered in UI
  { id: 'other_absence', label: '기타 결석', shortLabel: '기결', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  { id: 'other_tardy', label: '기타 지각', shortLabel: '기지', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  { id: 'other_early', label: '기타 조퇴', shortLabel: '기조', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  { id: 'other_result', label: '기타 결과', shortLabel: '기과', color: 'text-gray-600', bgColor: 'bg-gray-100' },
];
