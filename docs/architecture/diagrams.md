# 📐 Hệ thống Lược đồ Kiến trúc & Luồng nghiệp vụ (`docs/architecture/diagrams.md`)

Tài liệu này tổng hợp các lược đồ **Mermaid** cốt lõi của monorepo **LexiNote**, phản ánh trực tiếp schema Prisma (`apps/backend/prisma/schema.prisma`) và luồng xử lý thực tế trong mã nguồn.

---

## 1. Kiến trúc tổng thể & Hạ tầng Production

```mermaid
flowchart LR
    subgraph Clients["Client & Admin Apps"]
        FE["apps/frontend/ (Client Web — Vercel)\nhttps://lexi-note.vercel.app"]
        EXT["apps/extension/ (Chrome MV3)\n/downloads/lexinote-extension.zip"]
        DB_UI["apps/dashboard/ (Admin Portal — Vercel)\nhttps://lexi-note-dashboard.vercel.app"]
    end

    subgraph Backend["apps/backend/ (Render — NestJS 11 + Fastify 5)"]
        GW["Global Pipeline\nHelmet · Compress · Dynamic CORS\nThrottlerGuard · SystemMaintenanceGuard\nValidationPipe (forbidNonWhitelisted)"]
        CLIENT_API["/api/v1/client/*\nAuth · Word · Review · Deck\nGame · Achievement · Settings · Meta"]
        ADMIN_API["/api/v1/dashboard/*\nAuth · Analytics · Management · Words\nDecks · Moderation · Audit · Config"]
    end

    subgraph External["External Services"]
        PG[("Supabase PostgreSQL\nPrisma 7 + PgBouncer")]
        MAIL["Brevo HTTPS API\n(fallback: SMTP / Console)"]
        AI["Gemini REST API (BYOK)\n(fallback: Local Heuristic)"]
        DICT["Free Dictionary + MyMemory\n(No API Key Required)"]
    end

    FE -->|"Bearer JWT + X-Gemini-Api-Key"| GW
    EXT -->|"Bearer JWT + X-Gemini-Api-Key"| GW
    EXT -.->|"Auto Phonetic & EN->VI"| DICT
    FE -.->|"1-Click Web Bridge Sync"| EXT
    DB_UI -->|"Bearer Admin JWT"| GW
    GW --> CLIENT_API
    GW --> ADMIN_API
    CLIENT_API --> PG
    ADMIN_API --> PG
    CLIENT_API --> MAIL
    ADMIN_API --> MAIL
    CLIENT_API --> AI
```

---

## 2. Lược đồ Cơ sở dữ liệu (ERD — Prisma Schema)

```mermaid
erDiagram
    User ||--o{ RefreshToken : "has sessions"
    User ||--o{ Word : "owns"
    User ||--o{ ReviewLog : "records"
    User ||--o{ GameSession : "plays"
    User ||--o{ AchievementUnlock : "unlocks"
    User |o--o{ Deck : "creates"
    Word ||--o{ WordRelation : "has relations"
    Word ||--|| Review : "tracks SRS"
    Word ||--o{ ReviewLog : "logged in"
    Deck ||--o{ DeckWord : "contains"

    User {
        Int id PK
        String email UK
        String password
        String fullName
        String avatar
        Role role "MEMBER | ADMIN"
        Boolean isActive
        Boolean isEmailVerified
        String status
        String banReason
        Json settings
        BigInt createdAt
    }

    RefreshToken {
        Int id PK
        Int userId FK
        String hashedToken
        String userAgent
        String ipAddress
        BigInt expiresAt
        BigInt createdAt
    }

    Word {
        Int id PK
        Int ownerId FK
        String word
        String meaningVi
        String type
        String phonetic
        String example
        String audioUrl
        ModerationStatus moderationStatus
        ModerationFlagReason flagReason
        String rejectReason
        BigInt createdAt
    }

    WordRelation {
        Int id PK
        Int wordId FK
        String type "synonym | antonym"
        String value
    }

    Review {
        Int id PK
        Int wordId FK,UK
        Int interval
        Float easeFactor
        Int repetitions
        Int correctCount
        Int wrongCount
        BigInt lastReviewed
        BigInt nextReview
    }

    ReviewLog {
        Int id PK
        Int userId FK
        Int wordId FK
        Int quality
        Boolean isCorrect
        BigInt reviewedAt
    }

    Deck {
        Int id PK
        Int creatorId FK
        String title
        String category
        String level
        Boolean isCurated
    }

    DeckWord {
        Int deckId PK,FK
        String word PK
        String meaningVi
        String type
        String phonetic
        String example
    }

    GameSession {
        Int id PK
        Int userId FK
        GameType gameType "MATCH_GAME"
        Int score
        Int timeSpentSeconds
        Json wordIds
        BigInt createdAt
    }

    AchievementUnlock {
        Int id PK
        Int userId FK
        String achievementId
        BigInt unlockedAt
    }

    AuditLog {
        Int id PK
        Int actorId
        String actorEmail
        String action
        String targetType
        String targetId
        Json details
        String ipAddress
        BigInt createdAt
    }

    archive {
        Int id PK
        String fromModel "User | Word"
        Json originalRecord
        Json originalRecordId
        BigInt createdAt
    }

    SystemConfig {
        Int id PK "singleton = 1"
        Boolean isMaintenanceMode
        Boolean isRegistrationOpen
        Int rateLimit
        Boolean corsEnabled
        Boolean debugMode
        BigInt updatedAt
    }
```

---

## 3. Sequence Diagram — Auth, Single-Flight 401 Refresh & Phát hiện Đánh cắp Token

Luồng bảo vệ đồng thời cả `apps/frontend/` (`apiSlice.ts`) và `apps/dashboard/` (`dashboardApi.ts`) trước race-condition khi nhiều request cùng trả về `401 Unauthorized`:

```mermaid
sequenceDiagram
    autonumber
    participant UI as Frontend / Dashboard (RTK Query)
    participant Mutex as Single-Flight Refresh Mutex
    participant API as NestJS AuthService
    participant DB as PostgreSQL (RefreshToken)

    UI->>API: Protected API Request (Expired Access JWT)
    API-->>UI: 401 Unauthorized
    UI->>Mutex: Acquire refreshPromise (shared by parallel 401s)
    Mutex->>API: POST /auth/refresh { refreshToken }
    API->>API: Verify JWT refresh signature & extract sid
    API->>DB: findUnique(id = sid, include user)

    alt Refresh token hash matches stored session
        API->>API: Generate new Access JWT + rotated Refresh JWT
        API->>DB: updateMany(where id=sid & hashedToken=oldHash)
        DB-->>API: count = 1 (atomic CAS succeeded)
        API-->>Mutex: 200 { user, token, refreshToken }
        Mutex-->>UI: updateTokens() & resolve true
        UI->>API: Retry original request with new Access JWT
        API-->>UI: 200 OK
    else Refresh token hash mismatch (Token Reuse / Theft!)
        API->>DB: deleteMany(where userId = session.userId)
        API-->>Mutex: 401 error.auth.token_theft
        Mutex-->>UI: dispatch(logout()) & resetApiState()
    end
```

---

## 4. Sequence Diagram — Ôn tập SRS (SM-2) & Đổi Email xác thực OTP 2 bước

### 4.1. Cập nhật SRS (Optimistic Lock + Append-only `ReviewLog`)

```mermaid
sequenceDiagram
    autonumber
    participant User as Client Web (StudyMode)
    participant API as ReviewService
    participant DB as PostgreSQL

    User->>API: POST /api/v1/client/reviews/update { reviewId, quality }
    API->>DB: BEGIN TRANSACTION
    API->>DB: findFirst(id = reviewId, word.ownerId = userId)
    alt quality >= 3 (Remembered)
        API->>API: interval = 1 -> 6 -> round(interval * easeFactor); repetitions++, correctCount++, update easeFactor (>= 1.3)
    else quality < 3 (Lapse)
        API->>API: repetitions = 0, interval = 1, wrongCount++ (preserve lifetime correctCount)
    end
    API->>DB: review.updateMany(where id & updatedAt = oldUpdatedAt)
    Note right of DB: Optimistic lock prevents concurrent double-update (409 Conflict)
    API->>DB: reviewLog.create({ userId, wordId, quality, isCorrect, reviewedAt })
    API->>DB: COMMIT
    API-->>User: 200 Updated Review (BigInt -> Number)
```

### 4.2. Đổi Email kèm OTP 6 chữ số (Profile Security)

```mermaid
sequenceDiagram
    autonumber
    participant User as Client Web (ProfilePage)
    participant API as AuthService
    participant DB as PostgreSQL (User & RefreshToken)
    participant Mail as MailService (Brevo)

    User->>API: POST /auth/request-email-change { newEmail, currentPassword }
    API->>DB: Verify currentPassword & check newEmail not taken
    API->>DB: Store email_change:newEmail:bcrypt(otp) (TTL 15m)
    API->>Mail: Send 6-digit OTP to newEmail
    API-->>User: 200 { pendingEmail }

    User->>API: POST /auth/confirm-email-change { newEmail, token, refreshToken }
    API->>DB: Verify prefix, expiry & bcrypt.compare(token, hash)
    API->>DB: Update user.email = newEmail, clear verification token
    API->>DB: Revoke all OTHER RefreshToken sessions (keep current sid)
    API->>API: Sign fresh Access JWT with updated email claim
    API-->>User: 200 { user, token } -> updateUser() & updateTokens()
```

---

## 5. State Diagram — Vòng đời Kiểm duyệt Từ vựng & Thùng rác (Archive)

```mermaid
stateDiagram-v2
    [*] --> APPROVED : User tạo / import từ bình thường
    [*] --> PENDING : Từ bị gắn cờ tự động (MISSING_EXAMPLE / SHORT_MEANING / FLAGGED)

    PENDING --> APPROVED : Admin Approve / Batch Approve
    PENDING --> NEEDS_EDIT : Admin Request Edit (ghi chú + gửi mail)
    PENDING --> REJECTED : Admin Reject (lý do + gửi mail, ẩn khỏi Client Library & Review)

    NEEDS_EDIT --> PENDING : User chỉnh sửa lại từ (WordService.update tự reset về PENDING)

    APPROVED --> ARCHIVED : Admin xóa mềm từ (lưu snapshot vào bảng archive + AuditLog)
    PENDING --> ARCHIVED : Admin xóa mềm
    REJECTED --> ARCHIVED : Admin xóa mềm

    ARCHIVED --> APPROVED : Admin Restore (tạo lại Word + Review mới, xóa bản ghi archive)
    ARCHIVED --> [*] : Admin Permanent Delete (AuditLog ARCHIVE_PERMANENT_DELETE)
```
