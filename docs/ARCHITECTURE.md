# System Architecture Documentation

## 1. High-Level System Architecture

The Smart Service Booking System follows a decoupled three-tier cloud-native architecture with a caching layer and an AI orchestration service.

```mermaid
flowchart TD
    Users["Customer / Service Provider / Admin"] -->|"HTTPS (SPA)"| Frontend["React + Vite Frontend (Vercel)"]
    Frontend -->|"REST API / JSON + JWT"| Backend["Express.js REST API (Render)"]
    Backend -->|"Mongoose ODM (Source of Truth)"| MongoDB[("MongoDB Atlas")]
    Backend <-->|"Cache Read/Write + TTL"| Redis[("Redis Cloud Cache")]
    Backend -->|"Prompt + Service Catalog Context"| AIService["AI Service Layer"]
    AIService -->|"HTTPS REST"| LLM["External LLM API (OpenAI / Gemini compatible)"]
    AIService -->|"Fallback Classifier"| Fallback["Keyword & Category Scoring Engine"]
    LLM -->|"Structured JSON"| AIService
    AIService -->|"Validated Recommendations (DB-verified)"| Backend
```

### Key Architectural Principles
1. **MongoDB Atlas as Source of Truth**: All persistent entities (Users, Categories, Services, Bookings, AIRequests) are stored in MongoDB. Redis never replaces MongoDB.
2. **Resilient Redis Caching**: Redis caches frequently read data (service listings, service categories, short-lived booking slot holds/drafts, and token blacklists/session metadata). If Redis is unavailable or experiences a timeout, the backend gracefully bypasses Redis and queries MongoDB directly without crashing.
3. **Human-in-the-Loop AI Safety**: The AI service classifies customer intent and recommends only services present in MongoDB. Every AI output is strictly validated against the live database catalog and schema. The LLM can never create or confirm bookings directly.
4. **Role-Based Access Control (RBAC)**: JWT authentication + role guards enforce separation between `customer`, `provider`, and `admin`.

---

## 2. Frontend Architecture

```mermaid
flowchart LR
    Main["main.jsx"] --> App["App.jsx (BrowserRouter)"]
    App --> AuthCtx["AuthContext (JWT + User State)"]
    App --> ToastCtx["ToastContext (Notifications)"]
    App --> Routes["Route Guards (Public / Protected / RoleBased)"]
    Routes --> Public["Landing, Login, Register, Services"]
    Routes --> Customer["CustomerDashboard, AIAssistant, BookingPage, MyBookings"]
    Routes --> Provider["ProviderDashboard (Assigned Bookings, Schedule, Availability)"]
    Routes --> Admin["AdminDashboard (Stats, Users, Providers, Services, Categories, Bookings)"]
    Routes --> Shared["ProfilePage"]
    Customer & Provider & Admin & Shared --> Layout["Sidebar + Topbar AppLayout"]
    Customer & Provider & Admin & Public --> API["Axios Client (JWT Interceptor + Error Normalization)"]
```

- **Routing**: React Router v6 with `ProtectedRoute` checking authentication and allowed roles.
- **API Client**: Centralized Axios instance (`frontend/src/api/client.js`) reading `VITE_API_BASE_URL`, attaching `Authorization: Bearer <token>`, and handling `401` token expiration cleanly.
- **UI Design**: Tailwind CSS SaaS layout with persistent sidebar navigation, responsive mobile drawer, status badges, search/filter bars, interactive booking calendar/slot picker, and an AI chat-style diagnostic interface.

---

## 3. Backend Architecture

```mermaid
flowchart TD
    Req["Incoming HTTP Request"] --> Security["Helmet + CORS + Rate Limiter + JSON Parser"]
    Security --> Router["Express Router (/api/*)"]
    Router --> AuthMW["authMiddleware (JWT Verify + Redis Revocation Check)"]
    AuthMW --> RoleMW["authorizeRoles(...roles)"]
    RoleMW --> ValidateMW["validateMiddleware (Request Validation)"]
    ValidateMW --> Controller["Controller Layer"]
    Controller --> Cache["cacheService (Redis Read/Invalidate)"]
    Controller --> AISvc["aiService (LLM + DB Validation + Fallback)"]
    Controller --> Models["Mongoose Models (MongoDB Atlas)"]
    Controller --> ErrorMW["Centralized errorMiddleware"]
```

### Directory Responsibilities
- `config/`: Environment loader, MongoDB connection with retry/graceful shutdown, Redis client with non-blocking fallback.
- `models/`: Mongoose schemas with indexes, references, validation, and timestamps.
- `middleware/`: JWT authentication, role-based authorization, request validation, and centralized error handling (`ApiError`).
- `services/`: Redis caching (`cacheService.js`) and LLM classification/recommendation (`aiService.js`).
- `controllers/` & `routes/`: Clean separation of route mapping and business logic across `auth`, `users`, `services`, `bookings`, `providers`, `admin`, and `ai`.

---

## 4. Database Relationship Diagram

```mermaid
erDiagram
    USER ||--o{ SERVICE : "provides (providerId)"
    USER ||--o{ BOOKING : "books (customerId)"
    USER ||--o{ BOOKING : "fulfills (providerId)"
    USER ||--o{ AI_REQUEST : "submits (customerId)"
    CATEGORY ||--o{ SERVICE : "categorizes"
    SERVICE ||--o{ BOOKING : "booked for (serviceId)"

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password
        enum role "customer | provider | admin"
        string phone
        boolean isActive
        object availabilitySchedule
        datetime createdAt
    }

    CATEGORY {
        ObjectId _id PK
        string name UK
        string slug UK
        string icon
        string description
        boolean isActive
    }

    SERVICE {
        ObjectId _id PK
        string serviceName
        string category
        string description
        number price
        number duration
        boolean availability
        ObjectId providerId FK
        datetime createdAt
    }

    BOOKING {
        ObjectId _id PK
        ObjectId customerId FK
        ObjectId providerId FK
        ObjectId serviceId FK
        string appointmentDate "YYYY-MM-DD"
        string appointmentTime "HH:mm"
        string customerDescription
        object aiRecommendation
        enum status "Pending | Accepted | Rejected | Confirmed | In Progress | Completed | Cancelled"
        datetime createdAt
    }

    AI_REQUEST {
        ObjectId _id PK
        ObjectId customerId FK
        string originalRequest
        string predictedCategory
        string identifiedProblem
        array recommendedServices
        string source "llm | fallback"
        datetime createdAt
    }
```

---

## 5. API Request-Response Flow (Booking with Conflict Prevention)

```mermaid
sequenceDiagram
    actor Customer
    participant UI as React Frontend
    participant API as Express API
    participant Redis as Redis Cache
    participant DB as MongoDB Atlas

    Customer->>UI: Select service, date, time & submit
    UI->>API: POST /api/bookings (JWT + payload)
    API->>API: Verify JWT & customer role + validate fields
    API->>DB: Fetch Service & verify availability
    API->>Redis: Check/Set temporary slot lock (TTL 120s)
    API->>DB: Query active Bookings for providerId + date + time
    alt Slot already taken
        API-->>UI: 409 Conflict ("Time slot already booked")
    else Slot available
        API->>DB: Create Booking (status: "Pending")
        API->>Redis: Store temporary draft/confirmation metadata (TTL 300s)
        API-->>UI: 201 Created (Booking object)
    end
```

---

## 6. AI Recommendation Workflow

```mermaid
sequenceDiagram
    actor Customer
    participant UI as AI Assistant Page
    participant API as POST /api/ai/recommend
    participant DB as MongoDB (Services)
    participant LLM as LLM API
    participant Fallback as Rule/Keyword Engine

    Customer->>UI: "My AC is not cooling properly."
    UI->>API: Send natural language description
    API->>DB: Load active services & categories
    API->>LLM: Send request + available DB service catalog + JSON schema instructions
    alt LLM responds with valid JSON
        LLM-->>API: { category, problem, recommendedServices }
        API->>API: Filter/validate recommendedServices against DB catalog
        alt No DB match or invalid schema
            API->>Fallback: Run deterministic catalog matching
        end
    else LLM unavailable / timeout / missing key
        API->>Fallback: Classify category & match DB services by keywords
    end
    API->>DB: Save AIRequest audit log
    API-->>UI: 200 OK (Validated JSON with DB serviceId, price, duration, reason)
    Note over Customer,UI: Customer reviews options & manually clicks "Book Service"
```
