# home-inventory

Product rules live in `SPEC.md`; the database, triggers and RLS policies in `schema.sql`.

A database change goes in `schema.sql` (for fresh setups) and in a dated file in `migrations/` that the user runs once in the Supabase SQL editor. Say whether to run it before or after the deploy.

## Before every commit

Run `npm test`; every test must pass. Then run the `code-reviewer` subagent (`.claude/agents/code-reviewer.md`) on the staged changes and wait for its verdict.

- Fix every `blocker` and `should fix` finding, then run the reviewer again.
- Only commit once it says **Ready to commit**, or the user has seen the remaining findings and chosen to commit anyway.
- Tell the user the reviewer's verdict and anything you chose not to fix.

## Commands

The project needs Node 24 (`.nvmrc`); the shell's default Node is older, so prefix commands:

```bash
export PATH="$HOME/.nvm/versions/node/v24.21.0/bin:$PATH"
npm run lint
npm run build
npm test          # or: npm run test:watch, while working
```

## Testing

Vitest + React Testing Library, run in jsdom; CI runs them on every push.

- Tests sit next to the code they test: `src/lib/errors.test.ts`, `src/hooks/useSavedDrag.test.ts`, `src/components/NewUnit.test.tsx`.
- Tests never touch the real database: `src/test/setup.ts` swaps in a fake Supabase client for every test, and `vite.config.ts` points tests at a dead-end address as a backstop. In a test, make `vi.mocked(supabase.from)` return a `fakeQuery(...)`. A fake query is lazy like the real one; its `executed` flag catches saves that are built but never sent.
- Photos: make `vi.mocked(supabase.storage.from)` return a `fakeStorage()`; `src/test/canvas.ts` stands in for image decoding and encoding, which jsdom can't do.
- `src/test/pointer.ts` has `drag`, `startDrag` and `release` for floor-plan drag tests; `deferred()` (in `supabaseMock.ts`) controls when a fake save comes back.
- New features and bug fixes come with tests: a bug fix gets a test that fails without the fix.
