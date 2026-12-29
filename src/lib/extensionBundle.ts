// ==============================================================
// 학급출첵 - 나이스(NEIS) 출결 자동입력 확장프로그램 번들
// ==============================================================
import JSZip from 'jszip';

export interface ExtensionFile {
  name: string;
  description: string;
  code: string;
}

export const EXTENSION_MANIFEST_JSON = `{
  "manifest_version": 3,
  "name": "학급출첵 - 나이스(NEIS) 출결 자동입력 확장프로그램",
  "version": "3.6.6",
  "description": "학급출첵 웹앱의 한 달 치 출결 기록을 나이스(NEIS) 4세대 일일출결 화면으로 날짜별 자동 이동하며 일괄 입력하는 확장프로그램입니다.",
  "permissions": [
    "storage",
    "tabs",
    "activeTab",
    "scripting"
  ],
  "host_permissions": [
    "<all_urls>"
  ],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": [
        "*://*.github.io/*",
        "*://*.pages.dev/*",
        "*://*.run.app/*",
        "*://aistudio.google.com/*",
        "*://*.usercontent.goog/*",
        "*://*.googleusercontent.com/*",
        "*://*.web.app/*",
        "*://*.firebaseapp.com/*",
        "*://*.vercel.app/*",
        "*://*.netlify.app/*",
        "http://localhost/*",
        "http://127.0.0.1/*"
      ],
      "js": ["content_custom_app.js"],
      "run_at": "document_start",
      "all_frames": true
    },
    {
      "matches": [
        "*://*.eduptl.kr/*",
        "*://*.neis.go.kr/*",
        "*://*.eduro.go.kr/*",
        "*://*.neisplus.kr/*",
        "*://*.sen.go.kr/*",
        "*://*.pen.go.kr/*",
        "*://*.ice.go.kr/*",
        "*://*.dge.go.kr/*",
        "*://*.gen.go.kr/*",
        "*://*.dje.go.kr/*",
        "*://*.use.go.kr/*",
        "*://*.sje.go.kr/*",
        "*://*.cbe.go.kr/*",
        "*://*.cne.go.kr/*",
        "*://*.jbe.go.kr/*",
        "*://*.jne.go.kr/*",
        "*://*.gbe.go.kr/*",
        "*://*.gne.go.kr/*",
        "*://*.jje.go.kr/*",
        "*://*.kwe.go.kr/*",
        "*://*.goe.go.kr/*"
      ],
      "js": ["content_neis.js"],
      "run_at": "document_idle",
      "all_frames": true
    }
  ],
  "action": {
    "default_popup": "popup.html",
    "default_title": "학급출첵 - 나이스 연동 도우미 (v3.6.6)"
  }
}`;

export const EXTENSION_CONTENT_CUSTOM_APP_JS = `// ==============================================================
// [NEIS AutoSync Extension] 사용자 출결 웹앱 연동 브릿지
// 파일명: content_custom_app.js (버전: 3.6.4 - '깨끗이' 체크박스 단일 클릭 수정)
// ==============================================================

if (!window.__neisCustomAppBridgeLoaded) {
  window.__neisCustomAppBridgeLoaded = true;
  const EXT_VERSION = (() => {
    try {
      return chrome.runtime.getManifest()?.version || '3.6.6';
    } catch (_) {
      return '3.6.6';
    }
  })();
  console.log('%c[NEIS AutoSync Extension] ✅ 학급출첵 웹앱 연동 브릿지 가동 (v' + EXT_VERSION + ')', 'color:#10b981;font-weight:bold;');

  try {
    chrome.storage.local.set({ lastWebAppUrl: window.location.href });
  } catch (e) {}

  const sendPong = () => {
    window.postMessage({
      source: 'NEIS_EXTENSION',
      type: 'PONG_NEIS_EXTENSION',
      version: EXT_VERSION,
      status: 'active'
    }, '*');
  };

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.source !== 'MY_ATTENDANCE_APP') return;

    if (data.type === 'PING_NEIS_EXTENSION') {
      sendPong();
      return;
    }

    if (data.type === 'SYNC_TO_NEIS') {
      const records = data.records || [];
      console.log('%c[NEIS AutoSync Extension] 📥 웹앱으로부터 출결 데이터 수신 완료! (총 ' + records.length + '건)', 'color:#007acc;font-weight:bold;', data);

      if (records.length === 0) {
        alert('동기화할 출결 대상 학생 데이터가 없습니다.');
        return;
      }

      const payloadObj = {
        date: data.date,
        month: data.month,
        mode: data.mode || 'monthly',
        grade: data.grade,
        classNum: data.classNum,
        neisUrl: data.neisUrl,
        records: records
      };

      if (!chrome.runtime?.id) {
        alert('⚠️ 확장 프로그램이 업데이트되었습니다. 원활한 연동을 위해 이 웹페이지(F5)를 한 번 새로고침해 주세요!');
        return;
      }

      try {
        chrome.storage.local.set({
          lastNeisPayload: payloadObj,
          lastTimestamp: Date.now()
        }, () => {
          window.postMessage({
            source: 'NEIS_EXTENSION',
            type: 'SYNC_NEIS_ACK',
            version: EXT_VERSION,
            count: records.length
          }, '*');

          try {
            chrome.runtime.sendMessage({
              action: 'START_NEIS_SYNC',
              payload: payloadObj
            });
          } catch (_) {}
        });
      } catch (err) {
        console.warn('[NEIS Extension] Context invalidated. Please refresh the page.', err);
      }
    }
  });

  sendPong();
  window.addEventListener('DOMContentLoaded', sendPong);
  setTimeout(sendPong, 1000);
}
`;

export const EXTENSION_CONTENT_NEIS_JS = `// ==============================================================
// [NEIS AutoSync Extension] 나이스 4세대 일일출결 자동입력 스크립트
// 파일명: content_neis.js (버전: 3.6.4 - '깨끗이' 체크박스 중복 클릭 버그 수정)
// ==============================================================

if (typeof window.__neisAttendanceInitialized === 'undefined') {
  window.__neisAttendanceInitialized = true;

  // ⚡ 속도 설정 (초고속 모드)
  const SPREAD_WAIT_MS = 300;      // 전교시 자동 확산 대기 시간 (300ms)
  const STUDENT_INTERVAL_MS = 80;  // 학생 간 처리 간격 (80ms)

  // 나이스 그리드 컬럼 매핑 (마감=3, 조회=4, 1교시=5 ~ 10교시=14, 종례=17, 사유=18)
  const PERIOD_MAP = {
    '마감': 3,
    '출결마감': 3,
    '조회': 4,
    '1교시': 5,
    '2교시': 6,
    '3교시': 7,
    '4교시': 8,
    '5교시': 9,
    '6교시': 10,
    '7교시': 11,
    '8교시': 12,
    '9교시': 13,
    '10교시': 14,
    '종례': 17,
    '사유': 18
  };

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  async function waitFor(predicate, timeoutMs = 4000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const res = predicate();
      if (res) return res;
      await sleep(80);
    }
    return null;
  }

  let stopRequested = false;

  function requestStopSync() {
    stopRequested = true;
    try {
      chrome.storage.local.set({ pendingAutoSync: false });
    } catch (_) {}
    showNeisToast('⏹ 사용자 요청으로 자동입력을 중지하고 있습니다...', '#dc2626', false);
  }

  // ESC 키로 언제든 자동입력 즉시 중지 (사용자가 직접 누른 이벤트만 처리)
  window.addEventListener('keydown', (e) => {
    if (e.isTrusted && e.key === 'Escape') {
      const toast = document.getElementById('__neis_autosync_toast');
      if (toast && toast.style.opacity !== '0') {
        requestStopSync();
      }
    }
  });

  // 화면 우측 상단 진행상태 토스트 배너 표시 (진행 중 [⏹ 중지] 버튼 포함)
  function showNeisToast(msg, bg = '#0f172a', showStopBtn = true) {
    let el = document.getElementById('__neis_autosync_toast');
    if (!el) {
      el = document.createElement('div');
      el.id = '__neis_autosync_toast';
      el.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2147483647;padding:12px 16px;border-radius:12px;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Pretendard",sans-serif;font-size:13px;font-weight:700;box-shadow:0 10px 25px rgba(0,0,0,0.25);transition:all 0.2s ease;display:flex;align-items:center;gap:10px;line-height:1.5;max-width:460px;';
      document.body.appendChild(el);
    }
    el.style.background = bg;
    el.style.opacity = '1';
    el.style.pointerEvents = showStopBtn ? 'auto' : 'none';
    el.innerHTML = '';

    const textSpan = document.createElement('span');
    textSpan.style.cssText = 'white-space:pre-line;flex:1;';
    textSpan.textContent = msg;
    el.appendChild(textSpan);

    if (showStopBtn) {
      const stopBtn = document.createElement('button');
      stopBtn.type = 'button';
      stopBtn.textContent = '⏹ 중지';
      stopBtn.title = '자동입력 즉시 중지 (ESC)';
      stopBtn.style.cssText = 'background:#ef4444;color:#fff;border:1px solid rgba(255,255,255,0.35);border-radius:8px;padding:5px 10px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap;flex-shrink:0;';
      stopBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        requestStopSync();
      });
      el.appendChild(stopBtn);
    }
  }

  function hideNeisToast(delayMs = 5000) {
    setTimeout(() => {
      const el = document.getElementById('__neis_autosync_toast');
      if (el) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      }
    }, delayMs);
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // 날짜 포맷 변환 ('2026-10-15' -> '10월 15일')
  function formatKoreanDate(isoDate) {
    const m = String(isoDate || '').match(/^(\\d{4})-(\\d{1,2})-(\\d{1,2})$/);
    if (!m) return isoDate || '해당 날짜';
    return parseInt(m[2], 10) + '월 ' + parseInt(m[3], 10) + '일';
  }

  // 드롭다운 및 일반 버튼용 단순 클릭 (합성 마우스 이벤트 사용 금지)
  function fireClick(el) {
    try { el?.click(); } catch (_) {}
  }

  // 마우스 호버 이벤트 (GNB 상단 드롭다운 서브메뉴 펼침용)
  function fireHover(el) {
    if (!el) return;
    try {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const m = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
      el.dispatchEvent(new PointerEvent('pointerover', { ...m, pointerId: 1, pointerType: 'mouse' }));
      el.dispatchEvent(new PointerEvent('pointerenter', { ...m, pointerId: 1, pointerType: 'mouse' }));
      el.dispatchEvent(new MouseEvent('mouseover', m));
      el.dispatchEvent(new MouseEvent('mouseenter', m));
      el.dispatchEvent(new MouseEvent('mousemove', m));
    } catch (_) {}
  }

  // 나이스 메뉴 및 UI 컴포넌트 전용 정밀 합성 마우스 이벤트 (eXbuilder6 컴포넌트 완벽 호환)
  function fireFullClick(el, isDblClick = false) {
    if (!el) return;
    try {
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      const m = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 };
      el.dispatchEvent(new PointerEvent('pointerdown', { ...m, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 1 }));
      el.dispatchEvent(new MouseEvent('mousedown', { ...m, buttons: 1 }));
      el.dispatchEvent(new PointerEvent('pointerup', { ...m, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0 }));
      el.dispatchEvent(new MouseEvent('mouseup', { ...m, buttons: 0 }));
      el.dispatchEvent(new MouseEvent('click', { ...m, buttons: 0 }));
      if (isDblClick) {
        el.dispatchEvent(new MouseEvent('dblclick', { ...m, buttons: 0 }));
      }
      el.click();
    } catch (_) {
      try { el.click(); } catch (__) {}
    }
  }

  // 나이스 그리드 셀 전용 이벤트 디스패치 (전교시 자동 확산 트리거)
  function fireCellClick(el) {
    if (!el) return;
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const m = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 };
    try {
      el.dispatchEvent(new PointerEvent('pointerdown', { ...m, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 1 }));
      el.dispatchEvent(new MouseEvent('mousedown', { ...m, buttons: 1 }));
      el.dispatchEvent(new PointerEvent('pointerup', { ...m, pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 0 }));
      el.dispatchEvent(new MouseEvent('mouseup', { ...m, buttons: 0 }));
      el.dispatchEvent(new MouseEvent('click', { ...m, buttons: 0 }));
    } catch (_) {
      el.click();
    }
  }

  function getCell(row, periodName) {
    const idx = PERIOD_MAP[periodName];
    let cell = idx !== undefined ? row.querySelector('[data-cellindex="' + idx + '"]') : null;
    if (!cell) {
      const header = Array.from(document.querySelectorAll('[role="columnheader"], .cl-grid-header .cl-grid-cell'))
        .find(h => (h.textContent || '').trim() === periodName);
      if (header) {
        const hCenter = header.getBoundingClientRect().left + header.getBoundingClientRect().width / 2;
        cell = Array.from(row.querySelectorAll('[data-cellindex]')).find(c => {
          const r = c.getBoundingClientRect();
          return Math.abs((r.left + r.width / 2) - hCenter) < 8;
        });
      }
    }
    return cell;
  }

  // 해당 교시 칸에 이미 빗금(/)이나 출결 표기가 있는지 확인
  function hasSlashMark(cell) {
    if (!cell) return false;
    const txt = (cell.textContent || '').trim();
    const aria = (cell.getAttribute('aria-label') || '').trim();
    // 1. 빈 칸, 미마감, 공강, 대시(-) 등은 빗금이 없는 정상 미마감 상태 (절대 빗금으로 오인 금지)
    if (!txt || txt === '미마감' || txt === '공강' || txt === '-') return false;
    // 2. 텍스트나 aria-label에 빗금(/)이 포함된 경우
    if (txt.includes('/') || aria.includes('/')) return true;
    // 3. 결석, 지각, 조퇴, 결과 등 출결 유형 문구가 포함된 경우
    if (/결석|지각|조퇴|결과/.test(txt) || /결석|지각|조퇴|결과/.test(aria)) return true;
    // 4. 셀 내부에 빗금 이미지나 아이콘이 있는 경우
    return !!cell.querySelector('img[src*="slash"], svg, .cl-icon');
  }

  // 학생의 '마감' 칸에 이미 기록(출석인정결석, 미인정지각, 질병조퇴 등)이 존재하는지 확인
  function getClosingStatus(row) {
    if (!row) return '';

    let cell = null;

    // 1. 헤더에서 '마감' 컬럼을 찾아 해당 열의 셀 특정
    const headers = Array.from(document.querySelectorAll('[role="columnheader"], .cl-grid-header .cl-grid-cell'));
    const closingHeader = headers.find(h => {
      const t = (h.textContent || '').replace(/\\s+/g, '').trim();
      return t === '마감' || t === '출결마감' || t === '마감구분';
    });

    if (closingHeader) {
      const hRect = closingHeader.getBoundingClientRect();
      const hCenter = hRect.left + hRect.width / 2;
      cell = Array.from(row.querySelectorAll('[data-cellindex]')).find(c => {
        const r = c.getBoundingClientRect();
        return Math.abs((r.left + r.width / 2) - hCenter) < 14;
      });
    }

    // 2. data-cellindex 인덱스 기반 탐색 (일반적으로 조회(4) 앞인 3 또는 2)
    if (!cell) {
      cell = row.querySelector('[data-cellindex="3"]') || row.querySelector('[data-cellindex="2"]');
    }

    if (!cell) return '';

    // 셀 내용 텍스트 또는 내부 input의 값 추출
    const inp = cell.querySelector('input');
    let val = inp ? (inp.value || '') : '';
    if (!val) {
      val = (cell.textContent || '').trim();
    }
    const clean = val.replace(/\\s+/g, '').trim();

    // 빈칸, '-', '미마감' 등은 아직 마감되지 않은 상태
    if (!clean || clean === '미마감' || clean === '-') return '';

    // 출결 마감 텍스트가 있으면 마감된 것으로 판별
    if (/결석|지각|조퇴|결과|출석인정|인정|질병|미인정|기타|출석/.test(clean)) {
      return clean;
    }

    return clean;
  }

  // 교시 문자열('3교시' 또는 '3')에서 숫자 추출
  function parsePeriodNum(periodStr, fallback = 1) {
    const m = String(periodStr || '').match(/(\\d+)/);
    return m ? parseInt(m[1], 10) : fallback;
  }

  // 현재 화면에 떠 있는 다이얼로그 탐색
  function findVisibleDialogs() {
    const isVisible = el => el && (el.offsetParent !== null || el.offsetHeight > 0);
    return Array.from(document.querySelectorAll('.cl-dialog, .cl-messagebox, [role="dialog"], [role="alertdialog"]'))
      .filter(dlg => isVisible(dlg) && !dlg.classList.contains('cl-calendar'));
  }

  function getDialogText(dlg) {
    if (!dlg) return '';
    return (dlg.textContent || '').replace(/\\s+/g, ' ').trim();
  }

  function clickDialogConfirmBtn(dlg) {
    const isVisible = el => el && (el.offsetParent !== null || el.offsetHeight > 0);
    const btn = Array.from(dlg.querySelectorAll('.cl-button, button, [role="button"]')).find(b => {
      const t = (b.querySelector('.cl-text') || b).textContent?.trim() || '';
      return isVisible(b) && (t === '확인' || t === '예');
    });
    if (btn) {
      btn.focus?.();
      btn.click();
      return true;
    }
    return false;
  }

  function pressOkIfVisible() {
    const dlgs = findVisibleDialogs();
    for (const dlg of dlgs) {
      if (clickDialogConfirmBtn(dlg)) return true;
    }
    return false;
  }

  async function closeDialogIfAny() {
    await sleep(120);
    pressOkIfVisible();
  }

  // ──────────────────────────────────────────────────────────
  // 📅 날짜 변경 및 [조회] 버튼 클릭 (한 달 치 연속 입력용)
  // ──────────────────────────────────────────────────────────
  function findCalendarTrigger() {
    let t = document.querySelector('[aria-label="달력으로 날짜 선택"]');
    if (t && t.tagName !== 'INPUT' && t.offsetParent !== null) return t;

    const hints = ['달력으로', '달력', '캘린더', '날짜 선택'];
    for (const hint of hints) {
      for (const c of document.querySelectorAll('[aria-label*="' + hint + '"]')) {
        if (c.tagName !== 'INPUT' && c.offsetParent !== null) return c;
      }
    }

    for (const di of document.querySelectorAll('.cl-dateinput')) {
      if (di.offsetParent === null) continue;
      const btn = di.querySelector('.cl-button, button, [role="button"], .cl-trigger, .btn-calendar, [class*="calendar"]');
      if (btn && btn.tagName !== 'INPUT' && btn.offsetParent !== null) return btn;
    }
    return null;
  }

  function getCurrentDateDigits() {
    for (const el of document.querySelectorAll('.cl-dateinput input, input.cl-text, input[type="text"]')) {
      if (el.offsetParent === null) continue;
      const v = (el.value || '').replace(/[^0-9]/g, '');
      if (v.length === 8) return v;
    }
    return null;
  }

  async function clickQueryButton() {
    const isVis = el => el && (el.offsetParent !== null || el.offsetHeight > 0);
    const btns = Array.from(document.querySelectorAll('.cl-button, button, [role="button"]'))
      .filter(el => {
        if (!isVis(el) || el.closest('.cl-grid, .cl-dialog, .cl-calendar')) return false;
        const t = ((el.querySelector('.cl-text') || el).textContent || '').replace(/\\s+/g, '');
        return t === '조회' || el.getAttribute('aria-label') === '조회';
      });
    // 화면 상단(검색조건 영역)에 가까운 [조회] 버튼 우선
    btns.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    const btn = btns[0];
    if (!btn) {
      console.warn('   ⚠️ [조회] 버튼을 찾지 못했습니다.');
      return false;
    }
    console.log('   👉 [조회] 버튼 클릭');
    fireFullClick(btn, false);
    await sleep(250);
    // 이전 날짜에서 미저장 상태로 넘어갈 때 "변경된 내역이 있습니다. 조회하시겠습니까?" 팝업 자동 수락
    pressOkIfVisible();
    return true;
  }

  async function navigateToDate(isoDate) {
    if (!isoDate || !/^\\d{4}-\\d{2}-\\d{2}$/.test(isoDate)) return;
    const targetDigits = isoDate.replace(/[^0-9]/g, '');
    const currentDigits = getCurrentDateDigits();

    console.log(\`[navigateToDate] 목표: \${isoDate} (\${targetDigits}), 현재 화면: \${currentDigits}\`);

    const [y, m, d] = isoDate.split('-').map(Number);

    if (currentDigits !== targetDigits) {
      let changed = false;

      // 1순위: 달력 팝업 트리거를 찾아 달력에서 날짜 클릭
      const trigger = findCalendarTrigger();
      if (trigger) {
        fireClick(trigger);
        await sleep(250);
        pressOkIfVisible();

        const popup = await waitFor(() => {
          const p = document.querySelector('.cl-calendar.cl-popup');
          if (!p) return null;
          const st = getComputedStyle(p);
          return (st.visibility !== 'hidden' && st.display !== 'none' && p.offsetHeight > 0) ? p : null;
        }, 3000);

        if (popup) {
          let safety = 24;
          while (safety-- > 0) {
            const headerText = (popup.querySelector('.cl-calendar-header-text')?.textContent || '').trim();
            const match = headerText.match(/(\\d{4})\\D+(\\d{1,2})/);
            if (match) {
              const curY = parseInt(match[1], 10);
              const curM = parseInt(match[2], 10);
              if (curY === y && curM === m) break;
              const goNext = (curY * 12 + curM) < (y * 12 + m);
              const nav = popup.querySelector(goNext ? '[aria-label="다음달"]' : '[aria-label="이전달"]');
              if (!nav) break;
              fireClick(nav);
              await sleep(150);
            } else {
              break;
            }
          }

          const dayPrefix = y + '년 ' + m + '월 ' + d + '일';
          let dayCell = Array.from(popup.querySelectorAll('.cl-calendar-content-day:not(.cl-other-month)'))
            .find(el => {
              const aria = el.getAttribute('aria-label') || '';
              return aria.includes(\`\${m}월 \${d}일\`) || aria.includes(dayPrefix) || (el.textContent || '').trim() === String(d);
            });
          if (!dayCell) {
            dayCell = popup.querySelector('.cl-calendar-content-day[data-value="' + d + '"]:not(.cl-other-month)');
          }

          if (dayCell) {
            fireClick(dayCell);
            await sleep(300);
            changed = true;
          }
        }
      }

      // 2순위 (달력이 안 열린 경우): 날짜 입력칸에 직접 8자리 입력
      if (!changed) {
        for (const el of document.querySelectorAll('.cl-dateinput input, input.cl-text, input[type="text"]')) {
          if (el.offsetParent === null) continue;
          const v = (el.value || '').replace(/[^0-9]/g, '');
          if (v.length === 8) {
            el.focus?.();
            el.value = targetDigits;
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
            el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
            changed = true;
            break;
          }
        }
      }
    }

    // 날짜 변경 후 반드시 [조회] 버튼 클릭하여 해당일 명단 로드
    await clickQueryButton();
    await sleep(900);
    pressOkIfVisible();
    await waitFor(() => document.querySelectorAll('.cl-grid-row, .cl-grid-cell[aria-label*="성명"]').length > 0, 5000);
    await sleep(250);
  }

  // 상단 출결유형 드롭다운 선택
  async function selectType(typeName) {
    const existing = document.querySelector('.cl-combobox-list.cl-popup, [role="listbox"]');
    if (existing && existing.offsetHeight > 0) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      await sleep(150);
    }

    const dd = Array.from(document.querySelectorAll('.cl-combobox, [role="combobox"]'))
      .find(el => {
        if (el.closest('.cl-grid') || el.offsetHeight === 0) return false;
        const aria = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
        return aria.startsWith('출석/결석') || aria.includes('출석/결석') || aria.includes('출결구분') || aria.includes('출결유형');
      });
    if (!dd) throw new Error('출결유형 드롭다운을 찾을 수 없습니다.');

    dd.scrollIntoView({ block: 'nearest' });
    fireClick(dd);
    await sleep(250);

    let popup = document.querySelector('.cl-combobox-list.cl-popup, [role="listbox"], .cl-popup:not(.cl-calendar)');
    if (!popup || popup.offsetHeight === 0) {
      const trigger = dd.querySelector('.cl-trigger, .cl-combobox-trigger, button, [tabindex]');
      if (trigger) {
        fireClick(trigger);
        await sleep(250);
      }
    }

    popup = await waitFor(() => {
      const p = document.querySelector('.cl-combobox-list.cl-popup, [role="listbox"], .cl-popup:not(.cl-calendar)');
      return p && p.offsetHeight > 0 ? p : null;
    }, 3000);

    if (!popup) throw new Error('드롭다운 팝업 열기 실패');

    const findItem = () => {
      for (const el of popup.querySelectorAll('.cl-combobox-item, [role="option"], .cl-text, li')) {
        const txt = (el.textContent || '').replace(/[ \\\\t\\\\r\\\\n]/g, '').trim();
        if (txt === typeName) {
          return el.closest('.cl-combobox-item') || el;
        }
      }
      return null;
    };

    let item = findItem();
    if (!item) {
      const scroller = popup.querySelector('.cl-scrollbar') || popup;
      const maxScroll = scroller.scrollHeight - scroller.clientHeight;
      for (let pos = 0; pos <= maxScroll + 100 && !item; pos += 80) {
        scroller.scrollTop = Math.min(pos, maxScroll);
        await sleep(100);
        item = findItem();
      }
    }

    if (!item) throw new Error('[' + typeName + '] 옵션을 찾지 못했습니다.');
    fireClick(item);
    await sleep(250);
  }

  // 학생 행 찾기 (이름 기준 우선 탐색, 동명이인일 때만 번호로 구분 + 가상 스크롤 대응)
  async function findRow(name, num) {
    const cleanName = String(name || '').trim();
    const findInDOM = () => {
      let cells = Array.from(document.querySelectorAll('.cl-grid-cell[aria-label*="성명"]'))
        .filter(c => (c.textContent || '').trim() === cleanName);

      if (cells.length === 0) {
        cells = Array.from(document.querySelectorAll('[data-rowindex] .cl-grid-cell'))
          .filter(c => (c.textContent || '').trim() === cleanName);
      }

      if (cells.length === 0) return null;

      const rows = cells
        .map(c => c.closest('[data-rowindex]'))
        .filter(Boolean);
      if (rows.length === 0) return null;

      // 동명이인일 때 번호까지 일치하는 행 우선 반환
      if (num) {
        const exactMatch = rows.find(r => {
          const numCell =
            r.querySelector('.cl-grid-cell[aria-label*="번호"]') ||
            r.querySelector('[data-cellindex="0"]') ||
            r.querySelector('[data-cellindex="1"]');
          const numText = (numCell?.textContent || '').trim();
          return parseInt(numText, 10) === Number(num);
        });
        if (exactMatch) return exactMatch;
      }

      // 번호가 달라도(전출입·열 인덱스 차이 등) 이름이 일치하면 바로 반환
      return rows[0];
    };

    let row = findInDOM();
    if (!row) {
      const scroller = document.querySelector('.cl-grid-body .cl-scrollbar') || document.querySelector('.cl-grid .cl-scrollbar');
      if (scroller) {
        for (let pos = 0; pos <= scroller.scrollHeight && !row; pos += 150) {
          scroller.scrollTop = pos;
          await sleep(100);
          row = findInDOM();
        }
      }
    }
    if (!row) throw new Error(cleanName + ' 학생 탐색 실패');
    row.scrollIntoView({ block: 'nearest' });
    return row;
  }

  // ──────────────────────────────────────────────────────────
  // 💾 날짜별 저장 및 "출결마감구분만 존재하거나" 알림창 감지
  // 반환값: { ok: true } 또는 { ok: false, reason: '...' }
  // ──────────────────────────────────────────────────────────
  async function saveDateAndCheckResult(dateLabel) {
    showNeisToast('💾 [' + dateLabel + '] 출결 저장 중...', '#2563eb');
    const saveBtn = Array.from(document.querySelectorAll('.cl-button, button'))
      .find(b => (b.getAttribute('aria-label') === '저장' || (b.textContent || '').trim() === '저장') && b.offsetHeight > 0);
    if (!saveBtn) return { ok: false, reason: '저장 버튼 없음' };

    fireClick(saveBtn);
    await sleep(250);

    // 1단계: 첫 번째 다이얼로그 감지 ("저장하시겠습니까?" 또는 즉시 뜨는 "출결마감구분만 존재하거나..." 경고창)
    let firstDlgText = '';
    for (let i = 0; i < 30; i++) {
      await sleep(150);
      const dlgs = findVisibleDialogs();
      if (dlgs.length > 0) {
        const dlg = dlgs[0];
        firstDlgText = getDialogText(dlg);
        clickDialogConfirmBtn(dlg);

        // 🚨 "출결마감구분만 존재하거나" 등 오류 알림창인지 즉시 판별!
        if (firstDlgText.includes('출결마감구분만 존재하거나') || firstDlgText.includes('교시만 체크되어')) {
          console.warn('   ⚠️ [' + dateLabel + '] 저장 실패 감지: ' + firstDlgText);
          await sleep(300);
          return { ok: false, reason: '교시만 체크된 학생 있음' };
        }
        if (/권한.*없|마감.*불가|오류.*발생|실패|입력하십시오/.test(firstDlgText) && !firstDlgText.includes('저장하시겠습니까')) {
          console.warn('   ⚠️ [' + dateLabel + '] 저장 실패 감지: ' + firstDlgText);
          await sleep(300);
          return { ok: false, reason: firstDlgText };
        }
        break;
      }
    }

    // 만약 "변경된 내역이 없습니다" 등으로 이미 닫힌 경우
    if (firstDlgText.includes('변경된') && firstDlgText.includes('없습니다')) {
      return { ok: true };
    }

    await sleep(500);

    // 2단계: 두 번째 다이얼로그 감지 ("저장되었습니다." 또는 서버 검증 후 뜨는 "출결마감구분만 존재하거나...")
    for (let i = 0; i < 40; i++) {
      await sleep(200);
      const dlgs = findVisibleDialogs();
      if (dlgs.length > 0) {
        const dlg = dlgs[0];
        const secondDlgText = getDialogText(dlg);
        clickDialogConfirmBtn(dlg);

        if (secondDlgText.includes('출결마감구분만 존재하거나') || secondDlgText.includes('교시만 체크되어')) {
          console.warn('   ⚠️ [' + dateLabel + '] 저장 실패 감지 (2차): ' + secondDlgText);
          await sleep(300);
          return { ok: false, reason: '교시만 체크된 학생 있음' };
        }
        if (/권한.*없|마감.*불가|오류.*발생|실패|입력하십시오/.test(secondDlgText) && !/저장.*(되었|완료|성공)/.test(secondDlgText)) {
          console.warn('   ⚠️ [' + dateLabel + '] 저장 실패 감지 (2차): ' + secondDlgText);
          await sleep(300);
          return { ok: false, reason: secondDlgText };
        }

        console.log('   ✅ [' + dateLabel + '] 저장 완료!');
        await sleep(300);
        return { ok: true };
      }
    }

    await sleep(250);
    pressOkIfVisible();
    return { ok: true };
  }

  // ──────────────────────────────────────────────────────────
  // 📊 한 달 치 자동입력 완료 결과 모달 UI (가독성 높은 카드 형태)
  // ──────────────────────────────────────────────────────────
  function showNeisSummaryModal({ totalDays, successDays, failedDates }) {
    const old = document.getElementById('__neis_autosync_modal');
    if (old) old.remove();

    const failedCount = failedDates.length;
    const isAllSuccess = failedCount === 0;

    const overlay = document.createElement('div');
    overlay.id = '__neis_autosync_modal';
    overlay.style.cssText = 'position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(15,23,42,0.65);backdrop-filter:blur(4px);z-index:2147483647;display:flex;align-items:center;justify-content:center;font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Malgun Gothic",sans-serif;box-sizing:border-box;padding:16px;';

    let failedListHtml = '';
    if (!isAllSuccess) {
      failedListHtml = \`
        <div style="margin-top:16px;text-align:left;">
          <div style="font-size:13px;font-weight:800;color:#b45309;margin-bottom:8px;display:flex;align-items:center;gap:6px;">
            <span>⚠️</span> 수동 확인 필요 날짜 (\${failedCount}건)
          </div>
          <div style="max-height:180px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px;">
            \${failedDates.map(f => \`
              <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;">
                <div>
                  <div style="font-size:14px;font-weight:800;color:#92400e;">\${f.korDate}</div>
                  <div style="font-size:12px;color:#b45309;margin-top:2px;">사유: \${escHtml(f.reason || '확인 필요')}</div>
                </div>
                <span style="font-size:11px;font-weight:800;background:#fef3c7;color:#b45309;padding:4px 8px;border-radius:6px;border:1px solid #fcd34d;white-space:nowrap;">
                  확인 필요
                </span>
              </div>
            \`).join('')}
          </div>
          <div style="margin-top:10px;font-size:12px;color:#475569;line-height:1.5;background:#f8fafc;padding:10px 12px;border-radius:10px;border:1px solid #e2e8f0;">
            💡 <strong>안내:</strong> 해당 날짜에 교시만 체크되고 마감구분이 누락된 학생이 있어 나이스에서 저장을 차단했습니다. 나이스 [일별출결관리] 화면에서 해당 날짜를 조회하여 확인해 주세요.
          </div>
        </div>
      \`;
    }

    const modal = document.createElement('div');
    modal.style.cssText = 'background:#ffffff;width:100%;max-width:440px;border-radius:20px;box-shadow:0 25px 50px -12px rgba(0,0,0,0.35);padding:24px;position:relative;box-sizing:border-box;color:#0f172a;';

    modal.innerHTML = \`
      <style>
        @keyframes __neisFadeIn { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }
      </style>
      
      <!-- 헤더 -->
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:16px;">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="font-size:26px;">\${isAllSuccess ? '🎉' : '📊'}</div>
          <div>
            <h2 style="margin:0;font-size:17px;font-weight:800;color:#0f172a;letter-spacing:-0.02em;">
              나이스 자동입력 결과 리포트
            </h2>
          </div>
        </div>
        <button id="__neis_modal_close_x" style="background:none;border:none;font-size:20px;color:#94a3b8;cursor:pointer;padding:4px;line-height:1;">✕</button>
      </div>

      <!-- 요약 통계 카드 그리드 -->
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:12px;">
        <div style="background:#f1f5f9;padding:12px 6px;border-radius:12px;text-align:center;">
          <div style="font-size:11px;font-weight:700;color:#64748b;">전체 날짜</div>
          <div style="font-size:20px;font-weight:900;color:#334155;margin-top:2px;">\${totalDays}<span style="font-size:12px;font-weight:700;">일</span></div>
        </div>
        <div style="background:#ecfdf5;padding:12px 6px;border-radius:12px;text-align:center;border:1px solid #a7f3d0;">
          <div style="font-size:11px;font-weight:700;color:#059669;">저장 성공</div>
          <div style="font-size:20px;font-weight:900;color:#059669;margin-top:2px;">\${successDays}<span style="font-size:12px;font-weight:700;">일</span></div>
        </div>
        <div style="background:\${failedCount > 0 ? '#fef2f2' : '#f8fafc'};padding:12px 6px;border-radius:12px;text-align:center;border:1px solid \${failedCount > 0 ? '#fecaca' : '#e2e8f0'};">
          <div style="font-size:11px;font-weight:700;color:\${failedCount > 0 ? '#dc2626' : '#94a3b8'};">수동 확인</div>
          <div style="font-size:20px;font-weight:900;color:\${failedCount > 0 ? '#dc2626' : '#94a3b8'};margin-top:2px;">\${failedCount}<span style="font-size:12px;font-weight:700;">건</span></div>
        </div>
      </div>

      <!-- 상세 목록 -->
      \${failedListHtml}

      <!-- 하단 버튼 영역 -->
      <div style="display:flex;gap:8px;margin-top:20px;">
        \${!isAllSuccess ? \`
          <button id="__neis_modal_copy_btn" style="flex:1;padding:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;font-size:13px;font-weight:700;color:#334155;cursor:pointer;">
            📋 내역 복사
          </button>
        \` : ''}
        <button id="__neis_modal_confirm_btn" style="flex:2;padding:12px;background:\${isAllSuccess ? '#059669' : '#2563eb'};border:none;border-radius:12px;font-size:13px;font-weight:800;color:#ffffff;cursor:pointer;box-shadow:0 4px 12px \${isAllSuccess ? 'rgba(5, 150, 105, 0.25)' : 'rgba(37, 99, 235, 0.25)'};">
          확인 완료
        </button>
      </div>
    \`;

    overlay.appendChild(modal);
    document.body.appendChild(overlay);

    const closeModal = () => overlay.remove();
    modal.querySelector('#__neis_modal_close_x')?.addEventListener('click', closeModal);
    modal.querySelector('#__neis_modal_confirm_btn')?.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });

    const copyBtn = modal.querySelector('#__neis_modal_copy_btn');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const copyText = \`[나이스 자동입력 결과 리포트]\\n총 \${totalDays}일 중 \${successDays}일 저장 성공 / 수동 확인 \${failedCount}건\\n\\n\` +
          failedDates.map(f => \`• \${f.korDate}: \${f.reason}\`).join('\\n');
        navigator.clipboard.writeText(copyText).then(() => {
          copyBtn.textContent = '✅ 복사 완료!';
          setTimeout(() => { copyBtn.textContent = '📋 내역 복사'; }, 2000);
        });
      });
    }
  }

  // 🧭 안내 배너 표시 및 제거 함수 (화면 상단 고정 가이드)
  function showNeisGuidanceBanner(message, subMessage) {
    let el = document.getElementById('__neis_guidance_banner');
    if (!el) {
      el = document.createElement('div');
      el.id = '__neis_guidance_banner';
      el.style.cssText = 'position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483647;background:linear-gradient(135deg,#0f172a,#1e293b);color:#ffffff;padding:16px 24px;border-radius:18px;box-shadow:0 15px 35px rgba(0,0,0,0.4),0 0 0 2px #3b82f6;font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Malgun Gothic",sans-serif;text-align:center;max-width:540px;box-sizing:border-box;pointer-events:none;line-height:1.4;';
      document.body.appendChild(el);
    }
    el.innerHTML = \`
      <div style="font-size:15px;font-weight:800;color:#60a5fa;margin-bottom:6px;display:flex;align-items:center;justify-content:center;gap:8px;">
        <span style="font-size:18px;">🧭</span> \${message}
      </div>
      <div style="font-size:13px;font-weight:600;color:#f8fafc;line-height:1.5;background:rgba(255,255,255,0.08);padding:10px 14px;border-radius:10px;margin-top:8px;">
        \${subMessage}
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-top:8px;">
        ⚡ [일일출결관리] 화면이 열리면 <strong>자동으로 즉시 출결 입력이 시작</strong>됩니다!
      </div>
    \`;
  }

  function removeNeisGuidanceBanner() {
    const el = document.getElementById('__neis_guidance_banner');
    if (el) el.remove();
  }

  // 🛡️ SwcAuthKit null 오류 방지 가드 (메인 월드 스크립트 주입)
  function injectSwcAuthKitGuard() {
    try {
      const script = document.createElement('script');
      script.textContent = \`
        (function() {
          try {
            if (window.SwcAuthKit && window.SwcAuthKit.prototype && !window.__swcAuthKitGuarded) {
              window.__swcAuthKitGuarded = true;
              const orig = window.SwcAuthKit.prototype.getGrdClsNm;
              window.SwcAuthKit.prototype.getGrdClsNm = function(...args) {
                try {
                  if (!this.grdClsList || !Array.isArray(this.grdClsList)) {
                    return '';
                  }
                  return orig ? orig.apply(this, args) : '';
                } catch(e) {
                  return '';
                }
              };
              console.log('[NEIS AutoSync] 🛡️ SwcAuthKit null-safety guard applied');
            }
          } catch(e) {}
        })();
      \`;
      (document.head || document.documentElement).appendChild(script);
      script.remove();
    } catch (_) {}
  }

  // 🧭 [일일출결관리] 화면 활성화 여부 엄격 판별 함수 (메인화면 오작동 원천 차단)
  function isAttendanceScreenActive() {
    // 1. 상단 출결유형 선택 콤보박스 확인 (가장 명확한 일일출결 화면 고유 식별자)
    const typeDd = Array.from(document.querySelectorAll('.cl-combobox, [role="combobox"]')).find(el => {
      if (el.offsetHeight === 0 || el.closest('.cl-grid')) return false;
      const aria = (el.getAttribute('aria-label') || el.getAttribute('title') || '').trim();
      return aria.startsWith('출석/결석') || aria.includes('출석/결석') || aria.includes('출결구분') || aria.includes('출결유형');
    });
    if (typeDd && typeDd.offsetHeight > 0) return true;

    // 2. 그리드 헤더 셀 중 '1교시' 및 '마감'/'출결마감' 컬럼이 동시에 존재하는지 확인
    const headers = Array.from(document.querySelectorAll('[role="columnheader"], .cl-grid-header .cl-grid-cell, .cl-grid-cell'));
    let hasPeriod1 = false;
    let hasMagam = false;
    for (const h of headers) {
      if (h.offsetHeight === 0) continue;
      const txt = (h.textContent || '').replace(/\\s+/g, '').trim();
      if (txt === '1교시') hasPeriod1 = true;
      if (txt === '출결마감' || txt === '마감') hasMagam = true;
      if (hasPeriod1 && hasMagam) return true;
    }

    // 3. 열려 있는 탭 중 [출결관리] 또는 [일일출결관리] 활성 탭이 있고 날짜 입력칸이 존재하는 경우
    const activeTab = Array.from(document.querySelectorAll('.cl-tabfolder-item.cl-selected, [role="tab"][aria-selected="true"], .cl-tab.cl-selected')).find(t => {
      const txt = (t.textContent || '').replace(/\\s+/g, '').trim();
      return (txt.includes('출결관리') || txt.includes('일일출결')) && !txt.includes('과목별') && !txt.includes('출석부');
    });
    const hasDateInput = !!document.querySelector('.cl-dateinput, input[aria-label*="일자"], input[aria-label*="날짜"]');
    if (activeTab && hasDateInput) return true;

    return false;
  }

  // 🧭 나이스 4세대 정밀 메뉴 이동 함수 (스크린샷 & F12 추적 데이터 100% 반영)
  async function autoNavigateExactNeisSteps() {
    try {
      console.log('[NEIS AutoNav] 🎯 사용자 지정 정밀 네비게이션 시작...');
      injectSwcAuthKitGuard();

      // ── [1단계] 상단 [학급담임] 메뉴 클릭 (담임 권한 키트 활성화) ──
      // 추적 데이터: div.cl-navigationbar-text.cl-text, 부모 .cl-navigationbar-content, 위치 (216, 45)
      const findDamimEl = () => {
        const candidates = Array.from(document.querySelectorAll(
          '.cl-navigationbar-text, .cl-navigationbar-item, .cl-navigationbar-content div, .cl-text, .cl-tabfolder-item, [role="tab"]'
        ));
        return candidates.find(el => {
          if (!el || el.offsetHeight === 0) return false;
          if (el.closest('#__neis_guidance_banner, #__neis_autosync_toast')) return false;
          const r = el.getBoundingClientRect();
          if (r.top > 120) return false; // 상단 헤더 영역 한정 (y <= 120)
          const t = (el.textContent || '').replace(/\\s+/g, '').trim();
          return t.includes('학급담임') || t.includes('담임업무');
        });
      };

      const damimEl = findDamimEl();
      if (damimEl) {
        console.log('   👉 [1단계] 상단 [학급담임] 클릭:', damimEl.textContent.trim());
        fireHover(damimEl);
        fireFullClick(damimEl, false);
        // .cl-navigationbar-item(단일 탭)이 있고 폭이 300px 이하인 경우에만 함께 클릭 (content 전체 바는 절대 클릭 금지!)
        const itemContainer = damimEl.closest('.cl-navigationbar-item');
        if (itemContainer && itemContainer.getBoundingClientRect().width < 300) {
          fireHover(itemContainer);
          fireFullClick(itemContainer, false);
        }
        await sleep(900); // 학급담임 선택 및 좌측 LNB 트리 로드 대기
      }

      // ── [1.5단계] 왼쪽 사이드바에서 [학적] 하위의 [출결관리] 리프 탐색 ──
      const findLeftLeafAttendanceItem = () => {
        // ⚠️ 혹시 현재 왼쪽 사이드바가 [교육활동신청관리] 상태(교외체험학습, 신고서 등)라면 100% 무효 처리!
        const isWrongSidebar = Array.from(document.querySelectorAll('.cl-sidenavigation, .cl-sidenavigation-item, .cl-text')).some(el => {
          if (!el || el.offsetHeight === 0) return false;
          const r = el.getBoundingClientRect();
          if (r.left > 360) return false;
          const t = (el.textContent || '').replace(/\\s+/g, '').trim();
          return t.includes('교외체험학습') || t.includes('결석신고서') || t.includes('신고서관리');
        });

        if (isWrongSidebar) {
          console.log('   ⚠️ 현재 왼쪽 사이드바가 [교육활동신청관리] 상태입니다. [학적] 메뉴로 재전환을 진행합니다.');
          return null;
        }

        const candidates = Array.from(document.querySelectorAll(
          '.cl-sidenavigation-item.cl-leaf, .cl-sidenavigation-item.cl-level-2, .cl-leaf.cl-sidenavigation-item, .cl-level-2.cl-sidenavigation-item, .cl-sidenavigation-item, .cl-text'
        )).filter(el => {
          if (!el || el.offsetHeight === 0) return false;
          if (el.closest('#__neis_guidance_banner, #__neis_autosync_toast')) return false;
          const r = el.getBoundingClientRect();
          // 왼쪽 사이드바 영역 한정 (x < 360, y >= 60)
          if (r.left > 360 || r.top < 60) return false;
          const t = (el.textContent || '').replace(/\\s+/g, '').trim();
          // '출결관리' 또는 '일일출결'을 포함하되, 다른 메뉴(과목별, 현황, 통계, 출석부, 기본학적, 신고서)는 엄격히 제외
          if (!t.includes('출결관리') && !t.includes('일일출결')) return false;
          if (t.includes('과목별') || t.includes('현황') || t.includes('통계') || t.includes('출석부') || t.includes('기본학적') || t.includes('신고서')) return false;
          return true;
        });

        if (candidates.length === 0) return null;

        // 1순위: .cl-leaf 또는 .cl-level-2 또는 .cl-last를 직접 포함하는 사이드바 리프 아이템
        const exactLeaf = candidates.find(el => {
          const item = el.closest('.cl-sidenavigation-item') || el;
          return item.classList.contains('cl-leaf') || item.classList.contains('cl-level-2') || item.classList.contains('cl-last');
        });
        if (exactLeaf) return exactLeaf;

        // 2순위: 2개 이상 매칭 시(상위 폴더 + 하위 리프), 아래쪽(y 좌표가 더 큰 쪽, 약 213px)이 무조건 실제 하위 리프 메뉴!
        if (candidates.length > 1) {
          candidates.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
          return candidates[candidates.length - 1];
        }

        return candidates[0];
      };

      // ── [2단계] 상단 드롭다운 패널에서 [학적] 하위의 [출결관리] 정밀 선택 ──
      // ⚠️ 핵심: 1열의 [교육활동신청관리] 출결관리는 x < 300, y > 300에 위치!
      // 2열의 [학적] 출결관리는 x >= 320 (실제 x ≈ 413), y ≈ 155에 위치하므로 좌표로 100% 필터링!
      const findHakjeokChulgyeol = () => {
        const candidates = Array.from(document.querySelectorAll(
          '.cl-navigationbar-listitem, .cl-navigationbar-listitem .cl-text, .cl-popup .cl-text, .cl-popup .cl-menu-item, [role="menuitem"], .cl-text'
        )).filter(el => {
          if (!el || el.offsetHeight === 0) return false;
          if (el.closest('#__neis_guidance_banner, #__neis_autosync_toast')) return false;
          const r = el.getBoundingClientRect();
          // 상단 드롭다운 패널 영역 한정 (y <= 300, y >= 50)
          if (r.top > 300 || r.top < 50) return false;
          // ⚠️ 1열(교육활동신청관리, x < 320)은 무조건 탈락! [학적] 열은 x >= 320!
          if (r.left < 320) return false;
          const t = (el.textContent || '').replace(/\\s+/g, '').trim();
          if (!t.includes('출결관리')) return false;
          if (t.includes('과목별') || t.includes('현황') || t.includes('통계') || t.includes('출석부') || t.includes('신고서')) return false;
          return true;
        });

        if (candidates.length === 0) return null;

        // 2열 안에서 상단(y좌표가 작은 쪽, y ≈ 155)이 학적의 출결관리
        candidates.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
        return candidates[0];
      };

      // 상단 드롭다운의 [학적] ➔ [출결관리] 실행 (왼쪽 사이드바가 이미 있더라도 확실한 [학적] 전환을 위해 우선 탐색)
      const topSub = findHakjeokChulgyeol();
      if (topSub) {
        console.log('   👉 [2단계] 상단 드롭다운 [학적] ➔ [출결관리 2단계] (x>=320) 클릭:', topSub.textContent.trim());
        const subContainer = topSub.closest('.cl-navigationbar-listitem') || topSub;
        fireHover(subContainer);
        fireHover(topSub);
        fireFullClick(subContainer, false);
        fireFullClick(topSub, false);
        try { subContainer.click(); topSub.click(); } catch (_) {}
        await sleep(1200); // [학적] LNB 서브메뉴 트리 확장 대기
      }

      // ── [3단계] 왼쪽 사이드바에서 [학적] 하위의 [출결관리] 리프 메뉴 탐색 및 단일 클릭 ──
      let leafEl = findLeftLeafAttendanceItem();

      // 만약 여전히 리프 메뉴가 보이지 않고 상위 폴더가 접혀 있다면, 상위 폴더 클릭하여 펼침
      if (!leafEl || leafEl.offsetHeight === 0) {
        const findLeftFolder = () => {
          const candidates = Array.from(document.querySelectorAll(
            '.cl-sidenavigation-item, .cl-sidenavigation-item .cl-text, .cl-sidenavigation .cl-text'
          )).filter(el => {
            if (!el || el.offsetHeight === 0) return false;
            if (el.closest('#__neis_guidance_banner, #__neis_autosync_toast')) return false;
            const r = el.getBoundingClientRect();
            if (r.left > 360 || r.top < 60) return false;
            const t = (el.textContent || '').replace(/\\s+/g, '').trim();
            return t.includes('출결관리') && !t.includes('과목별') && !t.includes('현황') && !t.includes('통계') && !t.includes('출석부') && !t.includes('신고서');
          });
          if (candidates.length === 0) return null;
          candidates.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
          return candidates[0]; // 폴더는 가장 위쪽 (y ≈ 140)
        };

        const folderEl = findLeftFolder();
        if (folderEl) {
          console.log('   👉 [왼쪽 메뉴] [출결관리] 상위 폴더 펼침 클릭:', folderEl.textContent.trim());
          const folderText = folderEl.querySelector('.cl-text') || folderEl;
          fireHover(folderText);
          fireFullClick(folderText, false);
          await sleep(500); // 폴더가 펼쳐지는 애니메이션 대기
          leafEl = findLeftLeafAttendanceItem();
        }
      }

      // ── [3단계] 왼쪽 하위 [출결관리] 리프 메뉴 정밀 단일 클릭 (화면 오픈!) ──
      // 추적 데이터: div.cl-text, 부모 .cl-last.cl-leaf.cl-level-2.cl-sidenavigation-item, 위치 (67, 213)
      if (leafEl) {
        console.log('   👉 [3단계] 왼쪽 메뉴 하위 [출결관리 3단계] 리프 클릭 (화면 오픈):', leafEl.textContent.trim());
        const textEl = leafEl.querySelector('.cl-text') || leafEl;
        const itemContainer = leafEl.closest('.cl-sidenavigation-item') || leafEl;

        fireHover(textEl);
        fireHover(itemContainer);
        // ⚠️ SideNavigation 컨트롤: 단일 클릭(isDblClick = false)으로 정확히 발송
        fireFullClick(textEl, false);
        fireFullClick(itemContainer, false);
        try { textEl.click(); itemContainer.click(); } catch (_) {}

        await sleep(2000); // his_srgaa02_m02 화면 오픈 및 권한 데이터 초기화 대기
        return;
      }
    } catch (err) {
      console.warn('[NEIS AutoNav] 메뉴 자동 이동 중 예외:', err);
    }
  }

  // 🧭 [일일출결관리] 화면 자동 탐색 및 이동 헬퍼 함수
  async function ensureAttendanceScreen() {
    // 1. 이미 일일출결관리 화면이 활성화되어 있다면 즉시 완료
    if (isAttendanceScreenActive()) {
      return true;
    }

    // 2. 이미 열려 있는 탭(TabFolder) 중 [일일출결관리] 또는 [일별출결관리] 탭 확인 (가장 안전)
    const openTabs = Array.from(document.querySelectorAll('.cl-tabfolder-item, [role="tab"], .cl-tabitem, .cl-tab, div, span'));
    const targetTab = openTabs.find(t => {
      if (!t || t.offsetHeight === 0) return false;
      if (t.closest('#__neis_guidance_banner, #__neis_autosync_toast')) return false;
      const txt = (t.textContent || '').replace(/\\s+/g, '');
      return (txt.includes('출결관리') || txt.includes('일일출결') || txt.includes('일별출결')) && !txt.includes('과목별') && !txt.includes('출석부') && !txt.includes('마감') && !txt.includes('신고서');
    });
    if (targetTab) {
      console.log('   👉 열려 있는 탭에서 [출결관리] 탭 발견! 탭 클릭');
      showNeisToast('🧭 열려 있는 [출결관리] 탭으로 전환 중...', '#4f46e5');
      fireFullClick(targetTab, false);
      const gridFound = await waitFor(isAttendanceScreenActive, 4000);
      if (gridFound) {
        showNeisToast('✅ [출결관리] 화면 진입 완료!', '#10b981');
        await sleep(1000);
        return true;
      }
    }

    // 3. 안내 배너 표시
    showNeisGuidanceBanner(
      '[출결관리] 화면으로 자동 이동 중...',
      '1️⃣ 상단 <span style="color:#fde047;font-weight:800;">[학급담임]</span> 클릭<br>' +
      '2️⃣ 상단 드롭다운 <span style="color:#fde047;font-weight:800;">[학적 ➔ 출결관리]</span> 클릭<br>' +
      '3️⃣ 화면 오픈 후 <span style="color:#fde047;font-weight:800;">[날짜 선택 & 조회]</span> 자동 진행!'
    );

    // 4. 전자동 메뉴 이동 실행
    await autoNavigateExactNeisSteps();

    // 5. 화면이 완전히 뜰 때까지 대기 (최대 45초, 미오픈 시 자동 재시도)
    let userGrid = false;
    const startTime = Date.now();
    let retryCount = 0;

    while (Date.now() - startTime < 45000) {
      if (isAttendanceScreenActive()) {
        userGrid = true;
        break;
      }

      // 화면이 아직 안 열렸다면 3초, 7초, 12초 시점에 재시도
      const elapsed = Date.now() - startTime;
      if ((elapsed > 3000 && retryCount === 0) || (elapsed > 7500 && retryCount === 1) || (elapsed > 13000 && retryCount === 2)) {
        retryCount++;
        console.log('   🔄 [자동 재시도 ' + retryCount + '] [학적] 출결관리 재진입 시도');
        await autoNavigateExactNeisSteps();
      }

      await sleep(350);
    }

    removeNeisGuidanceBanner();

    if (userGrid) {
      showNeisToast('✅ [출결관리] 화면 확인 완료! 권한 데이터 초기화 중...', '#10b981');
      await sleep(2000); // ⚠️ SwcAuthKit 담임 권한 AJAX 완료 충분히 대기 (Null 에러 방지)
      return true;
    }

    showNeisToast('⏱️ 대기 시간이 초과되었습니다. 나이스 [출결관리] 화면을 직접 여신 후 다시 시도해 주세요.', '#f59e0b');
    hideNeisToast(5000);
    return false;
  }

  // 셀 1회 클릭 (빗금이 이미 있는 셀은 토글되므로 호출 전에 반드시 확인)
  async function clickCell(cell, settleMs = SPREAD_WAIT_MS) {
    if (!cell) return false;
    cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    await sleep(50);
    fireCellClick(cell);
    await closeDialogIfAny();
    await sleep(settleMs);
    return true;
  }

  // 후보 교시 이름 순서대로 빗금이 없는 첫 셀 반환 (없으면 null)
  function pickUnslashedCell(row, periodNames) {
    for (const name of periodNames) {
      const c = getCell(row, name);
      if (c && !hasSlashMark(c)) return c;
    }
    return null;
  }

  // 학생 1명의 출결 유형별 셀 클릭 로직 (결석/지각/조퇴/결과)
  async function fillStudentAttendance(row, st, who) {
    const closingFallback = async (why) => {
      console.log('   ℹ️ [' + who + '] ' + why + ' → 마감 칸 클릭');
      return clickCell(getCell(row, '마감'));
    };

    if (st.type === '결석') {
      // 전 교시에 이미 빗금이 있으면 마감 칸만, 아니면 종례(없으면 1교시) 1회 클릭으로 전교시 확산
      const allSlashed = Array.from({ length: 7 }, (_, i) => getCell(row, (i + 1) + '교시'))
        .filter(Boolean).every(hasSlashMark);
      if (allSlashed) return closingFallback('이미 전 교시에 빗금이 있음');
      return clickCell(getCell(row, '종례') || getCell(row, '1교시'));
    }

    if (st.type === '지각') {
      const isMorning = String(st.period || '').includes('조회') ||
                        (Array.isArray(st.periods) && st.periods.some(p => String(p).includes('조회')));
      if (isMorning) {
        // ⚠️ '조회' 지각: 1교시 수업은 정상 참여했으므로 오직 '조회' 칸에만 빗금을 그어야 함 (1교시 클릭 절대 금지)
        const cell = getCell(row, '조회');
        if (cell && !hasSlashMark(cell)) {
          return clickCell(cell);
        }
        return closingFallback('조회 칸에 이미 빗금이 있음');
      }

      // 지정 교시부터 앞 교시 → 조회 순으로 빗금 없는 칸 1회 클릭
      const pNum = parsePeriodNum(st.period, 1);
      const order = [];
      for (let p = pNum; p >= 1; p--) order.push(p + '교시');
      order.push('조회');
      const cell = pickUnslashedCell(row, order);
      return cell ? clickCell(cell) : closingFallback('해당 교시들에 이미 빗금이 있음');
    }

    if (st.type === '조퇴') {
      // 지정 교시부터 뒤 교시 → 종례 순으로 빗금 없는 칸 1회 클릭
      const pNum = parsePeriodNum(st.period, 3);
      const order = [];
      for (let p = pNum; p <= 7; p++) order.push(p + '교시');
      order.push('종례');
      const cell = pickUnslashedCell(row, order);
      return cell ? clickCell(cell) : closingFallback('해당 교시들에 이미 빗금이 있음');
    }

    if (st.type === '결과') {
      const names = st.periods.map(p => /교시|조회|종례/.test(String(p)) ? String(p) : (parsePeriodNum(p, 1) + '교시'));
      let clickedAny = false;
      for (const name of names) {
        const cell = getCell(row, name);
        if (!cell || hasSlashMark(cell)) {
          console.log('   ℹ️ [' + who + '] ' + name + '에 이미 빗금이 있어 클릭 생략');
          continue;
        }
        clickedAny = (await clickCell(cell, 220)) || clickedAny;
      }
      if (!clickedAny && !getClosingStatus(row)) return clickCell(getCell(row, '마감'), 150);
      return clickedAny;
    }

    throw new Error('알 수 없는 출결 유형: ' + st.type);
  }

  // 학생 행의 '사유' 칸에 사유 텍스트 입력 (체험학습, 면접, 늦잠 등)
  async function fillStudentNote(row, note, who) {
    if (!note || typeof note !== 'string' || !note.trim()) return;
    const cleanNote = note.trim();
    // 인정, 질병, 미인정 등 출결 구분 단어 자체는 비고 사유가 아니므로 제외
    if (/^(인정|질병|미인정|기타|출석인정|결석|지각|조퇴|결과)$/.test(cleanNote)) return;

    const cell = getCell(row, '사유');
    if (!cell) {
      console.warn('   ⚠️ [' + who + '] 사유 칸을 찾을 수 없음');
      return;
    }

    // 이미 사유가 동일하게 기재되어 있는지 확인
    const currentText = (cell.textContent || '').trim();
    if (currentText.includes(cleanNote)) {
      console.log('   ℹ️ [' + who + '] 사유 칸에 이미 "' + currentText + '" 기재되어 있어 유지');
      return;
    }

    try {
      cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await sleep(40);

      // 더블클릭으로 인라인 에디터 활성화 시도
      fireFullClick(cell, true);
      await sleep(150);

      let input = cell.querySelector('input, textarea') ||
                  document.querySelector('.cl-grid-editor input, .cl-editor input, .cl-grid input[type="text"]') ||
                  (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') ? document.activeElement : null);

      if (!input) {
        // 단일 클릭으로 재시도
        fireFullClick(cell, false);
        await sleep(150);
        input = cell.querySelector('input, textarea') ||
                document.querySelector('.cl-grid-editor input, .cl-editor input, .cl-grid input[type="text"]') ||
                (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA') ? document.activeElement : null);
      }

      if (input) {
        input.focus();
        input.value = cleanNote;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        await sleep(40);
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        input.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        input.blur();
        await sleep(60);
        console.log('   ✍️ [' + who + '] 사유란 입력 완료: "' + cleanNote + '"');
      } else {
        // input이 나타나지 않는 경우 직접 텍스트 설정
        cell.textContent = cleanNote;
        cell.dispatchEvent(new Event('input', { bubbles: true }));
        cell.dispatchEvent(new Event('change', { bubbles: true }));
        console.log('   ✍️ [' + who + '] 사유란 텍스트 설정: "' + cleanNote + '"');
      }
    } catch (e) {
      console.warn('   ⚠️ [' + who + '] 사유란 입력 중 예외: ' + e.message);
    }
  }

  // 출결구분 문자열 정규화 (공백 제거, '출석인정' -> '인정' 통일)
  function normalizeClosingStatus(s) {
    return String(s || '')
      .replace(/[\\s\\u00A0]+/g, '')
      .replace(/출석인정/g, '인정')
      .trim();
  }

  // 나이스 상단 '깨끗이' 체크박스 찾기 (eXbuilder6 .cl-checkbox / input / label 대응)
  function findCleanCheckbox() {
    const isVis = el => el && el.offsetHeight > 0 && el.offsetWidth > 0;
    const candidates = Array.from(document.querySelectorAll('.cl-checkbox, [role="checkbox"], label, .cl-control'))
      .filter(el => {
        if (!isVis(el) || el.closest('.cl-grid, .cl-dialog, .cl-calendar')) return false;
        const txt = (el.textContent || '').replace(/\\s+/g, '').trim();
        const aria = (el.getAttribute('aria-label') || el.getAttribute('title') || '').replace(/\\s+/g, '').trim();
        return txt === '깨끗이' || aria === '깨끗이' || aria.includes('깨끗이');
      });
    // .cl-checkbox 최우선, 화면 상단 우선
    candidates.sort((a, b) => {
      const aScore = a.classList.contains('cl-checkbox') ? 0 : 1;
      const bScore = b.classList.contains('cl-checkbox') ? 0 : 1;
      if (aScore !== bScore) return aScore - bScore;
      return a.getBoundingClientRect().top - b.getBoundingClientRect().top;
    });
    if (candidates.length > 0) return candidates[0];

    // 텍스트 노드가 '깨끗이'인 요소에서 가장 가까운 체크박스 컨테이너 탐색
    const textEl = Array.from(document.querySelectorAll('.cl-text, span, div'))
      .find(el => isVis(el) && !el.closest('.cl-grid') && (el.textContent || '').replace(/\\s+/g, '') === '깨끗이');
    if (textEl) {
      return textEl.closest('.cl-checkbox, [role="checkbox"], label') || textEl;
    }
    return null;
  }

  // '깨끗이' 체크박스의 현재 체크 여부 판별
  function isCleanCheckboxChecked(cb) {
    if (!cb) return false;
    const inp = cb.tagName === 'INPUT' ? cb : cb.querySelector('input[type="checkbox"]');
    if (inp) return !!inp.checked;
    if (cb.getAttribute('aria-checked') === 'true') return true;
    if (cb.classList.contains('cl-checked') || cb.classList.contains('cl-selected') || cb.classList.contains('checked')) return true;
    if (cb.querySelector('.cl-checked, .cl-selected, [aria-checked="true"]')) return true;
    return false;
  }

  // '깨끗이' 체크박스 ON(true) / OFF(false) 설정 (단일 클릭으로 중복 토글 방지)
  async function setCleanCheckbox(wantChecked) {
    const cb = findCleanCheckbox();
    if (!cb) {
      console.warn('   ⚠️ [깨끗이] 체크박스를 찾지 못했습니다.');
      return false;
    }
    if (isCleanCheckboxChecked(cb) === wantChecked) {
      return true;
    }

    const clickTarget = cb.querySelector('.cl-checkbox-icon, input[type="checkbox"]') || cb;

    // 1차: 단일 네이티브 click() 1회 (fireFullClick은 click 이벤트 2회 발생으로 ON→OFF 토글되므로 금지)
    fireClick(clickTarget);
    await sleep(200);

    // 2차: eXbuilder6가 mousedown/mouseup/click 1세트에 반응하는 경우 (중복 click 없음)
    if (isCleanCheckboxChecked(cb) !== wantChecked) {
      fireCellClick(clickTarget);
      await sleep(200);
    }

    // 3차: 컨테이너 자체 단일 클릭
    if (isCleanCheckboxChecked(cb) !== wantChecked && clickTarget !== cb) {
      fireClick(cb);
      await sleep(200);
    }

    const ok = isCleanCheckboxChecked(cb) === wantChecked;
    console.log('   🧹 [깨끗이] 체크 ' + (wantChecked ? 'ON' : 'OFF') + (ok ? ' 완료' : ' (상태 확인 필요)'));
    return ok;
  }

  // '깨끗이' 체크 상태에서 학생의 마감 칸을 1회 클릭하여 기존 출결 초기화
  async function clearStudentAttendance(row, who) {
    console.log('   🧹 [' + who + '] 깨끗이 모드로 마감 칸 클릭...');
    const closingCell = getCell(row, '마감');
    if (closingCell) {
      await clickCell(closingCell, 250);
    } else {
      console.warn('   ⚠️ [' + who + '] 마감 칸을 찾지 못했습니다.');
    }
    await sleep(150);
  }

  // 🚀 통합 실행 메인 함수 (하루 치 & 한 달 치 일괄 입력 모두 지원)
  async function executeNeisAttendanceSync(payload) {
    // 중복 실행 방지 (화면 이동 단계부터 보호)
    if (window.__neisSyncRunning) {
      console.warn('[NEIS AutoSync] ⚠️ 출결 입력 작업이 이미 진행 중입니다.');
      return;
    }
    window.__neisSyncRunning = true;

    try {
      // 🧭 [일일출결관리] 화면 탐색 및 자동 진입
      const isReady = await ensureAttendanceScreen();
      if (!isReady) {
        console.warn('[NEIS AutoSync] [일일출결관리] 화면을 찾지 못해 대기 종료');
        return;
      }

      const records = payload.records || [];
      if (!records.length) return;

      // 1. 날짜별로 레코드 그룹핑 (오름차순 정렬)
      const fallbackDate = payload.date || '';
      const dateBuckets = new Map();
      for (const item of records) {
        const d = (item.date || fallbackDate || '현재날짜').trim();
        if (!dateBuckets.has(d)) dateBuckets.set(d, []);
        dateBuckets.get(d).push(item);
      }

      const sortedDates = Array.from(dateBuckets.keys()).sort();
      const totalDays = sortedDates.length;
      let successDays = 0;
      const failedDates = []; // { date, korDate, reason }

      stopRequested = false;
      console.log('%c[나이스 출결 일괄 자동입력 시작 v3.6.6] (총 ' + totalDays + '일 / ' + records.length + '건)', 'color:#007acc;font-weight:bold;font-size:14px;');

      for (let dayIdx = 0; dayIdx < totalDays; dayIdx++) {
        if (stopRequested) {
          console.warn('⏹ 사용자 중지 요청으로 자동입력을 중단했습니다.');
          showNeisToast('⏹ 자동입력이 중지되었습니다.', '#dc2626', false);
          hideNeisToast(4000);
          break;
        }
        const targetDate = sortedDates[dayIdx];
        const dayRecords = dateBuckets.get(targetDate) || [];
        const korDate = formatKoreanDate(targetDate);
        const dayProgressPrefix = totalDays > 1 ? '[' + (dayIdx + 1) + '/' + totalDays + '일차 · ' + korDate + '] ' : '[' + korDate + '] ';

        console.log('\\n========================================');
        console.log('📅 ' + dayProgressPrefix + '출결 입력 시작 (학생 ' + dayRecords.length + '명)');
        console.log('========================================');

        try {
          // 항상 날짜를 선택(이미 같은 날짜면 생략)하고 반드시 [조회]를 클릭하여 명단을 새로 로드
          showNeisToast('📅 ' + dayProgressPrefix + '날짜 선택 및 [조회] 중...', '#0284c7');
          if (targetDate !== '현재날짜') {
            await navigateToDate(targetDate); // 내부에서 날짜 선택 후 [조회] 클릭
          } else {
            await clickQueryButton();
            await sleep(900);
            pressOkIfVisible();
            await waitFor(() => document.querySelectorAll('.cl-grid-cell[aria-label*="성명"]').length > 0, 5000);
          }

          // 학생 명단이 실제로 로드되었는지 확인 (미로드 시 [조회] 재시도 후 실패 처리)
          const namesLoaded = () => Array.from(document.querySelectorAll('.cl-grid-cell[aria-label*="성명"]')).some(c => (c.textContent || '').trim());
          if (!namesLoaded()) {
            console.log('   🔄 명단 미로드 - [조회] 재클릭');
            await clickQueryButton();
            await sleep(900);
            pressOkIfVisible();
            await waitFor(namesLoaded, 6000);
          }
          if (!namesLoaded()) {
            throw new Error('[조회] 후 학생 명단이 로드되지 않았습니다.');
          }

          // 해당 날짜의 학생들을 출결유형별로 그룹핑
          const groups = new Map();
          for (const item of dayRecords) {
            const sName = item.studentName || item.name || '';
            const sNo = parseInt(item.studentNo || item.number || 0, 10);

            // 대분류: 인정, 질병, 미인정, 기타
            let subType = item.category || item.subType;
            if (!subType || !/^(인정|질병|미인정|기타|출석인정)$/.test(subType)) {
              if (item.reason && /인정/.test(item.reason)) subType = '인정';
              else if (item.reason && /미인정/.test(item.reason)) subType = '미인정';
              else if (item.reason && /기타/.test(item.reason)) subType = '기타';
              else subType = '질병';
            }

            const type = item.type || '결석';
            const prefix = subType === '인정' ? '출석인정' : subType;
            const typeKey = prefix + type;

            // 세부 사유(체험학습, 면접, 늦잠, 병원진료 등)
            const rawNote = item.note || item.reason || '';
            const noteText = /^(인정|질병|미인정|기타|출석인정)$/.test(rawNote.trim()) ? '' : rawNote.trim();

            let rawPeriods = [];
            if (Array.isArray(item.periods) && item.periods.length > 0) {
              rawPeriods = item.periods;
            } else if (item.period !== undefined && item.period !== null) {
              rawPeriods = String(item.period).split(',').map(s => s.trim()).filter(Boolean);
            }

            const defaultFirst = type === '지각'
              ? (String(item.period || '').includes('조회') ? '조회' : '1교시')
              : (type === '조퇴' ? '3교시' : '1교시');
            const firstPeriod = rawPeriods[0] || defaultFirst;

            if (!groups.has(typeKey)) groups.set(typeKey, []);
            groups.get(typeKey).push({
              name: sName,
              number: sNo,
              type,
              subType,
              typeKey,
              period: item.period !== undefined ? item.period : firstPeriod,
              periods: rawPeriods.length > 0 ? rawPeriods : [firstPeriod],
              note: noteText
            });
          }

          let doneInDay = 0;
          const studentIssues = []; // 학생 단위 입력 실패/미반영 목록

          // 1단계: 기존 나이스 마감 기록이 웹앱의 새 유형과 '다른' 학생들을 먼저 탐지하여 일괄 초기화
          const toReset = [];
          for (const [typeKey, students] of groups) {
            const targetNorm = normalizeClosingStatus(typeKey);
            for (const st of students) {
              try {
                const r = await findRow(st.name, st.number);
                const cl = getClosingStatus(r);
                if (cl && normalizeClosingStatus(cl) !== targetNorm) {
                  console.log('   🔄 [' + st.number + '번 ' + st.name + '] 유형 변경 감지: 나이스("' + cl + '") → 웹앱("' + typeKey + '")');
                  toReset.push({ st, row: r, oldStatus: cl, newStatus: typeKey });
                }
              } catch (_) {}
            }
          }

          if (toReset.length > 0) {
            showNeisToast('🧹 ' + dayProgressPrefix + '유형 변경 학생 ' + toReset.length + '명 [깨끗이] 초기화 중...', '#d97706');
            const cleanOn = await setCleanCheckbox(true);
            try {
              if (cleanOn) {
                for (const item of toReset) {
                  const who = item.st.number + '번 ' + item.st.name;
                  try {
                    const row = await findRow(item.st.name, item.st.number).catch(() => item.row);
                    if (row) {
                      await clearStudentAttendance(row, who);
                    }
                  } catch (err) {
                    console.warn('   ⚠️ [' + who + '] 깨끗이 초기화 중 오류: ' + err.message);
                  }
                }
              } else {
                console.warn('   ⚠️ [깨끗이] 체크박스를 활성화하지 못해 직접 덮어쓰기를 시도합니다.');
              }
            } finally {
              // 예외가 발생하더라도 반드시 '깨끗이' 체크를 해제(OFF)
              if (cleanOn) {
                await setCleanCheckbox(false);
                await sleep(150);
              }
            }
          }

          // 2단계: 출결유형별로 그룹 순회하며 입력
          for (const [typeKey, students] of groups) {
            const targetNorm = normalizeClosingStatus(typeKey);
            // 이미 '같은 유형'으로 마감 완료된 학생만 스킵 (다른 유형이었던 학생은 위에서 초기화됨)
            const pendingStudents = [];
            for (const st of students) {
              try {
                const r = await findRow(st.name, st.number);
                const cl = getClosingStatus(r);
                if (cl && normalizeClosingStatus(cl) === targetNorm) {
                  console.log('   ⏭️ [' + st.number + '번 ' + st.name + '] 이미 동일한 유형("' + cl + '")으로 마감되어 있어 스킵합니다.');
                  if (st.note) {
                    fillStudentNote(r, st.note, st.number + '번 ' + st.name).catch(() => {});
                  }
                } else {
                  pendingStudents.push({ st, row: r });
                }
              } catch (err) {
                pendingStudents.push({ st, row: null });
              }
            }

            if (pendingStudents.length === 0) {
              console.log('   ℹ️ "' + typeKey + '" 대상 학생 전원이 이미 동일 유형으로 마감 완료되어 건너뜁니다.');
              continue;
            }

            console.log('📌 [유형 선택] "' + typeKey + '" (대상 ' + pendingStudents.length + '명)');
            await selectType(typeKey);

            for (const { st, row: preRow } of pendingStudents) {
              if (stopRequested) break;
              doneInDay++;
              showNeisToast('⚡ ' + dayProgressPrefix + '입력 중 (' + doneInDay + '/' + dayRecords.length + '): ' + st.number + '번 ' + st.name + ' (' + typeKey + ')', '#4f46e5');
              const who = st.number + '번 ' + st.name;
              try {
                const row = preRow || await findRow(st.name, st.number);

                // 안전 2차 검증: 이미 '같은 유형'으로 마감되어 있으면 스킵
                const finalClosingCheck = getClosingStatus(row);
                if (finalClosingCheck && normalizeClosingStatus(finalClosingCheck) === targetNorm) {
                  console.log('   ⏭️ [' + who + '] 이미 동일 유형("' + finalClosingCheck + '")으로 마감되어 있어 스킵합니다.');
                  if (st.note) {
                    await fillStudentNote(row, st.note, who);
                  }
                  continue;
                }

                await fillStudentAttendance(row, st, who);

                // 사유란(체험학습, 면접 등) 기재
                if (st.note) {
                  await fillStudentNote(row, st.note, who);
                }

                // 입력 검증: 마감 칸에 새 유형이 실제로 반영되었는지 확인
                const fresh = await findRow(st.name, st.number).catch(() => null);
                const applied = fresh ? await waitFor(() => {
                  const cur = getClosingStatus(fresh);
                  return cur && normalizeClosingStatus(cur) === targetNorm ? cur : null;
                }, 1500) : null;
                if (applied) {
                  console.log('   ✅ [' + who + '] ' + typeKey + ' 완료 (마감: ' + applied + ')');
                } else {
                  const actual = fresh ? getClosingStatus(fresh) : '';
                  console.warn('   ⚠️ [' + who + '] ' + typeKey + ' 반영 확인 필요 (현재 마감: ' + (actual || '없음') + ')');
                  studentIssues.push(who + ' (' + typeKey + '): ' + (actual ? '기존 ' + actual + ' 유지됨' : '마감 미반영'));
                }
              } catch (err) {
                console.error('   ❌ [' + who + '] 실패: ' + err.message);
                studentIssues.push(who + ' (' + typeKey + '): ' + err.message);
              }
              if (stopRequested) break;
              await sleep(STUDENT_INTERVAL_MS);
            }
            if (stopRequested) break;
          }

          if (stopRequested) {
            console.warn('⏹ 사용자 중지 요청으로 자동입력을 중단했습니다.');
            showNeisToast('⏹ 자동입력이 중지되었습니다.', '#dc2626', false);
            hideNeisToast(4000);
            break;
          }

          // 해당 날짜 저장 및 "출결마감구분만 존재하거나" 알림창 감지
          const saveRes = await saveDateAndCheckResult(korDate);
          if (saveRes.ok && studentIssues.length > 0) {
            const issueMsg = '일부 학생 확인 필요 - ' + studentIssues.join(' / ');
            console.warn('⚠️ ' + korDate + ' ' + issueMsg);
            failedDates.push({ date: targetDate, korDate, reason: issueMsg, log: issueMsg });
          } else if (saveRes.ok) {
            successDays++;
          } else {
            const failMsg = '⚠️ ' + korDate + ' 저장 실패 (' + saveRes.reason + ')';
            console.warn(failMsg);
            failedDates.push({ date: targetDate, korDate, reason: saveRes.reason, log: failMsg });
            showNeisToast(failMsg + '\\n➡️ 다음 날짜로 계속 진행합니다...', '#d97706');
            await sleep(700);
          }
        } catch (dayErr) {
          const failMsg = '⚠️ ' + korDate + ' 저장 실패 (' + dayErr.message + ')';
          console.error(failMsg);
          failedDates.push({ date: targetDate, korDate, reason: dayErr.message, log: failMsg });
        }
      }

      // 🏁 모든 날짜 완료 후 최종 요약 리포트 모달 표시 (깔끔한 카드 UI)
      showNeisSummaryModal({ totalDays, successDays, failedDates });

      if (failedDates.length === 0) {
        const summary = '🎉 총 ' + totalDays + '일 중 ' + successDays + '일 모두 저장 성공!';
        showNeisToast(summary, '#10b981');
        hideNeisToast(6000);
        console.log('%c' + summary, 'color:#10b981;font-weight:bold;font-size:15px;');
      } else {
        const failedNames = failedDates.map(f => f.korDate).join(', ');
        const summaryTitle = '총 ' + totalDays + '일 중 ' + successDays + '일 저장 성공 / ' + failedNames + ' ' + failedDates.length + '건 수동 확인 필요';
        showNeisToast('⚠️ ' + summaryTitle, '#ea580c');
        hideNeisToast(12000);
        console.warn('📊 [최종 결과] ' + summaryTitle, failedDates);
      }
    } catch (e) {
      showNeisToast('❌ 오류 발생: ' + e.message, '#ef4444');
      hideNeisToast(5000);
    } finally {
      window.__neisSyncRunning = false;
    }
  }

  window.executeNeisAttendanceSyncDirectly = executeNeisAttendanceSync;

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'EXECUTE_NEIS_FILL' && request.payload) {
      executeNeisAttendanceSync(request.payload);
      sendResponse({ status: 'started' });
    }
  });

  // 새로 나이스 창을 열고 로그인했을 때 대기 중이던 자동입력 자동 실행
  try {
    chrome.storage?.local?.get(['pendingAutoSync', 'lastNeisPayload'], (res) => {
      if (res?.pendingAutoSync && res?.lastNeisPayload?.records) {
        chrome.storage.local.remove('pendingAutoSync');
        console.log('[NEIS AutoSync] 🚀 대기 중이던 출결 자동입력 감지, 화면 로드 후 자동 이동 및 입력 시도...');
        setTimeout(() => {
          executeNeisAttendanceSync(res.lastNeisPayload);
        }, 1500);
      }
    });
  } catch (_) {}
}
`;

export const EXTENSION_BACKGROUND_JS = `// ==============================================================
// [NEIS AutoSync Extension] 백그라운드 서비스 워커
// 파일명: background.js (버전: 3.5.1 - [일일출결관리] 화면 정밀 식별 & 상단 가이드 배너)
// ==============================================================

// 전국 4세대 나이스 포털 기본값 (웹앱에서 소속 시도교육청 URL 전달 시 우선 사용)
const DEFAULT_NEIS_URL = 'https://www.neis.go.kr';

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'OPEN_NEIS_TAB') {
    chrome.tabs.query({}, (tabs) => {
      const neisTab = tabs.find(t => {
        const u = (t.url || '').toLowerCase();
        return u.includes('neis.go.kr') || u.includes('dje.go.kr') || u.includes('sen.go.kr') || u.includes('goe.go.kr');
      });
      if (neisTab) {
        chrome.tabs.update(neisTab.id, { active: true });
        if (neisTab.windowId) chrome.windows.update(neisTab.windowId, { focused: true }).catch(() => {});
      } else {
        chrome.tabs.create({ url: DEFAULT_NEIS_URL });
      }
      sendResponse({ ok: true });
    });
    return true;
  }

  if (request.action === 'START_NEIS_SYNC') {
    const payload = request.payload;
    const senderTabId = sender.tab ? sender.tab.id : null;

    chrome.tabs.query({}, (tabs) => {
      const candidateTabs = tabs.filter(tab => {
        if (senderTabId && tab.id === senderTabId) return false;
        const u = (tab.url || '').toLowerCase();
        return u.includes('neis.go.kr') || u.includes('eduptl') || u.includes('eduro') || u.includes('neisplus') ||
               (u.includes('.go.kr') && (
                 u.includes('sen') || u.includes('pen') || u.includes('goe') || u.includes('ice') ||
                 u.includes('dge') || u.includes('gen') || u.includes('dje') || u.includes('use') ||
                 u.includes('sje') || u.includes('cbe') || u.includes('cne') || u.includes('jbe') ||
                 u.includes('jne') || u.includes('gbe') || u.includes('gne') || u.includes('jje') || u.includes('kwe')
               ));
      });

      // 1. 나이스 창이 아예 안 열려 있다면: 자동으로 나이스 창을 띄우고 데이터 보관
      if (candidateTabs.length === 0) {
        const targetNeisUrl = (payload && payload.neisUrl) || DEFAULT_NEIS_URL;
        chrome.storage.local.set({ lastNeisPayload: payload, pendingAutoSync: true }, () => {
          chrome.tabs.create({ url: targetNeisUrl }, (newTab) => {
            if (senderTabId) {
              chrome.scripting.executeScript({
                target: { tabId: senderTabId },
                func: () => alert('🌐 나이스(NEIS) 창을 자동으로 열었습니다.\\n\\n인증서 로그인을 완료하시면 확장 프로그램이 [일일출결관리] 화면으로 자동 이동하여 출결 입력을 이어서 진행합니다!')
              }).catch(() => {});
            }
          });
        });
        sendResponse({ status: 'opened_neis_tab' });
        return;
      }

      // 2. 이미 나이스 창이 열려 있다면: 해당 탭으로 전환 후 자동 이동 & 입력 실행
      const targetTab = candidateTabs.find(t => t.active) || candidateTabs[0];
      chrome.tabs.update(targetTab.id, { active: true });
      if (targetTab.windowId) {
        chrome.windows.update(targetTab.windowId, { focused: true }).catch(() => {});
      }

      chrome.tabs.sendMessage(targetTab.id, {
        source: 'NEIS_EXTENSION',
        action: 'EXECUTE_NEIS_FILL',
        payload: payload
      }).catch(() => {
        chrome.scripting.executeScript({
          target: { tabId: targetTab.id, allFrames: true },
          files: ['content_neis.js']
        }).then(() => {
          setTimeout(() => {
            chrome.tabs.sendMessage(targetTab.id, {
              source: 'NEIS_EXTENSION',
              action: 'EXECUTE_NEIS_FILL',
              payload: payload
            }).catch(() => {});
          }, 400);
        }).catch(() => {});
      });

      sendResponse({ status: 'started', targetTabId: targetTab.id });
    });
    return true;
  }
});
`;

export const EXTENSION_POPUP_HTML = `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8">
  <title>학급출첵 나이스 도우미</title>
  <style>
    body { width: 320px; font-family: -apple-system, BlinkMacSystemFont, "Pretendard", sans-serif; margin: 0; padding: 16px; background: #f8fafc; color: #1e293b; }
    .header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
    h1 { font-size: 15px; margin: 0; font-weight: 800; }
    .badge { padding: 2px 8px; border-radius: 9999px; font-size: 11px; font-weight: bold; background: #e0e7ff; color: #4338ca; }
    .card { background: white; border-radius: 12px; padding: 12px; margin-bottom: 12px; border: 1px solid #e2e8f0; }
    .btn { display: block; width: 100%; box-sizing: border-box; padding: 11px; text-align: center; border-radius: 10px; font-size: 13px; font-weight: 800; border: none; cursor: pointer; }
    .btn-primary { background: #10b981; color: white; margin-bottom: 8px; }
    .btn-secondary { background: #4f46e5; color: white; }
    #resultBox { display: none; font-size: 12px; font-weight: bold; padding: 8px 10px; border-radius: 8px; margin-bottom: 10px; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <h1>⚡ 학급출첵 나이스 도우미</h1>
    <span class="badge" id="extVersion">v3.6.6</span>
  </div>
  <div id="resultBox"></div>
  <div class="card">
    <div style="font-size:12px; display:flex; justify-content:space-between; margin-bottom:6px;">
      <span>연동 상태:</span>
      <span style="font-weight:bold; color:#10b981;">🟢 정상 가동 중</span>
    </div>
    <div style="font-size:12px; display:flex; justify-content:space-between;">
      <span>대기 중인 출결:</span>
      <span id="payloadCount" style="font-weight:bold; color:#4f46e5;">확인 중...</span>
    </div>
  </div>
  <button class="btn btn-primary" id="directSyncBtn">⚡ 현재 탭(나이스)에 즉시 자동입력</button>
  <button class="btn" id="openNeisBtn" style="background:#0284c7; color:white; margin-bottom:8px;">🌐 나이스(NEIS) 열기</button>
  <button class="btn btn-secondary" id="openAppBtn">출결 웹앱 열기</button>
  <script src="popup.js"></script>
</body>
</html>`;

export const EXTENSION_POPUP_JS = `const payloadCountEl = document.getElementById('payloadCount');
const directSyncBtn = document.getElementById('directSyncBtn');
const openAppBtn = document.getElementById('openAppBtn');
const resultBox = document.getElementById('resultBox');
const extVersionEl = document.getElementById('extVersion');
if (extVersionEl && chrome.runtime?.getManifest) {
  extVersionEl.textContent = 'v' + chrome.runtime.getManifest().version;
}

let cachedPayload = null;

chrome.storage.local.get(['lastNeisPayload'], (res) => {
  if (res.lastNeisPayload && res.lastNeisPayload.records) {
    cachedPayload = res.lastNeisPayload;
    const label = res.lastNeisPayload.month || res.lastNeisPayload.date || '일괄';
    payloadCountEl.textContent = label + ' (총 ' + res.lastNeisPayload.records.length + '건)';
    payloadCountEl.style.color = '#10b981';
  } else {
    payloadCountEl.textContent = '데이터 없음 (웹앱 전송 필요)';
    payloadCountEl.style.color = '#94a3b8';
  }
});

directSyncBtn.addEventListener('click', () => {
  if (!cachedPayload || !cachedPayload.records || cachedPayload.records.length === 0) {
    showMsg('⚠️ 웹앱에서 먼저 [⚡ 나이스 자동입력]을 눌러 데이터를 전송해 주세요.', '#ef4444');
    return;
  }

  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    if (!tabs || tabs.length === 0) return;
    const currentTab = tabs[0];
    directSyncBtn.textContent = '입력 처리 중...';
    directSyncBtn.disabled = true;

    chrome.tabs.sendMessage(currentTab.id, {
      source: 'NEIS_EXTENSION',
      action: 'EXECUTE_NEIS_FILL',
      payload: cachedPayload
    }).then(() => {
      directSyncBtn.textContent = '⚡ 현재 탭(나이스)에 즉시 자동입력';
      directSyncBtn.disabled = false;
      showMsg('🎉 총 ' + cachedPayload.records.length + '건 자동입력 요청 완료!', '#10b981');
    }).catch(err => {
      directSyncBtn.textContent = '⚡ 현재 탭(나이스)에 즉시 자동입력';
      directSyncBtn.disabled = false;
      showMsg('오류: 나이스 [일별출결관리] 화면인지 확인하세요.', '#ef4444');
    });
  });
});

const openNeisBtn = document.getElementById('openNeisBtn');
if (openNeisBtn) {
  openNeisBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'OPEN_NEIS_TAB' });
  });
}

openAppBtn.addEventListener('click', () => {
  chrome.storage.local.get(['lastWebAppUrl'], (res) => {
    const targetUrl = res.lastWebAppUrl || 'https://gugeosam-code.github.io/neis_attendance_teacher/';
    chrome.tabs.create({ url: targetUrl });
  });
});

function showMsg(text, color) {
  resultBox.style.display = 'block';
  resultBox.style.backgroundColor = color === '#10b981' ? '#ecfdf5' : '#fef2f2';
  resultBox.style.color = color;
  resultBox.textContent = text;
}
`;

export const EXTENSION_README_MD = `# 학급출첵 - 나이스(NEIS) 4세대 자동입력 크롬 확장프로그램

## 📌 설치 방법
1. 다운로드받은 zip 파일의 압축을 풉니다.
2. 크롬 브라우저에서 \\\`chrome://extensions\\\` 로 이동합니다.
3. 우측 상단 **[개발자 모드]**를 켭니다.
4. 좌측 상단 **[압축해제된 확장 프로그램을 로드합니다]**를 눌러 폴더를 선택합니다.
`;

export const ALL_EXTENSION_FILES: ExtensionFile[] = [
  { name: 'manifest.json', description: '확장 프로그램 매니페스트', code: EXTENSION_MANIFEST_JSON },
  { name: 'content_custom_app.js', description: '웹앱 연동 브릿지', code: EXTENSION_CONTENT_CUSTOM_APP_JS },
  { name: 'content_neis.js', description: '나이스 4세대 자동입력', code: EXTENSION_CONTENT_NEIS_JS },
  { name: 'background.js', description: '서비스 워커', code: EXTENSION_BACKGROUND_JS },
  { name: 'popup.html', description: '팝업 UI', code: EXTENSION_POPUP_HTML },
  { name: 'popup.js', description: '팝업 스크립트', code: EXTENSION_POPUP_JS },
  { name: 'README.md', description: '설명서', code: EXTENSION_README_MD }
];

export async function downloadExtensionZip(): Promise<void> {
  const zip = new JSZip();
  ALL_EXTENSION_FILES.forEach(file => {
    zip.file(file.name, file.code);
  });
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'neis_attendance_extension.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
