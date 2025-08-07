# Server API

This service provides authentication, profiles, IPTV discovery/playback helpers, and user data rails (favorites and watch history) scoped to profiles.

## Auth

- POST /api/auth/register
- POST /api/auth/login
- GET /api/auth/me

Refer to existing sections in source for details.

## Profiles

- GET /api/profiles
- POST /api/profiles
- PATCH /api/profiles/:id
- DELETE /api/profiles/:id

## User Data: Favorites and Watch History

All routes require:
- Authorization: Bearer <JWT>
- A valid profileId belonging to the authenticated user. The module validates ownership and returns 404 if not found or not owned.

ContentType enum values:
- LIVE | MOVIE | SERIES

Pagination query:
- page: number (default 1)
- limit: number (default 100, max 500)

### Favorites

- POST /api/user-data/favorites
  - Body:
    {
      "profileId": "c123...",
      "contentId": "string",
      "contentType": "LIVE|MOVIE|SERIES",
      "title": "Display Title",
      "poster": "https://... (optional)"
    }
  - Behavior: Idempotent upsert by (profileId, contentId, contentType).
    - 201 Created: { "created": true, "favorite": Favorite }
    - 200 OK: { "created": false, "favorite": Favorite } when it exists
  - Favorite payload:
    {
      "id": "cuid",
      "profileId": "cuid",
      "contentId": "string",
      "contentType": "LIVE|MOVIE|SERIES",
      "title": "string",
      "poster": "https://... (optional)",
      "createdAt": "ISO string"
    }

- DELETE /api/user-data/favorites
  - Body:
    {
      "profileId": "c123...",
      "contentId": "string",
      "contentType": "LIVE|MOVIE|SERIES"
    }
  - 200 OK: { "success": true } (idempotent)

- GET /api/user-data/favorites?profileId=c123&contentType=MOVIE&page=1&limit=100
  - 200 OK: Favorite[] ordered by createdAt desc

### Watch History (Continue Watching)

- POST /api/user-data/history
  - Body:
    {
      "profileId": "c123...",
      "contentId": "string",
      "contentType": "LIVE|MOVIE|SERIES",
      "positionSeconds": 120,
      "durationSeconds": 3600
    }
  - Validation: non-negative integers; positionSeconds ≤ durationSeconds. Upsert by (profileId, contentId, contentType) and sets lastWatchedAt = now.
  - 200 OK: WatchHistory record payload:
    {
      "id": "cuid",
      "profileId": "cuid",
      "contentId": "string",
      "contentType": "LIVE|MOVIE|SERIES",
      "positionSeconds": 120,
      "durationSeconds": 3600,
      "lastWatchedAt": "ISO string"
    }

- GET /api/user-data/history?profileId=c123&contentType=SERIES&page=1&limit=100
  - 200 OK: WatchHistory[] ordered by lastWatchedAt desc

- DELETE /api/user-data/history
  - Body:
    {
      "profileId": "c123...",
      "contentId": "string",
      "contentType": "LIVE|MOVIE|SERIES"
    }
  - 200 OK: { "success": true } (idempotent)

### Errors

- 400 ValidationError: invalid request bodies/queries
- 401 Unauthorized: missing/invalid JWT
- 404 NotFound: profile not found or not owned by current user
- 409 Conflict: reserved for future scenarios (e.g., profile name conflicts)

### Light Rate Limiting

- Global: 100 req / 15 min / IP (already applied in app)
- User Data POST routes: 60 req / 15 min / IP (module-level limiter)

## Curl Examples

Assume env:
- TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/login -H "Content-Type: application/json" -d '{"email":"you@example.com","password":"secret"}' | jq -r .token)
- PROFILE_ID="c123..."

Create favorite (idempotent):
curl -s -X POST http://localhost:3000/api/user-data/favorites \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"profileId":"'"$PROFILE_ID"'","contentId":"movie-123","contentType":"MOVIE","title":"The Movie","poster":"https://img/p.jpg"}'

List favorites:
curl -s "http://localhost:3000/api/user-data/favorites?profileId=$PROFILE_ID&contentType=MOVIE&page=1&limit=50" \
  -H "Authorization: Bearer $TOKEN"

Delete favorite:
curl -s -X DELETE http://localhost:3000/api/user-data/favorites \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"profileId":"'"$PROFILE_ID"'","contentId":"movie-123","contentType":"MOVIE"}'

Upsert watch history:
curl -s -X POST http://localhost:3000/api/user-data/history \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"profileId":"'"$PROFILE_ID"'","contentId":"series-456","contentType":"SERIES","positionSeconds":120,"durationSeconds":3600}'

List watch history:
curl -s "http://localhost:3000/api/user-data/history?profileId=$PROFILE_ID&contentType=SERIES&page=1&limit=50" \
  -H "Authorization: Bearer $TOKEN"

Delete watch history:
curl -s -X DELETE http://localhost:3000/api/user-data/history \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"profileId":"'"$PROFILE_ID"'","contentId":"series-456","contentType":"SERIES"}'