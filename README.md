# AZERTY Studio - Online store for custom PC keyboards

We sell custom mechanical keyboards, CNC/wood cases, keycaps, switches, and enthusiast accessories.

---

## Team

| Member | Role                             | Main requirements        |
| ------ | -------------------------------- | ------------------------ |
| Mihai  | Backend and payments lead        | A3, A4, A5, A6, A7, A10  |
| Mihnea | Frontend and administration lead | A1, A2, A8, A9, A11, A12 |

---

## Requirements status

Codes follow the project specification. Status values: `Planned`, `In progress`, `Done`, `Not implemented`.

### Mandatory (`A1–A12`)

| Code | Requirement          | Owner  | Status | Notes                                                                                     |
| ---- | -------------------- | ------ | ------ | ----------------------------------------------------------------------------------------- |
| A1   | Product catalog      | Mihnea | Done   | Paginated grid (12/page), 5 category pages (`/category/[slug]`), PDP (`/products/[slug]`) |
| A2   | Basic search         | Mihnea | Done   | Case-insensitive product search with empty-state message                                  |
| A3   | Shopping cart        | Mihai  | Done   | DB-backed guest & user cart, stock validation, server totals, guest merge on login        |
| A4   | User accounts        | Mihai  | Done   | Register/login/logout (`bcryptjs`, HTTP-only `jose` JWT), saved delivery address          |
| A5   | Checkout             | Mihai  | Done   | 4-step wizard (address, Standard €4.99 / free > €100 vs Express €12.99, summary, payment)  |
| A6   | Sandbox payment      | Mihai  | Done   | Stripe Checkout Test Mode; `PAID` strictly via verified webhook (`checkout.session.completed`) |
| A7   | Stock management     | Mihai  | Done   | Atomic `stock >= quantity` decrement in `prisma.$transaction`; stock restored on cancel  |
| A8   | Order history        | Mihnea | Done   | `/account/orders` & `GET /api/orders` showing date, items snapshot, total, and status     |
| A9   | Administration panel | Mihnea | Done   | Custom `/admin` dashboard: Product & Category CRUD, image upload, order filter/lifecycle  |
| A10  | Basic security       | Mihai  | Done   | `zod` validation, CSRF same-origin guard, Prisma ORM, `requireAdmin()` server `403` block |
| A11  | Responsive design    | Mihnea | Done   | Mobile hamburger drawer and responsive layouts verified at `360px` width                  |
| A12  | Automated tests      | Mihnea | Done   | Vitest suite (`npm test`) covering auth, catalog, cart, totals, webhook, stock & admin    |

### Bonus Features (Approved at P2)

| Code | Bonus Feature       | Points | Status          |
| ---- | ------------------- | ------ | --------------- |
| B1   | Filtered search     | 5      | Done            |
| B2   | Recommendations     | 4      | Done            |
| B4   | Sales dashboard     | 3      | Done            |
| B5   | Discount codes      | 3      | Not implemented |
| B6   | Transactional email | 5      | Not implemented |

---

## Technology stack

| Component | Choice                                              |
| --------- | --------------------------------------------------- |
| Frontend  | Next.js 16 (React 19, App Router) + Tailwind CSS v4 |
| Backend   | Next.js Route Handlers / Server Components + Prisma |
| Database  | PostgreSQL 16 (Docker Compose)                      |
| Payments  | Stripe (Test Mode + Stripe CLI)                     |
| Testing   | Vitest                                              |

---

## Getting Started (Local Run in ≤ 5 Commands)

### Prerequisites
- Node.js 20+ and npm
- Docker & Docker Compose
- [Stripe CLI](https://stripe.com/docs/stripe-cli) (for local webhook forwarding in Test Mode)

### Option A — Local App + Docker PostgreSQL (Recommended for Stripe CLI)

```bash
cp .env.example .env
# Edit .env with your Stripe Test Mode keys (NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY, STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET)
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
# Edit .env with your Stripe Test Mode keys
docker compose up --build -d
docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

---

## Test Accounts & Stripe Test Cards

### Seeded Accounts
- **Admin:** `admin@azertystudio.com` / `admin123` (Access to `/admin`)
- **Customer:** `customer@azertystudio.com` / `customer123`

### Stripe Test Cards (Test Mode Only)
- **Successful payment:** `4242 4242 4242 4242` (any future expiry date, any 3-digit CVC)
- **Declined payment:** `4000 0000 0000 0002` (any future expiry date, any 3-digit CVC) — leaves order Unpaid (`PENDING`) and stock unchanged

---

## Automated Tests (A12)

Run the full automated test suite with a single command:

```bash
npm test
```

Other verification commands:

```bash
npm run lint
npm run build
```

---

## AI tools used

- **Antigravity Coding Assistant** (powered by **Claude Sonnet** & **Gemini** models): Used to assist with scaffolding Next.js 16 / Prisma boilerplate, drafting architecture and API documentation, implementing UI components (`A1`, `A2`, `A8`, `A9`, `A11`, `B1`), backend/payment handlers (`A3–A7`, `A10`), and generating Vitest unit/integration tests (`A12`). All code was reviewed, integrated, and verified by both team members.

---

## License and sources

Product descriptions are written by the team. Product images use freely licensed Unsplash photography or admin-uploaded assets. No ready-made e-commerce platforms or store templates are used.
