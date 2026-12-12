# Deploy and open registration

The existing GitHub Pages project serves main from the repository root. Push reviewed commits and check the Pages workflow in Actions. Open the homepage, profile.html and community.html on a phone after the deploy completes. Apply database migrations first. Roll back frontend changes with a Git revert. Preserve community records when migrating forward.

## Public launch decisions
The existing pilot has signup enabled and confirmation required. Delivery through the built-in sender is restricted to project-team addresses. Before opening access beyond the pilot, review the following. Set up a verified SMTP sender, then test confirmation and password reset with a non-team inbox. Appoint a moderator using ADMIN_GUIDE.md. Review the policy drafts, define retention and deletion periods and a report response schedule. For a 13+ service in Uganda, review guardian consent, cross-border processing and registration obligations with the operator’s adviser or the [Personal Data Protection Office](https://pdpo.go.ug/). An age checkbox records self-declaration only.

GitHub advises against using Pages for sensitive transactions including sending passwords. For the public password-based service, transfer the static frontend to a suitable HTTPS host and update Auth URLs before opening registration. The current site sends auth requests directly to Supabase. See [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

## Free service limits
Supabase Free lists 500 MB database storage, 1 GB object storage, 50,000 monthly active users and 5 GB egress. Inactive projects can pause after one week. The free plan is $0/month. The built-in Auth sender is for team addresses and currently allows two messages per hour. Configure custom SMTP for public signup and check its separate quotas. GitHub Pages for public repositories has a 1 GB published size limit and soft limits of 100 GB bandwidth/month and ten builds/hour. [Supabase pricing](https://supabase.com/pricing) · [Email delivery](https://supabase.com/docs/guides/auth/auth-smtp)

## Acceptance test
Use two controlled accounts and one moderator. Test confirmation and recovery links on a phone. Save profile, reload and sign in on a second device. Join two Spaces and change primary. Switch discovery off and verify the profile disappears for the second user. Publish chat and a recruiting project. Report each content type, resolve a report, remove and restore a post, suspend and restore the test member. Verify notifications, persistence, and that ordinary members cannot reach admin data. Check keyboard navigation and 320px width. Never test moderation on real members without a reason.
