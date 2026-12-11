# Database Schema Documentation (MongoDB + Mongoose)

All persistent data is stored in **MongoDB Atlas** using Mongoose schemas with timestamps, validation rules, foreign-key references, and performance/integrity indexes.

## 1. `User` (`users` collection)
| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required, trimmed, 2-80 chars |
| `email` | String | Required, unique, lowercase, valid email regex |
| `password` | String | Required, min 6 chars, hashed via `bcryptjs` (salt rounds: 10), `select: false` |
| `role` | String | Enum: `customer`, `provider`, `admin` (default: `customer`) |
| `phone` | String | Optional, trimmed |
| `specialty` | String | Optional (used for providers) |
| `isActive` | Boolean | Default: `true` |
| `availabilitySchedule` | Object | `{ workingDays: [String], startHour: String, endHour: String, isAvailable: Boolean }` |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose `timestamps: true` |

**Indexes**: `{ email: 1 }` (unique), `{ role: 1, isActive: 1 }`

---

## 2. `Category` (`categories` collection)
| Field | Type | Constraints / Notes |
|---|---|---|
| `name` | String | Required, unique, trimmed |
| `slug` | String | Required, unique, lowercase |
| `icon` | String | Icon identifier for UI rendering (e.g., `wrench`, `snowflake`, `zap`) |
| `description` | String | Optional category description |
| `isActive` | Boolean | Default: `true` |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose |

**Indexes**: `{ name: 1 }` (unique), `{ slug: 1 }` (unique)

---

## 3. `Service` (`services` collection)
| Field | Type | Constraints / Notes |
|---|---|---|
| `serviceName` | String | Required, trimmed, 2-120 chars |
| `category` | String | Required, trimmed (matches managed categories) |
| `description` | String | Required, max 1000 chars |
| `price` | Number | Required, min `0` |
| `duration` | Number | Required, duration in minutes (min `15`, max `480`) |
| `availability` | Boolean | Default: `true` |
| `providerId` | ObjectId | Ref: `User`, required |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose |

**Indexes**:
- `{ category: 1, availability: 1 }`
- `{ providerId: 1 }`
- Text index on `{ serviceName: 'text', description: 'text', category: 'text' }`

---

## 4. `Booking` (`bookings` collection)
| Field | Type | Constraints / Notes |
|---|---|---|
| `customerId` | ObjectId | Ref: `User`, required |
| `providerId` | ObjectId | Ref: `User`, required |
| `serviceId` | ObjectId | Ref: `Service`, required |
| `appointmentDate` | String | Required, `YYYY-MM-DD` |
| `appointmentTime` | String | Required, `HH:mm` (24-hour slot) |
| `customerDescription` | String | Optional, max 1000 chars |
| `aiRecommendation` | Object | Optional snapshot `{ category, problem, reason, source }` |
| `status` | String | Enum: `Pending`, `Accepted`, `Rejected`, `Confirmed`, `In Progress`, `Completed`, `Cancelled` (default: `Pending`) |
| `statusHistory` | Array | `[{ status, changedBy, note, changedAt }]` |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose |

**Indexes & Conflict Prevention**:
- `{ customerId: 1, createdAt: -1 }`
- `{ providerId: 1, appointmentDate: 1, appointmentTime: 1 }`
- Partial unique index on `{ providerId: 1, appointmentDate: 1, appointmentTime: 1 }` where `status` is NOT in `['Rejected', 'Cancelled']` to guarantee zero double-booking even under concurrent requests.

---

## 5. `AIRequest` (`airequests` collection)
| Field | Type | Constraints / Notes |
|---|---|---|
| `customerId` | ObjectId | Ref: `User`, required |
| `originalRequest` | String | Required, trimmed, max 1500 chars |
| `predictedCategory` | String | Required |
| `identifiedProblem` | String | Required |
| `recommendedServices` | Array | `[{ serviceId: ObjectId (Ref Service), serviceName: String, reason: String, price: Number, duration: Number }]` |
| `source` | String | Enum: `llm`, `fallback` |
| `createdAt` / `updatedAt` | Date | Managed by Mongoose |

**Indexes**: `{ customerId: 1, createdAt: -1 }`
