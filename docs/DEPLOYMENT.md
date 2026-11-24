# Deployment guide (free cloud)

Local `docker compose up --build --wait` needs none of this. The cloud setup is an extra layer
switched on only by environment variables. **Never put a real key, token or password in a file.**

## 1. Mirror to your personal repo

Vercel Hobby cannot deploy a private repo owned by an organization, so
`.github/workflows/mirror.yml` force-pushes `main` to a private personal repo on every push.

1. Create an **empty private** repo `Oriko9/calculator-app` (no README).
2. Create a fine-grained personal access token: only that repo, permission **Contents: read and
   write**, expiry **after Feb 2027**.
3. In the course repo: Settings → Secrets and variables → Actions → add secret `MIRROR_TOKEN`.
   Optional variable `MIRROR_REPO` (default `Oriko9/calculator-app`).
4. Push to `main` (or run the workflow manually). Without `MIRROR_TOKEN` the job skips with a notice.

Never edit the personal repo directly: it is overwritten on every push.
