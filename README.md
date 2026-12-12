# Invitely

Digital invitation and RSVP platform.

## Structure

```text
invitation/
├── frontend/                 # The whole app: Next.js pages and API routes
│   ├── app/                  # Pages and API routes (app/api)
│   ├── components/           # UI and invitation templates
│   ├── lib/
│   │   ├── db/               # Database access, schema.sql and connection settings
│   │   └── server/           # Sessions, passwords, payments, customers, admin helpers
│   ├── scripts/              # db:setup, db:import-local, make-admin
│   ├── public/               # Images, fonts, and static assets
│   ├── tests/                # Playwright tests
│   └── package.json
├── backend/                  # Old Express API. No longer used: its work moved into frontend/
└── README.md
```

All data lives in one MySQL-compatible database: TiDB Cloud in production, MySQL locally.
`backend/` and the old `frontend/data/dev.db` are kept only as a source for `npm run db:import-local`.

## Run locally

Requires Node.js 22 or later and a MySQL 8 server.

1. Copy `frontend/.env.example` to `frontend/.env`. Set the `MYSQL_*` values and a `SESSION_SECRET`.
2. Create the tables, then start the app:

```powershell
cd frontend
npm install
npm run db:setup
npm run dev
```

The app runs at `http://localhost:3000`.

To make an account an admin, sign up on the site, then run `npm run make-admin -- you@example.com`.
Admins sign in at `/admin-login`.

## Deploy (Vercel + TiDB Cloud, both free)

### 1. Database: TiDB Cloud

1. Sign up at tidbcloud.com and create a **Starter** (free) cluster in a region near your users.
2. Click **Connect**, choose **General** and **Node.js**, generate a password, and copy the connection
   details. Build a URL from them: `mysql://USER:PASSWORD@HOST:4000/invitation`.
3. On your computer, create `frontend/.env.cloud` (it is ignored by git) with one line:
   `DATABASE_URL=mysql://USER:PASSWORD@HOST:4000/invitation`
4. Create the tables, and optionally copy your local data:

```powershell
cd frontend
npm run db:setup
npm run db:import-local   # optional: copies data/dev.db and the old backend MySQL
```

The scripts use `.env.cloud` when it exists, otherwise `.env`.

### 2. App: Vercel

1. Push the repository to GitHub. Sign up at vercel.com with GitHub and **Add New → Project**.
2. Choose the repository and set **Root Directory** to `frontend`. Vercel detects Next.js.
3. Under **Environment Variables**, add:

| Name | Value |
|---|---|
| `DATABASE_URL` | The TiDB URL from step 1 |
| `SESSION_SECRET` | 64 random hex characters (see `.env.example`) |
| `NEXT_PUBLIC_SITE_URL` | `https://bhashi.dev` |
| `NEXT_PUBLIC_DEFAULT_PHONE_COUNTRY` | `LK` |
| `NEXT_PUBLIC_WHATSAPP_ADMIN_PHONE` | The WhatsApp number for payments |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Gmail settings, with a Gmail App Password |

4. Click **Deploy**.

### 3. Domain

In the Vercel project, open **Settings → Domains** and add `bhashi.dev` and `www.bhashi.dev`.
Vercel shows the DNS records to add at your domain registrar (an `A` record for `bhashi.dev` and a
`CNAME` for `www`). HTTPS certificates are issued automatically.

### Size limits

Vercel accepts request bodies up to 4.5 MB, so uploads stay below it:
songs 4 MB, design ZIPs 4 MB (and 4 MB per file inside), invitation photos about 450 KB each
(resized in the browser), payment slips: photos are resized, PDFs up to 2.8 MB.

## Admin workflows

### Hand over an invitation to a customer

1. In **Users**, select **Add customer**. A temporary password is created and emailed. It is also
   shown once on screen, in case the email fails.
2. Select **Create their invitation**, choose a design and package, and fill in the details.
3. On the invitation page, select **published** when it is ready. Admin publishing does not need a payment.

Customers sign in at `/login`. They can keep the temporary password or change it from their profile.

### Add a new design without changing code

In **Templates**, upload a ZIP (4 MB maximum) containing `index.html` and its CSS, JavaScript, images
and fonts. New designs stay hidden until previewed and enabled. The upload page lists the available
`{{placeholders}}`, such as `{{hostNames}}` and `{{dateLong}}`. Upload HTML and CSS, not React source.

Uploaded designs run in a sandboxed iframe, with the RSVP panel beside them. They cannot read cookies
or call this site's APIs. Only Google Fonts, cdnjs, jsDelivr and unpkg can be loaded from outside the ZIP.

### Delete customer data after an event

**Data cleanup** lists customers whose events have all passed. Nothing is deleted automatically.
Deleting removes the customer's account, invitations, guests, RSVPs, songs, payment slips and identifying
payment details in one transaction, and clears the audit log details stored against them. Only an
anonymous payment record (reference, package, amount, status and dates) is kept, shown on the same page.
Deleting a single invitation keeps the same anonymous record of its payment.
Database backups are not changed, so deleted data stays in any backup until that backup expires.
