// ==============================================================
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
                func: () => alert('🌐 나이스(NEIS) 창을 자동으로 열었습니다.\n\n인증서 로그인을 완료하시면 확장 프로그램이 [일일출결관리] 화면으로 자동 이동하여 출결 입력을 이어서 진행합니다!')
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
