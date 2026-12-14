# AZERTY Studio - Online store for custom PC keyboards

We sell custom mechanical keyboards, CNC/wood cases, keycaps, switches, and enthusiast accessories.

---

## Team

| Member | Role                             | Main requirements                    |
| ------ | -------------------------------- | ------------------------------------ |
| Mihai  | Backend and payments lead        | A3, A4, A5, A6, A7, A10, B5, B6      |
| Mihnea | Frontend and administration lead | A1, A2, A8, A9, A11, A12, B1, B2, B4 |

---

## Requirements status

Codes follow the project specification. Status values: `Planned`, `In progress`, `Done`.

### Mandatory (`A1–A12`)

| Code | Requirement          | Owner  | Status | Notes                                                                                              |
| ---- | -------------------- | ------ | ------ | -------------------------------------------------------------------------------------------------- |
| A1   | Product catalog      | Mihnea | Done   | Paginated grid (12/page), 5 category pages (`/category/[slug]`), PDP (`/products/[slug]`)          |
| A2   | Basic search         | Mihnea | Done   | Case-insensitive product search with empty-state message                                           |
| A3   | Shopping cart        | Mihai  | Done   | DB-backed guest & user cart, stock validation, server totals, guest merge on login                 |
| A4   | User accounts        | Mihai  | Done   | Register/login/logout (`bcryptjs`, HTTP-only `jose` JWT), saved delivery address                   |
| A5   | Checkout             | Mihai  | Done   | 4-step wizard (address, Standard €4.99 / free > €100 vs Express €12.99, summary, payment)          |
| A6   | Sandbox payment      | Mihai  | Done   | Stripe Checkout Test Mode; `PAID` strictly via verified webhook (`checkout.session.completed`)     |
| A7   | Stock management     | Mihai  | Done   | Atomic `stock >= quantity` decrement in `prisma.$transaction`; stock restored on cancel            |
| A8   | Order history        | Mihnea | Done   | `/account/orders` & `GET /api/orders` showing date, items snapshot, total, and status              |
| A9   | Administration panel | Mihnea | Done   | Custom `/admin` dashboard: Product & Category CRUD, image upload, order filter/lifecycle           |
| A10  | Basic security       | Mihai  | Done   | `zod` validation, CSRF same-origin guard, Prisma ORM, `requireAdmin()` server `403` block          |
| A11  | Responsive design    | Mihnea | Done   | Mobile hamburger drawer and responsive layouts verified at `360px` width                           |
| A12  | Automated tests      | Mihnea | Done   | Vitest suite (`npm test`, 56 tests) covering auth, catalog, cart, totals, webhook, admin & bonuses |

### Bonus Features (Approved at P2 — 20 / 20 Points)

| Code | Bonus Feature       | Owner  | Points | Status | Notes                                                                                                  |
| ---- | ------------------- | ------ | ------ | ------ | ------------------------------------------------------------------------------------------------------ |
| B1   | Filtered search     | Mihnea | 5      | Done   | Combinable category, price range, availability filters + price/date sorting synced in URL              |
| B2   | Recommendations     | Mihnea | 4      | Done   | Algorithmic "Similar Products" (category/specs) & "Frequently Bought Together" on PDP                  |
| B4   | Sales dashboard     | Mihnea | 3      | Done   | Admin Analytics tab (`GET /api/admin/stats`): daily bar chart, Top 5 products & AOV (`7d`/`30d`/`all`) |
| B5   | Discount codes      | Mihai  | 3      | Done   | Server-validated percentage & fixed-amount vouchers with expiry/max-uses + Admin CRUD                  |
| B6   | Transactional email | Mihai  | 5      | Done   | Automated HTML order confirmation & shipment emails sent via Nodemailer + Mailtrap SMTP                |

---

## Technology stack

| Component | Choice                                                    |
| --------- | --------------------------------------------------------- |
| Frontend  | Next.js 16 (React 19, App Router) + Tailwind CSS v4       |
| Backend   | Next.js Route Handlers / Server Components + Prisma + Zod |
| Database  | PostgreSQL 16 (Docker Compose)                            |
| Payments  | Stripe (Test Mode + Stripe CLI)                           |
| Email     | Nodemailer + Mailtrap Testing SMTP                        |
| Testing   | Vitest                                                    |

---

## Getting Started (Local Run in ≤ 5 Commands)

### Prerequisites

- Node.js 20+ and npm
- Docker & Docker Compose
- [Stripe CLI](https://stripe.com/docs/stripe-cli) (for local webhook forwarding in Test Mode)
- [Mailtrap](https://mailtrap.io/) sandbox SMTP credentials (for B6 transactional emails)

### Option A — Local App + Docker PostgreSQL (Recommended for Stripe CLI)

```bash
cp .env.example .env
# Edit .env with your Stripe Test Mode keys and Mailtrap SMTP credentials
npm install && docker compose up -d db
npx prisma db push && npm run db:seed
npm run dev
```

In a second terminal, forward Stripe Test Mode webhooks to the local endpoint:

```bash
stripe listen --forward-to localhost:3000/api/webhooks/stripe
```

Open `http://localhost:3000`.

### Option B — Full Docker Compose Stack

```bash
cp .env.example .env
# Edit .env with your Stripe Test Mode keys and Mailtrap SMTP credentials
docker compose up --build -d
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

---

## Test Accounts, Promo Codes & Stripe Test Cards

### Seeded Accounts

- **Admin:** `admin@azertystudio.com` / `admin123` (Access to `/admin`)
- **Customer:** `customer@azertystudio.com` / `customer123`

### Seeded Promotional Codes (`B5`)

- `AZERTY10` — **10% off** (active, max 100 uses)
- `BUILD15` — **€15.00 off** fixed discount (active, max 50 uses)
- `EXPIRED20` — **Expired** test voucher (rejected server-side during validation)

### Stripe Test Cards (Test Mode Only — `A6`)

- **Successful payment:** `4242 4242 4242 4242` (any future expiry date, any 3-digit CVC)
- **Declined payment:** `4000 0000 0000 0002` (any future expiry date, any 3-digit CVC) — leaves order Unpaid (`PENDING`) and stock unchanged

---

## Automated Tests (`A12`)

Run the full automated test suite with a single command:

```bash
npm test
```

Includes 6 Vitest suites (**56 passing tests**): `sanity.test.ts`, `catalog-data.test.ts`, `auth.test.ts`, `orders-admin.test.ts`, `cart-checkout-stripe.test.ts`, and `bonuses-b2-b4.test.ts`.

Other verification commands:

```bash
npm run lint
npm run build
```

---

## AI tools used

- **Antigravity Coding Assistant** (powered by **Gemini** models).

---

## License and sources

Product descriptions are written by the team. Product images use freely licensed Unsplash photography or admin-uploaded assets. No ready-made e-commerce platforms or store templates are used.
