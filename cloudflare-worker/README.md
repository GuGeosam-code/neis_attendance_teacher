# 구글 시트 영구 자동 연동 설정 가이드 (Cloudflare Worker)

이 Worker는 학생 출결 데이터를 전혀 저장하지 않으며, 오직 **구글 OAuth Refresh Token으로 1시간마다 만료되는 액세스 토큰을 백그라운드에서 자동 갱신**하는 중계 역할만 합니다.

설정은 관리자(본인)가 **최초 1회(약 5~10분)**만 하면 되며, 사용하는 선생님들은 추가 설정 없이 구글 로그인 1번만으로 영구 자동 연동됩니다.

---

## 1단계: Google Cloud Console에서 Client Secret 확인

1. [Google Cloud Console → API 및 서비스 → 사용자 인증 정보](https://console.cloud.google.com/apis/credentials)로 이동합니다.
2. 기존에 만든 **OAuth 2.0 클라이언트 ID (웹 애플리케이션)**를 클릭합니다.
3. 화면 오른쪽의 아래 두 값을 메모해 둡니다.
   - **클라이언트 ID** (`...apps.googleusercontent.com`)
   - **클라이언트 보안 비밀번호** (`GOCSPX-...`)
4. *(권장)* 좌측 메뉴 **OAuth 동의 화면**에서 게시 상태가 `테스트`라면 **앱 게시(프로덕션)**로 전환하세요.
   - `테스트` 상태에서는 Refresh Token이 **7일**마다 만료되며 등록된 테스트 사용자(최대 100명)만 사용할 수 있습니다.
   - `프로덕션` 상태에서는 인원 제한 없이 영구 유지됩니다(`drive.file`은 비민감 권한이라 유료 보안 심사 불필요).

---

## 2단계: Cloudflare Worker 무료 배포

1. [Cloudflare 대시보드](https://dash.cloudflare.com/)에 로그인합니다(무료 계정, 카드 등록 불필요).
2. 왼쪽 메뉴 **Workers & Pages** → **Create** → **Create Worker**를 클릭합니다.
3. 이름을 `neis-attendance-oauth` 등으로 입력하고 **Deploy**를 누릅니다.
4. 생성된 Worker 화면에서 **Edit code** 버튼을 누릅니다.
5. 기존 샘플 코드를 전부 지우고, 이 저장소의 [`cloudflare-worker/worker.js`](./worker.js) 내용을 그대로 복사해 붙여넣은 뒤 오른쪽 위 **Deploy**를 클릭합니다.

---

## 3단계: Worker 환경변수(Secrets) 등록

1. 배포한 Worker 화면에서 **Settings** → **Variables and Secrets** → **+ Add**를 클릭합니다.
2. 아래 2개 변수를 추가합니다(**Type: Secret** 권장):
   - `GOOGLE_CLIENT_ID` = 1단계에서 복사한 클라이언트 ID
   - `GOOGLE_CLIENT_SECRET` = 1단계에서 복사한 클라이언트 보안 비밀번호
3. *(선택)* GitHub Pages 기본 주소(`https://gugeosam-code.github.io`) 외 다른 도메인에서도 쓴다면 일반 텍스트 변수로 `ALLOWED_ORIGINS`를 추가하세요(쉼표 구분).
4. **Deploy**로 저장합니다.
5. 브라우저에서 `https://<내-워커-주소>.workers.dev/health`에 접속해 아래처럼 나오면 성공입니다:
   ```json
   {"ok":true,"service":"neis-attendance-oauth-proxy","configured":true}
   ```

---

## 4단계: GitHub 저장소 변수 등록

1. GitHub 저장소 **Settings** → **Secrets and variables** → **Actions** → **Variables** 탭으로 이동합니다.
2. **New repository variable**을 클릭해 아래 변수를 추가합니다:
   - Name: `VITE_AUTH_PROXY_URL`
   - Value: `https://<내-워커-주소>.workers.dev` *(끝에 `/` 없이 입력)*
3. GitHub 저장소의 **Actions** 탭 → **Deploy to GitHub Pages** → **Run workflow**로 한 번 재배포하면 완료!

---

## 5단계: 기존 로그인 사용자 적용

- 배포 완료 후 앱에서 한 번 **로그아웃 → 다시 구글 로그인**을 하면 암호화된 Refresh Token이 브라우저에 저장되고, 이후부터는 1시간이 지나도·다음 날 다시 켜도 `시트 재연결` 없이 자동으로 `시트 연동 중`이 유지됩니다.
