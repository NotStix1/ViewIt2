# ViewIt Web (Frontend)

React + TypeScript + Vite frontend for the ViewIt IPTV app. Includes Tailwind CSS, React Router, React Query, MSW mock mode, HLS player placeholder, ESLint, Prettier, Vitest.

## Tech stack
- React 18 + Vite 5 (TypeScript)
- Tailwind CSS + PostCSS + Autoprefixer
- React Router v6
- TanStack Query (React Query)
- MSW (Mock Service Worker) for mock APIs
- hls.js for HLS playback placeholder
- ESLint + Prettier
- Vitest + @testing-library/react
- Zod + React Hook Form (@hookform/resolvers)

## Requirements
- Node.js >= 18
- npm (used for installation in this environment)

## Environment variables
Copy `.env.example` to `.env` and adjust values. Defaults are set to work locally.

- `VITE_API_BASE_URL` — base API URL for the backend. Default: `http://localhost:3001`
- `VITE_FEATURE_MOCK` — `1` to enable mock mode (MSW), `0` to call the real backend
- `VITE_APP_NAME` — display name
- `VITE_DEMO_HLS_URL` — sample HLS URL for validating playback

Example `.env` for using the real backend:
```
VITE_API_BASE_URL=http://localhost:3001
VITE_FEATURE_MOCK=0
```

Example `.env` for using MSW mocks:
```
VITE_FEATURE_MOCK=1
```

## Getting started

1) Install dependencies (using npm in this environment)
```
cd apps/web
npm install --legacy-peer-deps
```

If you need the form/validation libs (used by auth pages), install:
```
npm i react-hook-form @hookform/resolvers zod @tanstack/react-query --legacy-peer-deps
```

2) Development server
```
npm run dev
```
Open http://localhost:5173

3) Build
```
npm run build
```

4) Preview production build
```
npm run preview
```
Preview runs on http://localhost:4173

## Mock mode (MSW)
When `VITE_FEATURE_MOCK=1`, the app registers MSW in the browser and serves mocked endpoints to enable UI development without the backend. See `src/mocks/*`. A small dev banner indicates “Mock mode active” on protected pages.

## Frontend wiring (Auth + Profiles)
- Central API client: `src/lib/apiClient.ts` handles:
  - Base URL via `VITE_API_BASE_URL`, mock toggle via `VITE_FEATURE_MOCK`
  - Authorization `Bearer <token>` header from the in-memory store
  - JSON parsing and error normalization (400 Zod errors, 401, 404, 409)
  - Typed endpoints:
    - `api.auth.register(email, password)` -> `{ token, user }`
    - `api.auth.login(email, password)` -> `{ token, user }`
    - `api.auth.me()` -> `{ user }`
    - `api.auth.logout()` -> `{ success: true }`
    - `api.profiles.list()` -> `Profile[]`
    - `api.profiles.create({ name, avatar? })` -> `Profile`
    - `api.profiles.update(id, payload)` -> `Profile`
    - `api.profiles.remove(id)` -> `{ success: true }`
- Auth store: `src/lib/authStore.ts`
  - Keeps token and user in memory with localStorage hydration for token
  - `bootstrap()` loads user via `/auth/me` if token is present, clears if invalid
  - `login()`/`register()` store token and preload user
  - `logout()` clears token, user, and selected profile
- Route guards: `src/lib/routeGuards.tsx`
  - Shows a loading state until auth bootstrap completes
  - Guards `/profiles`, `/live`, `/movies`, `/series` by wrapping with `PrivateRoute`
  - Shows a dev-only “Mock mode active” banner when `VITE_FEATURE_MOCK=1`
- Auth UI: `src/pages/auth/Login.tsx`, `src/pages/auth/Register.tsx`
  - React Hook Form + Zod for client validation
  - On success, token is persisted via the store, user is preloaded, navigate to `/profiles`
  - Displays server errors
- Profiles UI: `src/pages/Profiles.tsx`
  - List, create, inline rename, and delete profiles
  - After first profile creation, redirects to home `/` and persists selected profile id
- Profile store: `src/lib/profileStore.ts`
  - Tiny store to keep the selected profile id with localStorage persistence

## Running against the backend

Backend default: `http://localhost:3001`

1) Start the backend (see the server README)
2) Configure `.env`:
```
VITE_API_BASE_URL=http://localhost:3001
VITE_FEATURE_MOCK=0
```
3) Start the frontend:
```
npm run dev
```

Validation steps:
- Register a user via `/auth/register` and then login via `/auth/login`
- After login, you are redirected to `/profiles`
- `/profiles` initially empty — create a profile
- After first profile creation you are redirected to `/`
- Refresh the page; token persists and user is revalidated via `/auth/me`

## Scripts
- `npm run dev` — start Vite dev server
- `npm run build` — typecheck and build
- `npm run preview` — preview built assets
- `npm run lint` — ESLint
- `npm run format` — Prettier
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — Vitest

## Notes
- Dark theme and UI shell are preserved.
- Imports are kept relative (no TS path aliases).

## Docker
A Dockerfile is provided to build static assets and serve them via `vite preview` in production. You can change the server later as needed.