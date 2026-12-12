# Restore on another computer

1. Clone https://github.com/Ryanmilesk/blank-space-website.git and open its folder.
2. For local preview run `python -m http.server 8000 --bind 127.0.0.1` and visit http://127.0.0.1:8000. The static site has no build step.
3. For a separate test backend, create a Supabase project with the Data API enabled. In SQL Editor run supabase/migrations/202612120001_community.sql once. The transaction creates new tables and policies. Keep bs_private outside the exposed schemas.
4. Set the Supabase URL and publishable key in supabase-config.js. The .env.example lists the two public values. The static site does not load .env files. Keep privileged keys and SMTP credentials in provider dashboards.
5. Set Auth Site URL to the HTTPS site root. Allow the exact profile.html confirmation and index.html recovery URLs. Add localhost URLs only to the test project. Enable email confirmation. Disable anonymous sign-ins.
6. The publicRegistration flag controls the frontend only. Disable new user signup in Supabase Auth until the launch requirements in DEPLOYMENT.md are resolved. For a supervised test, use a separate test project, switch on signup in both places and use inboxes you control.
7. Optional database tests use Node and @electric-sql/pglite. Run `npm install --no-save --package-lock=false @electric-sql/pglite` and `node tests/database.mjs`. They use an isolated PostgreSQL engine and simulated Supabase Auth roles.

## Backups
Git contains the application and schema. It does not contain user records. Before a production migration, take a private database backup using Supabase’s database dump procedure. Include the auth data and bs_private moderation roles and cooldowns in the recovery plan. Store encrypted copies outside Git, restrict access, and restore to a separate test project before relying on them. Reconfigure SMTP and redirects on the restored project. See [Supabase backups](https://supabase.com/docs/guides/platform/backups).
