export type AttendanceStatus = 
  | 'attendance' // 출석
  | 'unexcused_absence' // 미인정 결석
  | 'unexcused_tardy' // 미인정 지각
  | 'unexcused_early' // 미인정 조퇴
  | 'unexcused_result' // 미인정 결과
  | 'excused_absence' // 인정 결석
  | 'excused_tardy' // 인정 지각
  | 'excused_early' // 인정 조퇴
  | 'excused_result' // 인정 결과
  | 'disease_absence' // 질병 결석
  | 'disease_tardy' // 질병 지각
  | 'disease_early' // 질병 조퇴
  | 'disease_result' // 질병 결과
  | 'other_absence' // 기타 결석
  | 'other_tardy' // 기타 지각
  | 'other_early' // 기타 조퇴
  | 'other_result'; // 기타 결과

export interface Student {
  id: number;
  name: string;
}

export interface AttendanceRecord {
  studentId: number;
  date: string; // ISO format YYYY-MM-DD
  status: AttendanceStatus;
  period?: number | string; // 교시 정보 (지각: ~교시까지, 조퇴: 교시~부터, 결과: 해당 교시, '조회' 등)
  note?: string;
}

export type AttendanceRecordValue = { status: AttendanceStatus; period?: number | string; note?: string };

export type AttendanceData = Record<string, AttendanceRecordValue>;

export interface AttendanceCategory {
  id: AttendanceStatus;
  label: string;
  shortLabel: string;
  color: string;
  bgColor: string;
}
