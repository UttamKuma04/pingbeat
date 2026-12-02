# APM SDK

The single-file SDKs now live in [`frontend/public/sdk/`](../../frontend/public/sdk/):

- `pingbeat_sdk.py` — Django, FastAPI, Flask
- `pingbeat_sdk.js` — Express / Node

They were moved out of `docs/` because they are a **download**, not a document.
`frontend/public/` is copied verbatim into the Vite build output, so these files
are served as real static assets:

- https://pingbeat.in/sdk/pingbeat_sdk.py
- https://pingbeat.in/sdk/pingbeat_sdk.js

While they sat under `docs/` nothing served them, so the integration guide at
`/apm/doc` told users to "drop the single-file SDK into your project" and to
`import pingbeat_sdk` with no way to obtain it — the guide was unfollowable.

Edit the files in `frontend/public/sdk/` only. There is deliberately no second
copy to keep in sync.
