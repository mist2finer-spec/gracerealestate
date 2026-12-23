# Grace Choi Real Estate

뉴욕/뉴저지(버겐 카운티 중심) 부동산 에이전트 사이트입니다. **Next.js 16 · TypeScript · Tailwind CSS 4 · shadcn/ui**.

- 매물 목록과 매물별 상세 페이지 (`/listings/[id]`)
- 셀러·바이어·렌트·모기지·타운하우스/콘도·부동산 정보 가이드 (한/영), 클로징 비용 계산기
- 버겐 카운티 70개 타운 · 학군 디렉터리 (`/towns-and-schools`)
- 문의 폼 → 관리자 인박스 저장 + 이메일 발송
- 관리자 대시보드 (`/admin`): 매물 · 에이전트 · 사이트 문구 · 문의 내역 관리

---

## 빠른 시작

```bash
bun install                 # 또는 npm install
cp .env.example .env.local  # ADMIN_PASSWORD 를 채워 넣으세요
bun run dev                 # http://localhost:3000
```

관리자 화면은 <http://localhost:3000/admin> 입니다. `.env.local` 의 `ADMIN_PASSWORD` 로 로그인합니다.

| 스크립트 | 설명 |
| --- | --- |
| `bun run dev` | 개발 서버 |
| `bun run build` | 프로덕션 빌드 |
| `bun run start` | 빌드 결과 실행 (standalone) |
| `bun run lint` / `bun run typecheck` | 린트 / 타입 검사 |

---

## 데이터가 저장되는 곳

관리자가 수정한 내용(매물, 사이트 문구, 가이드 on/off)과 문의 내역은 **서버**에 저장되어 모든 방문자에게 반영됩니다. 저장소는 환경 변수로 자동 선택됩니다.

| 조건 | 저장소 | 용도 |
| --- | --- | --- |
| `DATABASE_URL` 이 `postgres://…` | Postgres (`site_kv` 테이블, 자동 생성) | Vercel 등 서버리스 배포 |
| `DATABASE_URL` 없음 | JSON 파일 (`DATA_DIR`, 기본 `.data/`) | 로컬 개발, Docker 단일 서버 |

- 아무것도 저장하지 않은 상태에서는 `src/lib/data.ts` 의 기본값(seed)이 보입니다.
- 방문자의 "즐겨찾기"만 브라우저(localStorage)에 저장됩니다.
- 마이그레이션이나 ORM 은 없습니다. 문서 4개(`properties`, `site-content`, `guide-tabs`, `inquiries`)를 JSON 으로 저장합니다.

### 샘플 매물

처음에는 **샘플 매물 12개**가 들어 있습니다. 실제 매물이 아니므로 사이트에 "Sample" 배지가 붙고, 검색엔진 색인(noindex)과 sitemap 에서 제외됩니다. 실제 매물을 등록한 뒤 관리자 → Listings → **Remove sample listings** 로 한 번에 지울 수 있습니다.

기본 이미지 URL 은 임시 외부 이미지입니다. 공개 전에 관리자 화면에서 본인 사진 URL 로 교체하세요.

---

## 환경 변수

`.env.example` 에 전체 목록과 설명이 있습니다.

| 변수 | 필수 | 설명 |
| --- | --- | --- |
| `ADMIN_PASSWORD` | ✅ | 관리자 비밀번호. 프로덕션에서는 10자 이상 |
| `SESSION_SECRET` | | 세션 쿠키 서명 키. 비우면 `ADMIN_PASSWORD` 에서 파생 |
| `DATABASE_URL` | 서버리스는 ✅ | Postgres 연결 문자열 (Neon/Supabase 는 pooled 주소) |
| `DATA_DIR` | | 파일 저장소 경로 (기본 `.data`) |
| `NEXT_PUBLIC_SITE_URL` | 권장 | 실제 도메인. canonical · sitemap · OG 태그에 사용 |
| `SMTP_HOST` `SMTP_PORT` `SMTP_USER` `SMTP_PASS` | 권장 | 문의 메일 발송. Gmail 은 [앱 비밀번호](https://myaccount.google.com/apppasswords) 사용 |
| `INQUIRY_TO_EMAIL` `INQUIRY_FROM_EMAIL` | | 수신/발신 주소 (기본 `SMTP_USER`) |

SMTP 를 설정하지 않아도 문의는 관리자 → **Inquiries** 에 저장됩니다. 메일 발송이 실패해도 문의가 사라지지 않습니다.

---

## 배포

### Vercel + Postgres (권장)

1. [Neon](https://neon.tech) 등에서 Postgres 를 만들고 **pooled** 연결 문자열을 복사합니다.
2. Vercel 에서 이 레포를 Import 합니다.
3. Project → Settings → Environment Variables 에 `ADMIN_PASSWORD`, `DATABASE_URL`, `NEXT_PUBLIC_SITE_URL`, `SMTP_*` 를 등록합니다.
4. Deploy. 테이블은 첫 요청 때 자동으로 만들어집니다.

> Vercel 무료(Hobby) 플랜은 비상업용 한정입니다. 실제 영업용 사이트는 Pro 플랜이 필요합니다.

페이지는 정적으로 생성되고, 관리자가 저장하면 즉시 다시 생성됩니다.

`.github/workflows/deploy.yml` 은 GitHub Actions 로 배포하고 싶을 때만 필요합니다 (`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID` 시크릿). Vercel 의 Git 연동을 쓰면 이 워크플로는 지워도 됩니다.

### Docker (자체 서버)

```bash
ADMIN_PASSWORD='길고-고유한-비밀번호' \
NEXT_PUBLIC_SITE_URL='https://your-domain.com' \
docker compose up --build -d
```

데이터는 `site_data` 볼륨(`/data`)에 저장됩니다. 로그인 쿠키는 `Secure` 속성이라 **HTTPS** 뒤에서 운영해야 합니다(localhost 는 예외).

---

## 구조

```
src/
├── app/
│   ├── layout.tsx                 # 서버에서 사이트 데이터 로드 → 스토어 주입, 메타데이터, JSON-LD
│   ├── page.tsx                   # 홈
│   ├── listings/[id]/             # 매물 상세 (메타데이터 + JSON-LD)
│   ├── buy | sell | rent | …      # 가이드 페이지
│   ├── towns-and-schools/         # 타운 지도 + 70개 타운 페이지
│   ├── admin/                     # 관리자 진입 페이지
│   ├── sitemap.ts · robots.ts
│   └── api/
│       ├── inquiry/               # 공개 문의 접수
│       ├── admin/login|logout|session
│       ├── admin/site/            # 매물·콘텐츠 저장 (인증 필요)
│       └── admin/inquiries/       # 문의 내역 (인증 필요)
├── components/site/               # 화면 컴포넌트
│   ├── site-providers.tsx         # 스토어 제공, 세션 복원, 관리자 자동 저장
│   ├── admin-panel.tsx …          # 관리자 대시보드
│   └── …
├── lib/
│   ├── data.ts                    # 타입 + 기본값(seed)
│   ├── schemas.ts                 # zod 검증
│   └── server/                    # 서버 전용: store, site-data, auth, inquiries, rate-limit
└── store/search-store.ts          # 클라이언트 상태 (zustand)
```

### 보안

- 비밀번호는 서버에서만 비교하고, 브라우저에는 HMAC 서명된 `httpOnly` 쿠키만 내려갑니다 (7일).
- 로그인은 IP 당 15분에 5회, 문의는 10분에 5회로 제한됩니다.
- 문의 폼에는 허니팟 필드와 최소 작성 시간 검사가 있습니다.
- 상태를 바꾸는 요청은 Origin 을 확인합니다.
- 예전 데모 비밀번호(`estata-admin-2024`)는 git 기록에 공개되어 있어 사용할 수 없게 막혀 있습니다.

rate limit 은 서버 프로세스 메모리에 있으므로 서버리스에서는 인스턴스별로 적용됩니다. 스팸이 많아지면 Cloudflare Turnstile 같은 CAPTCHA 를 추가하세요.

---

## 버겐 카운티 타운 데이터

`/towns-and-schools` 는 [NJStreet 타운 디렉터리](https://www.njstreet.com/towns-and-schools/)를 출처로 하는 스냅샷을 사용합니다: 타운 70개, 학교 295행, 버스 노선 링크 235개, 원본 지도 이미지와 70개 경계 path. 표에는 과거 수치(2020 Census, 2021 학교 예산 등)가 포함되어 있습니다. **이 데이터는 이 레포의 MIT 라이선스 대상이 아닙니다.** 공개 운영 전에 출처 사이트의 사용 허락 범위를 확인하세요.

- `src/data/bergen-towns.json` — 타운 정보, 학교, 메모, 링크
- `src/data/town-boundaries.json` — 지도 hotspot 경계
- `public/maps/bergen-county.png` — 지도 이미지

갱신: `scripts/requirements-njstreet.txt` 설치 후 `python scripts/import-njstreet.py --fetch`. 자동 접근이 막히면 사이트 소유자에게 받은 HTML export 로 `--pages-dir exported-html` 을 사용합니다. `--download-assets` 는 지도와 PDF/이미지를 `public/` 으로 복사합니다. 70개 페이지를 모두 검증한 뒤에만 JSON 을 교체합니다.

---

## 라이선스

코드는 MIT. UI 컴포넌트 [shadcn/ui](https://ui.shadcn.com), 아이콘 [Lucide](https://lucide.dev).
