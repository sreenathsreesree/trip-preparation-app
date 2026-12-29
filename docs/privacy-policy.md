# Trip Prep privacy policy — draft

> **Draft for the owner to review.** It describes what the code does at the time of writing. Before
> publishing: fill in every `[…]`, have it checked for the countries where the app will be offered
> (India’s DPDP Act and, if offered there, the GDPR), and host it at a public web address. The same
> facts are shown in the app at **Profile → Privacy and your data**
> (`src/features/profile/PrivacyScreen.tsx`); change both together.

**Publisher:** [name of person or company]  **Contact:** [support email]  **Effective:** [date]

## What is stored on your phone

Trips, travellers’ names, checklists, packing, inventory, plans, notes, journal, photos, expenses and
documents you add. The app works without an account and without a connection. My Trip documents,
imported PDFs, checklist groups and section settings are only on the phone; Trip Prep does not upload
them. Android’s own phone backup, if you use it, may include the app’s data in your Google account.

## If you sign in with Google

- We receive your name, email address and profile picture, and use them only to identify your account.
- Trips, checklists, packing, inventory, plans, journal text and expenses are backed up to the Trip
  Prep cloud, hosted by Supabase in [region]. Database rules let each account read only its own backup.
- Photos are not sent to the Trip Prep cloud. If you turn on Google Drive, photos and journal copies go
  to your own Drive. Trip Prep can see only the files it created there (`drive.file` permission).

## If you share a trip

Members see the trip’s name and dates, members’ names, group expenses, journal entries you switch to
“Shared”, and what is added to Group Trip. Your packing, personal expenses, private entries and My Trip
documents are not shared.

## When the app looks something up

The place name you type, or the position of a place in your plan, is sent to: Photon (komoot) and
Overpass API for places, OSRM for road distances, Open-Meteo for weather, Wikipedia and Wikimedia
Commons for photos. [If Google Places is switched on later: and to Google, through our own server.]
The requests do not include your name, account or trip. The services can see your internet address.

## Location, camera and photos

- Location is used only if you turn on arrival prompts, only while the app is open, and stays on the phone.
- The camera is used only when you tap **Take photo**. Photos are chosen with the system photo picker.

## What we do not do

No advertising, no analytics or tracking, no selling of data. Problem reports stay on the phone unless
you copy one and send it yourself.

## Keeping and deleting data

- Deleting a trip or item removes it from the phone, and from the backup at the next backup.
- **Profile → Account → Delete account** deletes your account and backup. Group expenses stay for the
  other members, without your name. *(Works after the account-deletion migration is deployed.)*
- Without the app: [web page address where deletion can be requested — Google Play requires one].
- Copies in your own Google Drive stay until you delete them there.

## Children

The app is not directed at children. [Confirm the target age group chosen in the Play Console.]

## Changes and questions

We will update this page when the app changes. Write to [support email].
