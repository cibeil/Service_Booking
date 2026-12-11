# REST API Documentation

Base URL: `http://localhost:5000/api` (Local) or `https://<your-render-app>.onrender.com/api` (Production)

Authentication: Bearer JWT in `Authorization: Bearer <token>` header.

---

## Health Check
- `GET /api/health` — Returns API, MongoDB, and Redis health status (`200 OK` or `503 Service Unavailable` if DB disconnected).

---

## 1. Authentication (`/api/auth`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Register a customer or provider account, returns JWT + user |
| `POST` | `/api/auth/login` | Public | Authenticate user with email & password, returns JWT + user |
| `POST` | `/api/auth/logout` | Authenticated | Blacklist current token in Redis (with TTL matching token expiry) |
| `GET` | `/api/auth/me` | Authenticated | Get current authenticated user profile |

---

## 2. Users (`/api/users`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/users/profile` | Authenticated | Get logged-in user's profile |
| `PUT` | `/api/users/profile` | Authenticated | Update name, phone, specialty, or password |

---

## 3. Services (`/api/services`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/services` | Public | List services (supports `?search=`, `?category=`, `?available=true`). Uses Redis cache (`TTL 300s`). |
| `GET` | `/api/services/categories` | Public | List active service categories. Uses Redis cache (`TTL 600s`). |
| `GET` | `/api/services/:id` | Public | Get single service details with provider info |
| `GET` | `/api/services/:id/slots?date=YYYY-MM-DD` | Public | Get available & booked time slots for a service on a given date |
| `POST` | `/api/services` | Admin, Provider | Create a new service (invalidates Redis service cache) |
| `PUT` | `/api/services/:id` | Admin, Owner Provider | Update a service (invalidates Redis service cache) |
| `DELETE` | `/api/services/:id` | Admin, Owner Provider | Delete a service (invalidates Redis service cache) |

---

## 4. Bookings (`/api/bookings`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/bookings` | Customer | Create a booking with backend conflict check & Redis temporary booking hold/cache |
| `GET` | `/api/bookings/my` | Customer | Get logged-in customer's booking history & statuses |
| `GET` | `/api/bookings/:id` | Customer (owner), Provider (assigned), Admin | Get details of a specific booking |
| `PATCH` | `/api/bookings/:id/cancel` | Customer (owner), Admin | Cancel an eligible booking (`Pending`, `Accepted`, `Confirmed`) |
| `PATCH` | `/api/bookings/:id/status` | Provider (assigned), Admin | Transition booking status (`Accepted`, `Rejected`, `Confirmed`, `In Progress`, `Completed`) |

---

## 5. Providers (`/api/providers`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/providers/dashboard` | Provider | Summary metrics + upcoming schedule |
| `GET` | `/api/providers/bookings` | Provider | View bookings assigned to the logged-in provider |
| `GET` | `/api/providers/services` | Provider | View services owned by the logged-in provider |
| `PATCH` | `/api/providers/availability` | Provider | Update provider working days, hours, and availability flag |
| `PATCH` | `/api/providers/services/:id/availability` | Provider | Toggle availability of a specific service (invalidates cache) |

---

## 6. Admin (`/api/admin`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `GET` | `/api/admin/stats` | Admin | Dashboard totals (customers, providers, services, bookings, status breakdown) |
| `GET` | `/api/admin/users` | Admin | List all customers and providers (supports `?role=`) |
| `PATCH` | `/api/admin/users/:id/status` | Admin | Activate or deactivate a user account |
| `GET` | `/api/admin/bookings` | Admin | View all bookings across the platform (supports `?status=`) |
| `GET` | `/api/admin/categories` | Admin | List all categories |
| `POST` | `/api/admin/categories` | Admin | Create a new category (invalidates Redis category cache) |
| `PUT` | `/api/admin/categories/:id` | Admin | Update a category (invalidates Redis category cache) |
| `DELETE` | `/api/admin/categories/:id` | Admin | Delete a category (invalidates Redis category cache) |

---

## 7. AI Smart Recommendations (`/api/ai`)
| Method | Endpoint | Access | Description |
|---|---|---|---|
| `POST` | `/api/ai/recommend` | Authenticated | Classify natural-language request and recommend matching DB services |
| `GET` | `/api/ai/history` | Authenticated | Retrieve the logged-in user's recent AI recommendation history |
