# Setup guide: UI + email verification code + Continue with Google

Everything in this folder has the same paths as your project. Copy `backend` and `frontend` into your project folder and choose **Replace the files in the destination**. Your `.env` files and `node_modules` are not in here, so they stay safe.

Tip: first run `git checkout -b auth-upgrade` so your old version stays safe on `main`.

---

## 1. Install the new package (backend)

```
cd backend
npm install nodemailer
npm install -D @types/nodemailer
```

## 2. Add settings to `backend/.env`

`EMAIL_CODE_SECRET` is required. The server will not start without it.

```
EMAIL_CODE_SECRET=type-a-long-random-text-here-at-least-16-characters
```

These are optional. Leave them out for now:

```
SMTP_HOST=
SMTP_PORT=465
SMTP_USER=
SMTP_PASS=
MAIL_FROM=
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI=http://localhost:4000/api/v1/auth/google/callback
```

With `SMTP_HOST` empty, the 6-digit code is printed in the backend terminal. With the Google values empty, the Google button is hidden.

## 3. Update the database (important)

```
cd backend
npx prisma migrate dev --create-only --name email_verification_and_google
```

Open the newest folder inside `backend/prisma/migrations/` and open its `migration.sql`. Add this line at the very **bottom** and save:

```sql
UPDATE "User" SET "emailVerifiedAt" = "createdAt" WHERE "emailVerifiedAt" IS NULL;
```

Why: accounts that already exist were created before email verification, so this marks them as verified. Without this line, every account you already have would be locked out.

Then apply it and fill the demo data:

```
npx prisma migrate dev
npm run db:seed
```

## 4. Run

```
cd backend
npm run dev
```

In a second terminal:

```
cd frontend
npm run dev
```

Open `http://localhost:3000`. Always use `localhost`, not `127.0.0.1`. The login cookie is tied to the host name.

## 5. Test the email code (no Gmail needed)

1. Click Create account, fill the form, and submit.
2. Look at the **backend terminal**. You will see a block starting with `[mail:dev]` that contains your 6-digit code.
3. Type that code on the page. You are logged in.
4. Try a wrong code first to see the "attempts left" message.
5. Sign out, create another account, and then try to Sign in before verifying. You will be taken back to the code page.

## 6. Send real emails through Gmail (optional)

1. Turn on **2-Step Verification** for your Google account.
2. Open `myaccount.google.com/apppasswords`, create an app password named "Event Scheduling", and copy the 16 characters.
3. In `backend/.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=yourname@gmail.com
SMTP_PASS=the16characterpassword
```

4. Restart the backend. Never put this file on GitHub. If it ever leaks, delete that app password and make a new one.

## 7. Turn on Continue with Google (optional)

1. Go to `console.cloud.google.com` and create a project, for example "Event Scheduling".
2. Open **APIs & Services**, then the **OAuth consent screen** (it may be called **Google Auth Platform**). Choose **External**, fill in the app name and your email, and save.
3. While the app is in **Testing** mode, add your own Gmail address under **Test users**. Only test users can sign in until the app is published.
4. Open **Credentials**, then **Create credentials**, then **OAuth client ID**. Choose **Web application**.
5. Under **Authorized redirect URIs**, add exactly this and save:

```
http://localhost:4000/api/v1/auth/google/callback
```

6. Copy the Client ID and Client secret into `backend/.env`:

```
GOOGLE_CLIENT_ID=paste-here
GOOGLE_CLIENT_SECRET=paste-here
```

7. Restart the backend and reload the login page. "Continue with Google" appears.

## How the two sign-in ways behave

| | Email + password | Continue with Google |
|---|---|---|
| First time | Register, then type the 6-digit code | Register page: choose a role, then Sign up with Google |
| Next times | Email + password, no code | One click |
| Password | Yes | No |
| Email proof | The 6-digit code | Google already verified it |

Rules worth knowing:

- Login page + Google works for accounts that already exist. A brand-new person is told to use the Register page so they can choose a role.
- If a Google email matches an existing verified account, the two are linked automatically.
- If it matches an account that was never verified, Google is linked and the old password is deleted. This stops someone from pre-registering your email with their own password.

## If something goes wrong

| Problem | Fix |
|---|---|
| Backend will not start: `EMAIL_CODE_SECRET` | Add it to `backend/.env` (step 2). |
| You cannot sign in to old accounts | The migration line in step 3 was missed. Run it in a database tool, or re-run the seed. |
| Google says `redirect_uri_mismatch` | The redirect URI in Google Cloud must match step 7 exactly, with no trailing slash. |
| Google says access blocked | Add your Gmail as a Test user (step 7.3). |
| After Google you land on the login page with an error | The message tells you what happened. |
| No Google button | `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` is empty, or the backend was not restarted. |
| `prisma migrate dev` talks about drift | Share the full message. Do not press "reset" if you have data you care about. |

## Tests

```
cd backend
npm test
```

Expected: 128 tests pass (your 89 plus 39 new ones for the code, the rules, the email template, and Google sign-in).
