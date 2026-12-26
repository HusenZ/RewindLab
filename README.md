# RewindLab

RewindLab is a deterministic replay and divergence-analysis tool for distributed applications. It reconstructs state from an event stream, compares the result with a recorded expected state and explains the first meaningful difference.

## Current capabilities

- JSON replay datasets containing an initial state, events and expected state.
- Deterministic event ordering by timestamp, sequence and event ID.
- Duplicate-event suppression with warnings.
- Explicit state operations: set, increment, delete and append.
- Sequence-gap detection for missing events.
- Stable comparison that ignores configured volatile fields such as timestamps and request IDs.
- Explainable divergence paths with expected and actual values.
- SQLite persistence for saved investigations.
- JSON API and browser workflow for running and reviewing replays.
- Automated unit, repository and HTTP tests.

## Architecture

```text
Browser -> HTTP server -> Replay service -> Replay repository -> SQLite
                              |
                         Pure replay core
```

The replay core has no database or UI imports. It accepts a plain dataset and returns a deterministic result, which makes the hard comparison logic independently testable. The service persists completed investigations; the API and UI provide the first usable workflow.

## Technology stack

- Node.js 22.5+ with ECMAScript modules.
- Node `http` for the API server.
- Node `node:sqlite` for persistence.
- Browser-native HTML, CSS and JavaScript.
- Node built-in test runner with no runtime dependency installation required.

## Prerequisites and setup

Install Node.js 22.5 or newer. Then run:

```bash
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The database is created at `data/rewindlab.sqlite` and is ignored by Git.

For development with automatic restart:

```bash
npm run dev
```

## Dataset format

```json
{
  "initialState": { "workers": 1 },
  "events": [
    {
      "id": "evt-1",
      "occurredAt": "2026-01-01T10:00:00Z",
      "sequence": 1,
      "operations": [{ "op": "set", "path": "workers", "value": 2 }]
    }
  ],
  "expectedState": { "workers": 2 },
  "volatileFields": ["requestId"]
}
```

Events may use `set`, `increment`, `delete` or `append` operations. Duplicate IDs are ignored and reported. Events are ordered by `occurredAt`, then `sequence`, then ID. The result reports `equal` or `diverged`, warnings, a timeline and the first difference.

## API

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Service health check |
| GET | `/api/replays` | List saved investigations |
| POST | `/api/replays` | Run and persist a replay (`name`, `dataset`) |
| GET | `/api/replays/:id` | Read a saved replay and result |

## Verification

```bash
npm test
npm run lint
npm run format:check
npm run build
```

## Project structure

```text
db/migrations/  SQLite schema
public/         Browser UI
scripts/        Build and verification scripts
src/            HTTP, service, repository, database and replay core
test/           Core, repository and HTTP tests
PLAN.md         Local-only plan; deliberately ignored by Git
```

## License

RewindLab is available under the [MIT License](LICENSE).
