// ==============================================================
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
