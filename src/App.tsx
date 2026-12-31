import { motion, AnimatePresence } from 'motion/react';
import React, { useState, useMemo, useEffect } from 'react';
import { 
  format, 
  startOfWeek, 
  addDays, 
  subWeeks, 
  addWeeks, 
  isSameDay, 
  startOfToday,
  isWeekend,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  isSameMonth,
  parseISO
} from 'date-fns';
import { ko } from 'date-fns/locale';
import { 
  Cloud,
  FileDown,
  FileUp,
  HardDrive,
  ChevronLeft, 
  ChevronRight, 
  Calendar as CalendarIcon, 
  UserCheck, 
  AlertCircle,
  Clock,
  LogOut,
  Printer,
  Save,
  Download,
  CheckCircle,
  X,
  History,
  User,
  Calendar,
  Smartphone,
  LogIn,
  Loader2,
  RefreshCw,
  Trash2,
  Plus,
  Users,
  ClipboardList,
  RotateCcw,
  Copy,
  FileText,
  Check,
  Zap,
  HelpCircle,
  Code,
  Package,
  ExternalLink,
  FolderArchive,
  FileCode,
  Settings,
  Compass,
  ChevronDown,
  ChevronUp,
  Minus,
  StickyNote,
  FileSpreadsheet,
  FileCheck2,
  Sparkles,
  Search,
  Lock,
  Unlock
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Toaster, toast } from 'sonner';
import { STUDENTS, ATTENDANCE_CATEGORIES } from './constants';
import { AttendanceStatus, AttendanceRecord, AttendanceData, AttendanceRecordValue, Student } from './types';
import { syncAttendanceWithNeis, pingNeisExtension, NeisAttendanceItem, generateNeisConsoleScript } from './lib/neisSync';
import { ALL_EXTENSION_FILES, downloadExtensionZip } from './lib/extensionBundle';
import { clearAllAppCaches } from './lib/clearCache';
import {
  getKoreanHolidayName,
  fetchAnnualKoreanHolidays,
  searchNeisSchools,
  fetchNeisSchoolHolidays,
  EMPTY_HOLIDAY_SETTINGS,
  type HolidaySettings,
  type NeisSchoolInfo,
} from './lib/koreanHolidays';
import {
  encryptText,
  decryptText,
  encryptStudentList,
  decryptStudentList,
  encryptAttendanceData,
  decryptAttendanceData,
} from './lib/crypto';
import {
  NEIS_OFFICES,
  getNeisUrlByOfficeCode,
  GoogleSheetsAuthError,
  saveGoogleAccessToken,
  getGoogleAccessToken,
  getGoogleAccessTokenExpiresAt,
  clearGoogleAccessToken,
  getSavedSpreadsheetId,
  getSpreadsheetUrl,
  getSpreadsheetModifiedTime,
  findOrCreateAttendanceSheet,
  saveAllToGoogleSheet,
  loadAllFromGoogleSheet,
  type LoadedSheetData,
} from './lib/googleSheets';
export { syncAttendanceWithNeis };
import {
  type GoogleUserProfile,
  getStoredGoogleUser,
  hasPersistentGoogleSession,
  refreshGoogleAccessTokenSilently,
  signInWithGoogleGis,
  signOutGoogleGis,
} from './lib/googleAuth';
import { MonthlyDocsModal } from './components/MonthlyDocsModal';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface ClassInfoModalProps {
  isOpen: boolean;
  onClose: () => void;
  classInfo: { grade: number; classNumber: number };
  neisOfficeCode: string;
  onSave: (grade: number, classNumber: number, officeCode: string) => void;
}

function ClassInfoModal({ isOpen, onClose, classInfo, neisOfficeCode, onSave }: ClassInfoModalProps) {
  const [tempGrade, setTempGrade] = useState(classInfo.grade);
  const [tempClass, setTempClass] = useState(classInfo.classNumber);
  const [tempOffice, setTempOffice] = useState(neisOfficeCode);

  // Synchronize internal state with props when modal opens
  useEffect(() => {
    if (isOpen) {
      setTempGrade(classInfo.grade);
      setTempClass(classInfo.classNumber);
      setTempOffice(neisOfficeCode);
    }
  }, [isOpen, classInfo, neisOfficeCode]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white rounded-[32px] shadow-2xl w-full max-w-sm flex flex-col overflow-hidden"
      >
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200">
              <Plus size={20} />
            </div>
            <div>
              <h3 className="font-black text-slate-800 text-lg tracking-tight">학급 정보 변경</h3>
              <p className="text-[10px] text-slate-500 font-medium">학년과 반 정보를 설정해주세요.</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1 hover:bg-slate-200 rounded-full transition-colors text-slate-400"
          >
            <X size={20} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center gap-4">
            <div className="flex-1 space-y-2">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">학년</label>
              <div className="relative">
                <input 
                  type="number"
                  value={tempGrade}
                  onChange={(e) => setTempGrade(Number(e.target.value))}
                  className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700 transition-all text-center"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">학년</span>
              </div>
            </div>
            <div className="flex-1 space-y-2">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">반</label>
              <div className="relative">
                <input 
                  type="number"
                  value={tempClass}
                  onChange={(e) => setTempClass(Number(e.target.value))}
                  className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700 transition-all text-center"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-sm font-bold">반</span>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">소속 시도교육청 (나이스 자동 열기용)</label>
            <select
              value={tempOffice}
              onChange={(e) => setTempOffice(e.target.value)}
              className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700 text-sm transition-all"
            >
              <option value="">전국 나이스 포털 (직접 선택)</option>
              {NEIS_OFFICES.map((office) => (
                <option key={office.code} value={office.code}>
                  {office.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-6 bg-slate-100/50 border-t border-slate-100 flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 py-3.5 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black text-sm hover:bg-slate-50 transition-all"
          >
            취소
          </button>
          <button 
            onClick={() => onSave(tempGrade, tempClass, tempOffice)}
            className="flex-[1.5] py-3.5 bg-indigo-600 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2"
          >
            <Save size={18} />
            <span>설정하기</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}

export default function App() {
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem('attendance_students_v2');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return decryptStudentList(parsed);
        }
      } catch (e) {
        console.error('Failed to parse cached students:', e);
      }
    }
    return STUDENTS;
  });
  const [classInfo, setClassInfo] = useState<{ grade: number; classNumber: number }>(() => {
    try {
      const saved = localStorage.getItem('attendance_class_info_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.grade === 'number' && typeof parsed?.classNumber === 'number') {
          return { grade: parsed.grade, classNumber: parsed.classNumber };
        }
      }
    } catch (_) {}
    return { grade: 1, classNumber: 1 };
  });
  const [neisOfficeCode, setNeisOfficeCode] = useState<string>(() => {
    try {
      return localStorage.getItem('attendance_neis_office_v1') || '';
    } catch (_) {
      return '';
    }
  });
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(() => {
    const savedUser = getStoredGoogleUser();
    return getGoogleAccessToken(savedUser?.email);
  });
  const [spreadsheetId, setSpreadsheetId] = useState<string | null>(() => {
    const savedUser = getStoredGoogleUser();
    return savedUser ? getSavedSpreadsheetId(savedUser.email) : null;
  });
  const [spreadsheetTitle, setSpreadsheetTitle] = useState<string>('');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const isSheetLoadedRef = React.useRef<boolean>(false);
  const autoSaveTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastKnownModifiedTimeRef = React.useRef<string | null>(null);
  const hasPendingLocalSaveRef = React.useRef<boolean>(false);
  const hasUnsavedOfflineChangesRef = React.useRef<boolean>(false);
  const isInitialDataEffectRef = React.useRef<boolean>(true);
  const isApplyingRemoteSyncRef = React.useRef<boolean>(false);
  const lastFocusCheckRef = React.useRef<number>(0);

  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    try {
      return !localStorage.getItem('attendance_onboarding_done_v1');
    } catch (_) {
      return false;
    }
  });
  const [onboardingStep, setOnboardingStep] = useState<1 | 2 | 3>(1);
  const [onboardingBulkNames, setOnboardingBulkNames] = useState<string>('');
  const [isStudentManagementOpen, setIsStudentManagementOpen] = useState(false);
  const [draftStudents, setDraftStudents] = useState<Student[]>([]);
  const [isStudentEditUnlocked, setIsStudentEditUnlocked] = useState(false);
  const [isClassInfoModalOpen, setIsClassInfoModalOpen] = useState(false);
  const [isNeisModalOpen, setIsNeisModalOpen] = useState(false);
  const [isFieldTripModalOpen, setIsFieldTripModalOpen] = useState(false);
  const [isMonthlyDocsModalOpen, setIsMonthlyDocsModalOpen] = useState(false);
  const [missingDocKeys, setMissingDocKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('attendance_missing_docs_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((s: any) => typeof s === 'string' && s.trim());
      }
    } catch (_) {}
    return [];
  });
  const handleToggleMissingDoc = (docKey: string) => {
    setMissingDocKeys((prev) =>
      prev.includes(docKey) ? prev.filter((k) => k !== docKey) : [...prev, docKey]
    );
  };
  const handleClearMonthMissingDocs = (monthPrefix: string) => {
    setMissingDocKeys((prev) => prev.filter((k) => !k.startsWith(`${monthPrefix}|`)));
  };
  const [fieldTripLimit, setFieldTripLimit] = useState<number>(() => {
    const saved = localStorage.getItem('attendance_field_trip_limit');
    const parsed = saved ? parseInt(saved, 10) : 20;
    return !isNaN(parsed) && parsed > 0 ? parsed : 20;
  });
  const [expandedFieldTripStudent, setExpandedFieldTripStudent] = useState<number | null>(null);
  const [fieldTripTab, setFieldTripTab] = useState<'field_trip' | 'all_excused'>('field_trip');
  const [copiedFieldTripText, setCopiedFieldTripText] = useState(false);
  const [isManageMenuOpen, setIsManageMenuOpen] = useState(false);
  const [studentMemos, setStudentMemos] = useState<Record<number, string>>(() => {
    try {
      const saved = localStorage.getItem('attendance_student_memos_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          const decrypted: Record<number, string> = {};
          Object.entries(parsed).forEach(([k, v]) => {
            const num = Number(k);
            if (!isNaN(num) && typeof v === 'string' && v.trim()) {
              decrypted[num] = decryptText(v);
            }
          });
          return decrypted;
        }
      }
    } catch (e) {
      console.error('Failed to load student memos:', e);
    }
    return {};
  });
  const [editingStudentMemo, setEditingStudentMemo] = useState<{ studentId: number; text: string } | null>(null);
  const [isMemoListModalOpen, setIsMemoListModalOpen] = useState(false);
  const [copiedMemos, setCopiedMemos] = useState(false);
  const DEFAULT_MEMO_PRESETS = [
    '출결 서류 미제출',
    '체험학습 보고서 미제출',
    '진료확인서 미제출',
    '출결신고서 미제출'
  ];
  const [memoQuickPresets, setMemoQuickPresets] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('attendance_memo_presets_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed.filter((s: any) => typeof s === 'string' && s.trim());
      }
    } catch (e) {}
    return DEFAULT_MEMO_PRESETS;
  });
  const [isEditingPresets, setIsEditingPresets] = useState(false);
  const [newPresetInput, setNewPresetInput] = useState('');

  // 한국 공휴일(API) + 학교 나이스 학사일정 + 수동 휴일 설정
  const [apiHolidays, setApiHolidays] = useState<Record<string, string>>({});
  const [holidaySettings, setHolidaySettings] = useState<HolidaySettings>(() => {
    try {
      const saved = localStorage.getItem('attendance_holiday_settings_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return {
            neisSchool: parsed.neisSchool || null,
            neisApiKey: typeof parsed.neisApiKey === 'string' ? decryptText(parsed.neisApiKey) : '',
            neisHolidays: parsed.neisHolidays || {},
            customHolidays: parsed.customHolidays || {},
            removedHolidays: Array.isArray(parsed.removedHolidays) ? parsed.removedHolidays : [],
          };
        }
      }
    } catch (_) {}
    return EMPTY_HOLIDAY_SETTINGS;
  });
  const [isHolidayModalOpen, setIsHolidayModalOpen] = useState(false);
  const [schoolSearchQuery, setSchoolSearchQuery] = useState('');
  const [schoolSearchResults, setSchoolSearchResults] = useState<NeisSchoolInfo[]>([]);
  const [isSearchingSchool, setIsSearchingSchool] = useState(false);
  const [isFetchingNeisSchedule, setIsFetchingNeisSchedule] = useState(false);
  const [newHolidayDate, setNewHolidayDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [newHolidayName, setNewHolidayName] = useState('');
  const [neisModalTab, setNeisModalTab] = useState<'sync' | 'extension'>('sync');
  const [extensionStatus, setExtensionStatus] = useState<'connected' | 'disconnected' | 'checking'>('checking');
  const [extensionVersion, setExtensionVersion] = useState<string>('3.6.6');
  const [selectedExtensionFileIndex, setSelectedExtensionFileIndex] = useState<number>(0);
  const [copiedExtensionCode, setCopiedExtensionCode] = useState(false);
  const [copiedConsoleScript, setCopiedConsoleScript] = useState(false);
  const [isDownloadingExtensionZip, setIsDownloadingExtensionZip] = useState(false);
  const [neisDate, setNeisDate] = useState<Date>(() => startOfToday());
  const [showNeisTroubleshoot, setShowNeisTroubleshoot] = useState(true);
  const [showNeisJson, setShowNeisJson] = useState(false);
  const [copiedNeisText, setCopiedNeisText] = useState(false);

  // 상단 돋보기 검색창 (이름 · 출결 사유 · 유형 · 날짜 · 메모 통합 검색)
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [searchCopied, setSearchCopied] = useState(false);
  const searchInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsSearchFocused(true);
      } else if (e.key === 'Escape' && isSearchFocused) {
        setIsSearchFocused(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchFocused]);
  const [viewingDaySummary, setViewingDaySummary] = useState<Date | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);
  const [isBulkAddOpen, setIsBulkAddOpen] = useState(false);
  const [bulkInput, setBulkInput] = useState('');
  const [records, setRecords] = useState<AttendanceData>(() => {
    // 1. Try to load from the latest version (v3)
    const savedV3 = localStorage.getItem('attendance_records_v3');
    if (savedV3 !== null) {
      try {
        const parsed = JSON.parse(savedV3);
        if (parsed && typeof parsed === 'object') {
          console.log(`Loaded ${Object.keys(parsed).length} records from v3`);
          return decryptAttendanceData(parsed);
        }
      } catch (e) {
        console.error('Failed to load v3 records:', e);
      }
    }

    // 2. Fallback to previous version (v2) for migration
    const savedV2 = localStorage.getItem('attendance_records_v2');
    if (savedV2 !== null) {
      try {
        const parsed = JSON.parse(savedV2);
        if (parsed && typeof parsed === 'object') {
          console.log(`Migrated ${Object.keys(parsed).length} records from v2 to v3`);
          return decryptAttendanceData(parsed);
        }
      } catch (e) {
        console.error('Failed to load v2 records:', e);
      }
    }

    console.log('No saved records found, starting fresh');
    return {};
  });
  // Deleted searchTerm state as it is no longer needed
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [printDate, setPrintDate] = useState(new Date());
  const [selectedStudentHistory, setSelectedStudentHistory] = useState<number | null>(null);
  const [selectedHistoryMonth, setSelectedHistoryMonth] = useState(new Date());
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isOfflineReady, setIsOfflineReady] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [showInstallButton, setShowInstallButton] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
    const isTouchMac = /Macintosh/i.test(ua) && (navigator.maxTouchPoints && navigator.maxTouchPoints > 1);
    return isMobileUA || isTouchMac || window.innerWidth < 640;
  });
  const [user, setUser] = useState<GoogleUserProfile | null>(() => getStoredGoogleUser());
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  
  // Selection state
  const [editingPeriod, setEditingPeriod] = useState<{ studentId: number; date: Date; status: AttendanceStatus; selectedPeriods?: (number | string)[] } | null>(null);
  const [editingExcusedReason, setEditingExcusedReason] = useState<{ studentId: number; date: Date; customReason: string } | null>(null);
  const [selectingStatus, setSelectingStatus] = useState<{ studentId: number; date: Date } | null>(null);
  const [viewingStatDetail, setViewingStatDetail] = useState<'unexcused_tardy' | 'unexcused_early' | 'unexcused_result' | null>(null);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success('인터넷에 연결되었습니다.', { duration: 2000 });
    };
    const handleOffline = () => {
      setIsOnline(false);
      toast.error('인터넷 연결이 끊겼습니다. 오프라인 모드로 전환합니다.', { duration: 5000 });
    };

    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallButton(true);
    };

    // Check if in iframe
    const inIframe = window.self !== window.top;
    if (inIframe && !isOfflineReady) {
      setTimeout(() => {
        toast.info('앱 설치 안내', {
          description: '스마트폰 앱으로 설치하시려면 브라우저 주소창 옆의 "새 창에서 열기" 버튼을 눌러주세요.',
          duration: 4000
        });
      }, 2000);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    
    // Check if iOS
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) && !(window as any).MSStream;
    setIsIOS(ios);

    // Mobile viewport & device check
    const handleCheckMobile = () => {
      const ua = navigator.userAgent || '';
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
      const isTouchMac = /Macintosh/i.test(ua) && (navigator.maxTouchPoints && navigator.maxTouchPoints > 1);
      setIsMobile(isMobileUA || isTouchMac || window.innerWidth < 640);
    };
    window.addEventListener('resize', handleCheckMobile);

    // PWA Offline Ready Check
    const checkOfflineReady = () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.ready.then(registration => {
          if (registration.active) {
            setIsOfflineReady(true);
          }
        });
      }
    };
    
    const timer = setInterval(checkOfflineReady, 3000);

    // 순수 구글 로그인(GIS) 세션 복원 (Firebase 미사용 - 학생 데이터는 교사 개인 구글 시트에만 저장)
    const savedUser = getStoredGoogleUser();
    setUser(savedUser);
    setIsAuthLoading(false);
    if (savedUser) {
      const cachedSid = getSavedSpreadsheetId(savedUser.email);
      if (cachedSid) setSpreadsheetId(cachedSid);

      const existingToken = getGoogleAccessToken(savedUser.email);
      if (existingToken) {
        setGoogleAccessToken(existingToken);
        connectAndLoadGoogleSheet(existingToken, savedUser.email, true);
      } else if (hasPersistentGoogleSession(savedUser.email)) {
        setIsSyncing(true);
        refreshGoogleAccessTokenSilently(savedUser.email)
          .then((refreshedToken) => {
            if (refreshedToken) {
              setGoogleAccessToken(refreshedToken);
              return connectAndLoadGoogleSheet(refreshedToken, savedUser.email, true);
            }
            setIsSyncing(false);
          })
          .catch(() => {
            setIsSyncing(false);
          });
      }
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('resize', handleCheckMobile);
      clearInterval(timer);
    };
  }, []);

  const applyLoadedSheetData = (loaded: LoadedSheetData) => {
    isApplyingRemoteSyncRef.current = true;
    setRecords(loaded.records);
    if (loaded.students && loaded.students.length > 0) setStudents(loaded.students);
    setStudentMemos(loaded.studentMemos);
    if (loaded.classInfo) setClassInfo(loaded.classInfo);
    if (loaded.fieldTripLimit) setFieldTripLimit(loaded.fieldTripLimit);
    if (loaded.memoQuickPresets) setMemoQuickPresets(loaded.memoQuickPresets);
    if (loaded.holidaySettings) setHolidaySettings(loaded.holidaySettings);
    if (loaded.neisOfficeCode !== null) setNeisOfficeCode(loaded.neisOfficeCode);
    if (loaded.missingDocKeys !== null) setMissingDocKeys(loaded.missingDocKeys);
    setTimeout(() => {
      isApplyingRemoteSyncRef.current = false;
    }, 50);
  };

  // 교사 개인 구글 시트 연결 및 초기 데이터 불러오기
  const connectAndLoadGoogleSheet = async (
    token: string,
    email?: string | null,
    loadFromSheet: boolean = true,
    allowSilentRetry: boolean = true
  ): Promise<string | null> => {
    setIsSyncing(true);
    try {
      const sheetInfo = await findOrCreateAttendanceSheet(token, classInfo, email);
      setSpreadsheetId(sheetInfo.spreadsheetId);
      setSpreadsheetTitle(sheetInfo.title);

      if (sheetInfo.created) {
        // 새 시트가 방금 생성됨 -> 현재 로컬 데이터를 시트에 초기 저장
        await saveAllToGoogleSheet(token, sheetInfo.spreadsheetId, {
          records,
          students,
          studentMemos,
          classInfo,
          fieldTripLimit,
          memoQuickPresets,
          holidaySettings,
          neisOfficeCode,
          missingDocKeys,
        });
        lastKnownModifiedTimeRef.current = await getSpreadsheetModifiedTime(token, sheetInfo.spreadsheetId).catch(() => null);
        isSheetLoadedRef.current = true;
        hasUnsavedOfflineChangesRef.current = false;
        setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
        toast.success('내 구글 드라이브에 출결 시트가 자동 생성되었습니다!', {
          description: `"${sheetInfo.title}" 파일에 안전하게 저장됩니다.`,
        });
      } else if (loadFromSheet) {
        const [loaded, modTime] = await Promise.all([
          loadAllFromGoogleSheet(token, sheetInfo.spreadsheetId),
          getSpreadsheetModifiedTime(token, sheetInfo.spreadsheetId).catch(() => null),
        ]);
        if (!loaded.isEmpty) {
          applyLoadedSheetData(loaded);
          lastKnownModifiedTimeRef.current = modTime;
          setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
          toast.success('내 구글 시트에서 데이터를 불러왔습니다.', {
            description: `출결 기록 ${Object.keys(loaded.records).length}건 연동 완료`,
          });
        } else if (Object.keys(records).length > 0) {
          await saveAllToGoogleSheet(token, sheetInfo.spreadsheetId, {
            records,
            students,
            studentMemos,
            classInfo,
            fieldTripLimit,
            memoQuickPresets,
            holidaySettings,
            neisOfficeCode,
            missingDocKeys,
          });
          lastKnownModifiedTimeRef.current = await getSpreadsheetModifiedTime(token, sheetInfo.spreadsheetId).catch(() => null);
          setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
        } else {
          lastKnownModifiedTimeRef.current = modTime;
        }
        isSheetLoadedRef.current = true;
        hasUnsavedOfflineChangesRef.current = false;
      } else {
        lastKnownModifiedTimeRef.current = await getSpreadsheetModifiedTime(token, sheetInfo.spreadsheetId).catch(() => null);
        isSheetLoadedRef.current = true;
      }
      return sheetInfo.spreadsheetId;
    } catch (error: any) {
      console.error('Google Sheets connect error:', error);
      if (error instanceof GoogleSheetsAuthError) {
        if (allowSilentRetry && hasPersistentGoogleSession(email)) {
          const refreshed = await refreshGoogleAccessTokenSilently(email);
          if (refreshed) {
            setGoogleAccessToken(refreshed);
            return connectAndLoadGoogleSheet(refreshed, email, loadFromSheet, false);
          }
        }
        setGoogleAccessToken(null);
      }
      toast.error('구글 시트 연결 중 오류가 발생했습니다.', {
        description: error?.message || '잠시 후 다시 시도해주세요.',
      });
      return null;
    } finally {
      setIsSyncing(false);
    }
  };

  // 토큰 만료 2분 전 백그라운드 자동 갱신 (Refresh Token 설정 시 앱이 열려있는 동안 끊김 방지)
  useEffect(() => {
    if (!user || !googleAccessToken || !hasPersistentGoogleSession(user.email)) return;

    const expiresAt = getGoogleAccessTokenExpiresAt(user.email);
    const delayMs = expiresAt ? Math.max(expiresAt - Date.now() - 2 * 60 * 1000, 10_000) : 50 * 60 * 1000;

    const timer = setTimeout(async () => {
      const refreshed = await refreshGoogleAccessTokenSilently(user.email);
      if (refreshed) {
        setGoogleAccessToken(refreshed);
      }
    }, delayMs);

    return () => clearTimeout(timer);
  }, [user, googleAccessToken]);

  // 데이터 변경 시 교사 개인 구글 시트 자동 저장 (2.5초 디바운스)
  useEffect(() => {
    if (isInitialDataEffectRef.current) {
      isInitialDataEffectRef.current = false;
      return;
    }
    if (isApplyingRemoteSyncRef.current) return;

    if (!user || !spreadsheetId || !isSheetLoadedRef.current || !googleAccessToken) {
      if (user) {
        hasUnsavedOfflineChangesRef.current = true;
      }
      return;
    }

    hasPendingLocalSaveRef.current = true;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(async () => {
      let validToken = getGoogleAccessToken(user.email);
      if (!validToken && hasPersistentGoogleSession(user.email)) {
        validToken = await refreshGoogleAccessTokenSilently(user.email);
        if (validToken) setGoogleAccessToken(validToken);
      }
      if (!validToken) {
        hasPendingLocalSaveRef.current = false;
        hasUnsavedOfflineChangesRef.current = true;
        setGoogleAccessToken(null);
        return;
      }
      const payload = {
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
      try {
        setIsSyncing(true);
        await saveAllToGoogleSheet(validToken, spreadsheetId, payload);
        const newModTime = await getSpreadsheetModifiedTime(validToken, spreadsheetId).catch(() => null);
        if (newModTime) lastKnownModifiedTimeRef.current = newModTime;
        hasUnsavedOfflineChangesRef.current = false;
        setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
      } catch (err) {
        if (err instanceof GoogleSheetsAuthError) {
          const refreshed = await refreshGoogleAccessTokenSilently(user.email);
          if (refreshed) {
            setGoogleAccessToken(refreshed);
            try {
              await saveAllToGoogleSheet(refreshed, spreadsheetId, payload);
              const newModTime = await getSpreadsheetModifiedTime(refreshed, spreadsheetId).catch(() => null);
              if (newModTime) lastKnownModifiedTimeRef.current = newModTime;
              hasUnsavedOfflineChangesRef.current = false;
              setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
              return;
            } catch (retryErr) {
              console.error('Auto-save retry to Google Sheet failed:', retryErr);
            }
          }
          hasUnsavedOfflineChangesRef.current = true;
          setGoogleAccessToken(null);
        } else {
          console.error('Auto-save to Google Sheet failed:', err);
        }
      } finally {
        hasPendingLocalSaveRef.current = false;
        setIsSyncing(false);
      }
    }, 2500);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [records, students, studentMemos, classInfo, fieldTripLimit, memoQuickPresets, holidaySettings, neisOfficeCode, missingDocKeys, user, googleAccessToken, spreadsheetId]);

  // 탭 복귀 시 + 1분 주기 다른 기기 변경사항 자동 감지 및 불러오기
  useEffect(() => {
    if (!user || !googleAccessToken || !spreadsheetId) return;

    const checkAndPullRemoteChanges = async (forceThrottleCheck: boolean = false) => {
      if (document.hidden) return;
      if (!isSheetLoadedRef.current || hasPendingLocalSaveRef.current) return;

      const now = Date.now();
      if (forceThrottleCheck && now - lastFocusCheckRef.current < 5000) return;
      lastFocusCheckRef.current = now;

      let validToken = getGoogleAccessToken(user.email);
      if (!validToken && hasPersistentGoogleSession(user.email)) {
        validToken = await refreshGoogleAccessTokenSilently(user.email);
        if (validToken) setGoogleAccessToken(validToken);
      }
      if (!validToken) {
        setGoogleAccessToken(null);
        return;
      }

      try {
        const remoteModTime = await getSpreadsheetModifiedTime(validToken, spreadsheetId);
        if (!remoteModTime) return;

        if (!lastKnownModifiedTimeRef.current) {
          lastKnownModifiedTimeRef.current = remoteModTime;
          return;
        }

        if (remoteModTime !== lastKnownModifiedTimeRef.current && !hasPendingLocalSaveRef.current) {
          setIsSyncing(true);
          const loaded = await loadAllFromGoogleSheet(validToken, spreadsheetId);
          if (!loaded.isEmpty && !hasPendingLocalSaveRef.current) {
            applyLoadedSheetData(loaded);
            lastKnownModifiedTimeRef.current = remoteModTime;
            setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
            toast.info('다른 기기의 변경사항을 구글 시트에서 자동 반영했습니다.', {
              duration: 3000,
            });
          }
          setIsSyncing(false);
        }
      } catch (err) {
        setIsSyncing(false);
        if (err instanceof GoogleSheetsAuthError) {
          const refreshed = await refreshGoogleAccessTokenSilently(user.email);
          if (refreshed) {
            setGoogleAccessToken(refreshed);
          } else {
            setGoogleAccessToken(null);
          }
        }
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndPullRemoteChanges(true);
      }
    };
    const handleWindowFocus = () => {
      checkAndPullRemoteChanges(true);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);
    const pollTimer = setInterval(() => {
      checkAndPullRemoteChanges(false);
    }, 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
      clearInterval(pollTimer);
    };
  }, [user, googleAccessToken, spreadsheetId]);

  const handleLogin = async () => {
    try {
      const { accessToken, user: googleUser } = await signInWithGoogleGis('select_account');
      setUser(googleUser);
      setGoogleAccessToken(accessToken);
      await connectAndLoadGoogleSheet(accessToken, googleUser.email, true);
    } catch (error: any) {
      if (error?.message === 'POPUP_CLOSED') return;
      if (error?.message === 'MISSING_CLIENT_ID') {
        toast.error('구글 OAuth 클라이언트 ID가 아직 설정되지 않았습니다.', {
          description: '관리자가 GitHub 저장소 변수(VITE_GOOGLE_CLIENT_ID)를 등록하면 바로 로그인할 수 있습니다.',
          duration: 6000,
        });
        return;
      }
      console.error('Google GIS login error:', error);
      toast.error('구글 로그인에 실패했습니다.', {
        description: error?.message || '팝업 차단 설정을 확인한 뒤 다시 시도해 주세요.',
      });
    }
  };

  const handleLogout = async () => {
    try {
      signOutGoogleGis(googleAccessToken);
      setUser(null);
      setGoogleAccessToken(null);
      setSpreadsheetId(null);
      setSpreadsheetTitle('');
      setLastSyncedAt(null);
      isSheetLoadedRef.current = false;
      setRecords({});
      setStudents(STUDENTS);
      setStudentMemos({});
      localStorage.removeItem('attendance_students_v2');
      localStorage.removeItem('attendance_records_v3');
      localStorage.removeItem('attendance_records_v2');
      localStorage.removeItem('attendance_student_memos_v1');
      toast.success('로그아웃되었습니다.');
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('로그아웃에 실패했습니다.');
    }
  };

  const ensureGoogleAccessToken = async (): Promise<{ token: string; email?: string | null } | null> => {
    const existing = getGoogleAccessToken(user?.email);
    if (existing) {
      return { token: existing, email: user?.email };
    }
    if (user && hasPersistentGoogleSession(user.email)) {
      const refreshed = await refreshGoogleAccessTokenSilently(user.email);
      if (refreshed) {
        setGoogleAccessToken(refreshed);
        return { token: refreshed, email: user.email };
      }
    }
    try {
      const { accessToken, user: googleUser } = await signInWithGoogleGis(
        user ? '' : 'select_account',
        user?.email
      );
      setUser(googleUser);
      setGoogleAccessToken(accessToken);
      return { token: accessToken, email: googleUser.email };
    } catch (err: any) {
      if (err?.message === 'POPUP_CLOSED') return null;
      if (err?.message === 'MISSING_CLIENT_ID') {
        toast.error('구글 OAuth 클라이언트 ID가 아직 설정되지 않았습니다.', {
          description: '관리자가 GitHub 저장소 변수(VITE_GOOGLE_CLIENT_ID)를 등록하면 구글 시트 저장이 활성화됩니다.',
          duration: 6000,
        });
        return null;
      }
      toast.error('구글 시트 인증에 실패했습니다.', {
        description: err?.message || '다시 시도해 주세요.',
      });
      return null;
    }
  };

  const handleSyncToCloud = async (targetRecords?: AttendanceData, _removeMissing: boolean = false) => {
    const authRes = await ensureGoogleAccessToken();
    if (!authRes) {
      toast.error('구글 시트에 저장하려면 구글 로그인이 필요합니다.');
      return;
    }

    setIsSyncing(true);
    const notification = toast.loading('내 구글 시트에 저장 중입니다...');

    try {
      let sid = spreadsheetId;
      if (!sid) {
        const sheetInfo = await findOrCreateAttendanceSheet(authRes.token, classInfo, authRes.email);
        sid = sheetInfo.spreadsheetId;
        setSpreadsheetId(sid);
        setSpreadsheetTitle(sheetInfo.title);
      }

      const sourceRecords = targetRecords ?? records;
      const res = await saveAllToGoogleSheet(authRes.token, sid, {
        records: sourceRecords,
        students,
        studentMemos,
        classInfo,
        fieldTripLimit,
        memoQuickPresets,
        holidaySettings,
        neisOfficeCode,
        missingDocKeys,
      });

      isSheetLoadedRef.current = true;
      lastKnownModifiedTimeRef.current = await getSpreadsheetModifiedTime(authRes.token, sid).catch(() => null);
      hasPendingLocalSaveRef.current = false;
      hasUnsavedOfflineChangesRef.current = false;
      setLastSyncedAt(format(new Date(), 'HH:mm:ss'));
      toast.dismiss(notification);
      toast.success('내 구글 시트에 저장 완료!', {
        description: `출결 ${res.recordCount}건 · 학생 ${res.studentCount}명이 본인 구글 시트에 반영되었습니다.`,
      });
    } catch (error: any) {
      toast.dismiss(notification);
      console.error('Google Sheets sync error:', error);
      if (error instanceof GoogleSheetsAuthError) {
        setGoogleAccessToken(null);
      }
      toast.error('구글 시트 저장 실패', {
        description: error?.message || '구글 계정 연결 상태를 확인한 뒤 다시 시도해주세요.',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLoadFromGoogleSheet = async () => {
    const authRes = await ensureGoogleAccessToken();
    if (!authRes) return;
    await connectAndLoadGoogleSheet(authRes.token, authRes.email, true);
  };

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      console.log('User accepted the install prompt');
    }
    setDeferredPrompt(null);
    setShowInstallButton(false);
  };

  const countStudentAttendanceRecords = (studentId: number) => {
    const prefix = `${studentId}-`;
    return Object.entries(records).filter(
      ([key, val]) => key.startsWith(prefix) && val && (val as AttendanceRecordValue).status !== 'attendance'
    ).length;
  };

  const openStudentManagementModal = () => {
    setDraftStudents(students.map(s => ({ ...s })));
    setIsStudentEditUnlocked(false);
    setIsBulkAddOpen(false);
    setBulkInput('');
    setIsStudentManagementOpen(true);
  };

  const closeStudentManagementModal = () => {
    setIsStudentManagementOpen(false);
    setIsStudentEditUnlocked(false);
    setIsBulkAddOpen(false);
    setBulkInput('');
  };

  const handleUpdateStudent = (index: number, name: string) => {
    if (!isStudentEditUnlocked) return;
    setDraftStudents(prev => prev.map((s, idx) => idx === index ? { ...s, name } : s));
  };

  const handleUpdateStudentId = (index: number, newId: number) => {
    if (!isStudentEditUnlocked) return;
    setDraftStudents(prev => prev.map((s, idx) => idx === index ? { ...s, id: newId } : s));
  };

  const handleAddStudent = () => {
    if (!isStudentEditUnlocked) return;
    const maxId = draftStudents.length > 0 ? Math.max(...draftStudents.map(s => s.id)) : 0;
    setDraftStudents(prev => [...prev, { id: maxId + 1, name: '새 학생' }]);
  };

  const handleRemoveStudent = (index: number) => {
    if (!isStudentEditUnlocked) return;
    const target = draftStudents[index];
    if (!target) return;
    const recCount = countStudentAttendanceRecords(target.id);
    const confirmMsg = recCount > 0
      ? `⚠️ ${target.id}번 ${target.name} 학생은 기존 출결 기록이 ${recCount}건 있습니다.\n정말 명단에서 삭제할까요? (하단 [저장하기]를 누르기 전까지는 취소할 수 있습니다.)`
      : `${target.id}번 ${target.name} 학생을 명단에서 삭제할까요?`;
    if (!window.confirm(confirmMsg)) return;
    setDraftStudents(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleBulkAdd = () => {
    if (!isStudentEditUnlocked) return;
    if (!bulkInput.trim()) {
      toast.error('내용을 입력해주세요.');
      return;
    }

    const nameList = bulkInput.split(/[,|\n]/)
      .map(name => name.trim())
      .filter(name => name.length > 0);

    if (nameList.length === 0) {
      toast.error('올바른 이름을 입력해주세요.');
      return;
    }

    if (!window.confirm(`현재 명단(${draftStudents.length}명)을 새 명단(${nameList.length}명)으로 전체 교체할까요?\n(하단 [저장하기]를 누르기 전까지는 취소할 수 있습니다.)`)) {
      return;
    }

    const newList = nameList.map((name, index) => ({
      id: index + 1,
      name: name
    }));

    setDraftStudents(newList);
    setBulkInput('');
    setIsBulkAddOpen(false);
    toast.info(`${nameList.length}명으로 임시 교체되었습니다. 하단 [저장하기]를 눌러 확정해 주세요.`);
  };

  const handleSaveStudents = async () => {
    if (draftStudents.length === 0) {
      toast.error('최소 1명 이상의 학생이 필요합니다.');
      return;
    }
    const idSet = new Set<number>();
    for (const st of draftStudents) {
      if (!st.id || st.id <= 0 || isNaN(st.id)) {
        toast.error('학생 번호는 1 이상의 숫자여야 합니다.');
        return;
      }
      if (idSet.has(st.id)) {
        toast.error(`중복된 번호(${st.id}번)가 있습니다. 번호를 확인해 주세요.`);
        return;
      }
      idSet.add(st.id);
    }

    const cleaned = draftStudents.map(s => ({ id: s.id, name: s.name.trim() || `${s.id}번 학생` }));
    setStudents(cleaned);
    try {
      localStorage.setItem('attendance_students_v2', JSON.stringify(encryptStudentList(cleaned)));
    } catch (e) {
      console.error('Failed to save students locally:', e);
    }

    toast.success(
      googleAccessToken && spreadsheetId
        ? '학생 명단이 저장되었습니다. (내 구글 시트에 자동 반영됩니다)'
        : '학생 명단이 기기에 암호화 저장되었습니다. (구글 시트 연동 시 시트에도 저장됩니다)'
    );
    closeStudentManagementModal();
  };

  const handleSaveClassInfo = async (newGrade: number, newClass: number, newOfficeCode: string) => {
    const nextClassInfo = { grade: newGrade, classNumber: newClass };
    setClassInfo(nextClassInfo);
    setNeisOfficeCode(newOfficeCode);
    try {
      localStorage.setItem('attendance_class_info_v1', JSON.stringify(nextClassInfo));
      localStorage.setItem('attendance_neis_office_v1', newOfficeCode);
    } catch (_) {}
    toast.success('학급 및 교육청 정보가 저장되었습니다.');
    setIsClassInfoModalOpen(false);
  };

  // Persist classInfo & neisOfficeCode to localStorage whenever they change
  useEffect(() => {
    try {
      localStorage.setItem('attendance_class_info_v1', JSON.stringify(classInfo));
    } catch (_) {}
  }, [classInfo]);

  useEffect(() => {
    try {
      localStorage.setItem('attendance_neis_office_v1', neisOfficeCode);
    } catch (_) {}
  }, [neisOfficeCode]);

  useEffect(() => {
    try {
      localStorage.setItem('attendance_missing_docs_v1', JSON.stringify(missingDocKeys));
    } catch (_) {}
  }, [missingDocKeys]);

  // Persist students to localStorage whenever it changes (encrypted)
  useEffect(() => {
    try {
      localStorage.setItem('attendance_students_v2', JSON.stringify(encryptStudentList(students)));
    } catch (e) {
      console.error('Failed to persist students to localStorage:', e);
    }
  }, [students]);

  // Persist records and date to localStorage whenever they change (encrypted)
  useEffect(() => {
    try {
      localStorage.setItem('attendance_records_v3', JSON.stringify(encryptAttendanceData(records)));
    } catch (e) {
      console.error('Failed to persist data to localStorage:', e);
      if (e instanceof Error && e.name === 'QuotaExceededError') {
        toast.error('저장 공간이 부족하여 데이터를 저장할 수 없습니다.', {
          description: '오래된 데이터를 정리하거나 백업 후 삭제해주세요.',
        });
      }
    }
  }, [records, currentDate]);

  // Persist field trip limit to localStorage
  useEffect(() => {
    try {
      localStorage.setItem('attendance_field_trip_limit', String(fieldTripLimit));
    } catch (e) {}
  }, [fieldTripLimit]);

  // Persist student memos to localStorage (encrypted)
  useEffect(() => {
    try {
      const encrypted: Record<string, string> = {};
      Object.entries(studentMemos).forEach(([k, v]) => {
        if (typeof v === 'string' && v.trim()) {
          encrypted[k] = encryptText(v.trim());
        }
      });
      localStorage.setItem('attendance_student_memos_v1', JSON.stringify(encrypted));
    } catch (e) {
      console.error('Failed to persist student memos:', e);
    }
  }, [studentMemos]);

  // 학생 개별 메모 저장/삭제 (로컬 암호화 + 내 구글 시트 자동 동기화)
  const saveStudentMemo = async (studentId: number, text: string) => {
    const trimmed = text.trim();
    const nextMemos: Record<number, string> = { ...studentMemos };
    if (trimmed) {
      nextMemos[studentId] = trimmed;
    } else {
      delete nextMemos[studentId];
    }
    setStudentMemos(nextMemos);

    const sName = students.find(s => s.id === studentId)?.name || `${studentId}번`;
    if (trimmed) {
      toast.success(`${sName} 메모가 저장되었습니다.`);
    } else {
      toast.success(`${sName} 메모가 완료(삭제)되었습니다.`);
    }
  };

  // 빠른 문구 목록 저장 (로컬 + 내 구글 시트 자동 동기화)
  const saveMemoQuickPresets = async (nextList: string[]) => {
    const cleaned = nextList.map(s => s.trim()).filter(Boolean);
    setMemoQuickPresets(cleaned);
    try {
      localStorage.setItem('attendance_memo_presets_v1', JSON.stringify(cleaned));
    } catch (e) {}
  };

  // 연도별 온라인 한국 공휴일 자동 불러오기 (매년 자동 갱신)
  const activeYear = currentDate.getFullYear();
  useEffect(() => {
    let cancelled = false;
    fetchAnnualKoreanHolidays(activeYear).then(map => {
      if (!cancelled && Object.keys(map).length > 0) {
        setApiHolidays(prev => ({ ...prev, ...map }));
      }
    });
    return () => { cancelled = true; };
  }, [activeYear]);

  // 휴일 설정 저장 (로컬 + 내 구글 시트 자동 동기화)
  const saveHolidaySettings = async (next: HolidaySettings) => {
    setHolidaySettings(next);
    if (next.neisSchool?.officeCode && !neisOfficeCode) {
      setNeisOfficeCode(next.neisSchool.officeCode);
    }
    try {
      localStorage.setItem('attendance_holiday_settings_v1', JSON.stringify({
        ...next,
        neisApiKey: next.neisApiKey ? encryptText(next.neisApiKey) : '',
      }));
    } catch (_) {}
  };

  // 통합 휴일 판별 헬퍼 (수동 해제 > 수동 추가 > 나이스 학사일정 > 온라인 API 공휴일 > 내장 공휴일)
  const getHolidayName = (date: Date | string): string | null => {
    return getKoreanHolidayName(date, apiHolidays, holidaySettings);
  };
  const isHolidayDate = (date: Date | string): boolean => {
    return getHolidayName(date) !== null;
  };

  // 상단 돋보기 검색창 통합 검색 결과
  const searchResults = useMemo(() => {
    const raw = searchQuery.trim();
    if (!raw) return { records: [] as Array<{
      key: string;
      dateStr: string;
      dateObj: Date | null;
      studentId: number;
      studentName: string;
      status: AttendanceStatus;
      statusLabel: string;
      color: string;
      bgColor: string;
      period?: number | string;
      note?: string;
    }>, memos: [] as Array<{ studentId: number; studentName: string; text: string }> };

    const terms = raw.toLowerCase().split(/\s+/).filter(Boolean);
    const studentMap = new Map<number, string>(students.map((s) => [s.id, s.name]));
    const catMap = new Map(ATTENDANCE_CATEGORIES.map((c) => [c.id, c]));

    const matchedRecords: Array<{
      key: string;
      dateStr: string;
      dateObj: Date | null;
      studentId: number;
      studentName: string;
      status: AttendanceStatus;
      statusLabel: string;
      color: string;
      bgColor: string;
      period?: number | string;
      note?: string;
    }> = [];

    Object.entries(records).forEach(([key, val]) => {
      const rec = val as AttendanceRecordValue;
      if (!rec || !rec.status || rec.status === 'attendance') return;
      const match = key.match(/^(\d+)-(\d{4}-\d{2}-\d{2})$/);
      if (!match) return;
      const studentId = Number(match[1]);
      const dateStr = match[2];
      const studentName = studentMap.get(studentId) || `${studentId}번`;
      const cat = catMap.get(rec.status);
      const statusLabel = cat?.label || rec.status;
      const statusCompact = statusLabel.replace(/\s+/g, '');
      const monthNum = parseInt(dateStr.slice(5, 7), 10);
      const dayNum = parseInt(dateStr.slice(8, 10), 10);
      const periodText = rec.period !== undefined && rec.period !== null
        ? (typeof rec.period === 'number' ? `${rec.period}교시` : String(rec.period))
        : '';

      const haystack = [
        studentName,
        `${studentId}번`,
        dateStr,
        `${monthNum}월`,
        `${monthNum}/${dayNum}`,
        `${monthNum}.${dayNum}`,
        statusLabel,
        statusCompact,
        periodText,
        rec.note || '',
      ].join(' ').toLowerCase();

      if (terms.every((t) => haystack.includes(t))) {
        let dateObj: Date | null = null;
        try {
          dateObj = parseISO(dateStr);
        } catch (_) {}
        matchedRecords.push({
          key,
          dateStr,
          dateObj,
          studentId,
          studentName,
          status: rec.status,
          statusLabel,
          color: cat?.color || 'text-slate-700',
          bgColor: cat?.bgColor || 'bg-slate-100',
          period: rec.period,
          note: rec.note,
        });
      }
    });

    matchedRecords.sort((a, b) => {
      if (a.dateStr !== b.dateStr) return b.dateStr.localeCompare(a.dateStr);
      return a.studentId - b.studentId;
    });

    const matchedMemos: Array<{ studentId: number; studentName: string; text: string }> = [];
    Object.entries(studentMemos).forEach(([idStr, text]) => {
      if (!text || !text.trim()) return;
      const studentId = Number(idStr);
      const studentName = studentMap.get(studentId) || `${studentId}번`;
      const haystack = `${studentId}번 ${studentName} ${text}`.toLowerCase();
      if (terms.every((t) => haystack.includes(t))) {
        matchedMemos.push({ studentId, studentName, text: text.trim() });
      }
    });
    matchedMemos.sort((a, b) => a.studentId - b.studentId);

    return { records: matchedRecords, memos: matchedMemos };
  }, [searchQuery, records, students, studentMemos]);

  // 메모가 등록된 학생 목록 (번호순)
  const memoStudentList = useMemo(() => {
    return Object.entries(studentMemos)
      .filter(([, text]) => typeof text === 'string' && text.trim().length > 0)
      .map(([idStr, text]) => {
        const id = Number(idStr);
        const st = students.find(s => s.id === id);
        return {
          id,
          name: st ? st.name : `${id}번 학생`,
          text: text.trim()
        };
      })
      .sort((a, b) => a.id - b.id);
  }, [studentMemos, students]);

  // 학생별 인정결석 및 체험학습 누적 일수 집계
  const fieldTripSummary = useMemo(() => {
    const byStudent = new Map<number, {
      id: number;
      name: string;
      fieldTripDates: string[];
      otherExcused: { date: string; note: string }[];
      totalExcused: number;
    }>();

    students.forEach(s => {
      byStudent.set(s.id, {
        id: s.id,
        name: s.name,
        fieldTripDates: [],
        otherExcused: [],
        totalExcused: 0
      });
    });

    Object.entries(records).forEach(([key, val]) => {
      if (!val || val.status !== 'excused_absence') return;
      const match = key.match(/^(\d+)-(\d{4}-\d{2}-\d{2})$/);
      if (!match) return;
      const sId = parseInt(match[1], 10);
      const dateStr = match[2];
      const note = (val.note || '').trim();

      if (!byStudent.has(sId)) {
        byStudent.set(sId, {
          id: sId,
          name: `${sId}번 학생`,
          fieldTripDates: [],
          otherExcused: [],
          totalExcused: 0
        });
      }
      const entry = byStudent.get(sId)!;
      entry.totalExcused += 1;
      if (note.includes('체험')) {
        entry.fieldTripDates.push(dateStr);
      } else {
        entry.otherExcused.push({ date: dateStr, note });
      }
    });

    const allList = Array.from(byStudent.values()).map(item => {
      item.fieldTripDates.sort();
      item.otherExcused.sort((a, b) => a.date.localeCompare(b.date));
      return item;
    });

    const fieldTripUsers = allList
      .filter(s => s.fieldTripDates.length > 0)
      .sort((a, b) => b.fieldTripDates.length - a.fieldTripDates.length || a.id - b.id);

    const allExcusedUsers = allList
      .filter(s => s.totalExcused > 0)
      .sort((a, b) => b.fieldTripDates.length - a.fieldTripDates.length || b.totalExcused - a.totalExcused || a.id - b.id);

    const totalFieldTripDays = fieldTripUsers.reduce((acc, s) => acc + s.fieldTripDates.length, 0);
    const warningCount = fieldTripUsers.filter(s => s.fieldTripDates.length >= Math.max(1, fieldTripLimit - 3)).length;
    const exceededCount = fieldTripUsers.filter(s => s.fieldTripDates.length > fieldTripLimit).length;

    return {
      fieldTripUsers,
      allExcusedUsers,
      totalFieldTripDays,
      warningCount,
      exceededCount
    };
  }, [records, students, fieldTripLimit]);

  // 2. 나이스(NEIS) 크롬 확장 프로그램 결과 및 상태 수신 리스너
  useEffect(() => {
    // 1. DOM 스탬프 즉시 확인 (확장 프로그램이 content script로 이미 주입되어 있으면 0초 만에 감지)
    const checkDomStamp = () => {
      const docVer = document.documentElement.dataset.neisExtensionVersion ||
                     document.documentElement.getAttribute('data-neis-extension-installed');
      if (docVer) {
        console.log('✅ NEIS 확장 프로그램 DOM 스탬프 감지:', docVer);
        setExtensionStatus('connected');
        setExtensionVersion(docVer);
        return true;
      }
      return false;
    };

    checkDomStamp();

    // 2. 메시지 이벤트 수신 리스너
    const handleNeisMessage = (event: MessageEvent) => {
      if (event.data?.source !== 'NEIS_EXTENSION') return;

      if (event.data.type === 'PONG_NEIS_EXTENSION') {
        console.log('✅ NEIS 확장 프로그램 연결 확인:', event.data);
        setExtensionStatus('connected');
        if (event.data.version) {
          setExtensionVersion(event.data.version);
        }
      } else if (event.data.type === 'SYNC_NEIS_ACK') {
        console.log('✅ NEIS 확장 프로그램 수신 확인 (ACK):', event.data);
        setExtensionStatus('connected');
        if (event.data.version) {
          setExtensionVersion(event.data.version);
        }
      } else if (event.data.type === 'RECORD_SYNCED') {
        console.log('✅ NEIS 반영 완료:', event.data.studentName);
        toast.success(`NEIS 반영 완료: ${event.data.studentName}`);
      } else if (event.data.type === 'SYNC_FINISHED') {
        const successCount = event.data.summary?.success ?? event.data.summary ?? 0;
        toast.success(`🎉 나이스 일괄 입력 완료! (성공 ${successCount}건)`);
      } else if (event.data.type === 'SYNC_ERROR') {
        const errMsg = event.data.error || '알 수 없는 오류';
        toast.error(`⚠️ 나이스 오류: ${errMsg}`);
      }
    };

    // 3. 커스텀 이벤트 리스너 (DOM 레벨 이벤트)
    const handleCustomPong = (e: Event) => {
      const customEvt = e as CustomEvent;
      if (customEvt.detail?.version) {
        setExtensionVersion(customEvt.detail.version);
      }
      setExtensionStatus('connected');
    };

    window.addEventListener('message', handleNeisMessage);
    window.addEventListener('NEIS_EXTENSION_READY', handleCustomPong);
    window.addEventListener('PONG_NEIS_EXTENSION', handleCustomPong);

    // 초기 로드 시 핑 전송
    pingNeisExtension();

    // 혹시 늦게 마운트된 리액트를 위해 500ms 후 재확인
    const timer = setTimeout(() => {
      if (!checkDomStamp()) {
        pingNeisExtension();
      }
    }, 500);

    return () => {
      window.removeEventListener('message', handleNeisMessage);
      window.removeEventListener('NEIS_EXTENSION_READY', handleCustomPong);
      window.removeEventListener('PONG_NEIS_EXTENSION', handleCustomPong);
      clearTimeout(timer);
    };
  }, []);

  // 모달이 열릴 때 확장 프로그램 상태 핑 체크
  useEffect(() => {
    if (isNeisModalOpen) {
      const docVer = document.documentElement.dataset.neisExtensionVersion ||
                     document.documentElement.getAttribute('data-neis-extension-installed');
      if (docVer) {
        setExtensionStatus('connected');
        setExtensionVersion(docVer);
        return;
      }
      setExtensionStatus('checking');
      pingNeisExtension();
      const timer = setTimeout(() => {
        setExtensionStatus(prev => {
          const recheck = document.documentElement.dataset.neisExtensionVersion ||
                          document.documentElement.getAttribute('data-neis-extension-installed');
          if (recheck) return 'connected';
          return prev === 'checking' ? 'disconnected' : prev;
        });
      }, 1200);
      return () => clearTimeout(timer);
    }
  }, [isNeisModalOpen]);

  const checkExtensionHealth = () => {
    // 즉시 DOM 스탬프 확인
    const docVer = document.documentElement.dataset.neisExtensionVersion ||
                   document.documentElement.getAttribute('data-neis-extension-installed');
    if (docVer) {
      setExtensionStatus('connected');
      setExtensionVersion(docVer);
      toast.success(`🎉 확장 프로그램과 정상 연결되어 있습니다! (v${docVer})`);
      return;
    }

    setExtensionStatus('checking');
    pingNeisExtension();
    setTimeout(() => {
      setExtensionStatus(prev => {
        const recheckVer = document.documentElement.dataset.neisExtensionVersion ||
                           document.documentElement.getAttribute('data-neis-extension-installed');
        if (recheckVer) {
          setExtensionVersion(recheckVer);
          toast.success(`🎉 확장 프로그램과 정상적으로 연결되었습니다! (v${recheckVer})`);
          return 'connected';
        }
        if (prev === 'checking') {
          toast.error('확장 프로그램이 응답하지 않습니다. chrome://extensions 에서 새로고침(⟳)을 눌러주세요.');
          return 'disconnected';
        } else {
          toast.success('🎉 확장 프로그램과 정상적으로 연결되어 있습니다!');
          return prev;
        }
      });
    }, 1000);
  };

  const handleDownloadExtensionZip = async () => {
    try {
      setIsDownloadingExtensionZip(true);
      await downloadExtensionZip();
      toast.success('📦 최신 나이스 연동 확장프로그램(ZIP)이 다운로드되었습니다!');
    } catch (err) {
      console.error('ZIP download error:', err);
      toast.error('다운로드 생성 중 오류가 발생했습니다.');
    } finally {
      setIsDownloadingExtensionZip(false);
    }
  };

  // Helper to extract attendance records for NEIS payload
  const getNeisAttendancePayload = (targetDate: Date): NeisAttendanceItem[] => {
    if (isHolidayDate(targetDate)) return [];
    const dateStr = format(targetDate, 'yyyy-MM-dd');
    const items: NeisAttendanceItem[] = [];

    students.forEach(student => {
      const key = `${student.id}-${dateStr}`;
      const record = records[key];
      if (!record || !record.status || record.status === 'attendance') return;

      let type: '결석' | '지각' | '조퇴' | '결과' | '출석인정' = '결석';
      if (record.status.includes('absence')) type = '결석';
      else if (record.status.includes('tardy')) type = '지각';
      else if (record.status.includes('early')) type = '조퇴';
      else if (record.status.includes('result')) type = '결과';

      let subType: '질병' | '인정' | '미인정' | '기타' = '질병';
      if (record.status.startsWith('disease')) subType = '질병';
      else if (record.status.startsWith('excused')) subType = '인정';
      else if (record.status.startsWith('unexcused')) subType = '미인정';
      else if (record.status.startsWith('other')) subType = '기타';

      // 나이스 4세대 규격: 결석은 1~6교시 전일, 조퇴는 해당 교시부터 6교시까지, 지각/결과는 해당 교시
      let periods: (number | string)[] = [1, 2, 3, 4, 5, 6];
      if (type === '결석') {
        periods = [1, 2, 3, 4, 5, 6];
      } else if (type === '조퇴') {
        const startP = typeof record.period === 'number'
          ? record.period
          : parseInt(String(record.period || 2).match(/\d+/)?.[0] || '2', 10);
        periods = [];
        for (let p = startP; p <= 6; p++) {
          periods.push(p);
        }
        if (periods.length === 0) periods = [2];
      } else if (type === '지각') {
        const isMorning = record.period === '조회' || String(record.period || '').includes('조회');
        if (isMorning) {
          periods = ['조회'];
        } else {
          const pNum = typeof record.period === 'number'
            ? record.period
            : parseInt(String(record.period || 1).match(/\d+/)?.[0] || '1', 10);
          periods = [pNum];
        }
      } else if (type === '결과') {
        const pNum = typeof record.period === 'number'
          ? record.period
          : parseInt(String(record.period || 2).match(/\d+/)?.[0] || '2', 10);
        periods = [pNum];
      } else {
        periods = [1];
      }

      items.push({
        id: `att-${dateStr}-${student.id}`,
        studentNo: student.id,
        studentName: student.name,
        date: dateStr,
        type,
        subType,
        period: record.period || (type === '지각' ? (record.period === '조회' ? '조회' : 1) : 1),
        periods,
        reason: record.note || '',
        note: record.note || '',
        grade: classInfo.grade,
        classNum: classInfo.classNumber,
        allDay: type === '결석'
      } as any);
    });

    return items;
  };

  const handleNeisSync = (targetDate: Date) => {
    if (isMobile) {
      toast.error('나이스 자동입력은 PC 크롬 브라우저(확장 프로그램)에서만 지원됩니다.');
      return;
    }
    const items = getNeisAttendancePayload(targetDate);
    const dateStr = format(targetDate, 'yyyy-MM-dd');
    if (items.length === 0) {
      toast.info(`${dateStr} 전송할 결석/지각/조퇴/결과 내역이 없습니다 (전원 정상 출석).`);
      return;
    }

    const toastId = toast.loading(`⚡ 나이스 확장프로그램으로 ${items.length}명 출결 전송 중...`);

    let ackReceived = false;

    // ACK 리스너 등록 (postMessage 및 CustomEvent 모두 지원)
    const handleAck = (event: MessageEvent | Event) => {
      let data: any = null;
      if ('data' in event) {
        data = (event as MessageEvent).data;
      } else if ('detail' in event) {
        data = (event as CustomEvent).detail;
      }

      if (data && data.source === 'NEIS_EXTENSION' && data.type === 'SYNC_NEIS_ACK') {
        if (ackReceived) return;
        ackReceived = true;
        cleanup();
        const ver = data.version || '3.3.0';
        const count = data.count !== undefined ? data.count : items.length;
        toast.success(`✅ 확장프로그램(v${ver})으로 ${count}명 출결 데이터 전송 완료! 나이스 탭으로 이동합니다.`, {
          id: toastId,
          duration: 4000
        });
      }
    };

    const cleanup = () => {
      window.removeEventListener('message', handleAck as EventListener);
      window.removeEventListener('SYNC_NEIS_ACK', handleAck as EventListener);
    };

    window.addEventListener('message', handleAck as EventListener);
    window.addEventListener('SYNC_NEIS_ACK', handleAck as EventListener);

    // 실제 메시지 전송
    syncAttendanceWithNeis(items, {
      grade: classInfo.grade,
      classNum: classInfo.classNumber,
      date: dateStr,
      neisUrl: getNeisUrlByOfficeCode(neisOfficeCode)
    });

    // 1.5초 이내에 ACK 응답 없으면 경고 안내
    setTimeout(() => {
      if (!ackReceived) {
        cleanup();
        toast.warning('⚠️ 확장프로그램 응답이 없습니다. 확장프로그램을 설치/새로고침하세요.', {
          id: toastId,
          duration: 5000,
          action: {
            label: 'ZIP 다운로드',
            onClick: () => handleDownloadExtensionZip()
          }
        });
      }
    }, 1500);
  };

  // 특정 월(YYYY-MM)의 결석/지각/조퇴/결과 전체 레코드를 날짜 오름차순으로 추출
  const getNeisMonthlyAttendancePayload = (targetMonth: string): NeisAttendanceItem[] => {
    const dateMap = new Map<string, Date>();

    Object.keys(records).forEach(key => {
      // key 형식: "1-2026-10-15" 또는 "{id}-{YYYY-MM-DD}"
      const match = key.match(/^(\d+)-(\d{4}-\d{2}-\d{2})$/);
      if (match) {
        const dateStr = match[2];
        const record = records[key];
        if (record && record.status && record.status !== 'attendance') {
          if (dateStr.startsWith(targetMonth)) {
            if (!dateMap.has(dateStr)) {
              try {
                dateMap.set(dateStr, parseISO(dateStr));
              } catch (_) {}
            }
          }
        }
      }
    });

    const sortedDates = Array.from(dateMap.keys()).sort();
    const items: NeisAttendanceItem[] = [];

    sortedDates.forEach(dateStr => {
      const d = dateMap.get(dateStr);
      if (d) {
        const dayItems = getNeisAttendancePayload(d);
        items.push(...dayItems);
      }
    });

    return items;
  };

  // 한 달 치(다중 날짜) 일괄 나이스 자동입력 전송 핸들러
  const handleNeisMonthlySync = (targetDate: Date) => {
    if (isMobile) {
      toast.error('나이스 자동입력은 PC 크롬 브라우저(확장 프로그램)에서만 지원됩니다.');
      return;
    }
    const selectedDateStr = format(targetDate, 'yyyy-MM-dd');
    const currentMonth = format(targetDate, 'yyyy-MM');
    const monthlyRecords = getNeisMonthlyAttendancePayload(currentMonth);

    if (monthlyRecords.length === 0) {
      toast.info(`${currentMonth}월에 전송할 결석/지각/조퇴/결과 내역이 없습니다 (전원 정상 출석).`);
      return;
    }

    const uniqueDays = new Set(monthlyRecords.map(r => r.date)).size;
    const toastId = toast.loading(`⚡ 나이스 확장프로그램으로 ${currentMonth}월 출결 전송 중... (총 ${uniqueDays}일 / ${monthlyRecords.length}건)`);

    let ackReceived = false;

    // ACK 리스너 등록 (postMessage 및 CustomEvent 모두 지원)
    const handleAck = (event: MessageEvent | Event) => {
      let data: any = null;
      if ('data' in event) {
        data = (event as MessageEvent).data;
      } else if ('detail' in event) {
        data = (event as CustomEvent).detail;
      }

      if (data && data.source === 'NEIS_EXTENSION' && data.type === 'SYNC_NEIS_ACK') {
        if (ackReceived) return;
        ackReceived = true;
        cleanup();
        const ver = data.version || '3.5.0';
        toast.success(`✅ 확장프로그램(v${ver})으로 ${currentMonth}월 출결 데이터(총 ${uniqueDays}일, ${monthlyRecords.length}명) 전송 완료! 나이스 탭으로 이동합니다.`, {
          id: toastId,
          duration: 4000
        });
      }
    };

    const cleanup = () => {
      window.removeEventListener('message', handleAck as EventListener);
      window.removeEventListener('SYNC_NEIS_ACK', handleAck as EventListener);
    };

    window.addEventListener('message', handleAck as EventListener);
    window.addEventListener('SYNC_NEIS_ACK', handleAck as EventListener);

    // 실제 메시지 전송 (mode: 'monthly', month: currentMonth, date: selectedDateStr)
    syncAttendanceWithNeis(monthlyRecords, {
      grade: classInfo.grade,
      classNum: classInfo.classNumber,
      date: selectedDateStr,
      mode: 'monthly',
      month: currentMonth,
      neisUrl: getNeisUrlByOfficeCode(neisOfficeCode)
    });

    // 1.5초 이내에 ACK 응답 없으면 경고 안내
    setTimeout(() => {
      if (!ackReceived) {
        cleanup();
        toast.warning('⚠️ 확장프로그램 응답이 없습니다. 확장프로그램을 설치/새로고침하세요.', {
          id: toastId,
          duration: 5000,
          action: {
            label: 'ZIP 다운로드',
            onClick: () => handleDownloadExtensionZip()
          }
        });
      }
    }, 1500);
  };

  const getNeisCopyText = (items: NeisAttendanceItem[]): string => {
    if (items.length === 0) return '전원 정상 출석';
    return items.map(item => {
      let periodText = '';
      if (item.type !== '결석' && item.periods && item.periods.length > 0) {
        periodText = ` / ${item.periods.join(',')}교시`;
      }
      const reasonText = item.reason ? ` (${item.reason})` : '';
      return `• ${item.studentNo}번 ${item.studentName}: ${item.subType} ${item.type}${periodText}${reasonText}`;
    }).join('\n');
  };

  // Get days of the current week (Monday to Friday)
  const weekDays = useMemo(() => {
    const start = startOfWeek(currentDate, { weekStartsOn: 1 });
    return Array.from({ length: 5 }).map((_, i) => addDays(start, i));
  }, [currentDate]);

  const weekRangeLabel = useMemo(() => {
    const start = weekDays[0];
    const end = weekDays[4];
    return `${format(start, 'yyyy년 MM월 dd일')} - ${format(end, 'MM월 dd일')}`;
  }, [weekDays]);

  const handlePrevWeek = () => setCurrentDate(prev => subWeeks(prev, 1));
  const handleNextWeek = () => setCurrentDate(prev => addWeeks(prev, 1));
  const handleToday = () => setCurrentDate(new Date()); // 현재 날짜 주간으로 이동

  const handlePrint = () => {
    setShowMonthPicker(true);
  };

  const confirmPrint = (selectedDate: Date) => {
    setPrintDate(selectedDate);
    setShowMonthPicker(false);
    setShowPrintPreview(true);
    toast.info(`${format(selectedDate, 'yyyy년 MM월')} 출결 현황 인쇄 미리보기를 준비합니다.`, {
      description: '미리보기 화면에서 브라우저 인쇄(Ctrl+P)를 사용하시거나, 상단의 인쇄 버튼을 눌러주세요.',
      position: 'top-center',
    });
    setTimeout(() => {
      window.print();
    }, 1000);
  };

  const handleExportData = () => {
    const dataStr = JSON.stringify(records, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `출결데이터${format(new Date(), 'M.d')}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
    
    toast.success('데이터 백업 파일이 다운로드되었습니다.', {
      description: '이 파일을 보관하여 나중에 데이터를 복구할 수 있습니다.',
    });
  };

  const handleImportData = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        const importedRecords = JSON.parse(content);
        
        // Basic validation
        if (typeof importedRecords !== 'object') throw new Error('Invalid format');
        
        setRecords(importedRecords);
        localStorage.setItem('attendance_records_v3', JSON.stringify(encryptAttendanceData(importedRecords)));
        if (user) {
          handleSyncToCloud(importedRecords, true);
        }
        toast.success(`데이터 ${Object.keys(importedRecords).length}건을 불러왔습니다.`);
      } catch (error) {
        console.error('Import error:', error);
        toast.error('파일을 불러오는 중 오류가 발생했습니다.', {
          description: '올바른 백업 파일인지 확인해주세요.',
        });
      }
    };
    reader.readAsText(file);
    // Reset input
    event.target.value = '';
  };

  const handleSave = async () => {
    try {
      localStorage.setItem('attendance_records_v3', JSON.stringify(encryptAttendanceData(records)));
    } catch (_) {}
    if (user || googleAccessToken) {
      await handleSyncToCloud();
    } else {
      await handleSyncToCloud();
    }
  };

  const toggleAttendance = (studentId: number, date: Date) => {
    const dateKey = `${studentId}-${format(date, 'yyyy-MM-dd')}`;
    const existingRecord = records[dateKey];
    
    // 이미 출결 상태가 입력되어 있는 경우(출석 제외), 클릭 시 완전히 삭제/초기화 (출석 상태로 돌아감)
    if (existingRecord && existingRecord.status !== 'attendance') {
      setRecords(prev => {
        const newRecords = { ...prev };
        delete newRecords[dateKey];
        return newRecords;
      });
      toast.success('출결 기록이 초기화되었습니다.');
      return;
    }

    // 한국 공휴일 및 학교 휴업일은 출결 입력 불가
    const holidayName = getHolidayName(date);
    if (holidayName) {
      toast.info(`${format(date, 'M월 d일')}은 휴일(${holidayName})이므로 출결을 입력할 수 없습니다.`);
      return;
    }

    setSelectingStatus({ studentId, date });
  };

  const openStatusModal = (studentId: number, date: Date) => {
    const holidayName = getHolidayName(date);
    if (holidayName) {
      toast.info(`${format(date, 'M월 d일')}은 휴일(${holidayName})이므로 출결을 입력할 수 없습니다.`);
      return;
    }
    setSelectingStatus({ studentId, date });
  };

  const handleStatusSelect = (status: AttendanceStatus) => {
    if (!selectingStatus) return;
    const { studentId, date } = selectingStatus;
    const dateKey = `${studentId}-${format(date, 'yyyy-MM-dd')}`;

    if (status === 'attendance') {
      setRecords(prev => {
        const newRecords = { ...prev };
        delete newRecords[dateKey];
        return newRecords;
      });
      setSelectingStatus(null);
      toast.success('출결 기록이 초기화되었습니다.');
    } else if (status.includes('tardy') || status.includes('early') || status.includes('result')) {
      const dateKey = `${studentId}-${format(date, 'yyyy-MM-dd')}`;
      const existingRecord = records[dateKey];
      let selectedPeriods: (number | string)[] = [];
      
      if (existingRecord && existingRecord.status === status && existingRecord.period) {
        if (typeof existingRecord.period === 'string' && existingRecord.period.includes(',')) {
          selectedPeriods = existingRecord.period.split(',').map(p => isNaN(Number(p)) ? p : Number(p));
        } else {
          selectedPeriods = [existingRecord.period];
        }
      }
      
      setEditingPeriod({ studentId, date, status, selectedPeriods });
      setSelectingStatus(null);
    } else if (status === 'excused_absence') {
      const existingRecord = records[dateKey];
      setEditingExcusedReason({
        studentId,
        date,
        customReason: existingRecord?.note || ''
      });
      setSelectingStatus(null);
    } else {
      const record = { status };
      setRecords(prev => ({
        ...prev,
        [dateKey]: record
      }));
      setSelectingStatus(null);
    }
  };

  const saveExcusedReason = (reasonText: string) => {
    if (!editingExcusedReason) return;
    const trimmed = reasonText.trim();
    if (!trimmed) {
      toast.error('인정결석 사유를 선택하거나 입력해주세요.');
      return;
    }
    const { studentId, date } = editingExcusedReason;
    const dateKey = `${studentId}-${format(date, 'yyyy-MM-dd')}`;
    const record: AttendanceRecordValue = { status: 'excused_absence', note: trimmed };
    setRecords(prev => ({
      ...prev,
      [dateKey]: record
    }));
    const studentName = students.find(s => s.id === studentId)?.name || `${studentId}번`;
    toast.success(`${studentName} 인정결석 (${trimmed}) 저장 완료`);
    setEditingExcusedReason(null);
  };

  const savePeriod = (period: number | string) => {
    if (!editingPeriod) return;
    const { studentId, date, status, selectedPeriods = [] } = editingPeriod;
    const dateKey = `${studentId}-${format(date, 'yyyy-MM-dd')}`;
    
    // For 'result' status, allow multiple selection
    if (status.includes('result')) {
      const isSelected = selectedPeriods.includes(period);
      let newPeriods: (number | string)[] = [];
      
      if (isSelected) {
        newPeriods = selectedPeriods.filter(p => p !== period);
      } else {
        newPeriods = [...selectedPeriods, period].sort((a, b) => {
          if (a === '조회') return -1;
          if (b === '조회') return 1;
          return Number(a) - Number(b);
        });
      }
      
      if (newPeriods.length === 0) {
        setEditingPeriod({ ...editingPeriod, selectedPeriods: [] });
        return;
      }
      
      setEditingPeriod({ ...editingPeriod, selectedPeriods: newPeriods });
      
      // Update records immediately for multi-select
      const record = { status, period: newPeriods.join(',') };
      setRecords(prev => ({
        ...prev,
        [dateKey]: record
      }));
    } else {
      // For tardy/early, single selection as before
      const record = { status, period };
      setRecords(prev => ({
        ...prev,
        [dateKey]: record
      }));
      setEditingPeriod(null);
    }
  };

  const finishPeriodSelection = () => {
    setEditingPeriod(null);
  };

  const getStatusInfo = (status: AttendanceStatus) => {
    return ATTENDANCE_CATEGORIES.find(c => c.id === status) || ATTENDANCE_CATEGORIES[0];
  };

  // Calculate Cumulative Stats from March
  const cumulativeStats = useMemo(() => {
    const year = currentDate.getFullYear();
    const startDate = new Date(year, 2, 1); // 해당 학년도 3월 1일
    const endDate = endOfMonth(currentDate);
    
    let days: Date[] = [];
    try {
      if (startDate <= endDate) {
        days = eachDayOfInterval({ start: startDate, end: endDate }).filter(d => !isWeekend(d));
      } else {
        const monthStart = startOfMonth(currentDate);
        days = eachDayOfInterval({ start: monthStart, end: endDate }).filter(d => !isWeekend(d));
      }
    } catch (e) {
      console.warn('Interval calculation fallback:', e);
      days = [];
    }

    const stats: Record<number, any> = {};

    students.forEach(student => {
      const studentStats = {
        classDays: days.length,
        absence: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        tardy: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        early: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        result: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        totals: { absence: 0, tardy: 0, early: 0, result: 0 }
      };

      days.forEach(day => {
        const dateKey = `${student.id}-${format(day, 'yyyy-MM-dd')}`;
        const record = records[dateKey];
        if (!record || record.status === 'attendance') return;

        const status = record.status;

        if (status.includes('absence')) {
          if (status.startsWith('disease')) studentStats.absence.disease++;
          else if (status.startsWith('unexcused')) studentStats.absence.unexcused++;
          else if (status.startsWith('other')) studentStats.absence.other++;
          else if (status.startsWith('excused')) studentStats.absence.excused++;
          studentStats.totals.absence++;
        } else if (status.includes('tardy')) {
          if (status.startsWith('disease')) studentStats.tardy.disease++;
          else if (status.startsWith('unexcused')) studentStats.tardy.unexcused++;
          else if (status.startsWith('other')) studentStats.tardy.other++;
          else if (status.startsWith('excused')) studentStats.tardy.excused++;
          studentStats.totals.tardy++;
        } else if (status.includes('early')) {
          if (status.startsWith('disease')) studentStats.early.disease++;
          else if (status.startsWith('unexcused')) studentStats.early.unexcused++;
          else if (status.startsWith('other')) studentStats.early.other++;
          else if (status.startsWith('excused')) studentStats.early.excused++;
          studentStats.totals.early++;
        } else if (status.includes('result')) {
          if (status.startsWith('disease')) studentStats.result.disease++;
          else if (status.startsWith('unexcused')) studentStats.result.unexcused++;
          else if (status.startsWith('other')) studentStats.result.other++;
          else if (status.startsWith('excused')) studentStats.result.excused++;
          studentStats.totals.result++;
        }
      });

      // 미인정결석 총계 계산 (미인정지각/조퇴/결과 3회당 결석 1회)
      const unexcusedAbsenceFromOthers = 
        Math.floor(studentStats.tardy.unexcused / 3) + 
        Math.floor(studentStats.early.unexcused / 3) + 
        Math.floor(studentStats.result.unexcused / 3);
      
      (studentStats as any).unexcusedAbsenceTotal = studentStats.absence.unexcused + unexcusedAbsenceFromOthers;

      stats[student.id] = studentStats;
    });

    return stats;
  }, [currentDate, records, students]);

  // Calculate Monthly Stats for Print
  const monthlyStats = useMemo(() => {
    const startDate = startOfMonth(printDate);
    const endDate = endOfMonth(printDate);
    const days = eachDayOfInterval({ start: startDate, end: endDate })
      .filter(d => !isWeekend(d));

    const stats: Record<number, any> = {};

    students.forEach(student => {
      const studentStats = {
        classDays: days.length,
        absence: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        tardy: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        early: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        result: { disease: 0, unexcused: 0, other: 0, excused: 0 },
        totals: { absence: 0, tardy: 0, early: 0, result: 0 }
      };

      days.forEach(day => {
        const dateKey = `${student.id}-${format(day, 'yyyy-MM-dd')}`;
        const record = records[dateKey];
        if (!record || record.status === 'attendance') return;

        const status = record.status;

        if (status.includes('absence')) {
          if (status.startsWith('disease')) studentStats.absence.disease++;
          else if (status.startsWith('unexcused')) studentStats.absence.unexcused++;
          else if (status.startsWith('other')) studentStats.absence.other++;
          else if (status.startsWith('excused')) studentStats.absence.excused++;
          studentStats.totals.absence++;
        } else if (status.includes('tardy')) {
          if (status.startsWith('disease')) studentStats.tardy.disease++;
          else if (status.startsWith('unexcused')) studentStats.tardy.unexcused++;
          else if (status.startsWith('other')) studentStats.tardy.other++;
          else if (status.startsWith('excused')) studentStats.tardy.excused++;
          studentStats.totals.tardy++;
        } else if (status.includes('early')) {
          if (status.startsWith('disease')) studentStats.early.disease++;
          else if (status.startsWith('unexcused')) studentStats.early.unexcused++;
          else if (status.startsWith('other')) studentStats.early.other++;
          else if (status.startsWith('excused')) studentStats.early.excused++;
          studentStats.totals.early++;
        } else if (status.includes('result')) {
          if (status.startsWith('disease')) studentStats.result.disease++;
          else if (status.startsWith('unexcused')) studentStats.result.unexcused++;
          else if (status.startsWith('other')) studentStats.result.other++;
          else if (status.startsWith('excused')) studentStats.result.excused++;
          studentStats.totals.result++;
        }
      });

      const unexcusedAbsenceFromOthers = 
        Math.floor(studentStats.tardy.unexcused / 3) + 
        Math.floor(studentStats.early.unexcused / 3) + 
        Math.floor(studentStats.result.unexcused / 3);
      
      (studentStats as any).unexcusedAbsenceTotal = studentStats.absence.unexcused + unexcusedAbsenceFromOthers;

      stats[student.id] = studentStats;
    });

    return stats;
  }, [printDate, records, students]);

  return (
    <div className="h-screen flex flex-col bg-[#F8F9FA] text-slate-900 font-sans overflow-hidden">
      {/* Header */}
      <header className={cn(
        "bg-white border-b border-slate-200 z-[100] print:hidden h-16 sm:h-20 flex-shrink-0 transition-opacity duration-300",
        selectingStatus && "opacity-0 pointer-events-none"
      )}>
        <div className="max-w-[1400px] mx-auto px-3 sm:px-6 h-full flex items-center justify-between gap-2 sm:gap-4 flex-nowrap">
          <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-indigo-600 rounded-lg sm:rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-200 flex-shrink-0">
              <UserCheck size={18} className="sm:hidden" />
              <UserCheck size={22} className="hidden sm:block" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[13px] sm:text-[clamp(0.85rem,2.2vw,1.125rem)] font-bold tracking-tight flex items-center gap-1.5 sm:gap-2 whitespace-nowrap overflow-hidden">
                <span className="truncate">학급출첵</span>
                <span className={cn(
                  "px-1.5 py-0.5 rounded-full text-[9px] font-bold transition-all flex-shrink-0",
                  Object.keys(records).length > 0 
                    ? "bg-emerald-50 text-emerald-600 border border-emerald-100" 
                    : "bg-slate-100 text-slate-500 border border-slate-200"
                )}>
                  {Object.keys(records).length}
                </span>
              </h1>
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsClassInfoModalOpen(true)}
                  className="text-[9px] sm:text-xs text-slate-500 font-medium whitespace-nowrap hover:text-indigo-600 transition-colors flex items-center gap-1 group"
                >
                  <span>{classInfo.grade}학년 {classInfo.classNumber}반</span>
                  <span className="opacity-0 group-hover:opacity-100 transition-opacity">
                    <Plus size={10} />
                  </span>
                </button>
                <span className="text-slate-300 text-[10px]">•</span>
                <button
                  onClick={() => setViewingDaySummary(startOfToday())}
                  className="text-[9px] sm:text-xs text-indigo-600 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  title="오늘 출결 변동 요약 열기"
                >
                  <FileText size={11} />
                  <span>오늘 요약</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 overflow-x-auto no-scrollbar py-1">
            {/* PWA Install Button */}
            {showInstallButton && (
              <button 
                onClick={handleInstallClick}
                className="flex items-center gap-1.5 px-2.5 py-1.5 bg-emerald-600 text-white rounded-full text-[10px] font-bold hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100 flex-shrink-0"
              >
                <Smartphone size={12} />
                <span className="hidden xs:inline">설치</span>
              </button>
            )}

            {isIOS && !isOfflineReady && (
              <button 
                onClick={() => toast.info('iPhone/iPad 설치 방법', {
                  description: '공유 버튼(사각형에 화살표)을 누른 후 "홈 화면에 추가"를 선택해 주세요.',
                  duration: 6000
                })}
                className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 text-white rounded-full text-[10px] sm:text-xs font-bold hover:bg-slate-900 transition-all"
              >
                <Smartphone size={14} />
                <span>iPhone 설치</span>
              </button>
            )}

            {/* Google Sheets Sync Status */}
            {user && (
              <div className="flex items-center gap-1 flex-shrink-0">
                <button 
                  onClick={() => {
                    if (!googleAccessToken && !isSheetLoadedRef.current && !hasUnsavedOfflineChangesRef.current) {
                      handleLoadFromGoogleSheet();
                    } else {
                      handleSyncToCloud();
                    }
                  }}
                  disabled={isSyncing}
                  title={googleAccessToken && spreadsheetId ? `내 구글 시트와 동기화${lastSyncedAt ? ` (마지막 저장: ${lastSyncedAt})` : ''}` : '구글 시트 다시 연결 및 저장'}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full transition-all flex-shrink-0 group cursor-pointer",
                    isSyncing ? "bg-emerald-50" : "hover:bg-slate-100"
                  )}
                >
                  {isSyncing ? (
                    <RefreshCw size={14} className="text-emerald-600 animate-spin" />
                  ) : googleAccessToken && spreadsheetId ? (
                    <CheckCircle size={14} className="text-emerald-500 group-hover:text-emerald-600 transition-colors" />
                  ) : (
                    <AlertCircle size={14} className="text-amber-500" />
                  )}
                  <div className="flex flex-col items-start leading-tight">
                    <span className={cn(
                      "text-[9px] font-bold tracking-tight",
                      isSyncing ? "text-emerald-600" : googleAccessToken && spreadsheetId ? "text-slate-500 group-hover:text-emerald-600" : "text-amber-600"
                    )}>
                      {isSyncing ? '시트 저장 중...' : googleAccessToken && spreadsheetId ? '시트 연동 중' : '시트 재연결'}
                    </span>
                    <span className="text-[8px] text-slate-400 hidden sm:inline-block">
                      {lastSyncedAt ? `저장 ${lastSyncedAt}` : '내 구글 시트'}
                    </span>
                  </div>
                </button>
                {spreadsheetId && (
                  <a
                    href={getSpreadsheetUrl(spreadsheetId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="내 구글 시트 새 탭으로 열기"
                    className="p-1.5 rounded-full text-emerald-600 hover:bg-emerald-50 transition-colors"
                  >
                    <ExternalLink size={14} />
                  </a>
                )}
              </div>
            )}

            {!user && Object.keys(records).length > 0 && !isAuthLoading && (
              <button 
                onClick={handleLogin}
                className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-full text-[10px] sm:text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-all cursor-pointer"
              >
                <FileSpreadsheet size={12} />
                내 구글 시트 연결하기
              </button>
            )}

            {/* Search Bar Removed */}
            
            <input
              id="attendance-json-import-input"
              type="file"
              accept=".json"
              onChange={handleImportData}
              className="hidden"
            />

            <button
              onClick={() => setIsFieldTripModalOpen(true)}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 bg-teal-50 border border-teal-200 text-teal-700 rounded-full text-[10px] sm:text-sm font-black hover:bg-teal-100 transition-all shadow-sm cursor-pointer"
              title="학생별 체험학습 누적 일수 및 잔여 일수 확인"
            >
              <Compass size={14} className="text-teal-600 sm:w-4 sm:h-4" />
              <span>체험학습</span>
              {fieldTripSummary.warningCount > 0 && (
                <span className={cn(
                  "px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none",
                  fieldTripSummary.exceededCount > 0
                    ? "bg-rose-500 text-white"
                    : "bg-amber-500 text-white"
                )}>
                  {fieldTripSummary.warningCount}
                </span>
              )}
            </button>
            <button
              onClick={() => setIsMonthlyDocsModalOpen(true)}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 bg-violet-50 border border-violet-200 text-violet-700 rounded-full text-[10px] sm:text-sm font-black hover:bg-violet-100 transition-all shadow-sm cursor-pointer"
              title="월출결 서류(출결신고서·체험학습 사본/원본) 정리 및 미제출 체크"
            >
              <FileCheck2 size={14} className="text-violet-600 sm:w-4 sm:h-4" />
              <span>월출결 서류</span>
              {(() => {
                const curMonthPrefix = `${format(currentDate, 'yyyy-MM')}|`;
                const curMissing = missingDocKeys.filter((k) => k.startsWith(curMonthPrefix)).length;
                return curMissing > 0 ? (
                  <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black leading-none bg-rose-500 text-white">
                    {curMissing}
                  </span>
                ) : null;
              })()}
            </button>
            <button 
              onClick={handleSave}
              disabled={isSyncing}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-indigo-600 text-white rounded-full text-[10px] sm:text-sm font-black hover:bg-indigo-700 transition-all shadow-md shadow-indigo-100 cursor-pointer disabled:opacity-60"
              title="내 구글 드라이브의 개인 구글 시트에 저장"
            >
              <FileSpreadsheet size={14} className="sm:w-4 sm:h-4" />
              <span>구글 시트 저장</span>
            </button>
            {!isMobile && (
              <button 
                onClick={() => {
                  handleNeisMonthlySync(currentDate);
                }}
                className="flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-emerald-600 text-white rounded-full text-[10px] sm:text-sm font-black hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100 cursor-pointer"
                title="현재 선택된 월의 한 달 치 출결을 나이스로 일괄 자동입력"
              >
                <Zap size={14} className="text-amber-300 fill-amber-300 sm:w-4 sm:h-4" />
                <span>나이스 한달입력</span>
              </button>
            )}
            <button 
              onClick={handlePrint}
              className="flex-shrink-0 flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 bg-slate-800 text-white rounded-full text-[10px] sm:text-sm font-bold hover:bg-slate-900 transition-all shadow-md shadow-slate-200 cursor-pointer"
            >
              <Printer size={14} className="sm:w-4 sm:h-4" />
              <span className="hidden sm:inline">출력</span>
            </button>
            <button
              onClick={() => setIsManageMenuOpen(prev => !prev)}
              className={cn(
                "flex-shrink-0 flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-full text-[10px] sm:text-sm font-bold border transition-all shadow-sm cursor-pointer",
                isManageMenuOpen
                  ? "bg-slate-100 border-slate-300 text-slate-900"
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              )}
              title="불러오기, 백업, 확장프로그램, 캐시 비우기"
            >
              <Settings size={14} className="text-slate-500 sm:w-4 sm:h-4" />
              <span>관리</span>
              <ChevronDown size={12} className={cn("text-slate-400 transition-transform", isManageMenuOpen && "rotate-180")} />
            </button>

            {/* Auth UI */}
            <div className="flex items-center gap-2 border-l border-slate-200 pl-4 ml-2">
              {isAuthLoading ? (
                <Loader2 size={20} className="text-slate-300 animate-spin" />
              ) : user ? (
                <div className="flex items-center gap-2">
                  {user.picture ? (
                    <img src={user.picture} alt="" className="w-8 h-8 rounded-full border border-slate-200" />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-black text-xs flex items-center justify-center border border-indigo-200">
                      {(user.name || user.email || 'T').slice(0, 1)}
                    </div>
                  )}
                  <button onClick={handleLogout} className="p-2 hover:bg-slate-100 rounded-full transition-colors text-slate-400" title="로그아웃">
                    <LogOut size={18} />
                  </button>
                </div>
              ) : (
                <button 
                  onClick={handleLogin}
                  className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-full text-xs sm:text-sm font-semibold hover:bg-slate-50 transition-colors"
                >
                  <LogIn size={16} className="text-indigo-600" />
                  <span>로그인</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-grow max-w-[1400px] w-full mx-auto px-2 sm:px-6 py-2 print:hidden overflow-hidden flex flex-col">
        {/* Content - Attendance Table */}
        {/* Main Card Container */}
          <motion.div 
            layout
            className="bg-white rounded-xl border border-slate-200 shadow-sm relative overflow-hidden flex flex-col flex-grow text-slate-900"
          >
          {/* Header Area - Sticky together */}
          <motion.div 
            className={cn(
              "sticky top-0 z-[70] bg-white shadow-[0_1px_3px_0_rgba(0,0,0,0.05)] flex-shrink-0 transition-opacity duration-300 touch-pan-y",
              selectingStatus && "opacity-0 pointer-events-none"
            )}
            onPanEnd={(_, info) => {
              const threshold = 30;
              const velocity = 100;
              if (Math.abs(info.offset.x) > threshold || Math.abs(info.velocity.x) > velocity) {
                if (info.offset.x > threshold) handlePrevWeek();
                else if (info.offset.x < -threshold) handleNextWeek();
              }
            }}
          >
            {/* Calendar Controls */}
            <div className="p-2 sm:p-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                <div className="flex bg-slate-100 p-0.5 rounded-lg flex-shrink-0">
                  <button 
                    onClick={handlePrevWeek}
                    className="p-1 hover:bg-white hover:shadow-sm rounded-md transition-all text-slate-600"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button 
                    onClick={handleNextWeek}
                    className="p-1 hover:bg-white hover:shadow-sm rounded-md transition-all text-slate-600"
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>
                <button 
                  onClick={handleToday}
                  className="px-2 py-1 text-[10px] sm:text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                >
                  이번 주
                </button>
                <div className="h-4 w-px bg-slate-200 mx-0.5" />
                <div className="flex items-center gap-1.5 text-slate-700">
                  <CalendarIcon size={12} className="text-slate-400" />
                  <button 
                    onClick={() => setViewingDaySummary(startOfToday())}
                    className="font-bold text-xs sm:text-sm whitespace-nowrap hover:text-indigo-600 hover:underline transition-colors flex items-center gap-1"
                    title="오늘 출결 변동 요약 열기"
                  >
                    <span>{weekRangeLabel}</span>
                  </button>
                </div>
                <button
                  onClick={() => setViewingDaySummary(startOfToday())}
                  className="flex items-center gap-1 px-2 py-1 text-[10px] sm:text-xs font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-all border border-indigo-100/80 shadow-2xs group cursor-pointer"
                  title="오늘 출결 변동 현황 텍스트 요약 보기"
                >
                  <FileText size={12} className="text-indigo-500 group-hover:scale-110 transition-transform" />
                  <span>오늘 출결 요약</span>
                </button>
                <button
                  onClick={() => setIsMemoListModalOpen(true)}
                  className={cn(
                    "flex items-center gap-1 px-2.5 py-1 text-[10px] sm:text-xs font-black rounded-md transition-all border shadow-2xs cursor-pointer",
                    memoStudentList.length > 0
                      ? "text-rose-700 bg-rose-50 hover:bg-rose-100 border-rose-300"
                      : "text-slate-600 bg-slate-100 hover:bg-slate-200 border-slate-300/80"
                  )}
                  title="출결 서류 미제출 등 학생별 메모 모아보기"
                >
                  <StickyNote size={13} className={memoStudentList.length > 0 ? "text-rose-600" : "text-slate-500"} />
                  <span>메모</span>
                  {memoStudentList.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-black leading-tight">
                      {memoStudentList.length}
                    </span>
                  )}
                </button>

                {/* 돋보기 통합 검색창 (이름 · 사유 · 출결유형 · 날짜 · 메모) */}
                <div className="relative flex items-center">
                  <Search
                    size={13}
                    className={cn(
                      "absolute left-2.5 pointer-events-none transition-colors",
                      isSearchFocused || searchQuery ? "text-indigo-600" : "text-slate-400"
                    )}
                  />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onFocus={() => setIsSearchFocused(true)}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setIsSearchFocused(true);
                    }}
                    placeholder="이름 · 사유 · 유형 검색..."
                    title="학생 이름, 사유(면접/체험학습/독감 등), 출결유형, 날짜(10월 등), 메모를 통합 검색합니다 (단축키 Ctrl+K)"
                    className={cn(
                      "pl-7 pr-7 py-1 text-[11px] sm:text-xs font-medium rounded-full border transition-all focus:outline-none",
                      isSearchFocused || searchQuery
                        ? "w-44 sm:w-64 bg-white border-indigo-400 ring-2 ring-indigo-100 text-slate-800"
                        : "w-36 sm:w-48 bg-slate-50 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300"
                    )}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        searchInputRef.current?.focus();
                      }}
                      className="absolute right-2 p-0.5 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition-colors cursor-pointer"
                      title="검색어 지우기"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>

              </div>

              <div className="flex items-center gap-3 sm:gap-4 text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider px-1">
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-red-400" />
                  <span>미인정</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-blue-400" />
                  <span>인정</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 rounded-full bg-orange-400" />
                  <span>질병</span>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="overflow-auto no-scrollbar relative bg-white flex-grow">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentDate.toISOString()}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.2 }}
                className="w-full touch-pan-y"
                onPanEnd={(_, info) => {
                  const threshold = 30;
                  const velocity = 100;
                  if (Math.abs(info.offset.x) > threshold || Math.abs(info.velocity.x) > velocity) {
                    if (info.offset.x > threshold) handlePrevWeek();
                    else if (info.offset.x < -threshold) handleNextWeek();
                  }
                }}
              >
                <table className="w-full border-separate border-spacing-0">
              <thead className={cn(
                "sticky top-0 z-[60] transition-opacity duration-300",
                selectingStatus && "opacity-0 pointer-events-none"
              )}>
                <tr className="text-slate-500">
                  <th className="sticky left-0 py-2 sm:py-3 px-0.5 sm:px-4 text-center text-[9px] sm:text-[11px] font-bold uppercase tracking-wider w-[28px] min-w-[28px] max-w-[28px] sm:w-[48px] sm:min-w-[48px] sm:max-w-[48px] bg-slate-50 border-b border-slate-200 whitespace-nowrap shadow-[1px_0_0_0_rgba(0,0,0,0.05)] z-[65]">번호</th>
                  <th className="sticky left-[28px] sm:left-[48px] py-2 sm:py-3 px-1 sm:px-4 text-center text-[9px] sm:text-[11px] font-bold uppercase tracking-wider w-14 sm:w-20 bg-slate-50 border-b border-slate-200 whitespace-nowrap shadow-[1px_0_0_0_rgba(0,0,0,0.05)] z-[65]">이름</th>
                  {weekDays.map((day) => {
                    const holidayName = getHolidayName(day);
                    const isHoliday = Boolean(holidayName);
                    const dayItems = getNeisAttendancePayload(day);
                    const hasChanges = dayItems.length > 0;

                    return (
                      <th 
                        key={day.toString()} 
                        onClick={() => {
                          if (!isHoliday) setViewingDaySummary(day);
                        }}
                        className={cn(
                          "py-1.5 sm:py-2.5 px-0.5 sm:px-1.5 text-center w-12 sm:w-32 border-b border-slate-200 transition-colors select-none",
                          isHoliday
                            ? "bg-rose-50/80 cursor-default"
                            : "bg-slate-50 hover:bg-indigo-50/60 cursor-pointer"
                        )}
                      >
                        <div className="flex items-center justify-center gap-1 sm:gap-1.5 flex-wrap">
                          <button 
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isHoliday) setViewingDaySummary(day);
                            }}
                            className={cn(
                              "flex items-center justify-center group focus:outline-none",
                              isHoliday ? "cursor-default" : "cursor-pointer"
                            )}
                            title={isHoliday ? `${format(day, 'M월 d일 (E)', { locale: ko })} · 공휴일(${holidayName})` : `${format(day, 'M월 d일 (E)', { locale: ko })} 출결 변동 명단 열기`}
                          >
                            <span className={cn(
                              "text-[9px] sm:text-[11px] font-black px-1.5 sm:px-2 py-0.5 sm:py-1 flex items-center justify-center rounded-full transition-all whitespace-nowrap",
                              isHoliday
                                ? "bg-rose-100 text-rose-600 ring-1 ring-rose-200"
                                : isSameDay(day, startOfToday()) 
                                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-100 ring-2 ring-indigo-200 cursor-pointer group-hover:scale-105" 
                                  : "text-slate-700 hover:bg-slate-200/90 group-hover:bg-indigo-50 group-hover:text-indigo-600 cursor-pointer group-hover:scale-105"
                            )}>
                              {format(day, 'd')}
                              <span className={cn(
                                "text-[7px] sm:text-[9px] font-bold ml-0.5 sm:ml-1",
                                isHoliday
                                  ? "text-rose-500"
                                  : isSameDay(day, startOfToday()) ? "text-indigo-100" : "text-slate-400 group-hover:text-indigo-400"
                              )}>
                                ({format(day, 'E', { locale: ko })})
                              </span>
                            </span>
                          </button>

                          {!isHoliday && !isMobile && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleNeisSync(day);
                              }}
                              className={cn(
                                "flex items-center justify-center gap-0.5 px-1 sm:px-1.5 py-0.5 sm:py-1 rounded-md text-[8px] sm:text-[10px] font-bold transition-all shadow-xs cursor-pointer group/neis shrink-0 active:scale-95",
                                hasChanges
                                  ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200"
                                  : "bg-slate-200/80 hover:bg-slate-300 text-slate-600 hover:text-slate-800"
                              )}
                              title={`${format(day, 'M월 d일 (E)', { locale: ko })} 나이스 출결 자동입력 (${hasChanges ? `${dayItems.length}명 변동` : '전원 출석'})`}
                            >
                              <Zap size={10} className={cn("shrink-0", hasChanges ? "text-amber-300 fill-amber-300" : "text-slate-500")} />
                              <span className="hidden sm:inline">나이스</span>
                              {hasChanges && (
                                <span className="inline-flex items-center justify-center min-w-[12px] h-3 px-0.5 text-[7px] sm:text-[8px] font-black rounded-full bg-amber-400 text-slate-900 leading-none">
                                  {dayItems.length}
                                </span>
                              )}
                            </button>
                          )}
                        </div>
                      </th>
                    );
                  })}
                  <th className="sticky top-0 py-2 sm:py-3 px-2 sm:px-4 text-center text-[9px] sm:text-[11px] font-bold uppercase tracking-wider w-20 sm:w-[400px] bg-slate-50 border-b border-slate-200 whitespace-nowrap z-[60]">통계</th>
                </tr>
              </thead>

              <tbody className="bg-white">
                {students.map((student) => {
                  const studentStats = cumulativeStats[student.id];
                  const unexcusedAbsenceTotal = studentStats?.unexcusedAbsenceTotal || 0;
                  const unexcusedTardy = studentStats?.tardy.unexcused || 0;
                  const unexcusedEarly = studentStats?.early.unexcused || 0;
                  const unexcusedResult = studentStats?.result.unexcused || 0;
                  const unexcusedAbsence = studentStats?.absence.unexcused || 0;
                  const diseaseAbsence = studentStats?.absence.disease || 0;

                  return (
                    <tr key={student.id} className="hover:bg-slate-50/50 transition-colors group">
                      <td className="sticky left-0 py-1 px-0.5 sm:px-4 w-[28px] min-w-[28px] max-w-[28px] sm:w-[48px] sm:min-w-[48px] sm:max-w-[48px] text-[10px] sm:text-sm font-mono text-slate-400 border-b border-slate-100 whitespace-nowrap bg-white z-20 group-hover:bg-slate-50 shadow-[1px_0_0_0_rgba(0,0,0,0.05)] text-center">{student.id}</td>
                      <td className="sticky left-[28px] sm:left-[48px] py-1 px-1 sm:px-3 text-[10px] sm:text-sm font-bold text-slate-700 border-b border-slate-100 whitespace-nowrap bg-white z-20 group-hover:bg-slate-50 shadow-[1px_0_0_0_rgba(0,0,0,0.05)]">
                        <div className="flex items-center justify-center gap-0.5 sm:gap-1">
                          <button 
                            onClick={() => {
                              setSelectedStudentHistory(student.id);
                              setSelectedHistoryMonth(new Date());
                            }}
                            className="hover:text-indigo-600 hover:underline transition-all flex items-center gap-0.5 group/name whitespace-nowrap cursor-pointer"
                          >
                            <span>{student.name}</span>
                            <History size={8} className="hidden sm:inline-block opacity-0 group-hover/name:opacity-100 text-indigo-400 transition-opacity flex-shrink-0" />
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingStudentMemo({ studentId: student.id, text: studentMemos[student.id] || '' });
                            }}
                            title={studentMemos[student.id] ? `메모: ${studentMemos[student.id]}` : `${student.name} 출결 메모 입력`}
                            className={cn(
                              "p-0.5 sm:p-1 rounded-md transition-all flex-shrink-0 cursor-pointer border",
                              studentMemos[student.id]
                                ? "text-white bg-rose-500 hover:bg-rose-600 border-rose-600 shadow-sm"
                                : "text-slate-500 bg-slate-100 hover:bg-rose-50 hover:text-rose-600 border-slate-200 hover:border-rose-300"
                            )}
                          >
                            <StickyNote size={11} className="sm:w-3.5 sm:h-3.5" />
                          </button>
                        </div>
                      </td>
                      {weekDays.map((day) => {
                        const dateKey = `${student.id}-${format(day, 'yyyy-MM-dd')}`;
                        const record = records[dateKey];
                        const status = record?.status || 'attendance';
                        const info = getStatusInfo(status);
                        const holidayName = getHolidayName(day);
                        const isHoliday = Boolean(holidayName);
                        const isHolidayBlocked = isHoliday && status === 'attendance';
                        
                        return (
                          <td
                            key={day.toString()}
                            className={cn(
                              "p-0.5 sm:p-1 border-b border-slate-100",
                              isHoliday && "bg-rose-50/40"
                            )}
                          >
                            <button
                              onClick={() => toggleAttendance(student.id, day)}
                              disabled={isHolidayBlocked}
                              title={isHolidayBlocked ? `${holidayName} (공휴일 - 출결 입력 불가)` : undefined}
                              className={cn(
                                "w-full h-8 sm:h-10 rounded-md sm:rounded-lg flex flex-col items-center justify-center transition-all border",
                                isHolidayBlocked
                                  ? "bg-rose-50/60 border-transparent cursor-not-allowed"
                                  : status === 'attendance' 
                                    ? "bg-white border-transparent hover:border-slate-200 cursor-pointer" 
                                    : cn(info.bgColor, "border-transparent cursor-pointer", info.color)
                              )}
                            >
                              {isHolidayBlocked ? (
                                <span className="text-[8px] sm:text-[10px] font-bold text-rose-300 select-none">휴일</span>
                              ) : status !== 'attendance' ? (
                                <>
                                  <span className="text-[9px] sm:text-sm font-bold leading-none mb-0.5">
                                    {info.shortLabel}
                                    {record?.period && <span className="ml-0.5 text-[7px] sm:text-[10px] opacity-70">({record.period})</span>}
                                  </span>
                                  <div className={cn("w-0.5 h-0.5 sm:w-1 sm:h-1 rounded-full", info.color.replace('text', 'bg'))} />
                                </>
                              ) : (
                                <div className="w-0.5 h-0.5 sm:w-1.5 sm:h-1.5 rounded-full bg-slate-100 sm:bg-slate-200 group-hover:bg-indigo-200 transition-colors" />
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td className="py-1 px-2 sm:px-6 border-b border-slate-100">
                        <div className="flex flex-col gap-0.5 sm:gap-3 whitespace-nowrap">
                          {unexcusedAbsenceTotal > 0 && (
                            <div className="flex items-center gap-0.5 px-1 py-0.5 rounded-md bg-red-50 text-red-600 shrink-0 w-fit">
                              <span className="text-[8px] font-bold">미인정:</span>
                              <span className="text-[9px] font-black">{unexcusedAbsenceTotal}</span>
                            </div>
                          )}
                          
                          <div className="flex items-center gap-1.5 text-[8px] sm:text-xs text-slate-500 font-bold overflow-x-auto no-scrollbar">
                            {diseaseAbsence > 0 && <span className="whitespace-nowrap font-black text-indigo-500">질결:{diseaseAbsence}</span>}
                            {unexcusedAbsence > 0 && <span className="whitespace-nowrap font-black text-red-500">결:{unexcusedAbsence}</span>}
                            {(unexcusedTardy > 0 || unexcusedEarly > 0 || unexcusedResult > 0) && (
                              <span className="whitespace-nowrap">
                                {[
                                  unexcusedTardy > 0 && `지:${unexcusedTardy}`,
                                  unexcusedEarly > 0 && `조:${unexcusedEarly}`,
                                  unexcusedResult > 0 && `결과:${unexcusedResult}`
                                ].filter(Boolean).join(' ')}
                              </span>
                            )}
                            {unexcusedAbsenceTotal === 0 && unexcusedAbsence === 0 && unexcusedTardy === 0 && unexcusedEarly === 0 && unexcusedResult === 0 && (
                              <span className="text-slate-300">-</span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {/* Footer Stats - Seen only after scrolling */}
              <motion.div 
                className="p-4 sm:p-10 bg-slate-50/50 border-t border-slate-100 touch-pan-y"
                onPanEnd={(_, info) => {
                  const threshold = 30;
                  const velocity = 100;
                  if (Math.abs(info.offset.x) > threshold || Math.abs(info.velocity.x) > velocity) {
                    if (info.offset.x > threshold) handlePrevWeek();
                    else if (info.offset.x < -threshold) handleNextWeek();
                  }
                }}
              >
              <div className="max-w-[1200px] mx-auto">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-6">
                  <div 
                    onClick={openStudentManagementModal}
                    className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md cursor-pointer hover:border-indigo-300 group"
                  >
                    <div className="flex items-center justify-between mb-2 text-slate-400">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider group-hover:text-indigo-500">전체 학생</span>
                      <UserCheck size={16} className="text-indigo-500" />
                    </div>
                    <div className="text-xl sm:text-3xl font-black text-slate-800 tracking-tight">{students.length}명</div>
                  </div>
                  <div 
                    onClick={() => setViewingStatDetail('unexcused_tardy')}
                    className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm cursor-pointer hover:border-indigo-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2 text-slate-400">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider group-hover:text-indigo-500">미인정 지각</span>
                      <Clock size={16} className="text-red-500" />
                    </div>
                    <div className="text-xl sm:text-3xl font-black text-slate-800 tracking-tight">
                      {(Object.values(records) as any[]).filter(v => v?.status === 'unexcused_tardy').length}건
                    </div>
                  </div>
                  <div 
                    onClick={() => setViewingStatDetail('unexcused_early')}
                    className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm cursor-pointer hover:border-indigo-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2 text-slate-400">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider group-hover:text-indigo-500">미인정 조퇴</span>
                      <LogOut size={16} className="text-red-500" />
                    </div>
                    <div className="text-xl sm:text-3xl font-black text-slate-800 tracking-tight">
                      {(Object.values(records) as any[]).filter(v => v?.status === 'unexcused_early').length}건
                    </div>
                  </div>
                  <div 
                    onClick={() => setViewingStatDetail('unexcused_result')}
                    className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm cursor-pointer hover:border-indigo-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex items-center justify-between mb-2 text-slate-400">
                      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider group-hover:text-indigo-500">미인정 결과</span>
                      <AlertCircle size={16} className="text-red-500" />
                    </div>
                    <div className="text-xl sm:text-3xl font-black text-slate-800 tracking-tight">
                      {(Object.values(records) as any[]).filter(v => v?.status === 'unexcused_result').length}건
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </main>

      {/* Status Selection Modal */}
      {selectingStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-4 border-b border-slate-100 flex justify-between items-center">
              <div>
                <h3 className="font-bold text-slate-800 text-sm">출결 상태 선택</h3>
                <p className="text-[10px] text-slate-500">
                  {students.find(s => s.id === selectingStatus.studentId)?.name} | {format(selectingStatus.date, 'MM월 dd일')}
                </p>
              </div>
              <button 
                onClick={() => setSelectingStatus(null)}
                className="p-1.5 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 max-h-[70vh] overflow-y-auto custom-scrollbar">
              <div className="grid grid-cols-3 gap-2">
                {/* Grid Items */}
                {['absence', 'tardy', 'early', 'result'].map(type => (
                  <React.Fragment key={type}>
                    {['disease', 'unexcused', 'excused'].map(reason => {
                      const statusId = `${reason}_${type}`;
                      const cat = ATTENDANCE_CATEGORIES.find(c => c.id === statusId);
                      if (!cat) return <div key={statusId} />;
                      
                      return (
                        <button
                          key={cat.id}
                          onClick={() => handleStatusSelect(cat.id as AttendanceStatus)}
                          className={cn(
                            "flex flex-col items-center justify-center p-2 rounded-xl transition-all border-2 h-12",
                            "hover:scale-105 active:scale-95",
                            cat.bgColor,
                            "border-transparent hover:border-slate-200 shadow-sm"
                          )}
                        >
                          <span className={cn("font-black text-[11px] leading-tight text-center break-keep", cat.color)}>
                            {cat.label}
                          </span>
                        </button>
                      );
                    })}
                  </React.Fragment>
                ))}
              </div>

              {/* Other Options */}
              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between mb-1.5 px-1">
                  <p className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">기타 사유</p>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {ATTENDANCE_CATEGORIES.filter(c => c.id.startsWith('other')).map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => handleStatusSelect(cat.id as AttendanceStatus)}
                      className={cn(
                        "flex items-center justify-center p-1 rounded-lg transition-all border border-slate-100 bg-slate-50 hover:bg-slate-100 h-7",
                        "hover:scale-105 active:scale-95"
                      )}
                    >
                      <span className="font-bold text-slate-500 text-[8px] whitespace-nowrap">{cat.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border-t border-slate-100">
              <button
                onClick={() => setSelectingStatus(null)}
                className="w-full py-2.5 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold hover:bg-slate-50 transition-all shadow-sm text-sm"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Period Selection Modal */}
      {editingPeriod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-4 border-b border-slate-100">
              <div className="flex items-center gap-3 mb-1">
                <div className={cn("w-8 h-8 rounded-xl flex items-center justify-center text-white", getStatusInfo(editingPeriod.status).color.replace('text', 'bg'))}>
                  <Clock size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">{getStatusInfo(editingPeriod.status).label} 설정</h3>
                  <p className="text-[10px] text-slate-500">{students.find(s => s.id === editingPeriod.studentId)?.name} 학생</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 font-medium">
                {editingPeriod.status.includes('tardy') ? '몇 교시까지 지각인가요?' : 
                 editingPeriod.status.includes('early') ? '몇 교시부터 조퇴인가요?' : 
                 '해당되는 모든 교시를 선택하세요.'}
              </p>
            </div>
            <div className="p-4 grid grid-cols-4 gap-2">
              <button
                onClick={() => savePeriod('조회')}
                className={cn(
                  "h-10 rounded-xl border-2 transition-all text-sm font-bold",
                  editingPeriod.selectedPeriods?.includes('조회')
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm"
                    : "border-slate-100 hover:border-indigo-500 hover:bg-indigo-50 text-slate-700"
                )}
              >
                조회
              </button>
              {[1, 2, 3, 4, 5, 6, 7].map((p) => (
                <button
                  key={p}
                  onClick={() => savePeriod(p)}
                  className={cn(
                    "h-10 rounded-xl border-2 transition-all text-sm font-bold",
                    editingPeriod.selectedPeriods?.includes(p)
                      ? "border-indigo-600 bg-indigo-50 text-indigo-700 shadow-sm"
                      : "border-slate-100 hover:border-indigo-500 hover:bg-indigo-50 text-slate-700"
                  )}
                >
                  {p}교시
                </button>
              ))}
              
              {editingPeriod.status.includes('result') ? (
                <button
                  onClick={finishPeriodSelection}
                  className="col-span-4 mt-2 py-3 rounded-xl bg-indigo-600 text-white font-bold hover:bg-indigo-700 transition-all text-sm shadow-lg shadow-indigo-100"
                >
                  선택 완료
                </button>
              ) : (
                <button
                  onClick={() => setEditingPeriod(null)}
                  className="col-span-4 mt-1 py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200 transition-all text-sm"
                >
                  취소
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Excused Absence Reason Selection Modal (필수 클릭 선택) */}
      {editingExcusedReason && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
          onClick={() => setEditingExcusedReason(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in duration-200 border border-slate-100"
          >
            <div className="p-4 bg-gradient-to-r from-emerald-600 to-teal-600 text-white">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                    <UserCheck size={17} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm leading-tight">인정결석 사유 선택 (필수)</h3>
                    <p className="text-[11px] text-emerald-100 font-medium">
                      {students.find(s => s.id === editingExcusedReason.studentId)?.name} 학생 · {format(editingExcusedReason.date, 'M월 d일 (eee)', { locale: ko })}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setEditingExcusedReason(null)}
                  className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="p-4 space-y-3">
              <p className="text-xs font-bold text-slate-600">
                아래 사유 버튼을 클릭하면 즉시 저장됩니다.
              </p>

              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: '체험학습', icon: '🌿', highlight: true },
                  { label: '면접', icon: '🎓', highlight: false },
                  { label: '독감', icon: '🤒', highlight: false },
                  { label: '대회/훈련', icon: '🚴', highlight: false },
                  { label: '경조사', icon: '🕊️', highlight: false },
                  { label: '법정감염병', icon: '🏥', highlight: false },
                  { label: '학교행사', icon: '🏫', highlight: false },
                  { label: '기타 공결', icon: '📝', highlight: false },
                ].map(item => (
                  <button
                    key={item.label}
                    onClick={() => saveExcusedReason(item.label)}
                    className={cn(
                      "py-2.5 px-3 rounded-xl border-2 text-xs font-black transition-all flex items-center justify-center gap-1.5 cursor-pointer",
                      item.highlight
                        ? "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-500 hover:bg-teal-100 shadow-2xs"
                        : "border-slate-100 bg-slate-50/70 text-slate-700 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
                    )}
                  >
                    <span>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <div className="pt-2 border-t border-slate-100 space-y-2">
                <label className="block text-[11px] font-bold text-slate-500">
                  직접 입력 (목록에 없는 사유)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    placeholder="예: 수시 실기, 예방접종 등"
                    value={editingExcusedReason.customReason}
                    onChange={(e) => setEditingExcusedReason({ ...editingExcusedReason, customReason: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && editingExcusedReason.customReason.trim()) {
                        saveExcusedReason(editingExcusedReason.customReason);
                      }
                    }}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    onClick={() => saveExcusedReason(editingExcusedReason.customReason)}
                    disabled={!editingExcusedReason.customReason.trim()}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-xs transition-colors cursor-pointer whitespace-nowrap"
                  >
                    저장
                  </button>
                </div>
              </div>

              <button
                onClick={() => setEditingExcusedReason(null)}
                className="w-full py-2.5 rounded-xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200 transition-all text-xs cursor-pointer"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student History Popup */}
      {selectedStudentHistory !== null && (() => {
        const student = students.find(s => s.id === selectedStudentHistory);
        if (!student) return null;

        const stats = cumulativeStats[student.id];
        
        // Generate all days for the selected month
        const monthStart = startOfMonth(selectedHistoryMonth);
        const monthEnd = endOfMonth(selectedHistoryMonth);
        const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
        
        // Filter out weekends for school attendance
        const schoolDays = daysInMonth.filter(day => !isWeekend(day));
        
        // Filter for non-attendance records only
        const historyDays = schoolDays.filter(day => {
          const dateKey = `${student.id}-${format(day, 'yyyy-MM-dd')}`;
          const record = records[dateKey];
          return record && record.status !== 'attendance';
        });

        return (
          <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
              {/* Header */}
              <div className="bg-slate-900 p-4 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-500/20">
                    <User size={20} />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold flex items-center gap-2">
                      {student.name} <span className="text-slate-400 text-sm font-normal">({student.id}번)</span>
                    </h2>
                    <p className="text-slate-400 text-xs font-medium">월별 출결 상세 내역</p>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedStudentHistory(null)}
                  className="p-1.5 hover:bg-white/10 rounded-full transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Month Selector */}
              <div className="bg-slate-50 p-2 border-b border-slate-100 shrink-0 overflow-x-auto no-scrollbar">
                <div className="flex gap-1 min-w-max">
                  {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
                    const date = new Date(2026, m - 1, 1);
                    const isSelected = isSameMonth(date, selectedHistoryMonth);
                    return (
                      <button
                        key={m}
                        onClick={() => setSelectedHistoryMonth(date)}
                        className={cn(
                          "px-4 py-2 rounded-xl text-xs font-bold transition-all",
                          isSelected 
                            ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200" 
                            : "bg-white text-slate-500 hover:bg-indigo-50 hover:text-indigo-600 border border-slate-200"
                        )}
                      >
                        {m}월
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Summary Stats */}
              <div className="bg-white p-4 border-b border-slate-100 shrink-0">
                <div className="grid grid-cols-4 gap-2">
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">결석</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-black text-slate-800">{stats?.totals.absence || 0}</span>
                      <span className="text-xs text-slate-400">회</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">지각</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-black text-slate-800">{stats?.totals.tardy || 0}</span>
                      <span className="text-xs text-slate-400">회</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">조퇴</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-black text-slate-800">{stats?.totals.early || 0}</span>
                      <span className="text-xs text-slate-400">회</span>
                    </div>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <p className="text-[11px] font-bold text-slate-400 uppercase mb-1">결과</p>
                    <div className="flex items-baseline gap-1">
                      <span className="text-xl font-black text-slate-800">{stats?.totals.result || 0}</span>
                      <span className="text-xs text-slate-400">회</span>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* History Grid */}
              <div className="flex-1 overflow-y-auto p-4 bg-slate-50">
                {historyDays.length === 0 ? (
                  <div className="h-64 flex flex-col items-center justify-center text-slate-400">
                    <History size={48} className="mb-4 opacity-10" />
                    <p className="font-medium">해당 월에 기록된 변동 내역이 없습니다.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {historyDays.map((day) => {
                      const dateKey = `${student.id}-${format(day, 'yyyy-MM-dd')}`;
                      const record = records[dateKey];
                      const status = record?.status || 'attendance';
                      const info = getStatusInfo(status);
                      
                      return (
                        <div 
                          key={dateKey} 
                          className={cn(
                            "bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-3 transition-all hover:shadow-md",
                            status !== 'attendance' && "border-indigo-100 bg-indigo-50/10"
                          )}
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex flex-col">
                              <span className="text-lg font-black text-slate-800 leading-none">
                                {format(day, 'd일')}
                              </span>
                              <span className="text-xs font-bold text-slate-400 mt-0.5">
                                {format(day, 'EEEE', { locale: ko })}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className={cn(
                                "px-2.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-tight",
                                info.bgColor, info.color
                              )}>
                                {info.label}
                              </span>
                              <button 
                                onClick={() => {
                                  setRecords(prev => {
                                    const newRecords = { ...prev };
                                    delete newRecords[dateKey];
                                    return newRecords;
                                  });
                                  toast.success(`${format(day, 'M월 d일')} 기록이 삭제되었습니다.`);
                                }}
                                className="p-1.5 hover:bg-red-50 text-slate-300 hover:text-red-500 rounded-lg transition-all group/del"
                                title="기록 삭제"
                              >
                                <X size={16} className="group-hover/del:scale-110 transition-transform" />
                              </button>
                            </div>
                          </div>
                          
                          {record?.period && (
                            <div className="flex items-center gap-1.5">
                              <Clock size={14} className="text-slate-400" />
                              <span className="text-sm font-bold text-slate-500">
                                {record.period === '조회' ? '조회' : `${record.period}교시`}
                              </span>
                            </div>
                          )}
                          
                          {record?.note && (
                            <div className="mt-1 pt-2 border-t border-slate-100">
                              <p className="text-sm text-slate-500 italic leading-relaxed">"{record.note}"</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              
              <div className="p-4 bg-white border-t border-slate-100 shrink-0">
                <button
                  onClick={() => setSelectedStudentHistory(null)}
                  className="w-full py-3 rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition-all shadow-lg shadow-slate-200"
                >
                  닫기
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Month Picker for Print */}
      {showMonthPicker && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-indigo-600 p-6 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-xl font-bold">출력 월 선택</h2>
                <button onClick={() => setShowMonthPicker(false)} className="p-2 hover:bg-white/20 rounded-full transition-colors">
                  <LogOut size={20} />
                </button>
              </div>
              <p className="text-indigo-100 text-sm">출력할 월을 선택해 주세요.</p>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-3 gap-3">
                {[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2].map((month) => {
                  const year = month <= 2 ? 2027 : 2026;
                  const date = new Date(year, month - 1, 1);
                  const isSelected = isSameMonth(date, printDate);
                  
                  return (
                    <button
                      key={`${year}-${month}`}
                      onClick={() => confirmPrint(date)}
                      className={cn(
                        "py-4 rounded-2xl border-2 font-bold transition-all",
                        isSelected 
                          ? "bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-200" 
                          : "bg-white border-slate-100 text-slate-700 hover:border-indigo-200 hover:bg-indigo-50"
                      )}
                    >
                      {month}월
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setShowMonthPicker(false)}
                className="w-full mt-6 py-4 rounded-2xl bg-slate-100 text-slate-600 font-bold hover:bg-slate-200 transition-all"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Print Layout - Hidden by default, shown only during print or in preview mode */}
      <div className={cn(
        "bg-white text-[10px] leading-tight",
        showPrintPreview ? "fixed inset-0 z-[100] overflow-auto p-12" : "hidden print:block p-8"
      )}>
        {showPrintPreview && (
          <div className="fixed top-4 right-4 flex gap-2 print:hidden">
            <button 
              onClick={() => window.print()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-bold shadow-lg hover:bg-indigo-700 transition-all"
            >
              인쇄하기 (Ctrl+P)
            </button>
            <button 
              onClick={() => setShowPrintPreview(false)}
              className="px-4 py-2 bg-slate-800 text-white rounded-lg font-bold shadow-lg hover:bg-slate-900 transition-all"
            >
              미리보기 닫기
            </button>
          </div>
        )}
        <div className="text-right mb-2 text-[12px]">{format(new Date(), 'yyyy.MM.dd.')}</div>
        <h1 className="text-center text-3xl font-bold underline mb-8 tracking-[0.5em]">학급별출결현황</h1>
        
        <div className="flex justify-between items-end mb-2 text-[12px]">
          <div className="font-bold">{classInfo.grade}학년 {classInfo.classNumber}반</div>
          <div className="font-bold">
            기간 : {format(startOfMonth(printDate), 'yyyy.MM.dd.')} - {format(endOfMonth(printDate), 'yyyy.MM.dd.')}
          </div>
        </div>

        <table className="w-full border-collapse border-[1.5px] border-black text-center">
          <thead>
            <tr>
              <th rowSpan={2} className="border border-black w-8">번호</th>
              <th rowSpan={2} className="border border-black w-16">성명</th>
              <th rowSpan={2} className="border border-black w-10">수업<br/>일수</th>
              <th colSpan={4} className="border border-black py-1">결석</th>
              <th colSpan={4} className="border border-black py-1">지각</th>
              <th colSpan={4} className="border border-black py-1">조퇴</th>
              <th colSpan={4} className="border border-black py-1">결과</th>
              <th rowSpan={2} className="border border-black w-8">결석<br/>총계</th>
              <th rowSpan={2} className="border border-black w-8">지각<br/>총계</th>
              <th rowSpan={2} className="border border-black w-8">조퇴<br/>총계</th>
              <th rowSpan={2} className="border border-black w-8">결과<br/>총계</th>
              <th rowSpan={2} className="border border-black w-10 bg-red-50 text-red-600">미인정<br/>총계</th>
              <th rowSpan={2} className="border border-black w-12">비고</th>
            </tr>
            <tr className="text-[8px]">
              <th className="border border-black w-6 py-1">질병</th>
              <th className="border border-black w-6">미인정</th>
              <th className="border border-black w-6">기타</th>
              <th className="border border-black w-6">인정</th>
              <th className="border border-black w-6 py-1">질병</th>
              <th className="border border-black w-6">미인정</th>
              <th className="border border-black w-6">기타</th>
              <th className="border border-black w-6">인정</th>
              <th className="border border-black w-6 py-1">질병</th>
              <th className="border border-black w-6">미인정</th>
              <th className="border border-black w-6">기타</th>
              <th className="border border-black w-6">인정</th>
              <th className="border border-black w-6 py-1">질병</th>
              <th className="border border-black w-6">미인정</th>
              <th className="border border-black w-6">기타</th>
              <th className="border border-black w-6">인정</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student) => {
              const s = monthlyStats[student.id];
              return (
                <tr key={student.id} className="h-7">
                  <td className="border border-black">{student.id}</td>
                  <td className="border border-black font-bold">{student.name}</td>
                  <td className="border border-black">{s.classDays}</td>
                  
                  {/* 결석 */}
                  <td className={cn("border border-black", s.absence.disease > 0 && "bg-slate-100 font-bold")}>{s.absence.disease || 0}</td>
                  <td className={cn("border border-black", s.absence.unexcused > 0 && "bg-slate-100 font-bold")}>{s.absence.unexcused || 0}</td>
                  <td className={cn("border border-black", s.absence.other > 0 && "bg-slate-100 font-bold")}>{s.absence.other || 0}</td>
                  <td className={cn("border border-black", s.absence.excused > 0 && "bg-slate-100 font-bold")}>{s.absence.excused || 0}</td>

                  {/* 지각 */}
                  <td className={cn("border border-black", s.tardy.disease > 0 && "bg-slate-100 font-bold")}>{s.tardy.disease || 0}</td>
                  <td className={cn("border border-black", s.tardy.unexcused > 0 && "bg-slate-100 font-bold")}>{s.tardy.unexcused || 0}</td>
                  <td className={cn("border border-black", s.tardy.other > 0 && "bg-slate-100 font-bold")}>{s.tardy.other || 0}</td>
                  <td className={cn("border border-black", s.tardy.excused > 0 && "bg-slate-100 font-bold")}>{s.tardy.excused || 0}</td>

                  {/* 조퇴 */}
                  <td className={cn("border border-black", s.early.disease > 0 && "bg-slate-100 font-bold")}>{s.early.disease || 0}</td>
                  <td className={cn("border border-black", s.early.unexcused > 0 && "bg-slate-100 font-bold")}>{s.early.unexcused || 0}</td>
                  <td className={cn("border border-black", s.early.other > 0 && "bg-slate-100 font-bold")}>{s.early.other || 0}</td>
                  <td className={cn("border border-black", s.early.excused > 0 && "bg-slate-100 font-bold")}>{s.early.excused || 0}</td>

                  {/* 결과 */}
                  <td className={cn("border border-black", s.result.disease > 0 && "bg-slate-100 font-bold")}>{s.result.disease || 0}</td>
                  <td className={cn("border border-black", s.result.unexcused > 0 && "bg-slate-100 font-bold")}>{s.result.unexcused || 0}</td>
                  <td className={cn("border border-black", s.result.other > 0 && "bg-slate-100 font-bold")}>{s.result.other || 0}</td>
                  <td className={cn("border border-black", s.result.excused > 0 && "bg-slate-100 font-bold")}>{s.result.excused || 0}</td>

                  {/* 총계 */}
                  <td className="border border-black font-bold">{s.totals.absence || 0}</td>
                  <td className="border border-black font-bold">{s.totals.tardy || 0}</td>
                  <td className="border border-black font-bold">{s.totals.early || 0}</td>
                  <td className="border border-black font-bold">{s.totals.result || 0}</td>
                  <td className="border border-black font-bold bg-red-50 text-red-600">{s.unexcusedAbsenceTotal || 0}</td>
                  <td className="border border-black"></td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-20 flex flex-col items-center">
          <div className="text-[14px] font-bold mb-10">1 / 1</div>
          <div className="w-full flex justify-between items-end text-[12px]">
            <div className="text-slate-400">학급 출결 현황 / {format(new Date(), 'yyyy.MM.dd HH:mm')}</div>
            <div className="text-[16px] font-bold">학급 출결 관리부</div>
          </div>
        </div>
      </div>
      {/* Stat Detail Modal */}
      {viewingStatDetail && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
            <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center text-red-500">
                  {viewingStatDetail === 'unexcused_tardy' && <Clock size={20} />}
                  {viewingStatDetail === 'unexcused_early' && <LogOut size={20} />}
                  {viewingStatDetail === 'unexcused_result' && <AlertCircle size={20} />}
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-lg">
                    {viewingStatDetail === 'unexcused_tardy' && '미인정 지각 상세 내역'}
                    {viewingStatDetail === 'unexcused_early' && '미인정 조퇴 상세 내역'}
                    {viewingStatDetail === 'unexcused_result' && '미인정 결과 상세 내역'}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">전체 기간 누적 기록</p>
                </div>
              </div>
              <button 
                onClick={() => setViewingStatDetail(null)}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
              <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-wider px-3">
                <div className="flex-[1.2]">학생 이름</div>
                <div className="flex-[1.5]">날짜</div>
                <div className="flex-1 text-right">교시 / 상세</div>
              </div>
              <div className="space-y-3">
                {(Object.entries(records) as [string, any][])
                  .filter(([_, record]) => record.status === viewingStatDetail)
                  .sort((a, b) => {
                    const firstHyphenA = a[0].indexOf('-');
                    const firstHyphenB = b[0].indexOf('-');
                    const idA = a[0].substring(0, firstHyphenA);
                    const idB = b[0].substring(0, firstHyphenB);
                    const dateA = a[0].substring(firstHyphenA + 1);
                    const dateB = b[0].substring(firstHyphenB + 1);
                    
                    if (dateA !== dateB) return dateB.localeCompare(dateA);
                    return Number(idA) - Number(idB);
                  })
                  .map(([key, record]) => {
                    const firstHyphen = key.indexOf('-');
                    const studentId = key.substring(0, firstHyphen);
                    const dateStr = key.substring(firstHyphen + 1);
                    const student = students.find(s => s.id === Number(studentId));
                    
                    // Safely parse date string (yyyy-MM-dd)
                    let dateObj: Date;
                    try {
                      const [y, m, d] = dateStr.split('-').map(Number);
                      dateObj = new Date(y, m - 1, d);
                      if (isNaN(dateObj.getTime())) dateObj = new Date();
                    } catch (e) {
                      dateObj = new Date();
                    }

                    return (
                      <div key={key} className="flex items-center justify-between py-3 hover:bg-slate-50 rounded-lg transition-colors px-3 -mx-3 border-b border-slate-50 last:border-0">
                        <div className="flex-[1.2] min-w-0 pr-2">
                          <div className="font-bold text-slate-700 truncate whitespace-nowrap" title={`${student?.name} (${studentId}번)`}>
                            {student?.name} <span className="text-slate-400 font-medium text-[10px] ml-1">({studentId}번)</span>
                          </div>
                        </div>
                        <div className="flex-[1.5] text-sm text-slate-500 whitespace-nowrap">
                          {format(dateObj, 'yyyy. MM. dd (E)', { locale: ko })}
                        </div>
                        <div className="flex-1 text-right">
                          <span className="px-2 py-1 bg-red-50 text-red-600 rounded-md font-bold text-[11px] whitespace-nowrap">
                            {record.period ? `${record.period}교시` : '기록없음'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                {(Object.entries(records) as [string, any][]).filter(([_, record]) => record.status === viewingStatDetail).length === 0 && (
                  <div className="py-10 text-center text-slate-400">
                    <p>내역이 없습니다.</p>
                  </div>
                )}
              </div>
            </div>
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button 
                onClick={() => setViewingStatDetail(null)}
                className="px-6 py-2 bg-slate-800 text-white rounded-xl font-bold text-sm hover:bg-slate-900 transition-colors"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Daily Attendance Summary Modal */}
      {viewingDaySummary && (() => {
        const targetDate = viewingDaySummary;
        const dateStr = format(targetDate, 'yyyy-MM-dd');
        
        // Find non-attendance items for this day
        const dayStudentList = students.map(student => {
          const key = `${student.id}-${dateStr}`;
          const record = records[key];
          const status = record?.status || 'attendance';
          return {
            student,
            record,
            status,
            info: getStatusInfo(status)
          };
        });

        const nonAttendanceItems = dayStudentList.filter(item => item.status !== 'attendance');
        const presentCount = students.length - nonAttendanceItems.length;

        const absences = nonAttendanceItems.filter(item => item.status.includes('absence'));
        const tardies = nonAttendanceItems.filter(item => item.status.includes('tardy'));
        const earlies = nonAttendanceItems.filter(item => item.status.includes('early'));
        const results = nonAttendanceItems.filter(item => item.status.includes('result'));

        // Generated text summary for copying
        const lines: string[] = [];

        if (nonAttendanceItems.length === 0) {
          lines.push(`■ 전원 정상 출석 (결석/지각/조퇴/결과 없음)`);
        } else {
          if (absences.length > 0) {
            lines.push(`■ 결석 (${absences.length}명)`);
            absences.forEach(a => {
              const details = [
                a.info.label,
                a.record?.period ? (a.record.period === '조회' ? '조회' : `${a.record.period}교시`) : null,
                a.record?.note ? `사유: ${a.record.note}` : null
              ].filter(Boolean).join(' / ');
              lines.push(`  • ${a.student.id}번 ${a.student.name}: ${details}`);
            });
          }
          if (tardies.length > 0) {
            lines.push(`■ 지각 (${tardies.length}명)`);
            tardies.forEach(t => {
              const details = [
                t.info.label,
                t.record?.period ? (t.record.period === '조회' ? '조회' : `${t.record.period}교시`) : null,
                t.record?.note ? `사유: ${t.record.note}` : null
              ].filter(Boolean).join(' / ');
              lines.push(`  • ${t.student.id}번 ${t.student.name}: ${details}`);
            });
          }
          if (earlies.length > 0) {
            lines.push(`■ 조퇴 (${earlies.length}명)`);
            earlies.forEach(e => {
              const details = [
                e.info.label,
                e.record?.period ? (e.record.period === '조회' ? '조회' : `${e.record.period}교시`) : null,
                e.record?.note ? `사유: ${e.record.note}` : null
              ].filter(Boolean).join(' / ');
              lines.push(`  • ${e.student.id}번 ${e.student.name}: ${details}`);
            });
          }
          if (results.length > 0) {
            lines.push(`■ 결과 (${results.length}명)`);
            results.forEach(r => {
              const details = [
                r.info.label,
                r.record?.period ? (r.record.period === '조회' ? '조회' : `${r.record.period}교시`) : null,
                r.record?.note ? `사유: ${r.record.note}` : null
              ].filter(Boolean).join(' / ');
              lines.push(`  • ${r.student.id}번 ${r.student.name}: ${details}`);
            });
          }
        }

        const summaryText = lines.join('\n');

        const handleCopyText = async () => {
          try {
            await navigator.clipboard.writeText(summaryText);
            setCopiedSummary(true);
            toast.success(`${format(targetDate, 'M월 d일')} 출결 요약 텍스트가 복사되었습니다.`);
            setTimeout(() => setCopiedSummary(false), 2500);
          } catch (err) {
            toast.error('복사 중 오류가 발생했습니다.');
          }
        };

        // Quick days in the week of targetDate
        const weekStart = startOfWeek(targetDate, { weekStartsOn: 1 });
        const quickDays = [0, 1, 2, 3, 4].map(idx => addDays(weekStart, idx));

        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] border border-slate-100"
            >
              {/* Header */}
              <div className="p-5 sm:p-6 bg-gradient-to-r from-indigo-600 to-indigo-700 text-white flex justify-between items-start">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-xs font-black backdrop-blur-xs">
                      {classInfo.grade}학년 {classInfo.classNumber}반
                    </span>
                    <span className="text-indigo-200 text-xs font-semibold">
                      {isSameDay(targetDate, startOfToday()) ? '오늘 출결 현황' : '일일 출결 현황'}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                    <FileText size={22} className="text-indigo-200" />
                    {format(targetDate, 'yyyy년 M월 d일 (EEEE)', { locale: ko })}
                  </h2>
                  <p className="text-xs sm:text-sm text-indigo-100 font-medium pt-1">
                    총원 {students.length}명 중 출석 <span className="font-bold text-white">{presentCount}명</span> · 
                    출결 변동 <span className={cn("font-bold", nonAttendanceItems.length > 0 ? "text-amber-300" : "text-emerald-300")}>{nonAttendanceItems.length}명</span>
                  </p>
                </div>
                <button 
                  onClick={() => setViewingDaySummary(null)}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors text-white/80 hover:text-white"
                >
                  <X size={22} />
                </button>
              </div>

              {/* Week Day Switcher Tabs */}
              <div className="px-4 py-2.5 bg-slate-100/80 border-b border-slate-200/80 flex items-center justify-between gap-1 overflow-x-auto no-scrollbar">
                <span className="text-[11px] font-bold text-slate-500 whitespace-nowrap pl-1 pr-2 hidden sm:inline">날짜 변경:</span>
                <div className="flex items-center gap-1.5 w-full sm:w-auto">
                  {quickDays.map((qDay) => {
                    const isSelected = isSameDay(qDay, targetDate);
                    const isToday = isSameDay(qDay, startOfToday());
                    const qDateKey = format(qDay, 'yyyy-MM-dd');
                    const count = students.filter(s => {
                      const rec = records[`${s.id}-${qDateKey}`];
                      return rec && rec.status !== 'attendance';
                    }).length;

                    return (
                      <button
                        key={qDay.toISOString()}
                        onClick={() => setViewingDaySummary(qDay)}
                        className={cn(
                          "flex-1 sm:flex-initial px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap",
                          isSelected 
                            ? "bg-indigo-600 text-white shadow-sm shadow-indigo-200" 
                            : "bg-white text-slate-600 hover:bg-slate-200/60 border border-slate-200/60"
                        )}
                      >
                        <span>{format(qDay, 'd일(E)', { locale: ko })}</span>
                        {isToday && (
                          <span className={cn(
                            "w-1.5 h-1.5 rounded-full",
                            isSelected ? "bg-amber-300" : "bg-indigo-500"
                          )} />
                        )}
                        {count > 0 && (
                          <span className={cn(
                            "px-1.5 py-0.2 rounded-full text-[10px] font-black",
                            isSelected ? "bg-white/30 text-white" : "bg-amber-100 text-amber-700"
                          )}>
                            {count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Copy size={15} className="text-indigo-600" />
                    <span className="text-xs font-black text-slate-700">일일 출결 요약 텍스트</span>
                    <span className={cn(
                      "px-2 py-0.5 rounded-full text-[10px] font-black",
                      nonAttendanceItems.length === 0 ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-700"
                    )}>
                      {nonAttendanceItems.length === 0 ? "전원 출석" : `변동 ${nonAttendanceItems.length}명`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!isMobile && (
                      <button
                        onClick={() => handleNeisSync(targetDate)}
                        className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition-all shadow-sm bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                        title="이 날짜의 출결 변동 내역을 나이스 확장 프로그램으로 자동 입력"
                      >
                        <Zap size={14} className="text-amber-300 fill-amber-300" />
                        <span>나이스로 자동입력</span>
                      </button>
                    )}
                    <button
                      onClick={handleCopyText}
                      className={cn(
                        "flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black transition-all shadow-sm cursor-pointer",
                        copiedSummary 
                          ? "bg-emerald-600 text-white" 
                          : "bg-indigo-600 hover:bg-indigo-700 text-white"
                      )}
                    >
                      {copiedSummary ? <Check size={15} /> : <Copy size={15} />}
                      <span>{copiedSummary ? '복사 완료!' : '텍스트 복사'}</span>
                    </button>
                  </div>
                </div>

                <div className="relative">
                  <textarea 
                    readOnly
                    value={summaryText}
                    className="w-full h-64 sm:h-72 p-4 bg-slate-900 text-slate-100 font-mono text-xs sm:text-sm leading-relaxed rounded-2xl focus:outline-none select-all custom-scrollbar border border-slate-800 shadow-inner"
                  />
                </div>
                <p className="text-[11px] text-slate-400 pl-1">
                  💡 '텍스트 복사' 버튼을 누르거나 텍스트 상자를 클릭한 뒤 복사하여 쿨메신저/카카오톡에 바로 붙여넣기(Ctrl+V)할 수 있습니다.
                </p>
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
                <div className="text-xs font-bold text-slate-500 hidden sm:block">
                  상단 요일 탭을 누르면 다른 날짜의 요약 텍스트로 즉시 변경됩니다.
                </div>
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                  {!isMobile && (
                    <button
                      onClick={() => handleNeisSync(targetDate)}
                      className="flex-1 sm:flex-initial px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-emerald-100 cursor-pointer"
                      title="나이스 크롬 확장 프로그램으로 바로 전송"
                    >
                      <Zap size={14} className="text-amber-300 fill-amber-300" />
                      <span>나이스로 자동입력</span>
                    </button>
                  )}
                  <button
                    onClick={handleCopyText}
                    className="flex-1 sm:flex-initial px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs transition-colors flex items-center justify-center gap-1.5 shadow-md shadow-indigo-100 cursor-pointer"
                  >
                    <Copy size={14} />
                    <span>{copiedSummary ? '복사 완료!' : '클립보드 복사'}</span>
                  </button>
                  <button
                    onClick={() => setViewingDaySummary(null)}
                    className="flex-1 sm:flex-initial px-6 py-2.5 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-bold text-xs transition-colors cursor-pointer"
                  >
                    닫기
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        );
      })()}
      {/* NEIS Sync Modal */}
      {isNeisModalOpen && !isMobile && (() => {
        const neisDateStr = format(neisDate, 'yyyy-MM-dd');
        const items = getNeisAttendancePayload(neisDate);
        const selectedFile = ALL_EXTENSION_FILES[selectedExtensionFileIndex] || ALL_EXTENSION_FILES[0];
        return (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-100"
            >
              {/* Header */}
              <div className="p-5 sm:p-6 bg-gradient-to-r from-emerald-600 via-teal-700 to-indigo-800 text-white flex justify-between items-start">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-white/20 text-white text-xs font-black">
                      {classInfo.grade}학년 {classInfo.classNumber}반
                    </span>
                    {/* Live Extension Status Badge */}
                    <div 
                      onClick={checkExtensionHealth}
                      className={cn(
                        "flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold transition-all cursor-pointer shadow-xs",
                        extensionStatus === 'connected' 
                          ? "bg-emerald-400/30 text-emerald-100 border border-emerald-300/40 hover:bg-emerald-400/40"
                          : extensionStatus === 'checking'
                          ? "bg-amber-400/30 text-amber-100 border border-amber-300/40"
                          : "bg-red-400/30 text-red-100 border border-red-300/40 hover:bg-red-400/40"
                      )}
                      title="클릭하여 확장 프로그램 연결 상태 재점검"
                    >
                      <span className={cn(
                        "w-2 h-2 rounded-full",
                        extensionStatus === 'connected' ? "bg-emerald-300 animate-pulse" :
                        extensionStatus === 'checking' ? "bg-amber-300 animate-ping" : "bg-red-300"
                      )} />
                      <span>
                        {extensionStatus === 'connected' ? `확장프로그램 연결됨 (v${extensionVersion})` :
                         extensionStatus === 'checking' ? '연결 확인 중...' : '확장프로그램 미연결'}
                      </span>
                      <RotateCcw size={10} className="ml-0.5 opacity-70" />
                    </div>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2">
                    <Zap size={22} className="text-amber-300 fill-amber-300" />
                    나이스(NEIS) 출결 연동 센터
                  </h2>
                  <p className="text-xs text-emerald-100 font-medium">
                    크롬 확장 프로그램과 이 웹앱이 하나로 통합되어 편리하게 자동 입력할 수 있습니다.
                  </p>
                </div>
                <button 
                  onClick={() => setIsNeisModalOpen(false)}
                  className="p-2 hover:bg-white/20 rounded-full transition-colors text-white/80 hover:text-white cursor-pointer"
                >
                  <X size={22} />
                </button>
              </div>

              {/* Tabs */}
              <div className="flex border-b border-slate-200 bg-slate-50 px-4 sm:px-6 pt-2">
                <button
                  onClick={() => setNeisModalTab('sync')}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer",
                    neisModalTab === 'sync'
                      ? "border-emerald-600 text-emerald-700 bg-white rounded-t-xl shadow-xs"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  )}
                >
                  <Zap size={15} className={neisModalTab === 'sync' ? "text-emerald-600" : "text-slate-400"} />
                  <span>나이스 출결 자동입력 ({items.length}건)</span>
                </button>
                <button
                  onClick={() => setNeisModalTab('extension')}
                  className={cn(
                    "flex items-center gap-2 px-4 py-3 font-bold text-xs sm:text-sm border-b-2 transition-all cursor-pointer relative",
                    neisModalTab === 'extension'
                      ? "border-indigo-600 text-indigo-700 bg-white rounded-t-xl shadow-xs"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  )}
                >
                  <Package size={15} className={neisModalTab === 'extension' ? "text-indigo-600" : "text-slate-400"} />
                  <span>확장프로그램 관리 & 다운로드</span>
                  {extensionStatus !== 'connected' && (
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping absolute top-2 right-2" />
                  )}
                </button>
              </div>

              {/* Body */}
              <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 custom-scrollbar">
                {neisModalTab === 'sync' ? (
                  <>
                    {/* Date Selection & Presets */}
                <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Calendar size={14} className="text-emerald-600" />
                      전송 대상 일자 선택
                    </label>
                    <span className="text-[11px] font-bold text-slate-400">
                      {format(neisDate, 'yyyy년 M월 d일 (E)', { locale: undefined })}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input 
                      type="date"
                      value={neisDateStr}
                      onChange={(e) => {
                        if (e.target.value) {
                          setNeisDate(parseISO(e.target.value));
                        }
                      }}
                      className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500 flex-1 min-w-[130px]"
                    />
                    <button 
                      onClick={() => setNeisDate(startOfToday())}
                      className={cn(
                        "px-2.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer",
                        isSameDay(neisDate, startOfToday())
                          ? "bg-emerald-600 text-white shadow-xs"
                          : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200"
                      )}
                    >
                      오늘 ({format(startOfToday(), 'M/d')})
                    </button>
                    <button 
                      onClick={() => setNeisDate(currentDate)}
                      className={cn(
                        "px-2.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap cursor-pointer",
                        isSameDay(neisDate, currentDate) && !isSameDay(neisDate, startOfToday())
                          ? "bg-indigo-600 text-white shadow-xs"
                          : "bg-white hover:bg-slate-100 text-slate-700 border border-slate-200"
                      )}
                    >
                      현재 캘린더 ({format(currentDate, 'M/d')})
                    </button>
                  </div>
                </div>

                {/* Items Preview */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <span>변동 학생 내역</span>
                      <span className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-black",
                        items.length > 0 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                      )}>
                        {items.length > 0 ? `총 ${items.length}명` : '전원 출석'}
                      </span>
                    </span>
                    {items.length > 0 && (
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(getNeisCopyText(items));
                          setCopiedNeisText(true);
                          toast.success('나이스 수동입력용 텍스트가 복사되었습니다.');
                          setTimeout(() => setCopiedNeisText(false), 2000);
                        }}
                        className="text-[11px] font-bold text-slate-600 hover:text-indigo-600 flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        {copiedNeisText ? (
                          <>
                            <Check size={12} className="text-emerald-600" />
                            <span className="text-emerald-600">복사 완료</span>
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            <span>나이스 텍스트 복사</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  {items.length === 0 ? (
                    <div className="p-6 bg-slate-50 rounded-2xl border border-slate-200/60 text-center text-slate-500 text-xs">
                      <p className="font-bold text-slate-700 mb-1">선택한 날짜({neisDateStr})에 변동 학생이 없습니다.</p>
                      <p className="text-slate-400 text-[11px]">모든 학생이 정상 출석으로 기록되어 있습니다.</p>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto custom-scrollbar p-1">
                      {items.map((item, idx) => {
                        return (
                          <div 
                            key={idx} 
                            className="p-2.5 rounded-xl border flex items-center justify-between text-xs transition-colors bg-slate-50 border-slate-200/80"
                          >
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-lg bg-indigo-100 text-indigo-700 font-black flex items-center justify-center text-[11px]">
                                {item.studentNo}
                              </span>
                              <span className="font-bold text-slate-800 flex items-center gap-1">
                                {item.studentName}
                              </span>
                              <span className={cn(
                                "px-2 py-0.5 rounded-md text-[11px] font-black",
                                item.subType === '미인정' ? "bg-red-100 text-red-700" :
                                item.subType === '질병' ? "bg-orange-100 text-orange-800" :
                                item.subType === '인정' ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-800"
                              )}>
                                {item.subType} {item.type}
                              </span>
                            </div>
                            <div className="text-right text-[11px] text-slate-500">
                              {item.type !== '결석' && item.periods && item.periods.length > 0 && (
                                <span className="font-bold text-indigo-600 mr-1.5">{item.periods.join(',')}교시</span>
                              )}
                              {item.type === '결석' && (
                                <span className="text-slate-400 mr-1.5">(종일)</span>
                              )}
                              {item.reason && <span className="text-slate-400 truncate max-w-[120px]">({item.reason})</span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Important Checklist & Troubleshooting Accordion */}
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 overflow-hidden text-xs">
                  <button 
                    onClick={() => setShowNeisTroubleshoot(prev => !prev)}
                    className="w-full p-3.5 flex items-center justify-between text-left font-bold text-amber-900 hover:bg-amber-100/60 transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <AlertCircle size={16} className="text-amber-600 flex-shrink-0" />
                      <span>⚠️ 나이스에 입력이 안 될 때 필수 점검 4가지</span>
                    </span>
                    <span className="text-[11px] text-amber-700 font-semibold underline">
                      {showNeisTroubleshoot ? '접기 ▲' : '자세히 보기 ▼'}
                    </span>
                  </button>
                  
                  {showNeisTroubleshoot && (
                    <div className="p-3.5 pt-0 space-y-2 text-[11px] text-amber-900 border-t border-amber-200/60">
                      <div className="p-2 bg-white/80 rounded-xl border border-amber-200/80 space-y-1">
                        <p className="font-black text-amber-800">1. 나이스 화면 [조회] 클릭 여부 (가장 빈번한 원인!)</p>
                        <p className="text-slate-600 leading-relaxed">
                          나이스 탭의 <strong>[학적] &gt; [출결관리] &gt; [일일출결관리]</strong> 화면에서 반드시 대상 날짜(<strong>{neisDateStr}</strong>)와 <strong>{classInfo.grade}학년 {classInfo.classNumber}반</strong>을 선택하고 <strong>[조회] 버튼을 눌러 학생 명단 표가 화면에 나타난 상태</strong>여야 확장 프로그램이 학생 셀을 찾아 입력할 수 있습니다.
                        </p>
                      </div>

                      <div className="p-2 bg-white/80 rounded-xl border border-amber-200/80 space-y-1">
                        <p className="font-black text-amber-800">2. 나이스 탭 로그인 및 활성화</p>
                        <p className="text-slate-600 leading-relaxed">
                          같은 크롬 브라우저의 다른 탭에 나이스가 열려 있어야 브릿지 확장 프로그램이 메시지를 나이스 화면으로 전달합니다.
                        </p>
                      </div>

                      <div className="p-2 bg-white/80 rounded-xl border border-amber-200/80 space-y-1">
                        <p className="font-black text-amber-800">3. 나이스 화면 우측 상단 [저장] 버튼 누르기</p>
                        <p className="text-slate-600 leading-relaxed">
                          확장 프로그램이 표의 드롭다운(미인정, 결석 등)을 채운 뒤에는, <strong>나이스 화면의 [저장] 버튼을 클릭</strong>해야 최종 나이스 서버에 저장 완료됩니다.
                        </p>
                      </div>

                      <div className="p-2 bg-white/80 rounded-xl border border-amber-200/80 space-y-1">
                        <p className="font-black text-amber-800">4. 특정 학생(미인정 결석 등) 누락 시</p>
                        <p className="text-slate-600 leading-relaxed">
                          결석은 종일 결석이므로 교시 입력이 없어야 나이스 규격과 맞습니다. (이번 업데이트에서 결석 교시를 전일 규격으로 최적화했습니다). 만약 확장 프로그램의 나이스 탭 동작이 차단된 경우, 위의 <strong>[나이스 텍스트 복사]</strong> 버튼을 이용해 간편하게 수동 확인하실 수 있습니다.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Debug JSON Viewer */}
                <div>
                  <button 
                    onClick={() => setShowNeisJson(prev => !prev)}
                    className="text-[11px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Code size={12} />
                    <span>확장 프로그램 전송 페이로드(JSON) {showNeisJson ? '숨기기' : '확인하기'}</span>
                  </button>
                  {showNeisJson && (
                    <div className="mt-2 p-3 bg-slate-900 text-emerald-400 rounded-xl text-[10px] font-mono overflow-x-auto max-h-40 custom-scrollbar border border-slate-800">
                      <pre>{JSON.stringify({
                        source: 'MY_ATTENDANCE_APP',
                        type: 'SYNC_TO_NEIS',
                        date: neisDateStr,
                        grade: classInfo.grade,
                        classNum: classInfo.classNumber,
                        records: items
                      }, null, 2)}</pre>
                    </div>
                  )}
                </div>
              </>
            ) : (
                  /* Extension Management & Download Tab */
                  <div className="space-y-4">
                    {/* Integrated Banner */}
                    <div className="p-4 bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 border border-emerald-200/80 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white font-black text-[10px]">
                            완전 통합 패키지 (나이스 4세대 정밀 지원)
                          </span>
                          <span className="text-xs font-bold text-slate-800">나이스 출결 자동입력 확장 프로그램</span>
                        </div>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          4세대 나이스(eXbuilder6) 일일출결 화면 정밀 식별, 상단 이동 가이드 배너, 결석/지각/조퇴 전교시 확산, 조회 지각 단독 처리 및 사유란(체험학습 등) 자동 기재를 완벽 지원합니다.
                        </p>
                      </div>
                      <button
                        onClick={handleDownloadExtensionZip}
                        disabled={isDownloadingExtensionZip}
                        className="w-full sm:w-auto px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-xs transition-all shadow-md shadow-emerald-200 flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {isDownloadingExtensionZip ? <Loader2 size={15} className="animate-spin" /> : <FolderArchive size={15} />}
                        <span>📦 확장 프로그램 ZIP 다운로드</span>
                      </button>
                    </div>

                    {/* Important Notice Callout */}
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-2">
                      <span className="text-base leading-none">💡</span>
                      <div className="leading-relaxed">
                        <strong>[안내] 크롬 확장 프로그램 설치 방법 (1회만 설정):</strong><br />
                        위의 <strong>[확장 프로그램 ZIP 다운로드]</strong> 버튼을 눌러 압축을 푼 뒤, 크롬 <strong>[chrome://extensions]</strong>에서 압축 해제한 폴더를 한 번만 등록해 두시면 전국 17개 시도교육청 나이스에서 바로 사용하실 수 있습니다!
                      </div>
                    </div>

                    {/* Step-by-Step Installation Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1 shadow-2xs">
                        <div className="flex items-center gap-1.5 font-black text-emerald-700">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-[11px]">1</span>
                          <span>ZIP 다운로드 및 압축 풀기</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          우측 상단 <strong>[ZIP 다운로드]</strong> 후 원하는 위치(예: 문서 또는 다운로드 폴더)에 압축을 풉니다.
                        </p>
                      </div>

                      <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1 shadow-2xs">
                        <div className="flex items-center gap-1.5 font-black text-emerald-700">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-[11px]">2</span>
                          <span>크롬 확장프로그램 열기</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          크롬 주소창에 <strong>chrome://extensions</strong> 입력 후 우측 상단 <strong>[개발자 모드]</strong>를 켭니다.
                        </p>
                      </div>

                      <div className="p-3 bg-white rounded-xl border border-slate-200 space-y-1 shadow-2xs">
                        <div className="flex items-center gap-1.5 font-black text-emerald-700">
                          <span className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center text-[11px]">3</span>
                          <span>폴더 로드 (완료!)</span>
                        </div>
                        <p className="text-[11px] text-slate-500 leading-relaxed">
                          좌측 상단 <strong>[압축해제된 확장프로그램 로드]</strong>를 눌러 방금 압축을 푼 폴더를 선택합니다!
                        </p>
                      </div>
                    </div>

                    {/* Source Code Viewer by File */}
                    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-900 text-white">
                      {/* File Tabs */}
                      <div className="flex flex-wrap items-center justify-between border-b border-slate-800 bg-slate-950/80 px-2 pt-1 gap-1">
                        <div className="flex flex-wrap items-center gap-1 overflow-x-auto py-1">
                          {ALL_EXTENSION_FILES.map((file, idx) => (
                            <button
                              key={file.name}
                              onClick={() => setSelectedExtensionFileIndex(idx)}
                              className={cn(
                                "px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold transition-colors flex items-center gap-1 cursor-pointer",
                                selectedExtensionFileIndex === idx
                                  ? "bg-indigo-600 text-white shadow-xs"
                                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
                              )}
                            >
                              <FileCode size={12} />
                              <span>{file.name}</span>
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(selectedFile.code);
                            setCopiedExtensionCode(true);
                            toast.success(`'${selectedFile.name}' 코드가 복사되었습니다!`);
                            setTimeout(() => setCopiedExtensionCode(false), 2000);
                          }}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg text-xs font-bold transition-colors flex items-center gap-1 my-1 cursor-pointer"
                        >
                          {copiedExtensionCode ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                          <span>{copiedExtensionCode ? '복사됨!' : '이 파일 복사'}</span>
                        </button>
                      </div>

                      {/* File Info */}
                      <div className="px-4 py-2 bg-slate-900 border-b border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                        <span>💡 {selectedFile.description}</span>
                        <span className="font-mono text-[10px] text-slate-500">{selectedFile.code.split('\n').length}줄</span>
                      </div>

                      {/* Code Content */}
                      <div className="p-3 overflow-x-auto max-h-56 font-mono text-xs text-emerald-400 leading-relaxed custom-scrollbar">
                        <pre>{selectedFile.code}</pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsNeisModalOpen(false)}
                    className="px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-100 transition-colors cursor-pointer"
                  >
                    닫기
                  </button>
                  <button
                    onClick={checkExtensionHealth}
                    className="px-3.5 py-2.5 bg-white border border-slate-200 text-slate-700 rounded-xl font-bold text-xs hover:bg-slate-100 transition-colors flex items-center gap-1 cursor-pointer"
                    title="확장 프로그램과의 통신을 다시 핑 테스트합니다"
                  >
                    <RefreshCw size={13} className={extensionStatus === 'checking' ? "animate-spin text-indigo-600" : "text-slate-500"} />
                    <span>연결 테스트</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {neisModalTab === 'extension' ? (
                    <button
                      onClick={handleDownloadExtensionZip}
                      disabled={isDownloadingExtensionZip}
                      className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs transition-all flex items-center gap-1.5 shadow-md shadow-indigo-100 cursor-pointer"
                    >
                      {isDownloadingExtensionZip ? <Loader2 size={15} className="animate-spin" /> : <FolderArchive size={15} />}
                      <span>확장프로그램 ZIP 다운로드</span>
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(getNeisCopyText(items));
                          setCopiedNeisText(true);
                          toast.success('나이스 수동입력용 텍스트가 복사되었습니다.');
                          setTimeout(() => setCopiedNeisText(false), 2000);
                        }}
                        className="px-3.5 py-2.5 bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-xl font-bold text-xs transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <Copy size={13} />
                        <span>텍스트 복사</span>
                      </button>
                      <button
                        onClick={() => {
                          const script = generateNeisConsoleScript(items);
                          navigator.clipboard.writeText(script);
                          setCopiedConsoleScript(true);
                          toast.success('💡 F12 콘솔 즉시실행 코드가 복사되었습니다! 나이스 탭에서 F12 콘솔에 붙여넣기(Enter)하시면 즉시 자동 입력됩니다.');
                          setTimeout(() => setCopiedConsoleScript(false), 3000);
                        }}
                        disabled={items.length === 0}
                        className="px-3.5 py-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-xl font-bold text-xs transition-colors flex items-center gap-1 cursor-pointer"
                        title="확장 프로그램 통신이 지연될 때, 나이스 화면에서 F12 콘솔에 붙여넣고 엔터 치면 100% 즉시 자동 입력되는 비상용 스크립트"
                      >
                        {copiedConsoleScript ? <Check size={13} className="text-emerald-600" /> : <Code size={13} />}
                        <span>{copiedConsoleScript ? '콘솔코드 복사됨!' : 'F12 콘솔코드 복사 (비상용)'}</span>
                      </button>
                      <button
                        onClick={() => {
                          handleNeisSync(neisDate);
                        }}
                        disabled={items.length === 0}
                        className={cn(
                          "px-5 py-2.5 rounded-xl font-black text-xs transition-all flex items-center gap-1.5 shadow-md",
                          items.length > 0 
                            ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-200 cursor-pointer" 
                            : "bg-slate-200 text-slate-400 cursor-not-allowed shadow-none"
                        )}
                      >
                        <Zap size={15} className="text-amber-300 fill-amber-300" />
                        <span>나이스로 자동입력 ({items.length}건)</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        );
      })()}
      {/* Student Management Modal */}
      {isStudentManagementOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[200] flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-[32px] shadow-2xl w-full max-w-lg flex flex-col max-h-[85vh] overflow-hidden"
          >
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 gap-3">
              <div className="flex items-center gap-3.5">
                <div className="w-11 h-11 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-200 flex-shrink-0">
                  <Users size={22} />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-lg sm:text-xl tracking-tight">학생 명단 관리</h3>
                  <p className="text-[10px] sm:text-xs text-slate-500 font-medium">
                    {isStudentEditUnlocked
                      ? '수정 모드 활성화됨 · 하단 [저장하기]를 눌러야 반영됩니다.'
                      : '실수 방지를 위해 잠겨 있습니다. 수정하려면 잠금을 해제하세요.'}
                  </p>
                </div>
              </div>
              <button 
                onClick={closeStudentManagementModal}
                className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-400 cursor-pointer"
              >
                <X size={22} />
              </button>
            </div>

            {/* Edit Lock Toggle Bar */}
            <div className={cn(
              "px-6 py-3 border-b flex items-center justify-between gap-2 text-xs",
              isStudentEditUnlocked
                ? "bg-amber-50/80 border-amber-200 text-amber-900"
                : "bg-slate-50 border-slate-200/80 text-slate-600"
            )}>
              <div className="flex items-center gap-2 font-bold">
                {isStudentEditUnlocked ? (
                  <>
                    <Unlock size={14} className="text-amber-600" />
                    <span>편집 잠금 해제됨 (총 {draftStudents.length}명)</span>
                  </>
                ) : (
                  <>
                    <Lock size={14} className="text-slate-500" />
                    <span>읽기 전용 잠금 상태 (총 {draftStudents.length}명)</span>
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsStudentEditUnlocked(prev => !prev);
                  if (isStudentEditUnlocked) setIsBulkAddOpen(false);
                }}
                className={cn(
                  "px-3 py-1.5 rounded-xl font-black text-[11px] flex items-center gap-1.5 transition-all cursor-pointer",
                  isStudentEditUnlocked
                    ? "bg-white border border-amber-300 text-amber-800 hover:bg-amber-100"
                    : "bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm"
                )}
              >
                {isStudentEditUnlocked ? <Lock size={12} /> : <Unlock size={12} />}
                <span>{isStudentEditUnlocked ? '다시 잠그기' : '수정 잠금 해제'}</span>
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1 scrollbar-hide space-y-4">
              <div className="grid grid-cols-[3rem_1fr_3rem] gap-3 px-2 text-[10px] font-black text-slate-400 uppercase tracking-widest">
                <div className="text-center">번호</div>
                <div>이름</div>
                <div className="text-center">삭제</div>
              </div>
              
              <div className="space-y-3">
                {draftStudents.map((student, index) => (
                  <div key={index} className="grid grid-cols-[3rem_1fr_3rem] gap-2 items-center group">
                    <input 
                      type="number"
                      value={student.id}
                      disabled={!isStudentEditUnlocked}
                      onChange={(e) => handleUpdateStudentId(index, Number(e.target.value))}
                      className={cn(
                        "w-full h-11 flex items-center justify-center border rounded-2xl font-mono text-sm font-bold text-center transition-all",
                        isStudentEditUnlocked
                          ? "bg-white border-slate-300 text-slate-700 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                          : "bg-slate-100/80 border-slate-200 text-slate-400 cursor-not-allowed"
                      )}
                    />
                    <div className="relative">
                      <input 
                        type="text"
                        value={student.name}
                        disabled={!isStudentEditUnlocked}
                        onChange={(e) => handleUpdateStudent(index, e.target.value)}
                        className={cn(
                          "w-full h-11 px-4 border rounded-2xl transition-all font-bold text-sm",
                          isStudentEditUnlocked
                            ? "bg-white border-slate-300 text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                            : "bg-slate-100/80 border-slate-200 text-slate-600 cursor-not-allowed"
                        )}
                        placeholder="이름 입력"
                      />
                    </div>
                    <button 
                      type="button"
                      disabled={!isStudentEditUnlocked}
                      onClick={() => handleRemoveStudent(index)}
                      title={isStudentEditUnlocked ? '학생 삭제 (확인 후 삭제)' : '수정 잠금을 해제해야 삭제할 수 있습니다'}
                      className={cn(
                        "w-11 h-11 flex items-center justify-center rounded-2xl transition-all",
                        isStudentEditUnlocked
                          ? "text-slate-400 hover:text-red-500 hover:bg-red-50 cursor-pointer"
                          : "text-slate-200 cursor-not-allowed"
                      )}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                ))}
              </div>

              {isStudentEditUnlocked && (
                <>
                  <div className="flex gap-2 mt-2">
                    <button 
                      type="button"
                      onClick={handleAddStudent}
                      className="flex-1 py-3.5 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center gap-2 text-slate-500 hover:text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50/50 transition-all font-black text-xs cursor-pointer"
                    >
                      <Plus size={16} />
                      <span>한 명씩 추가</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => setIsBulkAddOpen(!isBulkAddOpen)}
                      className={`flex-1 py-3.5 border-2 border-dashed rounded-2xl flex items-center justify-center gap-2 transition-all font-black text-xs cursor-pointer ${
                        isBulkAddOpen 
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-600' 
                          : 'border-slate-200 text-slate-500 hover:text-indigo-600 hover:border-indigo-400 hover:bg-indigo-50/50'
                      }`}
                    >
                      <ClipboardList size={16} />
                      <span>명단 일괄 입력</span>
                    </button>
                    <button 
                      type="button"
                      onClick={() => {
                        if (!window.confirm(`현재 명단(${draftStudents.length}명)을 기본 25명(1번~25번 학생)으로 초기화할까요?\n(하단 [저장하기]를 누르기 전까지는 취소할 수 있습니다.)`)) return;
                        setDraftStudents(STUDENTS.map(s => ({ ...s })));
                        toast.info('기본 25명으로 임시 초기화되었습니다. 하단 [저장하기]를 눌러 확정해 주세요.');
                      }}
                      className="py-3.5 px-3 border-2 border-dashed border-slate-200 rounded-2xl flex items-center justify-center gap-1.5 text-slate-500 hover:text-rose-600 hover:border-rose-300 hover:bg-rose-50/50 transition-all font-black text-xs cursor-pointer"
                      title="기본 25명 명단으로 초기화"
                    >
                      <RotateCcw size={16} />
                      <span>기본 25명</span>
                    </button>
                  </div>

                  {isBulkAddOpen && (
                    <motion.div 
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-5 bg-indigo-50/50 border border-indigo-100 rounded-2xl space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-black text-indigo-600 uppercase tracking-widest">일괄 입력 (콤마나 줄바꿈으로 구분)</h4>
                        <span className="text-[10px] text-indigo-500 font-bold">입력된 순서대로 번호가 부여됩니다</span>
                      </div>
                      <textarea 
                        value={bulkInput}
                        onChange={(e) => setBulkInput(e.target.value)}
                        placeholder="여기에 이름을 입력하세요..."
                        className="w-full h-32 p-4 bg-white border border-indigo-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none font-bold text-slate-700 text-sm resize-none"
                      />
                      <div className="flex gap-2">
                        <button 
                          type="button"
                          onClick={() => setIsBulkAddOpen(false)}
                          className="flex-1 py-3 bg-white border border-slate-200 text-slate-500 rounded-xl font-bold text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          취소
                        </button>
                        <button 
                          type="button"
                          onClick={handleBulkAdd}
                          className="flex-[2] py-3 bg-indigo-600 text-white rounded-xl font-bold text-xs hover:bg-indigo-700 shadow-md shadow-indigo-100 cursor-pointer"
                        >
                          명단 전체 교체
                        </button>
                      </div>
                    </motion.div>
                  )}
                </>
              )}
              
              <div className="bg-amber-50 border border-amber-100 p-4 rounded-2xl flex gap-3">
                <AlertCircle size={18} className="text-amber-500 flex-shrink-0 mt-0.5" />
                <p className="text-[10px] leading-relaxed text-amber-700 font-medium">
                  <strong>안전장치 안내:</strong> 하단 <strong>[명단 저장하기]</strong>를 누르기 전까지는 실제 출결부나 구글 시트에 반영되지 않습니다. 잘못 고쳤다면 <strong>[취소]</strong>를 눌러 원래 명단으로 되돌릴 수 있습니다.
                </p>
              </div>
            </div>

            <div className="p-5 sm:p-6 bg-slate-100/50 border-t border-slate-100 flex gap-3">
              <button 
                type="button"
                onClick={closeStudentManagementModal}
                className="flex-1 py-3.5 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black text-sm hover:bg-slate-50 transition-all cursor-pointer"
              >
                {isStudentEditUnlocked ? '취소 (되돌리기)' : '닫기'}
              </button>
              {isStudentEditUnlocked && (
                <button 
                  type="button"
                  onClick={handleSaveStudents}
                  className="flex-[1.5] py-3.5 bg-indigo-600 text-white rounded-2xl font-black text-sm shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save size={18} />
                  <span>명단 저장하기</span>
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}
      {/* Management Dropdown Menu */}
      {isManageMenuOpen && (
        <>
          <div
            className="fixed inset-0 z-[190]"
            onClick={() => setIsManageMenuOpen(false)}
          />
          <div className="fixed top-16 sm:top-20 right-4 sm:right-8 z-[200] w-60 bg-white rounded-2xl shadow-2xl border border-slate-200/90 py-1.5 animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => {
                setIsManageMenuOpen(false);
                openStudentManagementModal();
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Users size={15} className="text-indigo-500" />
              <span>학생 명단 관리</span>
            </button>
            <button
              onClick={() => {
                setIsManageMenuOpen(false);
                setOnboardingStep(1);
                setIsOnboardingOpen(true);
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-indigo-700 hover:bg-indigo-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Sparkles size={15} className="text-indigo-500" />
              <span>처음 설정 가이드</span>
            </button>
            <button
              onClick={() => {
                setIsManageMenuOpen(false);
                handleLoadFromGoogleSheet();
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <FileSpreadsheet size={15} className="text-emerald-600" />
              <span>내 구글 시트에서 불러오기</span>
            </button>
            {spreadsheetId && (
              <a
                href={getSpreadsheetUrl(spreadsheetId)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setIsManageMenuOpen(false)}
                className="w-full px-4 py-2.5 text-left text-xs font-bold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2.5 transition-colors cursor-pointer"
              >
                <ExternalLink size={15} className="text-emerald-600" />
                <span>내 구글 시트 열기</span>
              </a>
            )}
            <div className="my-1 border-t border-slate-100" />
            <button
              onClick={() => {
                setIsManageMenuOpen(false);
                setIsHolidayModalOpen(true);
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <Calendar size={15} className="text-rose-500" />
              <span>휴일 · 학사일정 관리</span>
            </button>
            <div className="my-1 border-t border-slate-100" />
            <button
              onClick={() => {
                setIsManageMenuOpen(false);
                document.getElementById('attendance-json-import-input')?.click();
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <FileUp size={15} className="text-slate-400" />
              <span>데이터 불러오기 (.json)</span>
            </button>
            <button
              onClick={() => {
                setIsManageMenuOpen(false);
                handleExportData();
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <FileDown size={15} className="text-amber-500" />
              <span>데이터 백업 (.json)</span>
            </button>
            {!isMobile && (
              <button
                onClick={() => {
                  setIsManageMenuOpen(false);
                  handleDownloadExtensionZip();
                }}
                disabled={isDownloadingExtensionZip}
                className="w-full px-4 py-2.5 text-left text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isDownloadingExtensionZip ? (
                  <Loader2 size={15} className="text-indigo-600 animate-spin" />
                ) : (
                  <Download size={15} className="text-indigo-600" />
                )}
                <span>확장프로그램 다운로드</span>
              </button>
            )}
            <div className="my-1.5 border-t border-slate-100" />
            <button
              onClick={async () => {
                setIsManageMenuOpen(false);
                toast.loading('브라우저 캐시 및 서비스워커를 비우는 중입니다...');
                await clearAllAppCaches();
              }}
              className="w-full px-4 py-2.5 text-left text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 transition-colors cursor-pointer"
            >
              <RotateCcw size={15} className="text-rose-500" />
              <span>캐시 비우기 (새로고침)</span>
            </button>
          </div>
        </>
      )}

      {/* Field Trip Days Check Modal */}
      {isFieldTripModalOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setIsFieldTripModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] border border-slate-100"
          >
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-teal-600 to-emerald-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center backdrop-blur-xs">
                  <Compass size={20} className="text-white" />
                </div>
                <div>
                  <h3 className="font-black text-base sm:text-lg leading-tight">체험학습 일수 체크</h3>
                  <p className="text-[11px] text-teal-100 font-medium">
                    {classInfo.grade}학년 {classInfo.classNumber}반 · 인정결석 중 체험학습 누적 현황
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsFieldTripModalOpen(false)}
                className="p-2 rounded-xl hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="닫기"
              >
                <X size={20} />
              </button>
            </div>

            {/* Limit Setting & Summary Bar */}
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-b border-slate-200/80 space-y-3">
              {/* Annual Limit Control */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white px-3.5 py-2.5 rounded-2xl border border-slate-200/80 shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-slate-700">연간 허용 일수</span>
                  <span className="text-[10px] font-bold text-slate-400">(변경 시 자동 저장)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setFieldTripLimit(prev => Math.max(1, prev - 1))}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    title="1일 감소"
                  >
                    <Minus size={14} />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={fieldTripLimit}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!isNaN(val) && val >= 1 && val <= 100) {
                        setFieldTripLimit(val);
                      }
                    }}
                    className="w-14 text-center py-1 rounded-lg border border-slate-200 font-black text-sm text-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <span className="text-xs font-black text-slate-600 mr-0.5">일</span>
                  <button
                    onClick={() => setFieldTripLimit(prev => Math.min(100, prev + 1))}
                    className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
                    title="1일 증가"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              {/* 3 Summary Cards */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white rounded-2xl p-2.5 border border-slate-200/70 text-center">
                  <div className="text-[10px] font-bold text-slate-400">사용 학생</div>
                  <div className="text-base sm:text-lg font-black text-slate-800 mt-0.5">
                    {fieldTripSummary.fieldTripUsers.length}<span className="text-xs font-bold text-slate-400 ml-0.5">명</span>
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-2.5 border border-slate-200/70 text-center">
                  <div className="text-[10px] font-bold text-slate-400">누적 총 일수</div>
                  <div className="text-base sm:text-lg font-black text-teal-600 mt-0.5">
                    {fieldTripSummary.totalFieldTripDays}<span className="text-xs font-bold text-teal-400 ml-0.5">일</span>
                  </div>
                </div>
                <div className={cn(
                  "rounded-2xl p-2.5 border text-center",
                  fieldTripSummary.exceededCount > 0
                    ? "bg-rose-50 border-rose-200"
                    : fieldTripSummary.warningCount > 0
                      ? "bg-amber-50 border-amber-200"
                      : "bg-white border-slate-200/70"
                )}>
                  <div className={cn(
                    "text-[10px] font-bold",
                    fieldTripSummary.exceededCount > 0 ? "text-rose-500" : fieldTripSummary.warningCount > 0 ? "text-amber-600" : "text-slate-400"
                  )}>한도 임박·초과</div>
                  <div className={cn(
                    "text-base sm:text-lg font-black mt-0.5",
                    fieldTripSummary.exceededCount > 0 ? "text-rose-600" : fieldTripSummary.warningCount > 0 ? "text-amber-600" : "text-slate-700"
                  )}>
                    {fieldTripSummary.warningCount}<span className="text-xs font-bold opacity-70 ml-0.5">명</span>
                  </div>
                </div>
              </div>

              {/* Tabs */}
              <div className="flex gap-1.5 bg-slate-200/70 p-1 rounded-xl">
                <button
                  onClick={() => setFieldTripTab('field_trip')}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer",
                    fieldTripTab === 'field_trip'
                      ? "bg-white text-teal-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  체험학습 현황 ({fieldTripSummary.fieldTripUsers.length}명)
                </button>
                <button
                  onClick={() => setFieldTripTab('all_excused')}
                  className={cn(
                    "flex-1 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer",
                    fieldTripTab === 'all_excused'
                      ? "bg-white text-indigo-700 shadow-xs"
                      : "text-slate-500 hover:text-slate-700"
                  )}
                >
                  전체 인정결석 ({fieldTripSummary.allExcusedUsers.length}명)
                </button>
              </div>
            </div>

            {/* List Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-2.5">
              {(() => {
                const targetList = fieldTripTab === 'field_trip'
                  ? fieldTripSummary.fieldTripUsers
                  : fieldTripSummary.allExcusedUsers;

                if (targetList.length === 0) {
                  return (
                    <div className="py-12 text-center text-slate-400 space-y-2">
                      <Compass size={32} className="mx-auto opacity-30" />
                      <p className="text-sm font-bold">
                        {fieldTripTab === 'field_trip'
                          ? '기록된 체험학습 내역이 없습니다.'
                          : '기록된 인정결석 내역이 없습니다.'}
                      </p>
                      <p className="text-xs">
                        인정결석 사유에 &apos;체험학습&apos;을 입력하면 자동으로 집계됩니다.
                      </p>
                    </div>
                  );
                }

                return targetList.map(st => {
                  const used = st.fieldTripDates.length;
                  const remaining = fieldTripLimit - used;
                  const ratio = Math.min(100, Math.round((used / fieldTripLimit) * 100));
                  const isExceeded = used > fieldTripLimit;
                  const isWarning = !isExceeded && used >= Math.max(1, fieldTripLimit - 3);
                  const isExpanded = expandedFieldTripStudent === st.id;

                  return (
                    <div
                      key={st.id}
                      className={cn(
                        "rounded-2xl border transition-all overflow-hidden",
                        isExceeded
                          ? "border-rose-200 bg-rose-50/40"
                          : isWarning
                            ? "border-amber-200 bg-amber-50/40"
                            : "border-slate-200 bg-white"
                      )}
                    >
                      <button
                        onClick={() => setExpandedFieldTripStudent(isExpanded ? null : st.id)}
                        className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors cursor-pointer"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-slate-100 text-slate-600 font-black text-xs">
                              {st.id}
                            </span>
                            <span className="font-black text-sm text-slate-800">{st.name}</span>
                            {fieldTripTab === 'all_excused' && (
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 text-[10px] font-bold">
                                인정결석 총 {st.totalExcused}일
                              </span>
                            )}
                            {isExceeded && (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-black">
                                {Math.abs(remaining)}일 초과!
                              </span>
                            )}
                            {isWarning && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500 text-white text-[10px] font-black">
                                잔여 {remaining}일 (주의)
                              </span>
                            )}
                          </div>

                          {/* Progress bar for field trip */}
                          <div className="mt-2 flex items-center gap-2.5">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={cn(
                                  "h-full rounded-full transition-all duration-300",
                                  isExceeded
                                    ? "bg-rose-500"
                                    : isWarning
                                      ? "bg-amber-500"
                                      : "bg-teal-500"
                                )}
                                style={{ width: `${ratio}%` }}
                              />
                            </div>
                            <div className="text-xs font-black whitespace-nowrap">
                              <span className={cn(
                                isExceeded ? "text-rose-600" : isWarning ? "text-amber-600" : "text-teal-700"
                              )}>
                                {used}일
                              </span>
                              <span className="text-slate-400 font-bold"> / {fieldTripLimit}일</span>
                              {!isExceeded && (
                                <span className="text-[10px] text-slate-400 font-bold ml-1.5">
                                  (잔여 {remaining}일)
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-slate-400 flex-shrink-0">
                          {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </div>
                      </button>

                      {/* Expanded Details */}
                      {isExpanded && (
                        <div className="px-4 pb-3.5 pt-2 border-t border-slate-100 bg-slate-50/70 space-y-2.5">
                          {st.fieldTripDates.length > 0 && (
                            <div>
                              <div className="text-[11px] font-black text-teal-700 mb-1.5">
                                🌿 체험학습 일자 ({st.fieldTripDates.length}일)
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {st.fieldTripDates.map(d => (
                                  <span
                                    key={d}
                                    className="px-2 py-0.5 rounded-lg bg-teal-100/80 text-teal-800 text-[11px] font-bold"
                                  >
                                    {d}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {st.otherExcused.length > 0 && (
                            <div>
                              <div className="text-[11px] font-black text-indigo-700 mb-1.5">
                                📌 기타 인정결석 ({st.otherExcused.length}일)
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {st.otherExcused.map(item => (
                                  <span
                                    key={item.date}
                                    className="px-2 py-0.5 rounded-lg bg-white border border-slate-200 text-slate-600 text-[11px] font-bold"
                                  >
                                    {item.date}{item.note ? ` (${item.note})` : ''}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  const lines = [
                    `[${classInfo.grade}학년 ${classInfo.classNumber}반 체험학습 누적 현황 (허용 ${fieldTripLimit}일)]`,
                    ...fieldTripSummary.fieldTripUsers.map(st => {
                      const rem = fieldTripLimit - st.fieldTripDates.length;
                      const statusStr = rem < 0 ? `${Math.abs(rem)}일 초과` : `잔여 ${rem}일`;
                      return `- ${st.id}번 ${st.name}: ${st.fieldTripDates.length}일 사용 (${statusStr}) [${st.fieldTripDates.map(d => d.slice(5)).join(', ')}]`;
                    })
                  ];
                  navigator.clipboard.writeText(lines.join('\n'));
                  setCopiedFieldTripText(true);
                  toast.success('체험학습 현황이 클립보드에 복사되었습니다.');
                  setTimeout(() => setCopiedFieldTripText(false), 2000);
                }}
                className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedFieldTripText ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                <span>{copiedFieldTripText ? '복사 완료!' : '현황 텍스트 복사'}</span>
              </button>
              <button
                onClick={() => setIsFieldTripModalOpen(false)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-black text-xs transition-colors cursor-pointer"
              >
                닫기
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Student Memo Summary List Modal (방식 A: 모아보기 팝업) */}
      {isMemoListModalOpen && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setIsMemoListModalOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] border border-slate-100"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
                  <StickyNote size={20} className="text-white" />
                </div>
                <div>
                  <h3 className="font-black text-base leading-tight">학생 출결 메모 모아보기</h3>
                  <p className="text-[11px] text-amber-100 font-medium">
                    서류 미제출 등 확인이 필요한 학생 {memoStudentList.length}명
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsMemoListModalOpen(false)}
                className="p-2 rounded-xl hover:bg-white/20 transition-colors cursor-pointer"
                aria-label="닫기"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
              {memoStudentList.length === 0 ? (
                <div className="py-12 text-center text-slate-400 space-y-2">
                  <StickyNote size={34} className="mx-auto opacity-30" />
                  <p className="text-sm font-bold text-slate-500">남아 있는 학생 메모가 없습니다.</p>
                  <p className="text-xs leading-relaxed">
                    출결표에서 학생 이름 옆의 <strong>메모 아이콘(📝)</strong>을 눌러<br />
                    서류 미제출 등 개별 메모를 등록할 수 있습니다.
                  </p>
                </div>
              ) : (
                memoStudentList.map(item => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-amber-200/80 bg-amber-50/40 flex items-start justify-between gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-amber-100 text-amber-800 font-black text-xs">
                          {item.id}
                        </span>
                        <span className="font-black text-sm text-slate-800">{item.name}</span>
                      </div>
                      <p className="text-xs text-slate-700 font-medium whitespace-pre-wrap leading-relaxed pl-8">
                        {item.text}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => setEditingStudentMemo({ studentId: item.id, text: item.text })}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        수정
                      </button>
                      <button
                        onClick={() => saveStudentMemo(item.id, '')}
                        className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black transition-colors flex items-center gap-1 cursor-pointer"
                        title="서류 제출 완료 등으로 메모 삭제"
                      >
                        <Check size={12} />
                        <span>완료</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 flex items-center justify-between gap-2">
              <button
                onClick={() => {
                  if (memoStudentList.length === 0) {
                    toast.info('복사할 메모가 없습니다.');
                    return;
                  }
                  const lines = [
                    `[${classInfo.grade}학년 ${classInfo.classNumber}반 출결 메모 / 서류 확인 목록 (${memoStudentList.length}명)]`,
                    ...memoStudentList.map(m => `- ${m.id}번 ${m.name}: ${m.text.replace(/\n/g, ' / ')}`)
                  ];
                  navigator.clipboard.writeText(lines.join('\n'));
                  setCopiedMemos(true);
                  toast.success('메모 목록이 클립보드에 복사되었습니다.');
                  setTimeout(() => setCopiedMemos(false), 2000);
                }}
                className="px-3.5 py-2 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copiedMemos ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                <span>{copiedMemos ? '복사 완료!' : '목록 복사'}</span>
              </button>
              <button
                onClick={() => setIsMemoListModalOpen(false)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-black text-xs transition-colors cursor-pointer"
              >
                닫기
              </button>
            </div>
          </motion.div>
        </div>
      )}

      {/* Individual Student Memo Editor Modal */}
      {editingStudentMemo && (() => {
        const targetStudent = students.find(s => s.id === editingStudentMemo.studentId);
        const todayShort = format(new Date(), 'M.d');
        const hasExistingMemo = Boolean(studentMemos[editingStudentMemo.studentId]);

        const closeMemoModal = () => {
          setEditingStudentMemo(null);
          setIsEditingPresets(false);
          setNewPresetInput('');
        };

        return (
          <div
            className="fixed inset-0 z-[220] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
            onClick={closeMemoModal}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 border border-slate-100"
            >
              <div className="px-5 py-4 bg-gradient-to-r from-amber-500 to-orange-500 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center">
                    <StickyNote size={17} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-black text-sm leading-tight">
                      {editingStudentMemo.studentId}번 {targetStudent?.name || ''} 출결 메모
                    </h3>
                    <p className="text-[10px] text-amber-100 font-medium">
                      서류 미제출·특이사항 기록 (클라우드 암호화 저장)
                    </p>
                  </div>
                </div>
                <button
                  onClick={closeMemoModal}
                  className="p-1.5 rounded-lg hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-4 space-y-3">
                {/* Quick Presets Section */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-[11px] font-bold text-slate-500">
                      {isEditingPresets ? '빠른 문구 편집 (수정·삭제·추가)' : '빠른 문구 추가 (클릭)'}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {isEditingPresets && (
                        <button
                          type="button"
                          onClick={() => {
                            saveMemoQuickPresets(DEFAULT_MEMO_PRESETS);
                            toast.success('기본 문구로 복원되었습니다.');
                          }}
                          className="text-[10px] font-bold text-slate-400 hover:text-slate-600 underline cursor-pointer"
                        >
                          기본값
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setIsEditingPresets(prev => !prev)}
                        className={cn(
                          "px-2 py-0.5 rounded-md text-[10px] font-black transition-colors flex items-center gap-1 cursor-pointer",
                          isEditingPresets
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        )}
                      >
                        {isEditingPresets ? (
                          <>
                            <Check size={11} />
                            <span>편집 완료</span>
                          </>
                        ) : (
                          <>
                            <Settings size={11} />
                            <span>문구 편집</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {!isEditingPresets ? (
                    <div className="flex flex-wrap gap-1.5">
                      {memoQuickPresets.length === 0 ? (
                        <span className="text-[11px] text-slate-400">
                          등록된 빠른 문구가 없습니다. [문구 편집]에서 추가하세요.
                        </span>
                      ) : (
                        memoQuickPresets.map((preset, idx) => (
                          <button
                            key={`${preset}-${idx}`}
                            type="button"
                            onClick={() => {
                              setEditingStudentMemo(prev => {
                                if (!prev) return prev;
                                const nextText = prev.text.trim()
                                  ? `${prev.text.trim()}\n${preset}`
                                  : preset;
                                return { ...prev, text: nextText };
                              });
                            }}
                            className="px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            + {preset}
                          </button>
                        ))
                      )}
                    </div>
                  ) : (
                    <div className="space-y-1.5 bg-slate-50 p-2.5 rounded-2xl border border-slate-200/80 max-h-48 overflow-y-auto">
                      {memoQuickPresets.map((preset, idx) => (
                        <div key={idx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={preset}
                            onChange={(e) => {
                              const next = [...memoQuickPresets];
                              next[idx] = e.target.value;
                              setMemoQuickPresets(next);
                            }}
                            onBlur={() => saveMemoQuickPresets(memoQuickPresets)}
                            className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = memoQuickPresets.filter((_, i) => i !== idx);
                              saveMemoQuickPresets(next);
                            }}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100 transition-colors cursor-pointer flex-shrink-0"
                            title="문구 삭제"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))}

                      <div className="flex items-center gap-1.5 pt-1.5 border-t border-slate-200/70">
                        <input
                          type="text"
                          placeholder="새 빠른 문구 입력..."
                          value={newPresetInput}
                          onChange={(e) => setNewPresetInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && newPresetInput.trim()) {
                              e.preventDefault();
                              saveMemoQuickPresets([...memoQuickPresets, newPresetInput.trim()]);
                              setNewPresetInput('');
                            }
                          }}
                          className="flex-1 px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!newPresetInput.trim()) return;
                            saveMemoQuickPresets([...memoQuickPresets, newPresetInput.trim()]);
                            setNewPresetInput('');
                          }}
                          disabled={!newPresetInput.trim()}
                          className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-black transition-colors cursor-pointer flex items-center gap-0.5 flex-shrink-0"
                        >
                          <Plus size={12} />
                          <span>추가</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Textarea */}
                <textarea
                  rows={4}
                  autoFocus={!isEditingPresets}
                  placeholder={`예: ${todayShort} 출결 서류 미제출`}
                  value={editingStudentMemo.text}
                  onChange={(e) => setEditingStudentMemo({ ...editingStudentMemo, text: e.target.value })}
                  className="w-full p-3 rounded-2xl border border-slate-200 text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400 resize-none leading-relaxed"
                />

                {/* Actions */}
                <div className="flex items-center gap-2 pt-1">
                  {hasExistingMemo && (
                    <button
                      onClick={() => {
                        saveStudentMemo(editingStudentMemo.studentId, '');
                        closeMemoModal();
                      }}
                      className="px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-black transition-colors cursor-pointer flex items-center gap-1"
                      title="메모 완료(삭제)"
                    >
                      <Trash2 size={13} />
                      <span>삭제</span>
                    </button>
                  )}
                  <button
                    onClick={closeMemoModal}
                    className="flex-1 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold transition-colors cursor-pointer"
                  >
                    취소
                  </button>
                  <button
                    onClick={() => {
                      saveStudentMemo(editingStudentMemo.studentId, editingStudentMemo.text);
                      closeMemoModal();
                    }}
                    className="flex-[1.5] py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black transition-colors shadow-md shadow-amber-200 cursor-pointer"
                  >
                    저장하기
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Holiday & NEIS School Schedule Management Modal */}
      {isHolidayModalOpen && (() => {
        const apiYearCount = Object.keys(apiHolidays).filter(d => d.startsWith(`${activeYear}-`)).length;
        const neisYearEntries = Object.entries(holidaySettings.neisHolidays || {})
          .filter(([d]) => d.startsWith(`${activeYear}-`))
          .sort(([a], [b]) => a.localeCompare(b));
        const customEntries = Object.entries(holidaySettings.customHolidays || {})
          .sort(([a], [b]) => a.localeCompare(b));
        const removedList = [...(holidaySettings.removedHolidays || [])].sort();

        const handleSearchSchool = async () => {
          if (!schoolSearchQuery.trim()) {
            toast.info('학교 이름을 입력해주세요.');
            return;
          }
          setIsSearchingSchool(true);
          try {
            const results = await searchNeisSchools(schoolSearchQuery, holidaySettings.neisApiKey);
            setSchoolSearchResults(results);
            if (results.length === 0) {
              toast.info('검색된 학교가 없습니다.');
            }
          } catch (e) {
            toast.error('학교 검색 중 오류가 발생했습니다.');
          } finally {
            setIsSearchingSchool(false);
          }
        };

        const handleSyncNeisSchedule = async (schoolOverride?: NeisSchoolInfo) => {
          const targetSchool = schoolOverride || holidaySettings.neisSchool;
          if (!targetSchool) {
            toast.info('먼저 학교를 검색하여 선택해주세요.');
            return;
          }
          setIsFetchingNeisSchedule(true);
          try {
            const res = await fetchNeisSchoolHolidays(
              targetSchool.officeCode,
              targetSchool.schoolCode,
              activeYear,
              holidaySettings.neisApiKey
            );
            const mergedNeis = { ...(holidaySettings.neisHolidays || {}), ...res.holidays };
            await saveHolidaySettings({
              ...holidaySettings,
              neisSchool: targetSchool,
              neisHolidays: mergedNeis,
            });
            if (res.limitedWithoutKey) {
              toast.success(`${targetSchool.schoolName} ${activeYear}년 휴업일 ${res.totalFound}건을 불러왔습니다. (API 키 입력 시 1년 전체 수집 가능)`);
            } else {
              toast.success(`${targetSchool.schoolName} ${activeYear}년 학사일정 휴업일 ${res.totalFound}건을 모두 불러왔습니다!`);
            }
          } catch (e) {
            toast.error('나이스 학사일정을 불러오는 중 오류가 발생했습니다.');
          } finally {
            setIsFetchingNeisSchedule(false);
          }
        };

        const handleAddCustomHoliday = () => {
          if (!newHolidayDate) {
            toast.error('날짜를 선택해주세요.');
            return;
          }
          const label = newHolidayName.trim() || '휴업일';
          const nextCustom = { ...(holidaySettings.customHolidays || {}), [newHolidayDate]: label };
          const nextRemoved = (holidaySettings.removedHolidays || []).filter(d => d !== newHolidayDate);
          saveHolidaySettings({
            ...holidaySettings,
            customHolidays: nextCustom,
            removedHolidays: nextRemoved,
          });
          setNewHolidayName('');
          toast.success(`${newHolidayDate} (${label}) 휴일로 지정되었습니다.`);
        };

        const handleRemoveCustomHoliday = (dateStr: string) => {
          const nextCustom = { ...(holidaySettings.customHolidays || {}) };
          delete nextCustom[dateStr];
          saveHolidaySettings({ ...holidaySettings, customHolidays: nextCustom });
          toast.success(`${dateStr} 수동 휴일이 삭제되었습니다.`);
        };

        const handleToggleRemovedHoliday = (dateStr: string) => {
          const exists = (holidaySettings.removedHolidays || []).includes(dateStr);
          const nextRemoved = exists
            ? (holidaySettings.removedHolidays || []).filter(d => d !== dateStr)
            : [...(holidaySettings.removedHolidays || []), dateStr];
          saveHolidaySettings({ ...holidaySettings, removedHolidays: nextRemoved });
          toast.success(exists ? `${dateStr} 휴일 적용으로 복원되었습니다.` : `${dateStr} 정상 수업일로 해제되었습니다.`);
        };

        return (
          <div
            className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setIsHolidayModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] border border-slate-100"
            >
              {/* Header */}
              <div className="px-5 py-4 bg-gradient-to-r from-rose-500 to-pink-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center">
                    <Calendar size={20} className="text-white" />
                  </div>
                  <div>
                    <h3 className="font-black text-base leading-tight">휴일 · 학사일정 관리</h3>
                    <p className="text-[11px] text-rose-100 font-medium">
                      공휴일·재량휴업일·방학 자동 연동 및 수동 지정
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsHolidayModalOpen(false)}
                  className="p-2 rounded-xl hover:bg-white/20 transition-colors cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* 1. Online Auto Public Holidays Status */}
                <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-black text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle size={14} className="text-emerald-600" />
                      <span>대한민국 법정·대체·임시공휴일 매년 자동 연동 중</span>
                    </div>
                    <p className="text-[11px] text-emerald-700 mt-0.5">
                      {activeYear}년 공휴일 API 연동 완료 ({apiYearCount > 0 ? `${apiYearCount}일 수신` : '기본 내장 목록 적용 중'})
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      localStorage.removeItem(`kr_holidays_api_cache_${activeYear}`);
                      const map = await fetchAnnualKoreanHolidays(activeYear);
                      if (Object.keys(map).length > 0) {
                        setApiHolidays(prev => ({ ...prev, ...map }));
                        toast.success(`${activeYear}년 한국 공휴일 ${Object.keys(map).length}건을 최신화했습니다.`);
                      } else {
                        toast.info('오프라인 상태이거나 API 응답이 없어 기본 공휴일을 유지합니다.');
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RefreshCw size={12} />
                    <span>갱신</span>
                  </button>
                </div>

                {/* 2. NEIS School Schedule Sync */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black text-slate-800">🏫 우리 학교 나이스 학사일정 연동 (재량휴업일·개교기념일·방학)</h4>
                    {holidaySettings.neisSchool && (
                      <button
                        onClick={() => {
                          saveHolidaySettings({ ...holidaySettings, neisSchool: null, neisHolidays: {} });
                          toast.success('학교 학사일정 연동이 해제되었습니다.');
                        }}
                        className="text-[10px] font-bold text-rose-500 hover:underline cursor-pointer"
                      >
                        연동 해제
                      </button>
                    )}
                  </div>

                  {holidaySettings.neisSchool ? (
                    <div className="p-3 rounded-xl bg-white border border-indigo-200 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-black text-indigo-800">
                          {holidaySettings.neisSchool.schoolName}
                          <span className="ml-1.5 text-[10px] font-bold text-slate-400">
                            ({holidaySettings.neisSchool.officeName})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {activeYear}년 불러온 학교 휴업일: <strong>{neisYearEntries.length}일</strong>
                        </div>
                      </div>
                      <button
                        onClick={() => handleSyncNeisSchedule()}
                        disabled={isFetchingNeisSchedule}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {isFetchingNeisSchedule ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                        <span>{activeYear}년 불러오기</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="학교명 검색 (예: OO고등학교)"
                          value={schoolSearchQuery}
                          onChange={(e) => setSchoolSearchQuery(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSearchSchool();
                          }}
                          className="flex-1 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-indigo-400"
                        />
                        <button
                          onClick={handleSearchSchool}
                          disabled={isSearchingSchool}
                          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black cursor-pointer shrink-0"
                        >
                          {isSearchingSchool ? '검색 중...' : '검색'}
                        </button>
                      </div>

                      {schoolSearchResults.length > 0 && (
                        <div className="max-h-36 overflow-y-auto bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                          {schoolSearchResults.map(sc => (
                            <button
                              key={`${sc.officeCode}-${sc.schoolCode}`}
                              onClick={() => {
                                setSchoolSearchResults([]);
                                setSchoolSearchQuery('');
                                handleSyncNeisSchedule(sc);
                              }}
                              className="w-full px-3 py-2 text-left hover:bg-indigo-50 transition-colors cursor-pointer"
                            >
                              <div className="text-xs font-black text-slate-800">{sc.schoolName}</div>
                              <div className="text-[10px] text-slate-400">{sc.officeName} · {sc.address}</div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional NEIS Open API Key */}
                  <div className="pt-2 border-t border-slate-200/70 space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold text-slate-500">
                        나이스 Open API 키 (선택 · open.neis.go.kr 무료 발급 시 1년 전체 100% 수집)
                      </label>
                    </div>
                    <input
                      type="password"
                      placeholder="API 키가 있으면 입력 (없어도 기본 월별 조회 가능)"
                      value={holidaySettings.neisApiKey || ''}
                      onChange={(e) => setHolidaySettings(prev => ({ ...prev, neisApiKey: e.target.value }))}
                      onBlur={() => saveHolidaySettings(holidaySettings)}
                      className="w-full px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-400"
                    />
                  </div>
                </div>

                {/* 3. Manual Custom Holiday Add / Override */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                  <h4 className="text-xs font-black text-slate-800">📌 수동 휴일 추가 (재량휴업일 · 개교기념일 · 수능일 등)</h4>
                  <div className="flex flex-wrap gap-1.5">
                    <input
                      type="date"
                      value={newHolidayDate}
                      onChange={(e) => setNewHolidayDate(e.target.value)}
                      className="px-2.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 focus:outline-none focus:ring-2 focus:ring-rose-400"
                    />
                    <input
                      type="text"
                      placeholder="예: 재량휴업일, 개교기념일"
                      value={newHolidayName}
                      onChange={(e) => setNewHolidayName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddCustomHoliday();
                      }}
                      className="flex-1 min-w-[140px] px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-400"
                    />
                    <button
                      onClick={handleAddCustomHoliday}
                      className="px-3.5 py-2 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-black flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Plus size={13} />
                      <span>휴일 추가</span>
                    </button>
                  </div>

                  {customEntries.length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      <div className="text-[11px] font-bold text-slate-500">직접 추가한 휴일 ({customEntries.length}건)</div>
                      <div className="flex flex-wrap gap-1.5">
                        {customEntries.map(([d, label]) => (
                          <span
                            key={d}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-100 text-rose-800 text-[11px] font-bold"
                          >
                            <span>{d} ({label})</span>
                            <button
                              onClick={() => handleRemoveCustomHoliday(d)}
                              className="hover:text-rose-950 cursor-pointer"
                              title="삭제"
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {neisYearEntries.length > 0 && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-200/70">
                      <div className="text-[11px] font-bold text-slate-500">
                        나이스 학사일정 휴업일 ({activeYear}년 · {neisYearEntries.length}건 — 클릭 시 수업일로 예외 해제)
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                        {neisYearEntries.map(([d, label]) => {
                          const isRemoved = removedList.includes(d);
                          return (
                            <button
                              key={d}
                              onClick={() => handleToggleRemovedHoliday(d)}
                              className={cn(
                                "px-2 py-0.5 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer",
                                isRemoved
                                  ? "bg-slate-100 text-slate-400 border-slate-200 line-through"
                                  : "bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100"
                              )}
                              title={isRemoved ? '클릭하여 휴일로 복원' : '클릭하여 정상 수업일로 해제'}
                            >
                              {d.slice(5)} {label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200/80 flex justify-end">
                <button
                  onClick={() => setIsHolidayModalOpen(false)}
                  className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl font-black text-xs transition-colors cursor-pointer"
                >
                  닫기
                </button>
              </div>
            </motion.div>
          </div>
        );
      })()}

      {/* Teacher Onboarding Wizard Modal */}
      {isOnboardingOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[230] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-[28px] shadow-2xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
          >
            {/* Header */}
            <div className="px-6 py-5 bg-gradient-to-r from-indigo-600 to-emerald-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center">
                  <Sparkles size={20} />
                </div>
                <div>
                  <h3 className="font-black text-lg tracking-tight">학급출첵 처음 설정 가이드</h3>
                  <p className="text-[11px] text-white/85 font-medium">
                    단계 {onboardingStep} / 3 · 선생님 학급에 맞게 1분 만에 설정하세요
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  try { localStorage.setItem('attendance_onboarding_done_v1', '1'); } catch (_) {}
                  setIsOnboardingOpen(false);
                }}
                className="p-1.5 hover:bg-white/20 rounded-full transition-colors cursor-pointer"
                title="닫기"
              >
                <X size={18} />
              </button>
            </div>

            {/* Step Indicator */}
            <div className="px-6 pt-4 flex items-center gap-2">
              {[
                { step: 1 as const, label: '1. 학급·교육청' },
                { step: 2 as const, label: '2. 학생 명단' },
                { step: 3 as const, label: '3. 내 구글 시트' },
              ].map((item) => (
                <button
                  key={item.step}
                  onClick={() => setOnboardingStep(item.step)}
                  className={cn(
                    "flex-1 py-2 rounded-xl text-xs font-black transition-all cursor-pointer",
                    onboardingStep === item.step
                      ? "bg-indigo-600 text-white shadow-sm"
                      : onboardingStep > item.step
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-slate-100 text-slate-500"
                  )}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-4">
              {onboardingStep === 1 && (
                <div className="space-y-4">
                  <div className="p-3.5 bg-indigo-50/70 border border-indigo-100 rounded-2xl text-xs text-indigo-900 leading-relaxed">
                    <strong>담임 학급</strong>과 <strong>소속 시도교육청</strong>을 설정해 두시면, 나이스 출결 자동입력 시 해당 교육청 포털로 바로 연결됩니다.
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-500 px-1">학년</label>
                      <div className="relative">
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={classInfo.grade}
                          onChange={(e) => setClassInfo(prev => ({ ...prev, grade: Math.max(1, Number(e.target.value) || 1) }))}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-800 text-center focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">학년</span>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-slate-500 px-1">반</label>
                      <div className="relative">
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={classInfo.classNumber}
                          onChange={(e) => setClassInfo(prev => ({ ...prev, classNumber: Math.max(1, Number(e.target.value) || 1) }))}
                          className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl font-black text-slate-800 text-center focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                        />
                        <span className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">반</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-slate-500 px-1">소속 시도교육청</label>
                    <select
                      value={neisOfficeCode}
                      onChange={(e) => setNeisOfficeCode(e.target.value)}
                      className="w-full h-12 px-4 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-slate-700 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="">전국 나이스 포털 (직접 선택)</option>
                      {NEIS_OFFICES.map((office) => (
                        <option key={office.code} value={office.code}>
                          {office.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {onboardingStep === 2 && (
                <div className="space-y-3">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-700 leading-relaxed">
                    우리 반 학생 이름을 <strong>한 줄에 한 명씩</strong> 붙여넣으시면 1번부터 자동으로 번호가 부여됩니다. (나중에 상단 학생 이름 칸을 눌러서도 언제든 수정할 수 있어요.)
                  </div>
                  <textarea
                    rows={7}
                    value={onboardingBulkNames}
                    onChange={(e) => setOnboardingBulkNames(e.target.value)}
                    placeholder={"예시)\n김민수\n이서연\n박지훈\n..."}
                    className="w-full p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-sm font-medium text-slate-800 focus:ring-2 focus:ring-indigo-500 focus:outline-none resize-none"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
                    <span>
                      현재 등록된 학생: <strong className="text-indigo-600">{students.length}명</strong>
                    </span>
                    {onboardingBulkNames.trim() && (
                      <span className="text-emerald-600 font-bold">
                        입력 감지: {onboardingBulkNames.split(/[,|\n]/).map(s => s.trim()).filter(Boolean).length}명
                      </span>
                    )}
                  </div>
                </div>
              )}

              {onboardingStep === 3 && (
                <div className="space-y-4">
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-2">
                    <div className="flex items-center gap-2 text-emerald-800 font-black text-sm">
                      <FileSpreadsheet size={18} className="text-emerald-600" />
                      <span>교사 개인 구글 시트 저장 방식 (안심 보안)</span>
                    </div>
                    <ul className="text-xs text-emerald-900/90 space-y-1.5 list-disc pl-4 leading-relaxed">
                      <li>학생 이름과 출결 기록은 <strong>개발자 서버에 일절 저장되지 않습니다.</strong></li>
                      <li>구글 로그인 시 <strong>선생님 본인의 구글 드라이브</strong>에 <code>[학급출첵]</code> 스프레드시트가 자동 생성되어 안전하게 보관됩니다.</li>
                      <li>학교 PC와 개인 노트북·스마트폰에서 같은 구글 계정으로 로그인하면 내 시트 데이터를 그대로 이어서 쓸 수 있습니다.</li>
                    </ul>
                  </div>

                  {user && spreadsheetId ? (
                    <div className="p-3.5 bg-white border border-emerald-200 rounded-2xl flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <CheckCircle size={18} className="text-emerald-500" />
                        <div className="text-xs">
                          <div className="font-black text-slate-800">구글 시트 연동 완료!</div>
                          <div className="text-[11px] text-slate-500 truncate max-w-[220px]">{spreadsheetTitle || user.email}</div>
                        </div>
                      </div>
                      <a
                        href={getSpreadsheetUrl(spreadsheetId)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 flex items-center gap-1"
                      >
                        <span>시트 열기</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  ) : (
                    <button
                      onClick={async () => {
                        await handleLogin();
                      }}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-black text-sm shadow-lg shadow-emerald-100 flex items-center justify-center gap-2 transition-all cursor-pointer"
                    >
                      <FileSpreadsheet size={18} />
                      <span>구글 로그인하고 내 출결 시트 만들기</span>
                    </button>
                  )}

                  {!isMobile && (
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2 text-xs">
                      <div className="text-slate-600">
                        <strong className="text-slate-800">나이스 자동입력 확장프로그램</strong>이 필요하신가요?
                      </div>
                      <button
                        onClick={() => handleDownloadExtensionZip()}
                        className="px-3 py-1.5 bg-white border border-slate-300 hover:bg-slate-100 rounded-xl font-bold text-slate-700 whitespace-nowrap cursor-pointer"
                      >
                        ZIP 다운로드
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
              {onboardingStep > 1 ? (
                <button
                  onClick={() => setOnboardingStep((prev) => (prev === 3 ? 2 : 1))}
                  className="px-4 py-2.5 bg-white border border-slate-200 text-slate-600 rounded-xl font-bold text-xs hover:bg-slate-100 cursor-pointer"
                >
                  이전
                </button>
              ) : (
                <button
                  onClick={() => {
                    try { localStorage.setItem('attendance_onboarding_done_v1', '1'); } catch (_) {}
                    setIsOnboardingOpen(false);
                  }}
                  className="px-4 py-2.5 text-slate-400 hover:text-slate-600 font-bold text-xs cursor-pointer"
                >
                  건너뛰기
                </button>
              )}

              {onboardingStep < 3 ? (
                <button
                  onClick={() => {
                    if (onboardingStep === 2 && onboardingBulkNames.trim()) {
                      const names = onboardingBulkNames
                        .split(/[,|\n]/)
                        .map((n) => n.trim())
                        .filter((n) => n.length > 0);
                      if (names.length > 0) {
                        const hasExistingCustomNames = students.some((s, idx) => s.name !== `${idx + 1}번 학생`);
                        if (!hasExistingCustomNames || window.confirm(`기존 학생 명단(${students.length}명)을 새로 입력한 ${names.length}명으로 교체할까요?`)) {
                          setStudents(names.map((name, idx) => ({ id: idx + 1, name })));
                          toast.success(`${names.length}명의 학생 명단이 등록되었습니다.`);
                          setOnboardingBulkNames('');
                        }
                      }
                    }
                    setOnboardingStep((prev) => (prev === 1 ? 2 : 3));
                  }}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs shadow-md shadow-indigo-100 cursor-pointer"
                >
                  다음 단계 →
                </button>
              ) : (
                <button
                  onClick={() => {
                    try { localStorage.setItem('attendance_onboarding_done_v1', '1'); } catch (_) {}
                    setIsOnboardingOpen(false);
                    toast.success('초기 설정이 완료되었습니다!');
                  }}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-xs shadow-md shadow-indigo-100 cursor-pointer"
                >
                  학급출첵 시작하기
                </button>
              )}
            </div>
          </motion.div>
        </div>
      )}

      {/* Global Search Results Floating Panel */}
      {isSearchFocused && searchQuery.trim().length > 0 && (
        <>
          <div
            className="fixed inset-0 z-[205] bg-slate-900/15"
            onClick={() => setIsSearchFocused(false)}
          />
          <div className="fixed top-28 sm:top-32 left-1/2 -translate-x-1/2 z-[210] w-[94vw] max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[70vh]">
            {/* Panel Header */}
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Search size={15} className="text-indigo-600 flex-shrink-0" />
                <span className="text-xs font-black text-slate-800 truncate">
                  &ldquo;{searchQuery.trim()}&rdquo; 검색 결과
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 text-[10px] font-black flex-shrink-0">
                  출결 {searchResults.records.length}건
                  {searchResults.memos.length > 0 ? ` · 메모 ${searchResults.memos.length}건` : ''}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {searchResults.records.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const lines = [
                        `[${classInfo.grade}학년 ${classInfo.classNumber}반 "${searchQuery.trim()}" 출결 검색 결과 (${searchResults.records.length}건)]`,
                        ...searchResults.records.map((r) => {
                          const p = r.period !== undefined && r.period !== null
                            ? ` (${typeof r.period === 'number' ? `${r.period}교시` : r.period})`
                            : '';
                          const n = r.note ? ` - ${r.note}` : '';
                          return `• ${r.dateStr} | ${r.studentId}번 ${r.studentName} | ${r.statusLabel}${p}${n}`;
                        }),
                      ];
                      navigator.clipboard.writeText(lines.join('\n'));
                      setSearchCopied(true);
                      toast.success('검색 결과가 클립보드에 복사되었습니다.');
                      setTimeout(() => setSearchCopied(false), 2000);
                    }}
                    className="px-2.5 py-1 bg-white border border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 rounded-lg text-[11px] font-bold text-slate-600 flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {searchCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                    <span>{searchCopied ? '복사됨' : '결과 복사'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsSearchFocused(false)}
                  className="p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 rounded-lg transition-colors cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Panel Body */}
            <div className="overflow-y-auto p-3 space-y-3">
              {searchResults.records.length === 0 && searchResults.memos.length === 0 ? (
                <div className="py-10 text-center text-slate-400 space-y-1">
                  <Search size={24} className="mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-bold text-slate-600">일치하는 출결 기록이나 메모가 없습니다.</p>
                  <p className="text-[11px] text-slate-400">
                    학생 이름, 사유(예: 면접, 체험학습, 독감), 유형(예: 미인정), 날짜(예: 10월)로 검색해 보세요.
                  </p>
                </div>
              ) : (
                <>
                  {searchResults.memos.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-black text-rose-600 uppercase tracking-wider px-1">
                        학생 메모 ({searchResults.memos.length})
                      </div>
                      {searchResults.memos.map((m) => (
                        <button
                          key={`memo-${m.studentId}`}
                          type="button"
                          onClick={() => {
                            setIsSearchFocused(false);
                            setEditingStudentMemo({ studentId: m.studentId, text: m.text });
                          }}
                          className="w-full p-2.5 bg-rose-50/70 hover:bg-rose-100/70 border border-rose-200/80 rounded-xl flex items-center justify-between gap-2 text-left transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="w-6 h-6 rounded-lg bg-rose-500 text-white font-black text-[11px] flex items-center justify-center flex-shrink-0">
                              {m.studentId}
                            </span>
                            <span className="text-xs font-black text-slate-800 flex-shrink-0">{m.studentName}</span>
                            <span className="text-xs text-rose-800 font-medium truncate">{m.text}</span>
                          </div>
                          <span className="text-[10px] font-bold text-rose-500 flex-shrink-0">메모 열기 →</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {searchResults.records.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider px-1 flex items-center justify-between">
                        <span>출결 기록 ({searchResults.records.length}건 · 최신순)</span>
                        <span className="font-semibold text-indigo-500">클릭 시 해당 주간으로 이동</span>
                      </div>
                      {searchResults.records.map((r) => {
                        const dayLabel = r.dateObj ? format(r.dateObj, 'yyyy-MM-dd (eee)', { locale: ko }) : r.dateStr;
                        const periodBadge = r.period !== undefined && r.period !== null
                          ? (typeof r.period === 'number' ? `${r.period}교시` : String(r.period))
                          : '';
                        return (
                          <button
                            key={r.key}
                            type="button"
                            onClick={() => {
                              if (r.dateObj) {
                                setCurrentDate(r.dateObj);
                                toast.info(`${format(r.dateObj, 'yyyy년 M월 d일')} 주간으로 이동했습니다.`);
                              }
                              setIsSearchFocused(false);
                            }}
                            className="w-full p-2.5 bg-white hover:bg-indigo-50/60 border border-slate-200/80 hover:border-indigo-200 rounded-xl flex items-center justify-between gap-2 text-left transition-all cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <span className="text-[11px] font-bold text-slate-500 tabular-nums flex-shrink-0">
                                {dayLabel}
                              </span>
                              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-black flex-shrink-0">
                                {r.studentId}번 {r.studentName}
                              </span>
                              <span className={cn("px-2 py-0.5 rounded-md text-[11px] font-black flex-shrink-0", r.bgColor, r.color)}>
                                {r.statusLabel}{periodBadge ? ` · ${periodBadge}` : ''}
                              </span>
                              {r.note && (
                                <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md truncate max-w-[200px]">
                                  {r.note}
                                </span>
                              )}
                            </div>
                            <ChevronRight size={14} className="text-slate-300 flex-shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Class Info Modal */}
      <ClassInfoModal 
        isOpen={isClassInfoModalOpen}
        onClose={() => setIsClassInfoModalOpen(false)}
        classInfo={classInfo}
        neisOfficeCode={neisOfficeCode}
        onSave={handleSaveClassInfo}
      />
      <MonthlyDocsModal
        isOpen={isMonthlyDocsModalOpen}
        onClose={() => setIsMonthlyDocsModalOpen(false)}
        initialDate={currentDate}
        records={records}
        students={students}
        classInfo={classInfo}
        missingDocKeys={missingDocKeys}
        onToggleMissingDoc={handleToggleMissingDoc}
        onClearMonthMissingDocs={handleClearMonthMissingDocs}
      />
      <footer className="print:hidden w-full border-t border-slate-200/70 bg-white/60 py-3 px-4 mt-4 text-center text-[11px] text-slate-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span>학급출첵 — 교사용 학급 출결 관리 및 나이스(NEIS) 연동 도구 (출결 데이터는 교사 개인 Google 스프레드시트에만 저장됩니다)</span>
          <span className="text-slate-300">|</span>
          <a
            href="./privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 hover:underline font-semibold"
          >
            개인정보 처리방침 (Privacy Policy)
          </a>
        </div>
      </footer>
      <Toaster richColors closeButton position="bottom-right" />
    </div>
  );
}
