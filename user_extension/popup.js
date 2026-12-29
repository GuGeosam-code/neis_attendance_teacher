const payloadCountEl = document.getElementById('payloadCount');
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
