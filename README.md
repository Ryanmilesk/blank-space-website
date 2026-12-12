# blank.space
Make something out of nothing.

A static HTML, CSS and JavaScript community for creative technology. Supabase runs authentication and PostgreSQL. The public frontend runs independently of the development computer.

- index.html contains the landing page and email authentication.
- profile.html supports onboarding, curated avatars and covers, primary Space and additional memberships. Legacy Auth metadata pre-fills existing profiles on first save.
- community.html contains member-only chat, projects, events, announcements, discovery and moderation. Chat refreshes every 15 seconds while visible.
- guidelines.html contains member guidelines and draft terms and privacy notices.
- supabase/migrations contains the database schema. No browser receives administrative credentials.

See [setup](SETUP.md), [deployment](DEPLOYMENT.md) and the [phone moderation guide](ADMIN_GUIDE.md).
