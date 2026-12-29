Current launch/maintenance guidance: [Founder launch checklist](LAUNCH_CHECKLIST.md). Earlier pilot release notes below are historical; use the checklist and current implementation status for readiness limits.

Publishing follows Ryan's standing instruction in [Deployment guide](DEPLOYMENT_GUIDE.md). Publish authorized, scoped updates after required checks pass unless Ryan expressly asks to hold.

> **Live release** — [Verification and remaining limits](ONLINE_RELEASE.md). Pages 389b289 and the Supabase expansion are live. Earlier pilot notes below describe previous checkpoints.

# blank.space
Make something out of nothing.

A static HTML, CSS and JavaScript community with Supabase Auth, PostgreSQL and private Storage. The expansion branch is an unreleased pilot. It preserves the existing pages and adds a member dashboard and founder workflows. See [implementation status](IMPLEMENTATION_STATUS.md) for current limitations.

## Mention a member
Type `@username`, use **@ Tag people**, or choose **Reply to** on a message. A normal mention is visible to the channel. Selected messages require separate mutual opt-in. See [Tagging and selected audiences](MENTIONS.md) for privacy, limits and controls.

## Local setup
Follow [setup](SETUP.md) and [deployment](DEPLOYMENT_GUIDE.md) to prepare **isolated staging**. The checked-in configuration may point to the existing pilot. Use only the staging URL and publishable key in supabase-config.js before testing accounts or uploads. No bundler or runtime npm installation is needed.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://127.0.0.1:8000/. Verify email and save a profile before visiting dashboard.html. The existing leader is the founder. Open Dashboard → Control Centre for administration or centre.html for feature and artwork management. The original profile, community, guidelines and account pages remain available.

Alternatively, set the two public staging variables listed in .env.example in your shell, then run `node scripts/stage.mjs` and `python3 -m http.server 8000 --bind 127.0.0.1 --directory site-deployment`. This prepares a fresh static folder with signup off and keeps the tracked configuration unchanged.

## Code map
- mentions.js provides shared people selection and highlighting. learning.js, challenges.js and concerns.js provide study, daily activities and reporting. tokens.css and member.css carry display preferences into the member pages.
- index.html, script.js and account.js provide the public site, signup, sign-in and password recovery. updates.html is the public roadmap.
- dashboard.html, dashboard.js, dashboard.css, preferences.js and ui.js provide member navigation, display settings and feature views. management.js, media.js and play.js implement specialized workflows.
- profile.js, community.js and centre.js retain the original editing, communications and founder pages. artwork.js fetches assigned art.
- supabase/migrations contains ordered, transactional SQL. See [database guide](DATABASE_GUIDE.md). Service worker scope is restricted to the app path. It caches only four public files.
- Tests use private local fixtures. See [results and commands](IMPLEMENTATION_STATUS.md). Vendor chess.js 1.4.0 supplies legal chess moves under its [BSD license](vendor/LICENSE). The board UI, falling puzzle and server opponent were implemented here.

See [founder guide](ADMIN_GUIDE.md), [artwork guide](ASSET_GUIDE.md), [security checklist](SECURITY_CHECKLIST.md), [roadmap](ROADMAP.md) and [change history](CHANGELOG.md).
