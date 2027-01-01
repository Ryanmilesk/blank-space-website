import {details,txt,link,stack,btn} from './ui.js';
// Static, non-secret directions only; role status comes from the existing server RPC.
export function ownerUpkeep(current,select){
 const founder=current.founder,operator=current.assigned&&!founder;
 const studio=(title,tab)=>current.active&&current.fresh_mfa?btn(title,()=>select(tab)):txt(title+': activate the existing assignment and verify MFA first.');
 const book='https://github.com/Ryanmilesk/blank-space-website/blob/main/';
 return details('Start here / upkeep',
  txt('A short operating guide, not a live health or billing check. Nothing here grants permissions or runs a release.'),
  details('1 · Approvals & reports',
   founder?link('Open Quick Approvals','dashboard.html#alerts'):txt('Submit studio drafts for founder review; do not publish until the exact draft is approved.'),
   founder?txt('Use Operator asset approvals here for studio decisions. The Code Showcase panel below states whether its adapter is available after MFA; other founder reports remain in the existing Founder Control Centre.'):studio('Open Member Moderation','moderation'),
   founder&&link('Existing Founder Control Centre','dashboard.html#admin'),
   txt('Open one exact case, enter a reason, review, then act. DM/project transcripts are not delegated to the operator. MFA approves nothing by itself.')),
  details('2 · Shop & Lo-fi',operator?studio('Open Shop Studio','shop'):txt('Shop Studio belongs to the designated active operator. Founder reviews its drafts here; existing founder editors remain in Administration.'),
   operator?studio('Open Lo-fi Studio','lofi'):link('Existing founder editors','dashboard.html#admin'),
   txt('Use rights-cleared, age-suitable assets. Save draft → submit for review → founder reviews exact revision → explicitly publish. Audio stays subject to 20 MB per track and existing storage/egress quotas; enabling music uses bandwidth.')),
  details('3 · Talia AI & free limits',
   founder?link('Ask Talia · private tutor from its menu','ask-talia.html'):txt('The operator account is separate from Talia AI and gains no AI/private-tutor access.'),
   txt('Founder-only adult pilot. Groq is primary; OpenRouter fallback remains disabled. Provider limits still apply; do not buy credits or enable paid fallback. Same-chat history/profile is deliberate and user-controlled. Never put keys or MFA codes in chats.'),
   link('AI limits & blockers',book+'ADMIN_GUIDE.md')),
  details('4 · Release, rollback & backups',
   link('GitHub Pages release history','https://github.com/Ryanmilesk/blank-space-website/actions'),
   txt('Publish only reviewed changes after relevant tests. Confirm the exact successful Pages commit and live files. Static rollback: revert the release commit in GitHub and let Pages redeploy; this does not undo SQL. Prefer reviewed forward SQL repairs.'),
   txt('Owner: check available Supabase backup/export and storage coverage. Keep encrypted backups off the public repo; rehearse restoration only in an isolated environment. No verified clean-install/restore guarantee: historical test foundation is incomplete.'),
   link('Deployment guide',book+'DEPLOYMENT_GUIDE.md')),
  details('5 · Account recovery & phone checks',
   txt('Use Forgot password on the public sign-in form. Test delivery with your own test inbox; non-team email delivery is not verified. Lost authenticator: follow Supabase account-owner recovery; do not bypass MFA or share setup keys/OTPs.'),
   txt('On real phones: keyboard/toolbar and bottom nav, Back, notifications, profile save/reload, two opted-in DM accounts, voice both directions on separate networks, and authorized upload/playback. Synthetic fixtures cannot prove these.'),
   link('Owner quickstart & exact test commands',book+'OWNER_QUICKSTART.md')));
}
