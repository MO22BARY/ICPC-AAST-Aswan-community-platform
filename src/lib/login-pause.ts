// src/lib/login-pause.ts
// The one refusal the login page shows word for word. Kept apart from auth.ts, which is
// server only.
export const LOGIN_PAUSED =
  "Too many wrong passwords from here. Wait 15 minutes, or use \u201cForgot password\u201d.";
