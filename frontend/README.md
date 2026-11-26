# Reddit Search Engine — Frontend

Single-page React 19 + Vite 8 web interface for searching, filtering, and autocompleting indexed Reddit posts.

## Commands

```bash
npm install      # install dependencies
npm run dev      # start local dev server on http://localhost:5173 (proxies /api -> :8080)
npm run build    # build production bundle into dist/
npm run lint     # run oxlint static checks
npm test         # run Vitest + Testing Library unit/component suite
```

## Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_ADMIN_API_KEY` | *(unset)* | Optional key sent as `X-Admin-Key` header on `/api/admin/*` requests when the backend sets `ADMIN_API_KEY`. |
