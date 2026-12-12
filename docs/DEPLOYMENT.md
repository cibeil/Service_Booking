# Deployment Guide (Render + Vercel)

## 1. Prerequisites
- **MongoDB Atlas** cluster with a database user and network access (`0.0.0.0/0` or Render outbound IPs) and connection string (`MONGODB_URI`).
- **Redis Cloud** (or Upstash / Render Redis) connection string (`REDIS_URL`).
- **LLM API Key** (`LLM_API_KEY`) — supports OpenAI-compatible endpoints (or configure `LLM_API_URL` / `LLM_MODEL`). If omitted or unreachable, the AI fallback engine automatically activates.

---

## 2. Backend Deployment on Render
A `render.yaml` Blueprint is included at the repository root.

1. Push the repository to GitHub.
2. In Render Dashboard, click **New + -> Web Service** (or **Blueprint** using `render.yaml`).
3. Configure settings:
   - **Root Directory**: `backend`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
4. Add environment variables:
   - `PORT`: `5000` (Render sets `PORT` automatically as well)
   - `MONGODB_URI`: Your MongoDB Atlas connection string
   - `REDIS_URL`: Your Redis Cloud URL (e.g., `redis://default:<password>@<host>:<port>`)
   - `JWT_SECRET`: Strong random secret
   - `LLM_API_KEY`: Your LLM API key
   - `FRONTEND_URL`: Your deployed Vercel URL (e.g., `https://smart-service-booking.vercel.app`)
5. Optionally seed initial realistic categories, services, and demo accounts using:
   ```bash
   npm run seed
   ```

---

## 3. Frontend Deployment on Vercel
`frontend/vercel.json` is pre-configured with SPA fallback rewrites (`/(.*) -> /index.html`).

1. In Vercel Dashboard, click **Add New Project** and import the GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Framework Preset: **Vite** (`npm run build`, output directory: `dist`).
4. Set Environment Variable:
   - `VITE_API_URL`: `https://service-booking-7izk.onrender.com/api` (your deployed Render backend `/api` URL)
5. Deploy! Ensure `FRONTEND_URL` on Render matches your Vercel domain so CORS allows browser requests.
