# Local login origin regression

The reported `POST http://localhost:3001/api/auth/login` returned `403` with error code `ORIGIN_REJECTED`. The API's mutation hook compared the browser Origin exactly with `APP_BASE_URL=http://localhost:3000`. Next development had fallen back to port 3001 because port 3000 was occupied. The request reached the correct API through the existing Next rewrite; the hook rejected it before validation, database lookup or password verification.

`apps/api/src/request-origin.mjs` keeps exact origin matching in production. Outside production, when the configured application origin is itself a known local development origin, it permits only HTTP localhost/127.0.0.1 on ports 3000 and 3001. It never derives trust from Host or forwarding headers. Missing/null origins, other ports, external sites and deceptive hostnames remain forbidden. Custom application origins still require an exact match. Production still requires HTTPS.

Passwords remain Argon2id-verified. Sessions remain random opaque tokens with hashed database storage, expiration and HttpOnly/SameSite=Strict cookies (Secure in production). This application does not use JWT or Auth.js session secrets. No environment values, password hashes, role assignments or account statuses were changed. Blocked accounts retain the same safe 401 response as invalid credentials; they are not automatically enabled.

The form now uses an immediate ref lock in addition to its disabled/loading UI, preventing duplicate submissions before React updates. Existing localized API error handling and entered email retention are preserved.

Run `npm run test:auth` for isolated PostgreSQL authentication checks. To test the actual alternate frontend port, use PowerShell:

```powershell
$env:PW_DISABLE_TS_ESM='1'
$env:E2E_BASE_URL='http://localhost:3001'
npm.cmd exec playwright -- test tests/e2e/login-origin.spec.ts --workers=1
```

The browser regression creates randomly named temporary learner fixtures, verifies HY/EN/RU login, safe failures, no duplicate requests, protected access and logout, and removes only its own fixtures. The dedicated integration suite covers disabled accounts, invalid/expired sessions, role boundaries and throttling.

Restart an API process that does not run in watch mode after deploying this change. Development may use `ARMTEC_NEXT_DIST_DIR=.next-dev-login` and production verification `.next-build-login-check` to avoid simultaneous Next processes writing the same output directory. Neither output directory changes application behavior.
