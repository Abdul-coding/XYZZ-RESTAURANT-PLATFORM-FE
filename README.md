# XYZZ Smart Restaurant

React client for the Nest API in `../XYZZ SMART RESTAURANT`. This folder is its own app. It talks to the API over HTTP and does not import backend code.

The product design still lists Next.js as a later option. This app is a Vite SPA so table QR links (`/t/{qrToken}`) are client routes on one origin.

## Run

```bash
cp .env.example .env
npm install
npm run dev
```

The dev server is `http://localhost:5173`. The API is expected at `http://localhost:3000`.

Staff sign in at `/login`. Admins and managers land on the admin dashboard at `/dashboard`; chefs and waiters go to `/ops/kitchen` and `/ops/service`. Local seed accounts: `admin@xyzz.local`, `waiter@xyzz.local`, and `chef@xyzz.local`, password `ChangeMe123!`.

Printed table QRs use the API env `CUSTOMER_APP_URL`. For local scans, set that to `http://localhost:5173` in the API `.env` and restart the API.

## Docs

- [How the client connects](docs/client-connection.md)
- [Folder layout and routes](docs/folder-layout.md)
- [Admin dashboard design](docs/XYZZ_Admin_Dashboard_FE_Design.md)

Route catalog for the API: `http://localhost:3000/docs`.
