# SmartQR Kitchen & Dine — Smart Restaurant QR Ordering & KDS

A full-stack monorepo implementing a **Smart Restaurant QR Ordering & Kitchen Display System (KDS)** with real-time Socket.io updates, anti-prank rotating table sessions, Haversine geofence guard, MongoDB co-occurrence item recommendations, eSewa/Khalti/Cash checkout, and PDF receipt generation.

## Project Structure

```
/server   — Node.js, Express, Mongoose, Socket.io v4, PDFKit, QRCode, Jest + Supertest
/client   — React (Vite), Tailwind CSS, React Router, Axios, Socket.io-client, Recharts
render.yaml
```

## Quick Start (Local)

### 1. Backend (`/server`)
```bash
cd server
npm install
npm start
```
- Uses `MONGO_URI` from `server/.env` if provided; otherwise automatically falls back to local MongoDB (`127.0.0.1:27017`) or `mongodb-memory-server` and auto-seeds 3 staff accounts, 39 menu items (NPR), 8 tables with QR codes, and 18 historical paid orders.

### 2. Frontend (`/client`)
```bash
cd client
npm install
npm run dev
```
Open `http://localhost:5173/`.

## Demo Staff Credentials

| Role | Email | Password | Portal |
|---|---|---|---|
| Admin | `admin@smartqr.com` | `admin123` | `/admin` |
| Kitchen | `kitchen@smartqr.com` | `kitchen123` | `/kds` |
| Waiter | `waiter@smartqr.com` | `waiter123` | `/waiter` |

## Automated Test Results

Run the Jest + Supertest suite from `/server`:
```bash
cd server
npm test
```
All **15/15** tests pass (`U1`–`U7` unit tests and `S1`–`S8` system tests):
- `U1`–`U2`: `haversineDist()` & `checkRadius()` geofence math (`R = 6371000`m).
- `U3`–`U4`: `validateSession()` active vs. expired/rotated tokens (HTTP 403).
- `U5`: `login()` JWT issuance & role payload.
- `U6`: `getCoOccurringItems()` MongoDB aggregation pipeline.
- `U7`: `generatePDF()` itemized PDFKit buffer (`%PDF`).
- `S1`–`S8`: End-to-end Guest QR session, customized order placement + Socket.io `new_order`, off-site/old token 403 block, KDS `Preparing`/`Ready` `status_update`, live Out-of-Stock toggle, `waiter_call` alert, eSewa sandbox checkout + token rotation + PDF receipt, and Waiter RBAC 403 guard on `/api/admin/analytics`.
