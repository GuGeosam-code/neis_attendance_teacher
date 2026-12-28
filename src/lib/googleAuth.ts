import {
  saveGoogleAccessToken,
  clearGoogleAccessToken,
} from './googleSheets';

const USER_STORAGE_KEY = 'google_auth_user_v1';
const CLIENT_ID_STORAGE_KEY = 'google_oauth_client_id_v1';

// Google Cloud Console에서 발급한 OAuth 2.0 클라이언트 ID (웹 애플리케이션)
// GitHub Actions 배포 시 VITE_GOOGLE_CLIENT_ID 변수로 주입하거나, 아래에 직접 기입할 수 있습니다.
export const ENV_GOOGLE_CLIENT_ID: string =
  (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '';

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            hint?: string;
            callback: (response: {
              access_token?: string;
              expires_in?: number;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestAccessToken: (overrideConfig?: { prompt?: string; hint?: string }) => void;
          };
          revoke?: (token: string, done?: () => void) => void;
        };
      };
    };
  }
}

export function getGoogleClientId(): string {
  if (ENV_GOOGLE_CLIENT_ID.trim()) return ENV_GOOGLE_CLIENT_ID.trim();
  try {
    return (localStorage.getItem(CLIENT_ID_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function saveGoogleClientId(clientId: string): void {
  try {
    const trimmed = clientId.trim();
    if (trimmed) {
      localStorage.setItem(CLIENT_ID_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(CLIENT_ID_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

export function getStoredGoogleUser(): GoogleUserProfile | null {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GoogleUserProfile;
    if (parsed && parsed.email) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function saveStoredGoogleUser(user: GoogleUserProfile | null): void {
  try {
    if (user) {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}

async function waitForGoogleGis(timeoutMs = 5000): Promise<void> {
  if (window.google?.accounts?.oauth2) return;
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    await new Promise((r) => setTimeout(r, 120));
    if (window.google?.accounts?.oauth2) return;
  }
  throw new Error('구글 로그인 스크립트를 불러오지 못했습니다. 네트워크 연결을 확인한 뒤 새로고침해 주세요.');
}

async function fetchGoogleUserProfile(accessToken: string): Promise<GoogleUserProfile> {
  const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error(`사용자 정보 조회 실패 (${res.status})`);
  }
  const data = await res.json();
  return {
    email: data.email || '',
    name: data.name || data.email || '선생님',
    picture: data.picture || undefined,
  };
}

export async function signInWithGoogleGis(
  promptMode: '' | 'consent' | 'select_account' = 'select_account',
  hintEmail?: string | null
): Promise<{ accessToken: string; user: GoogleUserProfile }> {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error('MISSING_CLIENT_ID');
  }

  await waitForGoogleGis();

  const tokenResp = await new Promise<{ accessToken: string; expiresIn?: number }>((resolve, reject) => {
    const tokenClient = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: [
        'https://www.googleapis.com/auth/drive.file',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile',
      ].join(' '),
      ...(hintEmail ? { hint: hintEmail } : {}),
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        if (!resp.access_token) {
          reject(new Error('구글 인증 토큰을 받지 못했습니다.'));
          return;
        }
        resolve({ accessToken: resp.access_token, expiresIn: resp.expires_in });
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('POPUP_CLOSED'));
        } else {
          reject(new Error(err?.message || err?.type || '구글 로그인 팝업 오류'));
        }
      },
    });

    tokenClient.requestAccessToken({
      prompt: promptMode,
      ...(hintEmail ? { hint: hintEmail } : {}),
    });
  });

  const user = await fetchGoogleUserProfile(tokenResp.accessToken);
  saveGoogleAccessToken(tokenResp.accessToken, user.email, tokenResp.expiresIn);
  saveStoredGoogleUser(user);
  return { accessToken: tokenResp.accessToken, user };
}

export function signOutGoogleGis(accessToken?: string | null): void {
  try {
    if (accessToken && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    }
  } catch {
    // ignore
  }
  clearGoogleAccessToken();
  saveStoredGoogleUser(null);
}
