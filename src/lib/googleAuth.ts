import {
  saveGoogleAccessToken,
  clearGoogleAccessToken,
} from './googleSheets';

const USER_STORAGE_KEY = 'google_auth_user_v1';
const CLIENT_ID_STORAGE_KEY = 'google_oauth_client_id_v1';
const AUTH_PROXY_URL_STORAGE_KEY = 'google_auth_proxy_url_v1';
const REFRESH_TOKEN_STORAGE_KEY = 'google_refresh_token_v1';

const GOOGLE_OAUTH_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
].join(' ');

// Google Cloud Console에서 발급한 OAuth 2.0 클라이언트 ID (웹 애플리케이션)
// GitHub Actions 배포 시 VITE_GOOGLE_CLIENT_ID 변수로 주입하거나, 아래에 직접 기입할 수 있습니다.
export const ENV_GOOGLE_CLIENT_ID: string =
  (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '';

// Cloudflare Worker OAuth Refresh 중계 서버 주소 (예: https://neis-auth.xxx.workers.dev)
// 설정되면 Authorization Code Flow + Refresh Token 자동 갱신이 활성화됩니다.
export const ENV_AUTH_PROXY_URL: string =
  ((import.meta as any).env?.VITE_AUTH_PROXY_URL || '').trim().replace(/\/+$/, '');

export interface GoogleUserProfile {
  email: string;
  name: string;
  picture?: string;
}

interface StoredRefreshToken {
  token: string;
  email?: string;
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
          initCodeClient?: (config: {
            client_id: string;
            scope: string;
            ux_mode?: 'popup' | 'redirect';
            hint?: string;
            select_account?: boolean;
            callback: (response: {
              code?: string;
              scope?: string;
              error?: string;
              error_description?: string;
            }) => void;
            error_callback?: (err: { type?: string; message?: string }) => void;
          }) => {
            requestCode: () => void;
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

export function getAuthProxyUrl(): string {
  if (ENV_AUTH_PROXY_URL) return ENV_AUTH_PROXY_URL;
  try {
    return (localStorage.getItem(AUTH_PROXY_URL_STORAGE_KEY) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function saveEncryptedRefreshToken(token: string, email?: string | null): void {
  try {
    const payload: StoredRefreshToken = {
      token,
      email: email || undefined,
    };
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, JSON.stringify(payload));
  } catch (e) {
    console.warn('Failed to store encrypted refresh token:', e);
  }
}

export function getEncryptedRefreshToken(expectedEmail?: string | null): string | null {
  try {
    const raw = localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRefreshToken;
    if (!parsed?.token) return null;
    if (expectedEmail && parsed.email && parsed.email !== expectedEmail) {
      return null;
    }
    return parsed.token;
  } catch {
    return null;
  }
}

export function clearEncryptedRefreshToken(): void {
  try {
    localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function hasPersistentGoogleSession(expectedEmail?: string | null): boolean {
  return Boolean(getAuthProxyUrl() && getEncryptedRefreshToken(expectedEmail));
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

async function signInWithCodeFlow(
  clientId: string,
  proxyUrl: string,
  selectAccount: boolean,
  hintEmail?: string | null
): Promise<{ accessToken: string; user: GoogleUserProfile }> {
  const code = await new Promise<string>((resolve, reject) => {
    const codeClient = window.google!.accounts!.oauth2!.initCodeClient!({
      client_id: clientId,
      scope: GOOGLE_OAUTH_SCOPES,
      ux_mode: 'popup',
      ...(hintEmail ? { hint: hintEmail } : {}),
      ...(selectAccount ? { select_account: true } : {}),
      callback: (resp) => {
        if (resp.error) {
          reject(new Error(resp.error_description || resp.error));
          return;
        }
        if (!resp.code) {
          reject(new Error('구글 인증 코드를 받지 못했습니다.'));
          return;
        }
        resolve(resp.code);
      },
      error_callback: (err) => {
        if (err?.type === 'popup_closed') {
          reject(new Error('POPUP_CLOSED'));
        } else {
          reject(new Error(err?.message || err?.type || '구글 로그인 팝업 오류'));
        }
      },
    });

    codeClient.requestCode();
  });

  const exchangeRes = await fetch(`${proxyUrl}/oauth/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  const data = await exchangeRes.json().catch(() => ({}));

  if (!exchangeRes.ok || !data?.access_token) {
    throw new Error(data?.error_description || data?.error || `구글 인증 교환 실패 (${exchangeRes.status})`);
  }

  const user = await fetchGoogleUserProfile(data.access_token);
  saveGoogleAccessToken(data.access_token, user.email, data.expires_in);
  if (typeof data.encrypted_refresh_token === 'string' && data.encrypted_refresh_token) {
    saveEncryptedRefreshToken(data.encrypted_refresh_token, user.email);
  }
  saveStoredGoogleUser(user);
  return { accessToken: data.access_token, user };
}

let inflightRefreshPromise: Promise<string | null> | null = null;

/**
 * 저장된 암호화 Refresh Token으로 백그라운드에서 새 구글 액세스 토큰을 자동 발급받습니다.
 * - 팝업 없이 완전 자동으로 동작합니다.
 * - 네트워크 오류 시 저장된 Refresh Token은 유지하고 null을 반환합니다.
 * - 구글에서 권한이 철회(invalid_grant / 401)된 경우에만 저장된 Refresh Token을 삭제합니다.
 */
export async function refreshGoogleAccessTokenSilently(
  expectedEmail?: string | null
): Promise<string | null> {
  const proxyUrl = getAuthProxyUrl();
  if (!proxyUrl) return null;

  const encryptedRefreshToken = getEncryptedRefreshToken(expectedEmail);
  if (!encryptedRefreshToken) return null;

  if (inflightRefreshPromise) {
    return inflightRefreshPromise;
  }

  inflightRefreshPromise = (async () => {
    try {
      const res = await fetch(`${proxyUrl}/oauth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ encrypted_refresh_token: encryptedRefreshToken }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401 || data?.error === 'invalid_grant') {
        clearEncryptedRefreshToken();
        clearGoogleAccessToken();
        return null;
      }

      if (!res.ok || !data?.access_token) {
        console.warn('Silent Google token refresh failed:', res.status, data?.error);
        return null;
      }

      const resolvedEmail = expectedEmail || getStoredGoogleUser()?.email || null;
      saveGoogleAccessToken(data.access_token, resolvedEmail, data.expires_in);
      if (typeof data.encrypted_refresh_token === 'string' && data.encrypted_refresh_token) {
        saveEncryptedRefreshToken(data.encrypted_refresh_token, resolvedEmail);
      }
      return data.access_token as string;
    } catch (err) {
      console.warn('Silent Google token refresh network error:', err);
      return null;
    } finally {
      inflightRefreshPromise = null;
    }
  })();

  return inflightRefreshPromise;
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

  // OAuth Refresh 중계 서버가 설정되어 있으면 Authorization Code Flow 사용 (영구 자동 갱신)
  const proxyUrl = getAuthProxyUrl();
  if (proxyUrl && window.google?.accounts?.oauth2?.initCodeClient) {
    return signInWithCodeFlow(clientId, proxyUrl, promptMode === 'select_account', hintEmail);
  }

  // Fallback: 중계 서버 미설정 시 기존 GIS Token Flow 사용
  const tokenResp = await new Promise<{ accessToken: string; expiresIn?: number }>((resolve, reject) => {
    const tokenClient = window.google!.accounts!.oauth2!.initTokenClient({
      client_id: clientId,
      scope: GOOGLE_OAUTH_SCOPES,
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
  const proxyUrl = getAuthProxyUrl();
  const encryptedRefreshToken = getEncryptedRefreshToken();

  if (proxyUrl && (encryptedRefreshToken || accessToken)) {
    fetch(`${proxyUrl}/oauth/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(encryptedRefreshToken ? { encrypted_refresh_token: encryptedRefreshToken } : {}),
        ...(accessToken ? { access_token: accessToken } : {}),
      }),
    }).catch(() => {});
  }

  try {
    if (accessToken && window.google?.accounts?.oauth2?.revoke) {
      window.google.accounts.oauth2.revoke(accessToken, () => {});
    }
  } catch {
    // ignore
  }
  clearGoogleAccessToken();
  clearEncryptedRefreshToken();
  saveStoredGoogleUser(null);
}
