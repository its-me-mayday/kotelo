# Sign in with Google

Kotelo signs people in with Google and reads their name, picture and birth date. Google Drive is not requested at sign in: the Drive picker asks for `drive.file` when someone imports, and the token lives for about an hour in the browser.

## Create the credentials

1. In the Google Cloud Console create a project and open APIs and services.
2. Enable the **People API** and the **Google Picker API**.
3. Configure the OAuth consent screen and add the scopes `openid`, `email`, `profile` and `https://www.googleapis.com/auth/user.birthday.read`. In testing mode add yourself as a test user.
4. Create an **OAuth client ID** of type Web application. Add the redirect URI `http://127.0.0.1:54321/auth/v1/callback` for the local Supabase, and your project callback in production.
5. Create an API key restricted to the Picker API for the Drive import.

## Configure

Local, in `supabase/.env` (ignored by git):

```
SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID=...apps.googleusercontent.com
SUPABASE_AUTH_EXTERNAL_GOOGLE_SECRET=...
```

Set `auth.external.google.enabled` to `true` in `supabase/config.jsonc`, then `supabase stop && supabase start`.

For the Drive import add `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and `NEXT_PUBLIC_GOOGLE_API_KEY` to `apps/web/.env.local`.
