# ServiSphere AI — Smart Service Booking System

A full-stack, production-ready Smart Service Booking platform featuring **AI-powered natural-language request classification**, **real-time conflict-free appointment scheduling**, **role-based dashboards** (Customer, Service Provider, Admin), **MongoDB Atlas** persistence, and **Redis** caching.

---

## Architecture & Documentation

Detailed engineering diagrams and specifications live in [`docs/`](./docs):
- [System Architecture & Diagrams](./docs/ARCHITECTURE.md)
- [Database Schema (MongoDB + Mongoose)](./docs/DATABASE_SCHEMA.md)
- [REST API Reference](./docs/API.md)
- [Deployment Guide (Render + Vercel)](./docs/DEPLOYMENT.md)

---

## Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS, React Router, Axios, Lucide Icons
- **Backend**: Node.js, Express.js, JWT Authentication, bcryptjs, Helmet, Rate Limiting
- **Database**: MongoDB Atlas (Mongoose ODM with partial unique indexes for slot conflict prevention)
- **Caching**: Redis Cloud (`redis` v4) with TTL expiration, pattern invalidation, slot locking, and graceful fallback
- **AI Layer**: OpenAI-compatible LLM API with strict DB catalog validation + deterministic fallback classifier

---

## Project Structure

```text
Service Booking/
├── backend/
│   ├── src/
│   │   ├── config/        # env, MongoDB, Redis connection managers
│   │   ├── controllers/   # auth, users, services, bookings, providers, admin, ai
│   │   ├── middleware/    # JWT auth, RBAC, request validation, error handler
│   │   ├── models/        # User, Category, Service, Booking, AIRequest
│   │   ├── routes/        # /api/auth, /users, /services, /bookings, /providers, /admin, /ai
│   │   ├── services/      # cacheService (Redis), aiService (LLM + fallback)
│   │   ├── utils/         # ApiError, seed script
│   │   ├── app.js         # Express app & /api/health
│   │   └── server.js      # HTTP server & graceful shutdown
│   ├── tests/
│   │   └── api.test.js    # Unit, middleware, AI, cache & optional live integration tests
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/           # Axios client with JWT interceptor
│   │   ├── components/    # DashboardLayout, ProtectedRoute, StatusBadge, CategoryIcon
│   │   ├── context/       # AuthContext, ToastContext
│   │   └── pages/         # 11 pages (Landing, Login, Register, Dashboards, AI, Booking, Profile)
│   ├── vercel.json        # Vercel SPA rewrite rules
│   └── .env.example
├── docs/                  # Architecture, API, Schema, Deployment docs
├── render.yaml            # Render Web Service blueprint
└── .gitignore
```

---

## Local Setup Instructions

### 1. Configure Environment Variables

**Backend** (`backend/.env` copied from `backend/.env.example`):
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/smart_service_booking
REDIS_URL=redis://default:<password>@<redis-host>:<redis-port>
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
LLM_API_KEY=your_llm_api_key
LLM_API_URL=https://api.openai.com/v1/chat/completions
LLM_MODEL=gpt-4o-mini
FRONTEND_URL=http://localhost:5173
```

**Frontend** (`frontend/.env` copied from `frontend/.env.example`):
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

### 2. Install & Seed Backend
```bash
cd backend
npm install
npm run seed   # Seeds categories, 10 services, sample bookings, and demo accounts
npm run dev    # Starts API on http://localhost:5000
```

Demo accounts created by `npm run seed` (password: `Password123!`):
- **Customer**: `customer@smartbooking.com`
- **Provider**: `provider.hvac@smartbooking.com`
- **Admin**: `admin@smartbooking.com`

### 3. Install & Run Frontend
```bash
cd frontend
npm install
npm run dev    # Starts Vite dev server on http://localhost:5173
```

---

## Testing

### Automated Backend Tests
```bash
cd backend
npm test
```
To run full live MongoDB + Redis integration tests against your test database:
```bash
MONGODB_URI="your_test_mongodb_uri" npm test
```

### Frontend Production Build Verification
```bash
cd frontend
npm run build
```

---

## Deployment

- **Backend (Render)**: Connect this repository using [`render.yaml`](./render.yaml) (root directory `backend`, build `npm install`, start `npm start`, health check `/api/health`).
- **Frontend (Vercel)**: Import repository with root directory `frontend`, framework Vite, and set `VITE_API_BASE_URL` to your Render `/api` URL. SPA rewrites are configured in [`frontend/vercel.json`](./frontend/vercel.json).
