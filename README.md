# SkillLoop 🌱

**SkillLoop** is a student skill-exchange platform. Students create an account, list what they can teach and what they want to learn, find partners, send exchange requests and chat privately once a request is accepted.

## Live site

https://skillloop.pages.dev/

## Features

- Student accounts: sign up, log in, log out, email verification and **Forgot password**
- Private student profiles (name, college, bio, skills to teach and learn)
- Shared skill listings with search, category filter and save/unsave
- "Potential match" badge when a listing teaches what you want to learn **and** wants what you teach
- Exchange requests: send, accept or decline, with a limit of one request per person
- Private one-to-one chat between students whose request was accepted, with live updates
- Live notifications with unread count
- Light and dark themes that follow the device setting, with a manual switch
- Responsive design for phones and desktops

## Built with

- HTML, CSS and vanilla JavaScript (no build step)
- [Supabase](https://supabase.com/): Auth, PostgreSQL database, Row Level Security and Realtime
- [Cloudflare Pages](https://pages.cloudflare.com/): hosting, updated automatically from this repository
- GitHub: source code

## Project structure

```text
SkillLoop/
├── index.html                    Page structure
├── style.css                     Styles, themes, responsive layout
├── script.js                     Listings, login, profile, requests, chat
├── notifications.js              Notification bell and live updates
├── supabase.js                   Supabase connection
├── _headers                      Security headers for Cloudflare Pages
├── skillloop-logo.svg            Logo (light theme)
├── skillloop-logo-dark.svg       Logo (dark theme)
├── skillloop-icon.svg            Browser tab icon
├── favicon-192.png               Fallback icon
├── apple-touch-icon.png          iPhone home screen icon
├── SkillLoop-profiles-setup.sql  Profiles table and rules
├── skillloop-chat-setup.sql      Messages table and rules
├── skillloop-security-fix.sql    Request rules fix and duplicate-listing guard
└── README.md
```

## Run locally

1. Clone this repository.
2. Open the folder in VS Code.
3. Open `index.html` with the Live Server extension.

The site connects to the Supabase project in `supabase.js`. To use your own project, replace the project URL and publishable key there.

## Database setup

Run these in the Supabase SQL Editor:

1. `SkillLoop-profiles-setup.sql`
2. `skillloop-chat-setup.sql`
3. `skillloop-security-fix.sql`

The `skill_listings`, `skill_exchange_requests` and `skill_notifications` tables were created in the Supabase dashboard. Their SQL is not in this repository yet.

In Supabase, go to **Authentication → URL Configuration** and set the Site URL and Redirect URLs to your live site address, so password reset and sign-up emails link back to it.

## Security notes

- The publishable key in `supabase.js` is meant to be public. Never commit a `service_role` or `sb_secret_` key.
- All access control is enforced in the database with Row Level Security. The browser cannot be trusted.
- Users' text is escaped before it is shown on the page.
- `_headers` adds a Content Security Policy and other protective headers.
- Turn on two-factor login for GitHub, Supabase, Cloudflare and your email account.

## Hosting notes

- Cloudflare Pages redeploys on every push to `main`, usually within a couple of minutes.
- Supabase free projects pause after a week of low activity. Open the project in the Supabase dashboard now and then, or click **Resume project** if it pauses.
- Supabase's built-in email service is meant for testing. Set up custom SMTP so reset and confirmation emails reach every student.

## Roadmap

- Phone number in the profile (kept private)
- Sign in with Google
- Feedback form
- Edit and delete your own listings
- College email verification
- Custom domain

## Author

Built by Shivien Rawat.
