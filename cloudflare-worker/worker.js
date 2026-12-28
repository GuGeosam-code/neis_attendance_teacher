/**
 * Cloudflare Worker: Stateless Google OAuth 2.0 Refresh Token Proxy
 * for 학급출첵 (neis_attendance_teacher)
 *
 * - 학생 출결 데이터는 전혀 저장·경유하지 않습니다.
 * - 오직 Google OAuth 인증 코드 교환(/oauth/exchange) 및
 *   만료된 액세스 토큰 자동 갱신(/oauth/refresh)만 중계합니다.
 * - Refresh Token은 AES-256-GCM으로 암호화되어 선생님 본인 브라우저에만 보관됩니다.
 *
 * [필수 환경변수 (Cloudflare Worker Settings -> Variables and Secrets)]
 * - GOOGLE_CLIENT_ID      : Google Cloud OAuth 2.0 클라이언트 ID
 * - GOOGLE_CLIENT_SECRET  : Google Cloud OAuth 2.0 클라이언트 보안 비밀번호 (Secret 권장)
 *
 * [선택 환경변수]
 * - ALLOWED_ORIGINS       : 허용할 프론트엔드 도메인 (쉼표 구분)
 *                           기본값: https://gugeosam-code.github.io,http://localhost:3000,http://localhost:5173
 * - TOKEN_ENCRYPTION_KEY  : 암호화 키(미설정 시 GOOGLE_CLIENT_SECRET에서 자동 파생)
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://gugeosam-code.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

function getAllowedOrigins(env) {
  if (env.ALLOWED_ORIGINS && typeof env.ALLOWED_ORIGINS === 'string') {
    const parsed = env.ALLOWED_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parsed.length > 0) return parsed;
  }
  return DEFAULT_ALLOWED_ORIGINS;
}

function buildCorsHeaders(origin, allowedOrigins) {
  const isAllowed = origin && allowedOrigins.includes(origin);
  return {
    'Access-Control-Allow-Origin': isAllowed ? origin : allowedOrigins[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function jsonResponse(data, status, corsHeaders) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function toBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(str) {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getAesKey(env) {
  const seed = (env.TOKEN_ENCRYPTION_KEY || '').trim() || `neis-attendance-refresh-v1:${env.GOOGLE_CLIENT_SECRET}`;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function encryptToken(plaintext, env) {
  const key = await getAesKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  const cipherBytes = new Uint8Array(cipherBuf);
  const combined = new Uint8Array(iv.length + cipherBytes.length);
  combined.set(iv, 0);
  combined.set(cipherBytes, iv.length);
  return toBase64Url(combined);
}

async function decryptToken(envelope, env) {
  const key = await getAesKey(env);
  const combined = fromBase64Url(envelope);
  if (combined.length <= 12) {
    throw new Error('Invalid encrypted token');
  }
  const iv = combined.slice(0, 12);
  const cipherBytes = combined.slice(12);
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipherBytes);
  return new TextDecoder().decode(plainBuf);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowedOrigins = getAllowedOrigins(env);
    const corsHeaders = buildCorsHeaders(origin, allowedOrigins);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
      return jsonResponse(
        {
          ok: true,
          service: 'neis-attendance-oauth-proxy',
          configured: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
        },
        200,
        corsHeaders
      );
    }

    // POST 요청은 허용된 Origin에서만 수락
    if (origin && !allowedOrigins.includes(origin)) {
      return jsonResponse({ error: 'forbidden_origin' }, 403, corsHeaders);
    }

    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) {
      return jsonResponse(
        { error: 'server_not_configured', error_description: 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET 환경변수를 설정해 주세요.' },
        500,
        corsHeaders
      );
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method_not_allowed' }, 405, corsHeaders);
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: 'invalid_json' }, 400, corsHeaders);
    }

    // 1. Authorization Code -> Access Token + Encrypted Refresh Token
    if (url.pathname === '/oauth/exchange') {
      const code = typeof body.code === 'string' ? body.code.trim() : '';
      if (!code) {
        return jsonResponse({ error: 'missing_code' }, 400, corsHeaders);
      }

      const params = new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: 'postmessage',
        grant_type: 'authorization_code',
      });

      const googleRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const data = await googleRes.json();

      if (!googleRes.ok || !data.access_token) {
        return jsonResponse(
          {
            error: data.error || 'exchange_failed',
            error_description: data.error_description || '구글 인증 코드 교환에 실패했습니다.',
          },
          googleRes.status >= 400 ? googleRes.status : 400,
          corsHeaders
        );
      }

      const encryptedRefreshToken = data.refresh_token
        ? await encryptToken(data.refresh_token, env)
        : undefined;

      return jsonResponse(
        {
          access_token: data.access_token,
          expires_in: data.expires_in,
          ...(encryptedRefreshToken ? { encrypted_refresh_token: encryptedRefreshToken } : {}),
        },
        200,
        corsHeaders
      );
    }

    // 2. Encrypted Refresh Token -> Fresh Access Token
    if (url.pathname === '/oauth/refresh') {
      const encrypted = typeof body.encrypted_refresh_token === 'string' ? body.encrypted_refresh_token.trim() : '';
      if (!encrypted) {
        return jsonResponse({ error: 'missing_refresh_token' }, 400, corsHeaders);
      }

      let refreshToken = '';
      try {
        refreshToken = await decryptToken(encrypted, env);
      } catch {
        return jsonResponse({ error: 'invalid_grant', error_description: '저장된 갱신 토큰이 유효하지 않습니다.' }, 401, corsHeaders);
      }

      const params = new URLSearchParams({
        refresh_token: refreshToken,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        grant_type: 'refresh_token',
      });

      const googleRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });
      const data = await googleRes.json();

      if (!googleRes.ok || !data.access_token) {
        const isRevoked = data.error === 'invalid_grant' || googleRes.status === 400 || googleRes.status === 401;
        return jsonResponse(
          {
            error: data.error || 'refresh_failed',
            error_description: data.error_description || '토큰 자동 갱신에 실패했습니다.',
          },
          isRevoked ? 401 : 502,
          corsHeaders
        );
      }

      const rotatedEncrypted = data.refresh_token
        ? await encryptToken(data.refresh_token, env)
        : undefined;

      return jsonResponse(
        {
          access_token: data.access_token,
          expires_in: data.expires_in,
          ...(rotatedEncrypted ? { encrypted_refresh_token: rotatedEncrypted } : {}),
        },
        200,
        corsHeaders
      );
    }

    // 3. Logout: Revoke Refresh Token
    if (url.pathname === '/oauth/revoke') {
      const encrypted = typeof body.encrypted_refresh_token === 'string' ? body.encrypted_refresh_token.trim() : '';
      const accessToken = typeof body.access_token === 'string' ? body.access_token.trim() : '';
      let tokenToRevoke = accessToken;

      if (encrypted) {
        try {
          tokenToRevoke = await decryptToken(encrypted, env);
        } catch {
          // ignore
        }
      }

      if (tokenToRevoke) {
        await fetch('https://oauth2.googleapis.com/revoke', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({ token: tokenToRevoke }).toString(),
        }).catch(() => {});
      }

      return jsonResponse({ ok: true }, 200, corsHeaders);
    }

    return jsonResponse({ error: 'not_found' }, 404, corsHeaders);
  },
};
