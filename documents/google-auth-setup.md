# Google sign-in setup

Do this after the sign-in code is in place. The application reads the client id from env files. Do not paste it into a component or a Python module.

## Before the console steps

1. Copy [.env.example](../.env.example) to `.env` in the project root.
2. Copy [server/.env.example](../server/.env.example) to `server/.env`.
3. Create a local MariaDB database and set `DATABASE_URL` to it. Set `SECRET_KEY` to a random string of at least 32 characters. Leave `GOOGLE_CLIENT_ID` empty until the steps below.
4. From `server/`, install the requirements and apply the migration:

```text
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --no-access-log
```

5. From the project root, run `npm run dev`. The dev server proxies `/api` to `API_PROXY_TARGET`.

Until `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID` are set, the Google button explains that sign-in is not configured. Email sign-in and the account page work without Google.

## Create the OAuth client

1. Open Google Cloud Console and create or choose a project.
2. Configure the OAuth consent screen for that project. External testing is enough for local development.
3. Create an OAuth client of type Web application.
4. Add authorized JavaScript origins. For local development use the exact origin in the browser, for example `http://localhost:5173` and `http://127.0.0.1:5173`. Add `http://localhost:5174` as well if Vite moved to that port. For the GoDaddy site, add `https://` plus the domain only. Do not add a path.
5. A client secret is not used. The browser receives an ID token and the API checks its audience and issuer.

## Put the client id in env

1. Copy the client id into `VITE_GOOGLE_CLIENT_ID` in the root `.env`.
2. Copy the same client id into `GOOGLE_CLIENT_ID` in `server/.env`.
3. Keep `GOOGLE_ISSUER` as the comma-separated issuers from `server/.env.example` unless Google documents a different issuer for the client.
4. Restart `uvicorn` and `npm run dev`. A restart is required because both processes read env at startup.

On the GoDaddy account, set the same keys in the Python app's environment and in the build environment used for `npm run build`. `VITE_GOOGLE_CLIENT_ID` is baked into the static files at build time. `GOOGLE_CLIENT_ID` stays only on the API. Set `ALLOWED_ORIGINS` to the `https` origin of the site so the session cookie is marked secure.
