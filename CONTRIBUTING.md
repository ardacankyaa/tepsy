# Contributing to TEPSY

Thanks for helping. Bug reports, translations and pull requests are welcome.

## Reporting a bug

Open an issue with the TEPSY version, operating system, Node.js version, browser, the screen and account role you used, what you did, what you expected and what happened. Remove restaurant data, passwords, session cookies and table QR tokens from screenshots and logs before sharing them.

For security problems, follow [SECURITY.md](SECURITY.md) instead.

## Development setup

Use Node.js 24 and Python 3.8+, then:

```sh
npm ci && npx prisma generate
python3 scripts/initialize-sqlite.py --database prisma/dev.db
npm run db:push && npm run dev
```

These commands create a new, empty development database. Never run `db:push` against an existing restaurant database.

## Before opening a pull request

Run the checks described in [tests/README.md](tests/README.md) that cover your change. The full release gate is the same one CI runs:

```sh
npx playwright install chromium
npm run verify:release
```

Guidelines:

- Keep the restaurant workflow reliable: table, order, kitchen and checkout.
- Tests use disposable databases. Never point them at a real restaurant database.
- Order prices are decided by the server. Keep replay protection and historical order snapshots.
- Existing installations are upgraded with verified backups and additive changes, never `db:push` or `--accept-data-loss`.
- Keep restaurant data, backups, credentials and device files out of version control.
- Add or update tests for behavior changes, and update [CHANGELOG.md](CHANGELOG.md) for user-visible changes.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the runtime, roles and order flow, and [docs/OPERATIONS.md](docs/OPERATIONS.md) for storage, backup and reset.

By contributing, you agree that your contribution is licensed under the project's [MIT license](LICENSE).
