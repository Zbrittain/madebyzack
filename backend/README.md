# Sign-in API

Anonymous sign-in for madebyzack.co.uk with Google or Microsoft school accounts.

## What is kept

One record per student in DynamoDB (`madebyzack-users`, London):

| Field | Example | What it is |
|---|---|---|
| `uid` | `q3V9...` | HMAC-SHA256 of the Google/Microsoft account number with a secret key. Can't be turned back. |
| `nick` | `Pixel Panda 42` | Generated nickname (computing word + animal + number). |
| `role` | `teacher` | Only present for teachers (unlocked with the teacher code). |
| `expires` | `1798000000` | Record deletes itself a year after the last sign-in. |

Never stored: name, email, photo, school, the raw Google/Microsoft account number, IP addresses.
The site asks the provider only for the `openid` scope, so the name and email are not even sent to us.
Logs keep errors only (no tokens or request bodies) for 14 days.

Later features (XP, pets, clothes, accessories, avatar, classes) add fields to the same record.

## How it fits together

- `assets/account.js` + `/account/` page: sends the student to Google/Microsoft (OpenID Connect, `response_type=id_token`, `scope=openid`, with nonce and state), then posts the returned ID token to the API.
- `backend/api/index.mjs`: AWS Lambda (Node 22, no dependencies). Checks the token's signature, issuer, audience, expiry and nonce, makes the scrambled ID, and returns its own signed sign-in token (30 days).
  Routes: `POST /login`, `GET /me`, `POST /nickname`, `POST /teacher`, `DELETE /me`.
- `backend/api.yaml`: CloudFormation for the table, function and public Function URL.
- `backend/aws-setup.yaml`: one-time setup that lets GitHub Actions (main branch only) deploy, with no stored AWS keys.
- `.github/workflows/deploy-api.yml`: tests, then deploys on changes to `backend/**` or `content/auth.json`.
- `content/auth.json`: public settings (API address, Google and Microsoft client IDs). While `api` is empty, sign-in is hidden on the site.

The secret key is created on the first deploy in AWS Parameter Store as `/madebyzack/secret`.
**Never change or delete it**: every student would get a new, empty account.

## Test locally

```
node backend/api/test.mjs
```

## One-time setup (Zack)

1. Google: create an OAuth "Web application" client. Redirect URI `https://madebyzack.co.uk/account/` (and `http://localhost:8000/account/` for testing). No scopes needed. Publish the app (Audience: External, In production).
2. Microsoft: register an app in Microsoft Entra, account types "any organisational directory and personal Microsoft accounts", platform Web with redirect URI `https://madebyzack.co.uk/account/`, tick "ID tokens".
3. AWS (London, eu-west-2): CloudFormation, create stack from `backend/aws-setup.yaml`. Copy the `RoleArn` output.
4. GitHub, Settings > Secrets and variables > Actions: variable `AWS_ROLE_ARN` = the RoleArn; variable `TEACHER_EMAILS` = teacher Google email addresses, comma separated (checked at teacher sign-in, never stored). Optional variable `ADMIN_EMAILS` = admin emails, comma separated (admins = teachers plus admin-only pages, for now only the private timetable /my-day/; if empty, the first TEACHER_EMAILS address is the admin). After changing either, run the "Deploy sign-in API" workflow.

User kinds (2026-12-09): student, teacher, admin (teacher record with `admin: true`; old name `owner`), parent (`POST /login {parent:true}`, openid only, no features yet, no sign-in page yet).
5. Put the two client IDs in `content/auth.json`, deploy, then put the API address from the workflow summary in `api`.

Schools may need to allow the site: Google Workspace admins mark the client ID as trusted (needed for under-18 accounts); Microsoft 365 admins grant consent for the app.

## Live quiz games (Bug Hunt)

`backend/api/games.mjs` adds `/game/*` routes to the same function (create, join, state, answer, next, kick, end).
Browsers ask for the game state about once a second (plain HTTPS, so it works on school networks that block live connections).
Games are kept in a second table, `madebyzack-games`, and delete themselves after 12 hours:
the questions, the host's scrambled ID, and per player the nickname and answers (keyed by an ID scrambled again with the game code).
Only teachers (role `teacher`) can host. Test locally with `node backend/api/test-games.mjs`.
Questions: `content/games/bank-*.json`, built into `/assets/games/bank.json`. Pages: `/play/` (students) and `/play/host/` (teachers).

## Website and email on AWS (2026-12-12)

- `backend/site.yaml` (stack `madebyzack-site`, us-east-1, made by the Deploy site workflow): private S3 bucket + CloudFront + HTTPS certificate for madebyzack.co.uk and www. A CloudFront Function copies GitHub Pages' behaviour (www to the main address, `/folder` to `/folder/`, `index.html`; missing pages show `/404.html`). The `aws` job in `.github/workflows/deploy.yml` uploads the same build as GitHub Pages and clears the CloudFront cache.
- www is a CNAME to madebyzack.co.uk (github.io has a CAA record that blocks AWS certificates). `content/hosting.json` `dns_on_aws`: when true, the workflow points madebyzack.co.uk (A/AAAA alias) at CloudFront with Route 53 UPSERTs (no downtime). The DNS zone was already in Route 53.
- `backend/mail.yaml` (stack `madebyzack-mail`, London, `.github/workflows/deploy-mail.yml`): SES receives mail for any `@madebyzack.co.uk` address, keeps it 30 days in S3 and a small Lambda forwards it to the `MAIL_FORWARD_TO` repository variable (From = forward@madebyzack.co.uk, Reply-To = real sender). DKIM, MX and DMARC records are made automatically.
- Sending as hello@madebyzack.co.uk from Gmail: SES console > SMTP settings > Create SMTP credentials, then Gmail > Settings > Accounts > Send mail as, server `email-smtp.eu-west-2.amazonaws.com`, port 587, TLS. Needs SES production access (SES console > Get set up > Request production access) to send to anyone.
- Both need the 2026-12-12 update of the `madebyzack-setup` stack (`backend/aws-setup.yaml`).
