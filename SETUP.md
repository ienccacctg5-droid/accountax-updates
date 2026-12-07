# AccounTAX automatic reminders: setup

What runs where
- `index.html` is your site (already updated).
- `netlify/functions/` is the small server part:
  - `subscribe`, `confirm`, `unsubscribe`: sign-up with email confirmation, and the unsubscribe link.
  - `send-reminders`: runs every day at 8:00 AM Manila time. Last-week-of-month email on the first day of the last 7 days of the month; one-week-before email 7 days before each due date.
  - `broadcast`: owner-only (test emails, dry run, "Other update" to everyone).

## 1. Resend (sender)
1. Make a free account at resend.com.
2. Add your domain (Domains > Add) and add the DNS records it shows. You need a domain you own.
   Without a domain you can only test, with `onboarding@resend.dev` as the sender, and Resend limits that to your own account email (check Resend's current rules).
3. Create an API key (API Keys > Create).

## 2. Deploy this FOLDER to Netlify
The functions only deploy from a folder deploy (Git or the Netlify CLI), not by uploading a single index.html.
- Git: push this folder to a GitHub repo, then in Netlify: Add new site > Import from Git. No build command; publish directory `.`.
- Or CLI: `npm i -g netlify-cli`, then in this folder `npm install` and `netlify deploy --prod`.

## 3. Environment variables (Netlify > Site configuration > Environment variables)
| Name | Value |
|---|---|
| `RESEND_API_KEY` | the key from Resend |
| `FROM_EMAIL` | `AccounTAX <reminders@yourdomain.com>` |
| `OWNER_KEY` | a long secret you invent (this is your owner key) |
| `SITE_URL` | `https://accoun-tax.netlify.app` (or your custom domain) |

Redeploy after saving them.

## 4. Test
1. Open the site > Reminders > Owner (unlock) > paste your OWNER_KEY.
2. Put your email in "Send test to" and press **Send test via server**.
3. Subscribe with your own email on the Reminders tab, then tap the confirmation link in the email.
4. Press **Dry run** to see who would get what today. Check Netlify > Functions > send-reminders > logs after 8:00 AM.

## Things to know
- Subscribers must confirm by email first, so nobody can sign up someone else.
- The server knows each subscriber's profile and "filed" marks only as of their last visit to the site (synced a few seconds after the page loads). A return marked filed later can still get a reminder until they open the site again.
- Resend's free plan allows 100 emails a day and 3,000 a month.
- The holiday list in `_lib/deadlines.mjs` is the same partial list as the page. Update both each year.
