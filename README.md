# Trip Prep — Complete Travel Preparation App

> **Nothing forgotten. Everything ready.**

An offline-first mobile app that prepares everything before a trip: packing, travel documents,
vehicle readiness, preparation tasks, shopping and home-departure checks. India is the launch
market; the architecture is ready for global expansion.

Built with Expo SDK 58, React Native 0.88, TypeScript, Expo Router, expo-sqlite, Zustand,
Reanimated 4, Gesture Handler 3, Expo Image, expo-image-picker and expo-file-system.

## Getting started

```bash
npm install
npm start          # Expo dev server — press i (iOS), a (Android) or w (web)
```

- **Android device**: use the development build (`npm run build:android:dev`, EAS Build) — see
  [docs/android-device-testing.md](docs/android-device-testing.md) for account setup, installing the
  APK and connecting to the dev server. Expo Go only works if its installed version supports SDK 58.
- **Local native builds** (Android Studio / Xcode installed): `npx expo run:android` / `npx expo run:ios`.
- **Before a public release**: [docs/production-readiness.md](docs/production-readiness.md) lists what is
  left, and [docs/privacy-policy.md](docs/privacy-policy.md) is the draft policy.
- **Web**: `npm run web`. Following the expo-sqlite web guidance, `metro.config.js` adds
  `COEP`/`COOP` headers and the `expo-router` plugin config adds them for EAS Hosting. Note: with
  SDK 58's dev server the Metro hook only reaches bundle responses, not the HTML page, so the dev
  page is not cross-origin isolated — the full create/persist/restart flow was nevertheless
  verified to work there. Serve the same headers from any production web host.

### Checks

| Command | What it does |
| --- | --- |
| `npm run typecheck` | `tsc --noEmit` (strict, `noUncheckedIndexedAccess`) |
| `npm run lint` | `expo lint` (ESLint 9 flat config, `eslint-config-expo`) |
| `npm test` | Jest (`jest-expo` preset) — domain, readiness, migrations (incl. v1 → v2 … v4 → v5 data upgrades), repositories, templates, inventory, packing (grouping, progress, add options, coverage), reservations, recommendation rules and purchases |
| `npm run test:cloud` | Supabase migrations, Row Level Security and sync functions against real Postgres (PGlite) |
| `npm run check` | Typecheck, lint, Jest and the cloud tests |
| `npm run build:web` | Static web export to `dist/` |
| `npm run e2e:web` | Browser smoke test (trips, lists, saved lists, How it works) against `dist/`, or a running server via `BASE_URL` (needs Playwright + Chromium installed separately) |
| `npm run e2e:home` | The Trip tab through one trip's whole life with the clock moved: must-do tasks, packing, departure day, stops, settling up, finishing, putting away (same requirements) |
| `npm run e2e:inventory` | Browser test of inventory, packing, reservations, suggestions, shopping and luggage (same requirements) |
| `npm run e2e:packing` | Browser test of two-level packing: category list and screens, adding (owned, suggested, trip-only, quick add), units, edit/remove, custom categories (create, rename, starter protection, reorder, delete), need to buy → bought → inventory → packed, covered suggestions, multi-trip reuse and offline use (same requirements) |
| `npm run e2e:planner` | Browser test of the destination planner, route stops and its entry points (same requirements) |
| `npm run e2e:auth` | Account routes in a build without Supabase configuration: guest-only, no sign-in control, protected account screen (same requirements) |
| `npm run e2e:planner-reliability` | Planner offline (network cut) and with a 100-place plan, plus rapid taps (same requirements) |
| `npm run e2e:planner-dnd` | Drag-and-drop tree, route and Navigation, journey legs, visited status, arrival permission denied, restart persistence (same requirements) |
| `npm run e2e:calculator` | Money: people, all split methods, personal vs group, currencies, debts and payments, budget and warnings, calculators, offline, restart (same requirements) |
| `npm run e2e:sharing` | Shared-trip screens in a build without the cloud: explainer, honest unavailable states, private journal entries, join links (same requirements) |
| `npm run e2e:journal` | Journal: entries with mood, place and photos, timeline with destination memories, validation, offline, delete confirmation, restart persistence (same requirements) |
| `npm run e2e:destination` | Destination page tabs, location, notices, tasks, notes, memories, quick actions, saved & compare, restart persistence (same requirements) |
| `npm run doctor` | `expo-doctor` (needs network access to Expo's API) |
| `npm run build:android:dev` | EAS cloud build of the Android development APK (needs an Expo account) |
| `npm run build:android:preview` | EAS cloud build of a standalone Android APK |

Repository and migration tests run against a **real SQLite engine** (Node's built-in
`node:sqlite`, Node 22.3+), including a cold-restart test that closes and reopens a database file.
Both browser tests drive the exported app at a 360 px phone width and include a full browser restart
to check persistence: the smoke test covers trip creation, editing, checklist and template flows and
deletion; the inventory test covers categories, items, the three inventory views, packing two
overlapping trips, reservation conflicts, suggestions (accept/skip/regenerate), the shopping list,
bags and deleting a trip while keeping its shopping history. Set `SCREENSHOT_DIR` to keep
screenshots.

## Features

**How the app is organised**

- **Three tabs.** *Trip* (the trip that matters now), *My gear* (things you own, and saved lists)
  and *Profile* (account, backup, privacy, *How it works*).
- **Trip tab** — photo with the countdown, one green **Do this next** card and four rooms, each with
  one line saying where it stands: **Plan** (places, route, navigation, weather), **Prepare**
  (packing and every list), **Money** (expenses, splits, budget, fuel) and **Memories** (photos and
  journal). The trip name opens the switcher (other trips, new trip, join, all trips); the people
  button opens *Travel together*.
- **Do this next** is worked out from what is saved on the phone (`features/trips/nextStep.ts`):
  add the first place → must-do tasks that are due → packing list → pack in the last three days →
  leave → next stop → settle up → photos → finish the trip. Tasks for the last days (vehicle checks,
  locking the house) are not asked for weeks ahead.
- **Which trip opens** (`features/trips/homeTrip.ts`): the one picked in this session, else the trip
  happening now, else the next one, else the last one that ended.
- **First time** — one welcome screen, then three questions. Each room shows a one-line hint once.

**Trips**

- **Create Trip flow** — three questions: *Where* (one place is enough, or "Not decided yet"; it
  becomes the first place in the plan), *When* (custom range calendar that behaves identically on
  iOS, Android and web) and *Who and how* (named travellers, adult/child, and the transport mode).
  The trip gets a name by itself ("Goa trip"); the kind of trip, ready-made lists and saved lists
  are under *More choices*.
- **Edit trips** — one prefilled form for name, dates, travellers (add, rename, switch adult/child,
  remove) and transport, with a link to the planner for destinations. Traveller ids are preserved,
  and editing details never touches destinations, the checklist or its ticks.
- **Manage trips** — from the ⋯ menu of a trip: copy (details and lists with nothing ticked), finish /
  reopen, put away / bring back, and delete with an explicit confirmation that lists what will be
  removed. *All trips* groups them into **Now**, **Done** and **Put away**.

**Reusable checklist engine**

- **Saved lists** (My gear → My saved lists; `templates` in the code): create, rename, describe, duplicate and delete;
  organise them into sections; add, edit, delete and reorder tasks. Each task has a title,
  description, notes and a priority — **Essential**, **Recommended** or **Optional**.
- **Reuse across trips** — add saved lists when creating a trip or later with *Add a saved list* on Prepare.
  The trip gets its own copy, so completion is independent per trip and trips can be customised
  freely. **Changing a saved list never changes existing trips**; adding it again only adds tasks
  that are missing (matched by origin or title) and reports what was skipped.
- **Save these lists** (Prepare) turns a trip's lists into a new saved list (structure and details, not
  ticks).
- **Trip checklists** use the same engine: manage sections (rename, reorder, add, delete), quick-add
  tasks with a priority, edit details, move tasks between sections, reorder, tick, swipe to delete.
- **Recommended starter checklist** (optional) tailored to transport, category, duration and
  travellers — e.g. FASTag top-up for car trips, PNR for trains, gas-regulator and milk-delivery
  checks before leaving home — now with priorities.

**Readiness**

- **One screen, one number** — *Prepare* shows how much is done across every list and the packing,
  the first five must-do tasks (tickable in place), then every list with its own progress.
  Percentages never round up to 100% before everything is done.
- **Priorities** — *Essential* tasks come first and drive the *Do this next* card; recommended and
  optional ones never block it.

**Personal inventory** (My gear tab)

- **Inventory items are your belongings**, recorded once and reused on every trip: name, description,
  picture, brand, model, quantity, weight, condition and storage location. Create, edit, duplicate,
  archive/restore and delete (with a confirmation that explains trip lists keep their own entries).
- **Categories** — 11 starter categories (Clothing, Footwear, Toiletries, Electronics, Documents,
  Medicines and first aid, Travel accessories, Camping and outdoor, Photography, Food and essentials,
  Miscellaneous) plus your own, one level of subcategories, each with an icon, colour, order and an
  optional cover image. Deleting a category keeps its items (they become uncategorised).
- **Three synchronised views** of the same data and filters: **Folders** (category folders with item
  counts and picture mosaics), **Gallery** (image grid) and **List** (details with inline quantity
  adjustment). Search by name/brand/model/location/category, filter by status and sort.
- **Statuses**: Available, Reserved and Packed (derived from trips), Borrowed (lent out), Damaged and
  Archived.
- **Pictures, honestly labelled** — priority is: your photo (camera or library) → an illustration you
  picked from the built-in library → a suggested illustration **only after you tap "Use it"** →
  the category icon. Illustrations are generic icons and are labelled "not a photo"; no product photo
  is ever assigned automatically. Photos are copied into the app's private storage on the device.

**Packing** (Prepare → Packing)

- **Two levels: categories, then items.** The Items tab lists every category of the trip with its
  icon, item count, packed count and progress; categories with items come first, empty ones are
  compact rows with *Add items*, and items whose category was deleted appear under *Uncategorised*.
  Tapping a category opens its own screen with progress, subcategory and traveller filters and the
  items. On an item, the **checkbox** toggles packed; the row itself opens nothing; the **⋯ menu**
  offers *Edit*, *Need to buy* (then *Mark as bought*, *Add to My gear*) and *Remove*.
- **One shared category list** for My gear and trip packing (per user, reusable on every trip,
  ready for account sync). Starter categories can be renamed, recoloured and reordered but not
  deleted; your own categories (name, icon, colour, optional description, order) can also be deleted
  — inventory items and trip items are never deleted with them. *Travel accessories* is where
  personal-care items such as wallet, sunglasses and watch live.
- **Adding items** (from a category): things you own in that category first (with how many are free
  for the trip's dates; damaged or lent-out items cannot be picked), other owned items while
  searching (they keep their own category), default suggestions for the category, and *Create …* for
  a trip-only item that never touches My gear. Each category screen also offers one-tap *Quick
  add* chips for owned items and suggestions not yet on the list. Nothing is added automatically and
  new items always start unpacked.
- **Packing entries are trip-specific decisions.** An entry may point at an inventory item but owns
  its own name, category, quantity and unit (pieces, pairs, sets, bottles, packs), traveller, bag,
  notes and packed state; the same item can be on several trips with independent packed states;
  removing it never touches the inventory, and deleting an inventory item leaves trip entries as
  trip-only items. Progress counts items (e.g. 4 of 6 packed, 67%) per category and for the trip.
- **Reservations** — a draft list reserves nothing. *Confirm list* reserves the inventory for the
  trip's dates; overlapping trips can never hold more units than you own (checked inside the
  transaction), and damaged, lent-out or archived items cannot be reserved. Conflicts are explained
  item by item. Removing an entry releases its reservation; *Back to draft*, completing, archiving or
  deleting the trip closes them; moving a trip onto clashing dates returns it to draft with a reason.
- **Luggage** — Main suitcase, Cabin bag, Backpack, Daypack, Camera bag or a custom bag, optionally
  per traveller; item counts, packed progress and a weight estimate that only adds known weights and
  says when items have none.
- **Suggestions** — a transparent, deterministic rules engine (no AI, no network) using trip length,
  destinations (cold/high-altitude/beach places), season, travellers (adult/child), transport,
  category, activities, accommodation, laundry and your packing style. Each suggestion shows the item,
  quantity, priority, reason, category, traveller and whether you own it. Nothing is added until you
  accept it. Suggestions already covered by something on the list (same inventory item, same name or
  a matching word, e.g. a hand-added "Phone charger") leave the review queue for a collapsed *Already
  on your list* group; accepting or *Link all* links them instead of duplicating. *Check for
  changes* previews what regenerating would change (new, updated, no longer suggested, skipped) and
  applies only after you confirm; your list, quantities and skipped suggestions are preserved.
- **Shopping list** — per trip and across trips (My gear → Things to buy): add items or send
  suggestions, or choose *Need to buy* on an item of the packing list (linked to that item; one
  shopping entry per item); mark them purchased, already owned, borrowing or skipped; then add a
  purchase to the inventory (which also links the packing item to it) and/or the trip's list (never
  auto-packed). Duplicates are prevented, and history is kept when a trip is deleted.

**Everything else**

- Profile: *How it works*, account and backup, photos of all trips, on-device storage stats, schema
  and app version, noted problems.
- Loading, empty, error (with retry) and confirmation states throughout; a root error boundary.

## Architecture

```
src/
  app/                    Expo Router routes only — thin files that render feature screens
    _layout.tsx           Fonts, splash, DB bootstrap, gesture/safe-area/theme providers, Stack
    (tabs)/               Trip (home), My gear, Profile + custom tab bar
    how-it-works.tsx      What each part is for
    trips/index.tsx       All trips
    trips/new.tsx         Create Trip flow (modal)
    trips/[tripId]/       Trip home, prepare, edit, sections (manage + [sectionId]), tasks/[taskId],
                          templates (apply), save-template, packing (index, category/, add, entry/, bag/)
    inventory/            item (new, [itemId], [itemId]/edit), category/[categoryId],
                          categories (index, new, [categoryId]), shopping
    templates/            Saved lists: index, new, [templateId] (editor, edit, sections, tasks/[taskId])
  components/
    ui/                   Design-system primitives (AppText, Button, Card, TextField, …)
    layout/               Screen, ScreenHeader, TopoBackdrop
    navigation/           ExpeditionTabBar
  db/
    client.ts             Single shared expo-sqlite connection (open → pragmas → migrate)
    migrate.ts            PRAGMA user_version migration runner
    migrations/           Ordered, append-only migrations
    repositories.ts       Binds repositories to the shared connection
    types.ts              Minimal `Database` interface the data layer depends on
  features/
    trips/                Model, validation, repository, stores (trips, form draft), hooks, components
    preparation/          Checklist engine: model + merge, readiness, starter checklist, checklist and
                          template repositories, stores, components (also used by templates)
    inventory/            Inventory model, repository, store, screens and views
    packing/              Packing entries, luggage, reservations, recommendation rules, purchases,
                          preferences: models, repositories, store, screens
    home/ help/ profile/  Welcome and Home, first-time hints and How it works, Profile
  lib/                    Dates, ids, haptics, confirm dialog, errors, image storage
  theme/                  Colour, typography, spacing/radii tokens, navigation theme
test/                     Node SQLite adapter and fixtures used by tests
e2e/                      Browser tests (shared harness, smoke test, inventory & packing test)
```

**Data flow:** screens → Zustand stores → repositories → `Database` interface → expo-sqlite.
Screens never write SQL; repositories never import React.

Key decisions:

- **Offline-first, local source of truth.** All data lives in SQLite on the device. There is no
  auth, network or cloud sync in this milestone, and no secrets or API keys.
- **UUID primary keys** (`expo-crypto`) so records stay globally unique when sync is added.
- **Calendar dates as `YYYY-MM-DD` strings**; timestamps as ISO-8601 UTC. Day arithmetic uses UTC
  internally so it is immune to time-zone and DST shifts.
- **Migrations** use `PRAGMA user_version`; each migration and its version bump run in one
  transaction, so a failure rolls back cleanly. A database newer than the app is refused rather
  than corrupted. Enum-like columns are validated in the domain layer (no `CHECK` lists) so new
  values ship without table rebuilds.
- **One queued connection.** The shared expo-sqlite connection runs transactions one at a time
  (`src/db/serialize.ts`), because `withTransactionAsync` is not exclusive; quick repeated actions
  cannot collide.
- **Repositories are factories over a minimal `Database` interface**, which `SQLiteDatabase`
  satisfies structurally. Tests inject a Node SQLite implementation.
- **Stores**: `useTripsStore` (trip summaries with readiness, lifecycle actions),
  `useChecklistStore` (sections and tasks per owner — trip or template; optimistic ticks that revert
  on failure and push readiness to the trip list immediately), `useTemplatesStore` (template
  library) and `useTripDraftStore` (create/edit form state).
- **One checklist engine for trips and templates.** `checklist_sections` belong to exactly one
  trip *or* one template (enforced by a `CHECK`), and `checklist_tasks` belong to a section. Applying
  a template copies its tasks into the trip (with `source_template_id` / `source_task_id` provenance
  but no foreign key), which is why completion is per trip and template edits or deletes never
  reach existing trips. Merging is a pure function (`planMerge`) shared by trip creation and
  *Add from template*.
- **Schema v2** (`0002_trip_management_and_checklists`) adds ordered `trip_destinations` and
  `trip_travellers`, `trips.completed_at` / `archived_at`, and the checklist tables. Existing data is
  migrated in the same transaction: each trip's destination, its adult/child counts as editable
  placeholder travellers ("Adult 1", "Child 1"), its standard sections and every checklist item (ids,
  ticks and order preserved). `trips.destination`, `adults` and `children` are kept as derived columns
  maintained by the repository.
- **Tabs** use `expo-router/js-tabs` (SDK 58's replacement for the deprecated root `Tabs` export)
  with a custom `ExpeditionTabBar`.
- **Schema v3** (`0003_inventory_and_packing`) adds `inventory_categories` (seeded with the starter
  categories, identified by `system_key`), `inventory_items`, `trip_packing` (per-trip profile and
  confirmation), `trip_luggage`, `packing_entries`, `inventory_reservations`,
  `packing_recommendations`, `purchase_items` and `user_preferences`. It only creates tables, so v2
  data is untouched (covered by a v2 → v3 upgrade test).
- **Schema v5** (`0005_packing_units_and_category_descriptions`) adds `packing_entries.unit` (default
  `pcs`) and `inventory_categories.description` (default empty) with two `ADD COLUMN`s — no row is
  rewritten (covered by a v4 → v5 test comparing every row). Both columns are local-only in the sync
  registry until a matching cloud migration is approved (needed before G4).
- **Two-level packing** is derived, not stored: `features/packing/categories.ts` groups entries by
  top-level category (subcategories roll up) and computes progress; `addOptions.ts`, `catalogue.ts`
  and `suggestionCoverage.ts` decide what can be added and what is already covered. All are pure and
  unit-tested.
- **InventoryItem vs PackingEntry** are separate tables and types. Entries copy the item's name and
  category when added and reference it with `ON DELETE SET NULL`; trip quantities never change the
  inventory quantity.
- **Reservations are rows**, created only when a list is confirmed, and checked with a
  write-then-verify-then-rollback pattern inside one transaction so concurrent changes cannot
  over-book. Inventory status (reserved/packed) is derived from active, not-yet-ended reservations and
  the packed state of the entries they cover, rather than stored.
- **Recommendations** are a pure function (`generateSuggestions`) over a rule table, each rule with a
  stable key, scope (trip / each traveller / adults / children), condition, quantity, priority and
  reason; inventory matching is whole-word. Decisions are stored per trip and key, and
  `planRegeneration` is a pure diff, so the engine is fully unit-tested and can later be swapped or
  augmented without changing the UI.
- **Purchases** snapshot the trip name and keep `trip_id` as `SET NULL`, so shopping history survives
  trip deletion; a partial unique index prevents duplicate open entries per trip.
- **Images** are stored as `file://` copies in the app's document directory on Android/iOS (data URIs
  on web); built-in illustrations use `library:<key>` URIs that map to icons. Orphaned photos are
  deleted when an item or category no longer references them.

## Design system — Expedition Tech

Dark-first palette defined in `src/theme/colors.ts`:

| Token | Hex |
| --- | --- |
| Expedition Charcoal | `#202832` |
| Slate | `#34424E` |
| Signal Lime | `#B8F36B` |
| Glacier Blue | `#9DCBE5` |
| Ice White | `#E8EDF0` |
| Trail Amber | `#F2B85B` |

Components consume semantic tokens (`colors.surface`, `colors.accent`, …) rather than raw hex;
category colours come from `categoryPalette`, and animated indicators share `springs.indicator`
(Reanimated 4 springs always specify `mass`, whose default is now 4).
Headings use **Space Grotesk**, body text **Inter** (both bundled via `@expo-google-fonts`).
The topographic contour artwork (`assets/images/topo-pattern.svg`) is generated by
`node scripts/generate-topo-pattern.mjs` and rendered with Expo Image. The provisional app icon,
Android adaptive/monochrome icon layers, splash image and favicon are generated by
`node scripts/generate-app-icons.mjs` (requires Playwright).

**Plan** (trip → *Plan*)

- **One destination system** — the planner's main destinations are the trip's destinations on trip
  cards, route text and packing suggestions. Places nested inside them (as deep as needed) are for
  organising only.
- **Places tab** — an expandable tree up to 12 levels deep with *Add a place* at every level.
  Drag the handle to reorder, drop onto a place to nest it, next to a main destination to promote
  it, or anywhere else to move it between parents (cycles and over-deep moves are refused). Also
  rename, notes, move screen and remove (keeping or removing what is inside).
- **Route tab** — an explicitly ordered list of stops, reordered by drag-and-drop and renumbered;
  visited stops move to a collapsible *Completed* section with undo and progress. Hierarchy changes
  never alter it.
- **Navigate tab** — an independent list (own order and nesting) of places to navigate to:
  per-place Google Maps directions and whole-journey directions (up to 10 places in one Google Maps
  app route on Android, labelled linked legs beyond that or in a browser), never dropping a stop;
  visited places are skipped.
- **Visited status** shared by Route, Navigation and the destination page; optional on-device
  arrival prompts ("You've reached X. Mark as visited?") using foreground location only, off by
  default, permission asked only when switched on.
- **Destination page** — cover photo, favourite, share, quick actions, location (Google Maps link or
  coordinates), and tabs: Overview (description, season, fee, getting there, tags, saved notices
  with source and date), Explore (places inside, recommendations), Prepare (tasks and progress),
  Plan (previous stop and straight-line distance, time needed, best time, on-device
  sunrise/sunset, notes by kind) and Memories (rating, notes, photos).
- **Saved & compare** — saved-for-later and tag filters, side-by-side comparison of up to three
  places using only the user's own information.
- **Google Places recommendations** (5/10/25/50 km, categories, add with an explicit placement,
  duplicate detection by Place ID) appear only once a places proxy is configured; until then the
  app says "not set up" and never shows sample data. See
  [docs/destination-planner.md](docs/destination-planner.md) and `server/places-proxy/`.

**Journal** (trip → *Memories* → *Journal*)

- Day-by-day entries with title, text, mood, an optional destination and photos; a timeline grouped
  by trip day that also shows destination memories. Private, on the device, works offline.
- Photos picked in destination Memories and the journal **upload automatically to the user's own
  Google Drive** right after selection (`drive.file` scope: Trip Prep sees only the files it creates),
  with an offline queue, retries, per-photo status and display from Drive. Plus a full journal backup
  and additive restore on another device. Photos never go to Trip Prep's servers. Needs the Drive API and scope configured in
  Google Cloud plus `EXPO_PUBLIC_GOOGLE_DRIVE_ENABLED=true`; until then the journal says Drive isn't
  set up. See [docs/journal-sharing-expenses.md](docs/journal-sharing-expenses.md).

**Shared trips** (trip → people button, or menu → *Invite people*; needs sign-in and the pending cloud migration)

- Invite people by link to edit or view; owner manages roles, removes members, transfers ownership.
- Private by default: members see only the trip's name and dates, the member list and journal
  entries you switch to *Shared* (text only). Everything else stays on your device; photos stay in
  your Google Drive. Enforced by the database (Row Level Security and checked functions).
- Until the migration in `supabase/pending/` is approved and deployed, the app says sharing isn't
  available.

**Money** (trip → *Money*)

- Each trip has its own workspace: group expenses split equally, by exact amounts, percentages or
  shares; personal expenses that stay private and never affect balances; custom categories.
- Balances and the simplest way to settle, payments history, all per currency in integer minor units
  — no exchange rates are invented.
- Budget with planned vs actual by category and day, daily limit and warnings; fuel, bill-split and
  road-trip cost calculators. Works offline.
- In a shared trip, group expenses, payments and the budget are shared with members (viewers can only
  look) once the pending cloud migrations are approved.

## In progress — Google sign-in & cloud sync (Milestone G)

G1 is done and deployed: the Supabase cloud schema with Row Level Security and the sync protocol
(`supabase/migrations/`), tested against real Postgres with `npm run test:cloud`. G2 adds optional
Google sign-in (Supabase Auth, PKCE) with secure session storage, restore and offline-safe sign-out
on the Profile tab; guests keep using the app exactly as before and no data is uploaded. Google
sign-in still has to be enabled in Supabase and needs a new development build — see
[docs/cloud-sync.md](docs/cloud-sync.md). Moving guest data to an account (G3) and sync (G4) are next.

## In progress — Milestone 5

The destination planner upgrade (drag-and-drop tree, route, Navigation, visited status, arrival
prompts, destination page, saved & compare) is done. Live Google Places data needs the places
proxy deployed, which needs Google Cloud billing (owner's decision). The in-app map view (E) is
still to come.

## Not yet built

AI recommendations and image recognition, weather, external shopping integrations, cloud sync,
household sharing, subscriptions, reminders and notifications, and localisation are
planned for later milestones.
