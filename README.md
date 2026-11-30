# 학급출첵 — NEIS 4세대 출결 관리 웹앱 & 크롬 확장 프로그램

학급 담임교사의 일일 출결 관리와 **4세대 나이스(NEIS) 일일출결관리 자동 입력**을 지원하는 PWA 웹앱 및 크롬 확장 프로그램 통합 프로젝트입니다.

---

## ✨ 주요 기능

### 1. 학급 출결 관리 웹앱 (`src/`)
* **직관적인 주간/월간 출결표**: 질병·미인정·인정·기타 결석/지각/조퇴/결과(복수 교시) 원클릭 입력 및 통계 자동 집계
* **인정결석 사유 필수 선택**: 인정결석 입력 시 원클릭 사유 선택 팝업 제공 (`체험학습`, `면접`, `독감`, `대회/훈련`, `경조사`, `법정감염병`, `학교행사`, `기타 공결` 및 직접 입력)
* **체험학습 일수 체크 (`🧭 체험학습`)**:
  * 연간 허용 일수 설정(기본 20일 · 자유 변경 및 자동 저장)
  * 학생별 사용 일수 / 잔여 일수 진행 바 및 한도 임박·초과 경고 뱃지
  * 학생별 체험학습 및 기타 인정결석 날짜 목록 펼치기 & 현황 텍스트 복사
* **학생 개별 출결 메모 (`📝 메모`)**:
  * 학생 이름 옆 고대비 메모 아이콘으로 서류 미제출 등 특이사항 즉시 확인
  * 날짜 바의 **`메모 N`** 버튼으로 메모가 남은 학생만 모아보고 원클릭 `[완료]` 처리
  * 자주 쓰는 **빠른 문구** 추가·수정·삭제 및 클라우드 동기화 지원
* **데이터 관리 (`⚙️ 관리` 메뉴)**: JSON 백업/불러오기(클라우드 완전 동기화), 확장 프로그램 ZIP 다운로드, PWA 캐시 비우기

### 2. 4세대 나이스(NEIS) 자동입력 크롬 확장 프로그램 (`user_extension/`)
* **일일 / 한 달 치 일괄 자동 입력**: 날짜 자동 이동, `[조회]` 클릭, 학생별 출결구분·교시·사유 자동 입력 및 저장 검증
* **조회 지각 단독 처리**: `'조회'` 지각 시 1교시를 건드리지 않고 조회 칸만 정확히 빗금 처리
* **사유란 자동 기재**: 체험학습·면접 등 세부 사유를 나이스 그리드 사유 열에 자동 입력
* **상태 변경 자동 덮어쓰기**: 나이스에 이미 입력된 유형과 웹앱의 새 유형이 다를 경우, 상단 **`깨끗이`** 체크박스 활성화 → 마감 칸 클릭 초기화 → 체크 해제 → 새 유형 자동 재입력

### 3. 보안 및 개인정보 보호
* **클라이언트 암호화 (`src/lib/crypto.ts`)**: 학생 이름, 출결 사유, 개별 메모는 로컬 스토리지 및 Firestore 저장 전 자동 암호화
* **계정 격리 (`firestore.rules`)**: Firebase Auth 로그인 본인 UID 외 읽기/쓰기 전면 차단
* **검색엔진 노출 차단 (`firebase.json`)**: 모든 응답에 `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet` 헤더 적용

---

## 📁 프로젝트 구조

```text
neis_attendance_app/
├── src/
│   ├── App.tsx                 # 메인 출결 관리 UI 및 모달 (체험학습, 메모, 관리 메뉴 등)
│   ├── constants.ts            # 기본 익명 명단 및 출결 카테고리 정의
│   ├── types.ts                # TypeScript 타입 정의
│   └── lib/
│       ├── crypto.ts           # 학생 명단·사유·메모 암호화/복호화 모듈
│       ├── firebase.ts         # Firebase Auth & Firestore 초기화
│       ├── neisSync.ts         # 웹앱 ↔ 확장 프로그램 메시지 브릿지
│       ├── extensionBundle.ts  # 웹앱 내 확장 프로그램 ZIP 생성 번들
│       └── clearCache.ts       # PWA 서비스워커 및 캐시 초기화
├── user_extension/             # 크롬 확장 프로그램 소스 (Manifest V3)
│   ├── manifest.json
│   ├── content_custom_app.js   # 웹앱 연동 브릿지 스크립트
│   ├── content_neis.js         # 4세대 나이스(eXbuilder6) 자동입력 엔진
│   ├── background.js           # 서비스 워커
│   ├── popup.html / popup.js   # 확장 프로그램 팝업 UI
│   └── README.md
├── public/                     # PWA 아이콘, manifest, robots.txt
├── firebase.json               # Firebase Hosting 및 보안 헤더 설정
└── firestore.rules             # Firestore 보안 규칙
```

---

## 🧩 크롬 확장 프로그램 설치 및 업데이트

1. 크롬 주소창에 `chrome://extensions` 입력
2. 우측 상단 **[개발자 모드]** 활성화
3. 좌측 상단 **[압축해제된 확장 프로그램을 로드합니다]** 클릭 후 `user_extension` 폴더 선택
4. 코드 업데이트 후에는 해당 확장 프로그램 카드의 **🔄 새로고침** 버튼 클릭

---

## 🚀 로컬 실행 및 배포

### 사전 요구사항
* Node.js 20 이상
* Firebase CLI (`firebase-tools`)

### 실행 및 빌드
```bash
# 의존성 설치
npm install

# 로컬 개발 서버 실행
npm run dev

# 프로덕션 빌드 (Vite + PWA + Server)
npm run build

# Firebase Hosting 배포
firebase deploy --only hosting
```
