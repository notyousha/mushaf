# Sign-in: what is needed to switch it on

State on 24 December 2026: **not built and not shown anywhere in the app.** There is no backend, and creating one needs an
account in the owner's name. The app is complete without it: everything is kept on the phone, and Settings, Your data saves a
copy and brings one in.

## What the owner does (about 30 minutes, nothing to pay)

1. Make a project at supabase.com (free tier), region nearest most readers. Send the **project URL** and the **publishable
   key** (`sb_publishable_…` or `anon`). Both are public by design. Never send or commit the secret or `service_role` key.
2. Google: Google Cloud console, OAuth consent screen (External), one Web client. Put its id and secret into Supabase, not into
   the repository.
3. Apple: developer.apple.com, enable Sign in with Apple on the App ID `com.almauiza.quran`, make a Services ID and a key, and
   enter them in Supabase. The web key expires after six months at most: put a reminder in the calendar.
4. Email: nothing to do for testing. For real use, an SMTP sender, because the built-in one is heavily limited.

## What is then built

- `@supabase/supabase-js`, loaded only when somebody signs in; Google, Apple and email code.
- One table, `saves` (one row a reader: the same JSON as the saved copy), with row level security so that a reader can touch only
  their own row, and a `delete-account` function.
- On sign-in the phone's record and the saved one are **joined** by the code that already joins a copy (`restoreBackup`), never
  replaced. Signing out leaves the phone's record where it is.
- The two addresses in the Content-Security-Policy, the privacy page and both stores' data forms changed in the same commit.
- App Store rule 5.1.1(v): an account that can be made in the app must be deletable in the app.
- After that the complete regression runs again (section 25 of the brief). Results from before do not carry over.
