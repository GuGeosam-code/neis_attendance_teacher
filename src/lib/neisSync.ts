export interface NeisAttendanceItem {
  id?: string;
  studentNo: number;         // 학생 번호 (숫자)
  studentName: string;       // 학생 이름 (문자열)
  date: string;              // 'YYYY-MM-DD'
  type: '결석' | '지각' | '조퇴' | '결과' | '출석인정';
  subType?: '질병' | '인정' | '미인정' | '기타';
  period?: number | string;  // 대상 교시 단일 지정 (예: 2, '2교시', '조회')
  periods?: (number | string)[]; // 대상 교시 배열
  reason?: string;           // 세부 사유
  note?: string;             // 세부 사유 (체험학습, 늦잠, 면접 등)
  grade?: number;            // 학년 (예: 3)
  classNum?: number;         // 반 (예: 2)
  allDay?: boolean;          // 종일 여부 (결석 등)
}

// 1. [나이스로 자동입력] 버튼 클릭 시 호출
export function syncAttendanceWithNeis(
  attendanceList: NeisAttendanceItem[],
  meta?: { grade?: number; classNum?: number; date?: string; mode?: string; month?: string; neisUrl?: string }
) {
  const payload = attendanceList.map(item => {
    const isAbsence = item.type === '결석';
    const subType = item.subType || '질병';
    const type = item.type;
    const fullType = `${subType} ${type}`;

    const isMorningTardy = item.period === '조회' || (Array.isArray(item.periods) && item.periods.includes('조회'));

    const effectivePeriods = (item.periods && item.periods.length > 0)
      ? item.periods
      : (isAbsence ? [1, 2, 3, 4, 5, 6] : (isMorningTardy ? ['조회'] : [1]));

    const singlePeriod = item.period !== undefined
      ? item.period
      : (effectivePeriods.length > 0 ? effectivePeriods[effectivePeriods.length - 1] : 1);

    const noteText = item.note || item.reason || '';

    return {
      id: item.id || `att-${Date.now()}-${item.studentNo}`,
      studentNo: item.studentNo,
      studentNumber: item.studentNo,
      number: item.studentNo,
      studentName: item.studentName,
      name: item.studentName,
      date: item.date,
      type: type,
      subType: subType,
      fullType: fullType,
      category: subType,
      kind: type,
      period: singlePeriod,
      periods: effectivePeriods,
      allDay: isAbsence,
      reason: noteText,
      note: noteText,
      grade: item.grade || meta?.grade || 1,
      classNum: item.classNum || meta?.classNum || 1
    };
  });

  const selectedDate = meta?.date || payload[0]?.date || '';
  const currentMonth = meta?.month || selectedDate.slice(0, 7) || '';

  const messageData = {
    source: 'MY_ATTENDANCE_APP',
    type: 'SYNC_TO_NEIS',
    mode: meta?.mode || (meta?.month ? 'monthly' : 'daily'),
    month: currentMonth,
    date: selectedDate,
    grade: meta?.grade || payload[0]?.grade || 1,
    classNum: meta?.classNum || payload[0]?.classNum || 1,
    neisUrl: meta?.neisUrl || 'https://www.neis.go.kr',
    records: payload
  };

  console.log('[출결 앱 -> 확장 프로그램 전송 데이터]:', messageData);

  // 모든 프레임 계층(window, parent, top)에 동시 전송 및 CustomEvent 발생
  window.postMessage(messageData, '*');
  try {
    window.dispatchEvent(new CustomEvent('SYNC_TO_NEIS', { detail: messageData }));
  } catch (e) {}
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(messageData, '*');
    }
  } catch (e) {}
  try {
    if (window.top && window.top !== window) {
      window.top.postMessage(messageData, '*');
    }
  } catch (e) {}

  try {
    localStorage.setItem('last_neis_sync_payload', JSON.stringify(messageData));
  } catch (e) {}

  return payload;
}

// 확장 프로그램 설치 및 활성화 상태 점검 핑
export function pingNeisExtension() {
  const pingData = {
    source: 'MY_ATTENDANCE_APP',
    type: 'PING_NEIS_EXTENSION'
  };
  window.postMessage(pingData, '*');
  try {
    window.dispatchEvent(new CustomEvent('PING_NEIS_EXTENSION', { detail: pingData }));
  } catch (e) {}
  try {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(pingData, '*');
    }
  } catch (e) {}
  try {
    if (window.top && window.top !== window) {
      window.top.postMessage(pingData, '*');
    }
  } catch (e) {}
}

// 나이스 콘솔 즉시실행 원클릭 코드 생성기 (교시별 체크박스 + 조회/종례 + 사유 완벽 지원)
export function generateNeisConsoleScript(records: NeisAttendanceItem[]): string {
  const jsonStr = JSON.stringify(records);
  return `(() => {
  const recs = ${jsonStr};
  console.log('%c[학급출첵 v3.3.0] 나이스(NEIS) 출결 자동입력 시작 (%d건)', 'background:#4f46e5;color:white;font-weight:bold;padding:4px 8px;border-radius:4px;', recs.length);

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // 모든 프레임 및 iframe 문서 탐색
  const getAllDocs = (root) => {
    const list = [root];
    const visit = (d) => {
      try {
        const frames = Array.from(d.querySelectorAll('iframe, frame'));
        frames.forEach(f => {
          try {
            if (f.contentDocument && !list.includes(f.contentDocument)) {
              list.push(f.contentDocument);
              visit(f.contentDocument);
            }
          } catch(e) {}
        });
      } catch(e) {}
    };
    visit(root);
    return list;
  };

  const docs = getAllDocs(document);
  console.log('[학급출첵] 탐색된 나이스 프레임 문서 수:', docs.length);

  // 상단 조회바 및 장기결석 버튼 오클릭 방지
  const isForbidden = (el) => {
    if (!el) return true;
    try {
      if (el.closest && el.closest('#udcswcdti1, [id*="udcswcdti"], [id*="udcSwcDti"]')) return true;
      const txt = (el.textContent || '').trim();
      if (/장기|연속|정원외|저장|출력/i.test(txt) && el.tagName === 'BUTTON') return true;
    } catch(e) { return false; }
    return false;
  };

  // 안전 클릭 (eXbuilder6 및 네이티브 DOM 호환)
  const triggerClick = (el, win) => {
    if (!el) return;
    try {
      const opts = { bubbles: true, cancelable: true, view: win || window };
      el.dispatchEvent(new MouseEvent('pointerdown', opts));
      el.dispatchEvent(new MouseEvent('mousedown', opts));
      el.dispatchEvent(new MouseEvent('pointerup', opts));
      el.dispatchEvent(new MouseEvent('mouseup', opts));
      el.dispatchEvent(new MouseEvent('click', opts));
    } catch(e) {}
  };

  // 체크박스 또는 토글 셀 안전 체크 함수
  const checkCell = (cell, win) => {
    if (!cell) return false;
    try {
      // 1. 네이티브 input[type="checkbox"]
      const chk = cell.querySelector('input[type="checkbox"]');
      if (chk) {
        if (!chk.checked) {
          chk.checked = true;
          chk.dispatchEvent(new Event('input', { bubbles: true }));
          chk.dispatchEvent(new Event('change', { bubbles: true }));
          chk.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        }
        cell.style.backgroundColor = '#dcfce7';
        return true;
      }
      // 2. eXbuilder6 .cl-checkbox / [role="checkbox"]
      const clChk = cell.querySelector('.cl-checkbox, .cl-check, [role="checkbox"]');
      if (clChk) {
        triggerClick(clChk, win);
        cell.style.backgroundColor = '#dcfce7';
        return true;
      }
      // 3. 토글 텍스트 셀 (클릭 시 '/' 표시되는 셀)
      const txt = (cell.textContent || '').trim();
      if (!txt || txt === '미마감' || txt === '마감' || txt === '-' || txt === 'X' || txt === ' ') {
        const inner = cell.querySelector('.cl-text, span, div') || cell;
        triggerClick(inner, win);
      }
      cell.style.backgroundColor = '#dcfce7';
      return true;
    } catch(e) {
      return false;
    }
  };

  (async () => {
    let count = 0;
    const processedStudents = [];

    for (const doc of docs) {
      const win = doc.defaultView || window;

      // 브라우저 기본 alert 가로채서 멈춤 현상 방지
      const origAlert = win.alert;
      win.alert = (msg) => { console.log('[나이스 알림 가로챔]:', msg); return true; };

      // 그리드 헤더 셀 수집
      const headerEls = Array.from(doc.querySelectorAll('.cl-grid-header .cl-grid-cell, thead th, thead td, [role="columnheader"]'))
        .filter(h => !isForbidden(h));

      for (const rec of recs) {
        const sName = (rec.studentName || '').trim();
        const sNo = parseInt(rec.studentNo || 0, 10);
        const subType = rec.subType || '질병';
        const type = rec.type || '지각';
        const fullType = subType + ' ' + type;
        const reason = rec.reason || '';

        if (processedStudents.includes(sName)) continue;

        // A. 학생 이름 요소 탐색 (정확히 학생 이름과 일치하는 셀)
        const nameMatches = Array.from(doc.querySelectorAll('.cl-grid-cell, td, div.cl-text, span, div, a'))
          .filter(el => !isForbidden(el) && (el.textContent || '').trim() === sName);
        if (nameMatches.length === 0) continue;

        // B. 학생 행(Row) 및 모든 셀 수집
        let targetRow = null;
        let targetCells = [];

        for (const nameEl of nameMatches) {
          const parentRow = nameEl.closest('.cl-grid-row, .cl-grid-body-row, .cl-grid-detail, .cl-row, tr, [role="row"]');
          if (parentRow && !isForbidden(parentRow)) {
            targetRow = parentRow;
            targetCells = Array.from(parentRow.querySelectorAll('.cl-grid-cell, td, div[role="gridcell"]')).filter(c => !isForbidden(c));
            break;
          }
        }

        if (targetCells.length === 0 && nameMatches.length > 0) {
          const nameRect = nameMatches[0].getBoundingClientRect();
          targetCells = Array.from(doc.querySelectorAll('.cl-grid-cell'))
            .filter(c => !isForbidden(c) && Math.abs(c.getBoundingClientRect().top - nameRect.top) <= 4);
        }

        if (targetCells.length === 0) continue;

        // C. 학생 이름 컬럼 인덱스 찾기
        let nameIdx = -1;
        for (let i = 0; i < targetCells.length; i++) {
          const t = (targetCells[i].textContent || '').trim();
          if (t === sName) { nameIdx = i; break; }
        }
        if (nameIdx === -1) {
          for (let i = 0; i < targetCells.length; i++) {
            const t = (targetCells[i].textContent || '').trim();
            if (t.includes(sName)) { nameIdx = i; break; }
          }
        }
        if (nameIdx === -1) nameIdx = 2; // 통상 [선택(0)], [번호(1)], [성명(2)]

        // D. 컬럼 매핑 (X좌표 중심정렬 + 순서형 인덱스 폴백)
        const colMap = {};

        // 1) 헤더 X좌표 중심 기준 매핑
        targetCells.forEach((c, idx) => {
          if (idx <= nameIdx) return; // 학생 이름 및 이전 열은 절대 출결셀로 매핑하지 않음 (장기결석 팝업 원천 차단)
          const cRect = c.getBoundingClientRect();
          if (cRect.width === 0) return;
          const cMid = cRect.left + cRect.width / 2;

          let bestH = null;
          let minDiff = 999999;
          for (const h of headerEls) {
            const hRect = h.getBoundingClientRect();
            if (hRect.width === 0) continue;
            const hMid = hRect.left + hRect.width / 2;
            const diff = Math.abs(cMid - hMid);
            if (diff < minDiff) {
              minDiff = diff;
              bestH = h;
            }
          }

          const hText = bestH && minDiff <= 35 ? (bestH.textContent || '').trim().replace(/\\s+/g, '') : '';
          if (/조회|조/.test(hText)) colMap['조회'] = c;
          else if (/종례|종/.test(hText)) colMap['종례'] = c;
          else if (/마감|출결마감|출결구분/.test(hText)) colMap['마감'] = c;
          else if (/사유|비고/.test(hText)) colMap['사유'] = c;
          for (let p = 1; p <= 8; p++) {
            if (new RegExp('(제)?' + p + '(교시)?', 'i').test(hText)) {
              colMap[p + '교시'] = c;
            }
          }
        });

        // 2) 인덱스 기반 안전 폴백 (헤더 매칭 불일치 시 100% 보장)
        const hasJohae = headerEls.some(h => (h.textContent || '').includes('조회')) || !!colMap['조회'];
        const afterNameCells = targetCells.slice(nameIdx + 1);

        if (hasJohae) {
          // [조회], [1교시], [2교시], [3교시], [4교시], [5교시], [6교시], [종례], ...
          if (!colMap['조회'] && afterNameCells.length > 0) colMap['조회'] = afterNameCells[0];
          for (let p = 1; p <= 7; p++) {
            if (!colMap[p + '교시'] && afterNameCells.length > p) {
              colMap[p + '교시'] = afterNameCells[p];
            }
          }
          if (!colMap['종례'] && afterNameCells.length >= 8) {
            colMap['종례'] = afterNameCells[7]; // 6교시 다음
          }
        } else {
          // [1교시], [2교시], [3교시], [4교시], [5교시], [6교시], ...
          for (let p = 1; p <= 7; p++) {
            if (!colMap[p + '교시'] && afterNameCells.length >= p) {
              colMap[p + '교시'] = afterNameCells[p - 1];
            }
          }
        }

        // 사유/비고 셀 폴백 (행 맨 마지막 셀)
        if (!colMap['사유'] && afterNameCells.length > 0) {
          colMap['사유'] = afterNameCells[afterNameCells.length - 1];
        }

        // E. [출결 입력 단계 1] 학생 칼럼의 [마감] 칸 클릭 -> [출결마감구분] 팝업에서 종류, 구분 선택 후 [적용]
        let magamCell = colMap['마감'];
        if (!magamCell) {
          for (let i = nameIdx + 1; i < targetCells.length; i++) {
            const txt = (targetCells[i].textContent || '').trim();
            if (txt === '미마감' || txt === '마감') {
              magamCell = targetCells[i];
              break;
            }
          }
        }
        if (!magamCell && targetCells.length > nameIdx + 2) {
          magamCell = targetCells[targetCells.length - 2];
        }

        if (magamCell) {
          magamCell.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          const clickTarget = magamCell.querySelector('.cl-button, button, .cl-text, span') || magamCell;
          triggerClick(clickTarget, win);
          await sleep(250);

          // [출결마감구분] 팝업 대기 및 탐색
          let modal = null;
          for (let w = 0; w < 12; w++) {
            const dlgs = Array.from(doc.querySelectorAll('.cl-window, .cl-dialog, [role="dialog"], div')).filter(el => {
              const t = (el.textContent || '').trim();
              return (t.includes('출결마감구분') || t.includes('출결마감')) && el.querySelector && el.querySelector('button, .cl-button, [role="button"], span');
            });
            if (dlgs.length > 0) {
              modal = dlgs[dlgs.length - 1];
              break;
            }
            await sleep(60);
          }

          if (modal) {
            console.log(\`[출결마감구분 팝업] \${sName}: 종류(\${type}), 구분(\${subType}) 선택 중...\`);

            // 정확한 텍스트 요소 클릭 헬퍼 (컨테이너 오클릭 방지)
            const selectOption = (labelTxt) => {
              const items = Array.from(modal.querySelectorAll('.cl-radiobutton-item, .cl-radio-item, label, .cl-text, span, div, td'))
                .filter(el => (el.textContent || '').trim() === labelTxt);
              if (items.length > 0) {
                const target = items.find(el => el.classList.contains('cl-radiobutton-item') || el.classList.contains('cl-text')) || items[0];
                triggerClick(target, win);
                const inp = target.querySelector('input') || target.parentElement?.querySelector('input');
                if (inp && !inp.checked) {
                  inp.checked = true;
                  inp.dispatchEvent(new Event('input', { bubbles: true }));
                  inp.dispatchEvent(new Event('change', { bubbles: true }));
                }
                return true;
              }
              return false;
            };

            // 1) 종류 선택 (결석, 지각, 조퇴, 결과)
            selectOption(type);
            await sleep(100);

            // 2) 구분 선택 (질병, 미인정, 기타, 출석인정)
            let subChoice = subType;
            if (subType === '인정') subChoice = '출석인정';
            if (!selectOption(subChoice)) {
              selectOption(subType);
            }
            await sleep(100);

            // 3) 모달 사유 입력란 기입
            if (reason) {
              const mInputs = Array.from(modal.querySelectorAll('input[type="text"], input:not([type="radio"]):not([type="checkbox"]):not([type="button"]), textarea'));
              if (mInputs.length > 0) {
                const rInp = mInputs[mInputs.length - 1];
                rInp.focus();
                rInp.value = reason;
                rInp.dispatchEvent(new Event('input', { bubbles: true }));
                rInp.dispatchEvent(new Event('change', { bubbles: true }));
              }
            }
            await sleep(100);

            // 4) [적용] 버튼 클릭
            const applyBtn = Array.from(modal.querySelectorAll('button, .cl-button, div[role="button"], span')).find(b => {
              return (b.textContent || '').trim() === '적용';
            });
            if (applyBtn) {
              triggerClick(applyBtn, win);
              await sleep(250);
            }

            // 확인 알림창이 뜬 경우 자동 닫기
            const confirmBtns = Array.from(doc.querySelectorAll('.cl-window, .cl-dialog, [role="dialog"], [role="alertdialog"]')).flatMap(d => {
              return Array.from(d.querySelectorAll('button, .cl-button, [role="button"]')).filter(b => {
                const t = (b.textContent || '').trim();
                return t === '확인' || t === 'OK';
              });
            });
            if (confirmBtns.length > 0) {
              triggerClick(confirmBtns[0], win);
              await sleep(80);
            }

            // 팝업이 여전히 떠있다면 닫기 클릭
            if (modal.offsetParent !== null) {
              const closeBtn = Array.from(modal.querySelectorAll('button, .cl-button, .cl-window-close, [role="button"]')).find(b => {
                const t = (b.textContent || '').trim();
                return t === '닫기' || t === '✕' || t === 'X';
              });
              if (closeBtn) triggerClick(closeBtn, win);
            }
          }
        }

        // F. [출결 입력 단계 2] 지각, 조퇴, 결과인 경우 해당 교시를 클릭하여 체크 (결석은 전일 교시 체크)
        if (type === '지각') {
          const pList = (rec.periods && rec.periods.length > 0) ? rec.periods : [rec.period || 1];
          if (pList.includes(0) || rec.period === '조회') {
            checkCell(colMap['조회'], win);
          }
          for (const p of pList) {
            if (p > 0) checkCell(colMap[p + '교시'], win);
          }
        } else if (type === '조퇴') {
          const pList = (rec.periods && rec.periods.length > 0) ? rec.periods : [5, 6];
          for (const p of pList) {
            if (p > 0) checkCell(colMap[p + '교시'], win);
          }
          checkCell(colMap['종례'], win);
        } else if (type === '결과') {
          const p = typeof rec.period === 'number' ? rec.period : parseInt(String(rec.period || 2).match(/\d+/)?.[0] || '2', 10);
          checkCell(colMap[p + '교시'], win);
        } else if (type === '결석') {
          checkCell(colMap['조회'], win);
          for (let p = 1; p <= 6; p++) {
            checkCell(colMap[p + '교시'], win);
          }
          checkCell(colMap['종례'], win);
        }

        // G. [출결 입력 단계 3] 표의 사유(비고) 열 직접 기입
        if (reason && colMap['사유']) {
          const rCell = colMap['사유'];
          triggerClick(rCell, win);
          const rInp = rCell.tagName === 'INPUT' || rCell.tagName === 'TEXTAREA' ? rCell : rCell.querySelector('input, textarea');
          if (rInp) {
            rInp.focus();
            rInp.value = reason;
            rInp.dispatchEvent(new Event('input', { bubbles: true }));
            rInp.dispatchEvent(new Event('change', { bubbles: true }));
            rInp.dispatchEvent(new Event('blur', { bubbles: true }));
          } else {
            const sp = rCell.querySelector('.cl-text, span');
            if (sp) sp.textContent = reason;
          }
        }

        // H. 시각적 하이라이트
        targetCells.forEach(c => { c.style.backgroundColor = '#ecfdf5'; });
        if (targetRow) {
          targetRow.style.backgroundColor = '#ecfdf5';
          targetRow.style.outline = '2px solid #10b981';
        }

        processedStudents.push(sName);
        count++;
        console.log(\`%c[학급출첵] ✅ \${sNo}번 \${sName}: [출결마감구분(\${fullType})] + [교시 체크] 완료\`, 'color:#10b981;font-weight:bold;');
        await sleep(60);
      }

      // alert 복구
      win.alert = origAlert;
    }

    // 화면에 남은 확인 팝업창 자동 닫기
    const alertBtns = Array.from(document.querySelectorAll('.cl-window, .cl-dialog, [role="dialog"], [role="alertdialog"]')).flatMap(dlg => {
      return Array.from(dlg.querySelectorAll('button, .cl-button, [role="button"]')).filter(b => {
        const t = (b.textContent || '').trim();
        return t === '확인' || t === '닫기' || t === 'OK';
      });
    });
    if (alertBtns.length > 0) {
      triggerClick(alertBtns[0], window);
    }

    if (count > 0) {
      alert(\`🎉 [학급출첵 v3.3.0] \${count}명 교시별 체크(1~6교시, 조회, 종례) 및 사유 입력이 완료되었습니다!\\n\\n반드시 나이스 화면 우측 상단의 [저장] 버튼을 눌러주세요.\`);
    } else {
      alert('⚠️ 나이스 화면에서 일치하는 학생을 찾지 못했습니다.\\n\\n1. 나이스 [일일출결관리] 화면에서 [조회]를 눌러 학생 명단이 표에 보이는 상태인지 확인해주세요.\\n2. 개발자 도구(F12) 콘솔 상단의 [top] 드롭다운에서 [mainFrame]을 선택 후 다시 붙여넣어 보세요.');
    }
  })();
})();`;
}
