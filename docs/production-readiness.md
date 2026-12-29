# Production readiness

What stands between the code in this repository and a public Google Play release. Nothing below has
been deployed, bought or submitted; each needs the owner’s decision.

## Must be done before a public release

| # | Item | State | What is needed |
| --- | --- | --- | --- |
| 1 | In-app account deletion | Written and tested, **not deployed** | Approve `supabase/pending/20261230090000_account_deletion.sql`; until then the app says it isn’t switched on |
| 2 | Web page to request account deletion | Missing | Google Play asks for a link that works without the app |
| 3 | Privacy policy at a public address | Draft: [privacy-policy.md](privacy-policy.md) | Publisher name, contact, region, legal check, hosting |
| 4 | Data safety form and store listing | Facts below; not submitted | Screenshots, descriptions, content rating, target age |
| 5 | Free data services | Fine for personal testing | Open-Meteo’s free tier is for non-commercial use; the public OSRM, Photon and Overpass servers are shared community services with no guarantee. Use paid plans or own servers before many users depend on them |
| 6 | Real-device test pass | **Not done** | Drag and drop, camera, Drive, sign-in, back gesture and restart on Android phones ([android-device-testing.md](android-device-testing.md)). Browser tests do not prove touch behaviour on a phone |
| 7 | New app build | Needs approval | The installed APK does not contain the changes in this branch |
| 8 | Version | `0.1.0` | Choose the first public version (e.g. `1.0.0`) in `app.json` |
| 9 | Play submission setup | Empty `submit.production` in `eas.json` | Play Console account, app signing, service account, closed testing if the account requires it |

## Decisions

- **Android phone backup.** `allowBackup` is on by default, so Google’s phone backup can include the
  app’s database, also private documents. Keeping it helps guests who lose a phone; turning it off is
  more private. It is a build setting (`android.allowBackup` in `app.json`), so it was left unchanged.
- **Guest data.** Trips made before signing in stay with the guest and are never uploaded. A “copy my
  guest trips into my account” step, or an export file, would protect guests from losing a phone.
- **Reminders.** There are no departure or task reminders. They need `expo-notifications` and a new build.

## Facts for the Data safety form

| Data | Collected (leaves the phone) | Shared with others | Purpose | Optional |
| --- | --- | --- | --- | --- |
| Name, email, profile picture | Yes, on Google sign-in | Display name with trip members | Account | Yes |
| Trips, lists, notes, journal text, expenses | Yes, when signed in | Only what is put in a shared trip | Backup, sharing | Yes |
| Photos | Only to the person’s own Google Drive | No | Backup | Yes |
| Approximate or precise location | No (used on the phone only) | No | Arrival prompts | Yes |
| Searched places, and coordinates of planned places | Yes, to the map, weather and photo services | Service providers | App function | Tied to using search and weather |
| Crash logs, diagnostics, advertising id | No | No | – | – |

Data is encrypted in transit (HTTPS). Deletion can be requested in the app once item 1 is deployed.

## Known limits

- Checklist groups, section settings, packing priorities, albums and My Trip documents are on one phone
  only; they are not in the backup yet (listed in `src/features/sync/tables.ts`).
- Backup conflicts are resolved for all items at once (keep this phone, or use the cloud).
- Backup runs while the app is open; there is no background sync.
- The inventory gallery and list draw every item, so several hundred items will scroll less smoothly.
- iOS has not been built or tested. Photos are stored by absolute path, which iOS changes on app updates;
  this has to be fixed before an iOS release.
