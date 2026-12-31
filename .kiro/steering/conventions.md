# Conventions

- All code is committed to GitHub.
- Write clear commit messages with a type prefix (`step:`, `feat:`, `fix:`, `docs:`, `chore:`).
- Never commit secrets. Keep keys in environment variables and out of the repo. Only public values (Supabase anon key, payment links) may use `VITE_` variables.
- Do not commit `node_modules` or `dist`.
- Store money as integer minor units and format with `formatMoney`.
- Put logic in `src/lib` with vitest tests; keep components thin.
- Do not write exact credit or usage numbers for any third-party tool in docs.
