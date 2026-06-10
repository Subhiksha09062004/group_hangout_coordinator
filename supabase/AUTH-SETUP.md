# Auth setup — no confirmation emails

This app uses **email + password only**. Users sign up and go straight to the dashboard. **No confirm-email flow.**

## One-time Supabase setting (required)

1. [Supabase Dashboard](https://supabase.com/dashboard) → your project  
2. **Authentication** → **Providers** → **Email**  
3. **Disable** “Confirm email” (toggle OFF)  
4. Click **Save**

After this, `signUp` returns a session immediately and **no confirmation email** is sent.

## Optional: reduce rate limits

With confirmation off, Supabase sends fewer emails, so you are less likely to hit “email rate limit exceeded” while testing.

## If you already signed up with confirmation ON

1. **Authentication** → **Users**  
2. Delete the test user (or confirm manually in the dashboard)  
3. Turn off “Confirm email”  
4. Sign up again in the app

## App behavior

- **Sign up** → logged in → `/dashboard`  
- **Login** → `/dashboard`  
- No “check your inbox” step in the UI

## JWT authentication

Login uses **email + password** only to obtain tokens from Supabase Auth:

1. `signInWithPassword` / `signUp` returns a **JWT** (`access_token`) and **refresh_token**
2. Tokens are stored in Zustand (`authStore`) and `sessionStorage`
3. The Supabase client sends `Authorization: Bearer <access_token>` on every request
4. `ProtectedRoute` checks the JWT is present and not expired
5. Tokens auto-refresh via Supabase `autoRefreshToken`

You do not paste or manage JWTs manually — email/password is the login form; JWT is the session credential afterward.
