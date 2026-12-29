# RPD Capital Finance — Redesign Proposal

2026-12-02

## Overview

This proposal restructures RPD Capital Finance's public site and staff workspace around two separate audiences — customers finding and requesting a service, and staff processing it. It replaces a single mixed navigation, two competing hero actions, placeholder-only form labels, and ad-hoc staff forms with one consistent, labeled flow from enquiry through to receipt.

## Public website

| Area | Current | Proposed | Why |
| --- | --- | --- | --- |
| Navigation | Staff tools (Fixed Deposits, Loans, Chits, Reports, Register, Login) mixed into the main menu | Logged out: public menu only — Loans, Insurance, Travel, Enterprises, Contact, plus a small "Staff sign-in" utility link. Signed in as staff: public menu is replaced by the workspace menu only — Fixed Deposit, Loan, Chit, Report, Logout. The two menus never show together, and a signed-in staff member who directly types a public page's URL (e.g. `/travel-zone`) is redirected back to the workspace rather than being able to view it | Visitors see only what they came for; staff tools stop competing for attention; signed-in staff aren't tempted away from their work by public marketing pages, and can't reach them by URL either |
| Homepage hero | Two equally-weighted buttons, and the "100+ customers" count shown twice | One primary action (Explore services) plus Contact us as a secondary link; customer count shown once | A single clear next step instead of two competing ones |
| Service cards | One-line tagline per card | Each card states who it's for and where its link leads | Visitors can self-select the right service before clicking |
| Enquiry form | Opens blank; placeholder-only labels disappear once typing starts; result shown only via a browser alert | Opens pre-filled from the service link clicked (e.g. "Enquire about a business loan", "Ask about Kerala tours"); visible field labels; errors shown next to the relevant field; success confirmed inline | The customer's choice carries through, and they know what happened without a popup |

## Staff workspace

| Area | Current | Proposed | Why |
| --- | --- | --- | --- |
| FD / Loan / Chit forms | Three separate layouts, each one ungrouped field grid with its own validation style | One shared layout: Customer details, Product details, Payment details, with validation shown next to each field | Staff learn one pattern instead of three; less chance of mis-entered data |
| After saving | Browser alert only ("FD created successfully!"), no receipt number shown | Receipt number shown with Download receipt and Create another actions | Staff see the result and can act immediately, without alerts or re-navigating |
| Reports | Icon-only download button; applied filters can scroll out of view; no distinct step for the No Due Certificate | Applied product type and date range shown above the results; "Download PDF" labeled; the No Due Certificate actions depend on whether one exists yet — "Issue No Due Certificate" when there is none; "Download Certificate", "Edit" (closure date and amount, same certificate number) and "Delete" (asks first; the number is never used again) once one is issued | Staff can see what's being reported on and pick the right action without guessing |
| Reports on mobile | Table needs a 480px minimum width with no scroll container — the whole page scrolls sideways | Receipt number, date, and the primary action stay visible without scrolling; the certificate actions sit under "More actions" | Staff can use reports from a phone without sideways scrolling |

## Visual preview

A mockup of all four areas above is here: https://claude.ai/artifact/Tcxq3eeNi8H3kPyfYGkLgY. It has three artboards:

1. **Public website** — the restructured navigation, hero, and service cards, plus the enquiry form's pre-filled, error, and success states
2. **Staff workspace** — the grouped Customer/Product/Payment form, the post-save receipt state, and the redesigned reports table
3. **Reports — mobile** — how the report rows reflow on a phone

## Implementation plan

1. Navigation — split the header into the public menu and a separate staff sign-in link; add a reverse route guard so signed-in staff are redirected away from the public pages (`/business-loans`, `/insurance-plan`, `/travel-zone`, `/enterprises`) back to the workspace; no backend changes
2. Homepage hero and service cards — single primary action, audience-labeled cards
3. Enquiry form — pre-fill from the service link clicked, visible labels, inline error and success states
4. Staff forms — apply the shared Customer/Product/Payment layout to the Fixed Deposit, Loan, and Chit pages, plus the post-save receipt state
5. Reports — applied-filter display, labeled actions, and the mobile layout

Out of scope for this round: the underlying data model, staff roles and permissions, and the loan/FD/chit calculation logic — this is a presentation and navigation change only.

**Resolved:** field-level errors (required fields, email format) are validated client-side before submit, so no backend change was needed. The existing `/api/contact` `{success: true/false}` response is used only for the post-submit inline success/error banner.
