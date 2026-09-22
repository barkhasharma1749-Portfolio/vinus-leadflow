# Vinus Consulting — Real Estate CRM (Phase 1)

A database-backed CRM covering the journey: Lead → Contact → Qualification → Follow-up → Site Visit → Negotiation → Booking → Closed.

## What Phase 1 delivers

**Login and roles**
- Email/password sign-in, plus an Admin-only way to add team members.
- Four roles: Admin, Manager, Sales Executive, Marketing Executive.
- Access is enforced in the database, not just hidden in the interface. Sales Executives see only leads assigned to them; Managers and Admins see everything.
- First person to sign up becomes Admin; you can promote others afterwards.

**Layout**
- Left sidebar: Dashboard, Leads, Follow-ups, Site Visits, Projects, Sales Pipeline. (Customers, Campaigns, Reports, Team, Settings appear in Phase 2.)
- Top bar: global search, notifications, profile menu with sign-out.
- Clean white interface, blue primary with green accents, desktop-first and usable on tablet/mobile.

**Dashboard**
- KPI cards: Total Leads, New Leads, Follow-ups Today, Upcoming Site Visits, Qualified Leads, Bookings, Closed Leads, Conversion Rate.
- Charts: Lead Source, Lead Status, Monthly Leads, Site Visits.
- Lists: Recent Leads, Today's Follow-ups, Upcoming Site Visits.

**Leads**
- Table with all requested fields (Lead ID, Name, Mobile, WhatsApp, Email, City, Interested Project, Property Type, Configuration, Budget, Source, Campaign, Status, Owner, Last Contacted, Next Follow-up, Created Date).
- Search, filters (status, source, owner, project), sorting, pagination — filters stay in the URL so views can be bookmarked and shared.
- Add and edit leads; bulk assign owner and bulk status change.
- All 14 statuses and 10 sources as specified.

**Lead detail**
- Profile with personal info, property requirements, source, owner, current status.
- Tabs: Activity timeline, Follow-ups, Site Visits, Notes (call / WhatsApp), Tasks.
- Actions: edit lead, change status, assign salesperson, add follow-up, add note, schedule site visit. Every action writes to the timeline automatically.

**Follow-ups**
- List with Today / Overdue / Upcoming / All views.
- Fields: lead, date, time, type (Call, WhatsApp, Email, Meeting, Site Visit, Other), notes, assigned to, status (Pending, Completed, Missed, Rescheduled).
- Complete or reschedule in one click; completing updates the lead's Last Contacted.

**Site Visits**
- List and calendar-style upcoming view.
- Fields: lead, project, date, time, salesperson, pickup required, status (Planned, Confirmed, Completed, Cancelled, Rescheduled, No Show), customer feedback, next action.

**Projects**
- Cards + table view with Project Name, Developer, Location, Sector, Property Type, Configuration, Price, Area, Possession, RERA Number, Status, Description, Image, Brochure, Website URL.
- Image and brochure uploads to Cloud storage.
- Types: Residential, Commercial, Plots, Farmhouse, Investment.

**Sales Pipeline**
- Kanban with columns: New Lead, Contacted, Qualified, Interested, Site Visit, Negotiation, Booking, Closed Won, Lost.
- Drag a lead card between columns to change its status; the move is saved and logged to the lead timeline.

**Sample data**
- Realistic Vinus Consulting seed: Gurgaon/NCR-style projects, ~40 leads across every status and source, follow-ups, site visits, campaigns and team members — all deletable.

## Technical notes

- Lovable Cloud (Postgres + auth + storage) is enabled for this build.
- Tables: `profiles`, `user_roles`, `leads`, `lead_activities`, `follow_ups`, `projects`, `site_visits`, `customers`, `campaigns`, with foreign keys between them and enums for every status/source/type list.
- Roles live in a separate `user_roles` table with a security-definer `has_role()` helper; row-level security policies scope Sales Executives to their assigned leads.
- Integration-ready: leads carry `source`, `campaign_id`, and an `external_ref` + `raw_payload` field so Meta/Google Ads, WhatsApp and website forms can post in later via a public webhook endpoint. Phase 1 defines the shape; no external connections are made yet.
- Reads go through server functions with route loaders; writes invalidate the relevant caches so lists and KPIs refresh immediately.
- Shared reusable pieces: data table, filter bar, status badge, KPI card, entity drawer/forms, chart wrappers — so Phase 2 modules drop in quickly.

## Phase 2 (next, not in this build)

Customers, Campaigns, Reports (all 10 report types), Team management screen, Settings, and live integrations with Meta Lead Ads, Google Ads, WhatsApp and email marketing.
