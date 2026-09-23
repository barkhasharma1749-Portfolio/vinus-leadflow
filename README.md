# Vinus CRM Hub

Build a modern Real Estate CRM web application for my company "Vinus Consulting".

Website:
https://vinusconsulting.com/

The CRM should be designed specifically for a real estate consulting and sales business.

Main Goal

The CRM should manage the complete journey:

Lead → Contact → Qualification → Follow-up → Site Visit → Negotiation → Booking → Closed

Design

Create a professional, modern real estate CRM dashboard.

Use:

Clean white/light interface

Professional blue/green accent colors

Responsive desktop-first design

Modern cards, tables, charts and filters

Left sidebar navigation

Top navigation with search, notifications and user profile

Main Sidebar Modules

Dashboard

Leads

Follow-ups

Site Visits

Projects

Customers

Sales Pipeline

Campaigns

Reports

Team

Settings

Dashboard

Show these KPI cards:

Total Leads

New Leads

Follow-ups Today

Upcoming Site Visits

Qualified Leads

Bookings

Closed Leads

Conversion Rate

Add:

Lead Source chart

Lead Status chart

Monthly Leads chart

Site Visits chart

Recent Leads table

Today's Follow-ups

Upcoming Site Visits

Lead Management

Create a Leads page with:

Lead ID

Name

Mobile

WhatsApp

Email

City

Interested Project

Property Type

Configuration

Budget

Lead Source

Campaign

Lead Status

Lead Owner

Last Contacted

Next Follow-up

Created Date

Lead status options:

New
Contacted
Qualified
Interested
Site Visit Planned
Site Visit Done
Negotiation
Booking
Closed Won
Lost
Not Interested
Wrong Number
Duplicate
Future Requirement

Lead source options:

Meta Ads
Google Ads
Website
WhatsApp
Organic
Referral
Property Portal
Walk-in
Calling
Other

Lead Details

When a user clicks a lead, show a detailed lead profile with:

Personal information

Property requirements

Lead source

Assigned salesperson

Current status

Follow-up history

Call notes

WhatsApp notes

Site visit history

Tasks

Timeline of all activities

Allow users to:

Edit lead

Change status

Assign salesperson

Add follow-up

Add note

Schedule site visit

Follow-ups

Create a follow-up management page.

Fields:

Lead

Date

Time

Follow-up Type

Notes

Assigned To

Status

Follow-up types:

Call
WhatsApp
Email
Meeting
Site Visit
Other

Statuses:

Pending
Completed
Missed
Rescheduled

Projects

Create a Projects module.

Fields:

Project Name

Developer

Location

Sector

Property Type

Configuration

Price

Area

Possession

RERA Number

Project Status

Description

Project Image

Brochure

Website URL

Project types:

Residential
Commercial
Plots
Farmhouse
Investment

Site Visits

Create a Site Visits module.

Fields:

Lead

Project

Visit Date

Visit Time

Salesperson

Pickup Required

Visit Status

Customer Feedback

Next Action

Visit status:

Planned
Confirmed
Completed
Cancelled
Rescheduled
No Show

Sales Pipeline

Create a Kanban-style sales pipeline.

Columns:

New Lead
Contacted
Qualified
Interested
Site Visit
Negotiation
Booking
Closed Won
Lost

Users should be able to move leads between stages.

Reports

Create reports for:

Leads by source

Leads by project

Leads by salesperson

Monthly leads

Qualified leads

Site visits

Bookings

Conversion rate

Lost leads

Campaign performance

Team

Create a team management page.

Fields:

Name

Email

Mobile

Role

Status

Roles:

Admin
Manager
Sales Executive
Marketing Executive

Authentication

Create login functionality.

Roles should control access:

Admin:
Full access

Manager:
Leads, projects, site visits, reports and team

Sales Executive:
Assigned leads, follow-ups, site visits and customers

Marketing Executive:
Leads, campaigns and marketing reports

Database

Use a proper relational database architecture.

Create tables for:

users
leads
lead_activities
follow_ups
projects
site_visits
customers
campaigns

Create proper relationships between tables.

Do not use static/mock data as the final implementation.

Build the application so that it can later integrate with:

Meta Lead Ads

Google Ads

WhatsApp

Email marketing

Website lead forms

CRM automation

First build the functional CRM foundation with clean reusable components and database-backed CRUD operations.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://vinus-leadflow.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/f80947c6-9e0b-4f49-bbee-2e346fe686af).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
