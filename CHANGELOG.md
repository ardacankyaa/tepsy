# Changelog

## 1.1.4 — December 2026

Checkout

- Full payments now carry the balance shown on screen. If a waiter adds an order in the meantime, checkout refuses the payment, refreshes the amount and explains why, instead of recording the new order as paid. Retries of a recorded payment are still recognized.
- An order added after a discounted payment joins the account's existing discount. Previously the table could no longer be settled because the discount was locked for one order and missing on the other. This also holds when the payment request carries no discount, and for bills sent to the card terminal.
- The checkout screen follows a discount recorded at another till while the table is open, and locks it.
- Receipts, order confirmations and live updates appear before their sound plays, so a slow audio device no longer holds them back.
- Bill previews show the discount, earlier payments and remaining amount, so their total matches the listed items.
- Opening and closing cash and refund amounts accept a decimal comma. The discount preview uses the server's rounding.
- Checkout, shift and refund errors appear in the selected language.
- Settling or cancelling an account closes its open bill request. It previously stayed in the staff list and blocked the next guests from asking for the bill.

Kitchen and service

- A ticket paid before it is cooked stays on the kitchen screen, marked as paid, until its items are ready (for up to one hour after the order). It previously disappeared when the payment was recorded.
- The kitchen queue is oldest first. New tickets on another page are still announced with a button that opens them.
- Waiters are notified with a sound and a notice when a ticket is ready, and can mark it delivered from the notice or the table's order screen. Notices are restored after a page reload or a lost connection and end when the order is paid.
- The waiter's product list no longer blanks and loses its place on every live update. Kitchen, order and floor screens catch up on changes sent while they were connecting; order and checkout screens follow menu changes.
- Sending a bill call to checkout no longer marks a table without open orders. QR approvals and rejections are recorded in the activity history, and their live events no longer include internal order fields.

Tables, printing and operations

- Saving a floor plan no longer reduces a table's capacity to 30 or cuts its name to 40 characters. The editor and the table form share one limit (99 guests, 80 characters).
- Receipt printers use the restaurant's time zone and no longer print `?` at the end of shortened lines.
- The backup taken before a reset honors the legacy `RESTOPOS_BACKUP_DIR` setting and `.restopos` folder.
- Staff, table QR and guest order requests return controlled errors when the database fails.
- Updated Next.js to 16.5.3 and patched the development dependencies mysql2 (GHSA-f763-mv98-7rv9) and semver (GHSA-rfgr-cjwv-66j6). `npm audit` reports no known vulnerabilities.

## 1.1.3 — December 2026

- Security: updated Next.js to 16.5.0 (cache, cookie-header, image-optimization and response-injection advisories fixed in 16.4.5 and later) and Engine.IO to 6.6.13 (GHSA-v775-f652-7rv6 and GHSA-c8pq-854x-25q2 denial of service). Pinned patched versions of ws (8.23.1), cross-spawn (7.1.2) and effect (3.22.6), and updated ESLint to 10.16.0 for minimatch. `npm audit` reports no known vulnerabilities. Update existing installations.
- Starting TEPSY twice at the same time on Windows no longer fails with `EPERM` while the installation lock is released; the second start now opens the running TEPSY.
- Added `llms.txt` for AI assistants and a Turkish overview (`README.tr.md`).

## 1.1.2 — October 2026

- Security: the per-account sign-in lockout added in 1.1.1 could be used to lock people out. Wrong restaurant codes counted toward an account, and a locked account refused every device, even with the correct password. Because the restaurant code is shown publicly, anyone who could reach TEPSY could keep the owner or a staff member from signing in with a few requests; only a restart cleared it. A wrong restaurant code now counts only against that device's attempt limit. A locked account refuses only the devices that entered a wrong password or PIN for it, so other devices and the server computer itself can still sign in, while guessing from many addresses stays slowed (one guess per new address while locked; an IPv6 /64 counts as one address). Owner recovery, owner password changes and staff PIN resets clear the lockout, and restarting TEPSY clears all sign-in limits. Update existing installations promptly.
- Sign-in limits no longer refuse new devices or staff names once their tracking tables are full; the oldest entries are forgotten instead, and active lockouts are kept longest.
- The checkout tip limit uses the bill after discount, and refunded tips no longer count toward it.
- Updated the zod development dependency to 4.6.7 (GHSA-mrhx-c7xc-m3w5) and CI actions to checkout, setup-node, setup-python and upload-artifact 7.

## 1.1.1 — October 2026

- Security: role checks now evaluate the same decoded request path that Next.js routes. Previously an alternative spelling of a restricted address could let a signed-in staff member of any role reach administrator-only pages and APIs, such as backups, activity history, device settings, staff and reports. Paths with malformed escapes, encoded separators, dot segments or repeated slashes are refused, and every role-restricted API handler now verifies the session role itself. Update existing installations promptly.
- The client address used for login throttling, owner recovery and server-computer-only actions is trusted only when the server recorded it with a per-process proof; copies sent by clients are discarded.
- Login spends the same hashing work for unknown staff names and restaurant codes, so response time no longer reveals valid names. An account is locked after ten failed guesses from any number of devices, with backoff from one to fifteen minutes; owner password changes share the owner lockout.
- QR tips cannot exceed the order total or 10,000.00, and checkout tips cannot take an account's collected tips above its bill.
- Every API request body is read with a size limit (32 KiB by default; larger for orders, payments, receipts, floor layouts and setup). Oversized or stalled bodies are refused before database work.
- CI actions are pinned to commit SHAs; Dependabot proposes weekly GitHub Actions and npm updates.
- Upgrading a database from before per-section floor plan dimensions now creates the missing `FloorPlanSection` table; previously the floor plan canvas could not load or save on such installations.
- Operations documentation explains how new databases are created from the schema, how existing ones are upgraded, and why Prisma Migrate is not used on restaurant data.
- Updated Next.js 16.4.3, ESLint 10.13, Playwright 1.64.1, PostCSS 8.5.31 and globals 17. Socket.IO ranges now require 4.8.4. The security policy lists 1.1.x as supported.

## 1.1.0 — October 2026

- Upgraded to Next.js 16.4 (Turbopack builds), React 19.3, Prisma 7.10 and lucide-react 1.61. `@next/eslint-plugin-next` now matches Next 16; its vulnerable `braces` chain is replaced through an npm override.
- Prisma 7 runs on the `better-sqlite3` driver adapter. Existing databases need no schema or data migration: the schema is unchanged, and dates are still stored as epoch milliseconds. Database statements queue behind open transactions, so a concurrent write can no longer be rolled back with another request's transaction.
- POS catches up on shift and table state when its live listeners attach to an already connected socket, so a shift opened by another cashier during page load is no longer missed until reconnect.
- Prisma CLI commands read the database from `prisma.config.mjs`: `TEPSY_DATABASE_URL` (or the legacy `RESTOPOS_DATABASE_URL`) from the shell environment, otherwise `prisma/dev.db`. They previously always targeted `prisma/dev.db`.
- Deleting a category that still contains products is refused; previously the database cascade silently deleted every product in it that had never been ordered.
- Floor plan saves report a duplicate table name (409) instead of a generic failure and no longer update archived tables.
- Table change broadcasts carry only the table id and status, keeping QR tokens out of kitchen and other staff sockets.
- Service requests, public menu and session status return controlled JSON errors on database failures. Socket.IO is updated to 4.8.4.
- Staff order screens explain rejected orders (unavailable product, archived or missing table, invalid quantities) instead of a generic failure; an archived table no longer keeps the draft locked.
- Approving a QR request through the orders API (`PATCH /api/orders/[id]`) now occupies its table, refuses archived tables and clears the pending request for other staff, matching the QR request panel that the app uses.
- The startup banner reads the version from `package.json`. Unused `clsx` and `tailwind-merge` dependencies were removed.
- README shows the staff floor plan and QR menu, and warns that `db:push` is only for new development databases. A public `SECURITY.md` replaces the internal review notes; the unused logo draft and empty Tailwind configuration were removed without changing generated styles.
- Equal shares, custom amounts and selected products share one checkout window. Optional tip editors start collapsed in checkout and QR carts, retaining entered amounts in their summaries.
- Checkout supports selecting specific order items and quantities, with server-calculated discounts, paid quantities, immutable item receipts and replay protection.
- Voluntary QR tip requests are confirmed at POS; collected tips remain separate from bill balances and are included in receipts, drawer reconciliation and reports.
- Floor elements have an exact angle control and stable independent rotation while editing and saving.
- Login offers local owner recovery with expiring single-use proof and staff PIN guidance.
- Owners can create independent restaurant installations without resetting existing data; instance cookies and configuration are isolated.
- Report currency controls stay available across date changes, pending requests and load failures, including unknown historical currency.
- Full backup settings distinguish loading, access denial and status errors, with safe retries that preserve completed operations and unsaved plans.
- POS additions always create their own pending kitchen ticket with persisted retry keys; legacy unkeyed item additions are refused.
- Currency is fixed after the first order or drawer activity. Historical report currencies are separated, including unknown legacy amounts.
- Administrator-only, externally confirmed refunds retain original receipts, enforce remaining refundable amounts and reconcile cash drawers and net collections.
- Critical order, cancellation, payment, discount and refund actions retain an actor and timestamp in the activity history.
- Owner-only full recovery ZIPs include financial history, images and device state, with checksum/integrity verification and restore into new folders only.
- Backup/history settings show scheduled backup results, failures and verified second copies. Existing JSON downloads are labelled as data exports.
- Backups follow active installation environment and explicit source/destination options on all supported platforms.
- Daily backup schedules honor custom backup directories; legacy paths remain supported.
- Formatting is confined to publishable source and never traverses runtime/QA data.
- Replaced the vulnerable development dependency chain; release verification now audits development packages too.
- Updated CSS tooling with retained dialog placement and utility styling; verified Next lint rules with the current ESLint runtime.
- Removed former sample business branding; existing restaurant identity and technical integrations are retained.

## 1.0.0 — October 2026

### Core

- Local restaurant workflow: floor → orders → kitchen → checkout
- Owner/staff permissions, QR approval, cash shifts, discounts and reports
- Equal/custom split payments with exact cent allocation and individual receipts
- Uploaded menu photos shared across staff and guest QR screens
- Business logo, workspace identity and transparent branding
- Verified SQLite backups, additive upgrades and protected reset

### Infrastructure

- Managed installation outside the source folder with isolated demo
- Shared authentication throttling across sign-in and password changes
- Atomic database publication with concurrent launcher serialization
- Kitchen/shift reconnect recovery and disconnect warnings
- Currency server confirmation and retained values on failed saves

### Fixes

- Fresh Windows SQLite creation with UTF-8 PowerShell output
- Phone/tablet login layout and short-screen setup accessibility
- Windows ESC/POS RAW delivery with acknowledged job IDs
- Printer preferences persistence and thermal receipt formatting
