# Feature modules

Each feature is a self-contained vertical slice. Keep UI, hooks, server
actions, and data access for a feature colocated here so the app stays
navigable as it grows.

```
features/
  conversations/     # inbox, transcripts
  knowledge-base/    # documents, crawl jobs, indexing status
  analytics/         # usage + performance dashboards
  billing/           # plan management, Shopify billing
  settings/          # shop + widget configuration
```

Shared, cross-feature primitives belong in `src/components`, `src/lib`,
or the `@chatbot-pro/*` packages — not here.
