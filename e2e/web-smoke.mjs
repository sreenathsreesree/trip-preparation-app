// End-to-end smoke test against the static web export.
//
//   npx expo export --platform web --output-dir dist
//   npm run e2e:web
//
// Drives the app in a small-phone viewport: welcome screen, three questions to plan
// a trip, Home (photo, "Do this next", four rooms, trip switcher), edit it, work the
// lists (priorities, details, reorder), build a saved list, apply and re-apply it,
// copy/finish/put away/bring back trips, then fully restart
// the browser (same profile) to check persistence, and finally delete a trip.
// See harness.mjs for the server, browser and assertion helpers.

import { BASE, byId, check, expand, EXTERNAL_BASE, launch, openTripId, pickTripDay, plannerAdd, plannerMove, run, setStep, shot, text, waitText, within } from './harness.mjs';

const now = new Date();
const start = new Date(now.getFullYear(), now.getMonth() + 1, 5);
const end = new Date(now.getFullYear(), now.getMonth() + 1, 9);

async function openTripActions(page, action) {
  await byId(page, 'trip-actions').click();
  await byId(page, `sheet-action-${action}`).click();
}

/** Prepared percentage of a trip, read on its Prepare screen. */
async function preparedPercent(page, tripUrl) {
  await page.goto(`${tripUrl}/prepare`);
  await byId(page, 'prepare-screen').waitFor();
  return waitText(page, 'completion-percent', (v) => v.length > 0);
}

await run('Web smoke test', async () => {
  // ---------------------------------------------------------------- Session 1
  let { context, page, errors, dialogs } = await launch();
  setStep('welcome');
  await page.goto(BASE);
  await byId(page, 'home-empty').waitFor({ timeout: 60_000 });
  const isolated = await page.evaluate(() => globalThis.crossOriginIsolated);
  if (EXTERNAL_BASE) console.log(`  · cross-origin isolated: ${isolated}`);
  else check(isolated, 'page is cross-origin isolated');

  check(/Plan[\s\S]*Prepare[\s\S]*Go/.test(await text(page, 'home-empty')), 'the welcome screen explains the app in three steps');
  check((await page.getByRole('tab').count()) === 3, 'three tabs: Trip, My gear, Profile');
  await shot(page, '00-welcome');

  setStep('question 1: where');
  await byId(page, 'home-plan-trip').click();
  await byId(page, 'trip-place-input').waitFor();
  await byId(page, 'wizard-next').click();
  check(await page.getByText('Type a place, or tap', { exact: false }).isVisible(), 'an empty answer says what to do');
  await byId(page, 'trip-place-input').fill('Manali');
  await shot(page, '01-where');
  await byId(page, 'wizard-next').click();

  setStep('question 2: when');
  await pickTripDay(page, start);
  await pickTripDay(page, end);
  await shot(page, '02-when');
  await byId(page, 'wizard-next').click();

  setStep('question 3: who and how');
  await byId(page, 'traveller-name-0').fill('Asha');
  await byId(page, 'traveller-add').click();
  await byId(page, 'traveller-name-1').fill('Kabir');
  await byId(page, 'traveller-kind-1').click(); // adult -> child
  await byId(page, 'traveller-add').click();
  await byId(page, 'traveller-name-2').fill('Ravi');
  await byId(page, 'transport-car').click();
  check((await byId(page, 'trip-name-input').getAttribute('placeholder')) === 'Manali trip', 'the trip gets a name by itself');
  await byId(page, 'trip-name-input').fill('Spiti Valley Ride');
  await expand(page, 'trip-more-choices');
  await byId(page, 'category-mountains').click();
  await shot(page, '03-who-and-how');
  await byId(page, 'wizard-create').click();

  setStep('Home: the new trip, one next step, four rooms');
  await byId(page, 'home-screen').waitFor();
  await byId(page, 'trip-created').waitFor();
  const tripId = await openTripId(page);
  const tripUrl = `${BASE}/trips/${tripId}`;
  check((await text(page, 'trip-name')) === 'Spiti Valley Ride' && /days to go/.test(await text(page, 'trip-hero-countdown')), 'the trip opens with its name and countdown');
  check((await byId(page, 'next-step-essential-task').count()) === 1, 'the green card names the first must-do task');
  const firstTask = await text(page, 'next-step-title');
  for (const room of ['plan', 'prepare', 'money', 'memories']) check((await text(page, `room-${room}-status`)).length > 0, `${room}: ${await text(page, `room-${room}-status`)}`);
  check(/^1 place/.test(await text(page, 'room-plan-status')), 'the first place is already in the plan');
  await shot(page, '04-home');
  await byId(page, 'next-step-finish-task').click();
  const nextTask = await waitText(page, 'next-step-title', (v) => v !== firstTask);
  check(true, `“Mark done” ticks it and the card moves on (${firstTask.slice(0, 24)}… → ${nextTask.slice(0, 24)}…)`);
  await waitText(page, 'room-prepare-status', (v) => v.startsWith('1 of '));
  check(true, 'and Prepare counts it');
  await byId(page, 'trip-created').getByRole('button').click();
  await byId(page, 'trip-created').waitFor({ state: 'detached' });

  setStep('Plan: first time hint, more places');
  await byId(page, 'room-plan').click();
  await byId(page, 'planner-screen').waitFor();
  await byId(page, 'plan-row-Manali').waitFor();
  await byId(page, 'tip-plan').waitFor();
  await byId(page, 'tip-plan-close').click();
  await byId(page, 'tip-plan').waitFor({ state: 'detached' });
  for (const stop of ['Kaza', 'Chandratal']) await plannerAdd(page, stop);
  await plannerMove(page, 'Chandratal', 'up'); // Manali, Chandratal, Kaza
  await page.waitForTimeout(300);
  await page.goto(`${tripUrl}/plan`);
  await byId(page, 'plan-row-Manali').waitFor();
  check((await byId(page, 'tip-plan').count()) === 0, 'the hint does not come back');
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await waitText(page, 'trip-hero-route', (v) => v.includes('Manali → Chandratal → Kaza'));
  check(true, 'the trip shows its places in order');
  check((await page.locator('[data-testid="trip-dashboard"] [data-testid^="task-check-"]').count()) === 0, 'no task lists on the trip itself');

  setStep('Prepare: total, what comes first, every list');
  await byId(page, 'room-prepare').click();
  await byId(page, 'prepare-screen').waitFor();
  for (const kind of ['documents', 'vehicle', 'tasks', 'shopping', 'home']) {
    await byId(page, `section-card-${kind}`).waitFor();
  }
  check((await byId(page, 'section-card-packing').count()) === 0, 'a new trip has no Packing checklist section (packing lives in Packing)');
  await byId(page, 'checklist-packing-row').waitFor();
  check(true, 'five ready-made lists for a car trip, plus Packing');
  const percent0 = await waitText(page, 'completion-percent', (v) => v.length > 0);
  await shot(page, '04b-prepare');

  setStep('section: add, edit details, reorder');
  await byId(page, 'section-card-documents').click();
  await byId(page, 'section-screen-documents').waitFor();
  const packing0 = await text(page, 'section-progress-text');
  await byId(page, 'add-item-priority-essential').click();
  await byId(page, 'add-item-input').fill('Spare bike chain');
  await byId(page, 'add-item-button').click();
  await within(page, 'section-screen-documents', 'Spare bike chain').waitFor();
  const packing1 = await waitText(page, 'section-progress-text', (v) => v !== packing0);
  check(true, `essential task added (${packing0} → ${packing1})`);
  const sectionScreen = byId(page, 'section-screen-documents');
  await sectionScreen.locator('[data-testid^="task-open-"]', { hasText: 'Spare bike chain' }).click();
  await byId(page, 'task-editor').waitFor();
  await byId(page, 'task-description-input').fill('Pre-stretched, 520 pitch');
  await byId(page, 'task-notes-input').fill('Buy in Manali');
  await byId(page, 'priority-optional').click();
  await shot(page, '05-task-editor');
  await byId(page, 'task-save').click();
  await byId(page, 'section-screen-documents').waitFor();
  await within(page, 'section-screen-documents', 'Pre-stretched, 520 pitch').waitFor();
  check(true, 'description shown on the row');
  const firstBefore = await sectionScreen.locator('[data-testid^="task-open-"]').first().innerText();
  await byId(page, 'toggle-reorder').click();
  await sectionScreen.locator('[data-testid^="task-move-"][data-testid$="-down"]').first().click();
  await page.waitForTimeout(500);
  const firstAfter = await sectionScreen.locator('[data-testid^="task-open-"]').first().innerText();
  check(firstAfter !== firstBefore, 'reordering moves a task');
  await byId(page, 'toggle-reorder').click();
  await page.waitForTimeout(600); // let layout animations settle
  await shot(page, '06-section');

  setStep('ticking a task moves the total');
  await sectionScreen.locator('[data-testid^="task-check-"]').nth(1).click();
  await page.waitForTimeout(300);
  const percent1 = await preparedPercent(page, tripUrl);
  check(percent1 !== percent0, `Prepare follows (${percent0} → ${percent1})`);

  setStep('edit trip details');
  const completionBeforeEdit = await preparedPercent(page, tripUrl);
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await openTripActions(page, 'edit');
  await byId(page, 'edit-trip-screen').waitFor();
  check((await byId(page, 'trip-name-input').inputValue()) === 'Spiti Valley Ride', 'edit form is prefilled');
  check(
    (await text(page, 'destinations-planner-link')).includes('Manali → Chandratal → Kaza'),
    'edit form shows the planner’s destinations',
  );
  await byId(page, 'trip-name-input').fill('Spiti & Chandratal');
  await byId(page, 'traveller-remove-2').click(); // remove Ravi
  await shot(page, '07-edit-trip');
  await byId(page, 'edit-trip-save').click();
  await byId(page, 'trip-dashboard').waitFor();
  await within(page, 'trip-dashboard', 'Spiti & Chandratal').waitFor();
  check(/2 people/.test(await text(page, 'trip-hero-dates')), 'traveller removal saved');
  check(
    (await preparedPercent(page, tripUrl)) === completionBeforeEdit,
    'editing details leaves the checklist untouched',
  );

  setStep('create a saved list');
  await page.goto(`${BASE}/inventory`);
  await byId(page, 'open-saved-lists').click();
  await byId(page, 'saved-lists-screen').waitFor();
  await byId(page, 'templates-empty').waitFor();
  await byId(page, 'templates-new').click();
  await byId(page, 'template-name-input').fill('Trek kit');
  await byId(page, 'template-description-input').fill('High-altitude essentials');
  await byId(page, 'template-save').click();
  await byId(page, 'template-editor').waitFor();
  await byId(page, 'add-section-input').fill('Gear');
  await byId(page, 'add-section-button').click();
  await byId(page, 'add-task-Gear-input').waitFor();
  await byId(page, 'add-task-Gear-priority-essential').click();
  await byId(page, 'add-task-Gear-input').fill('Trekking poles');
  await byId(page, 'add-task-Gear-button').click();
  await within(page, 'template-editor', 'Trekking poles').waitFor();
  await shot(page, '08-template-editor');
  const templateUrl = page.url();
  check(true, 'saved list with a section and an essential task');

  setStep('add the saved list to the trip');
  await page.goto(`${tripUrl}/prepare`);
  await byId(page, 'apply-templates').click();
  await byId(page, 'apply-templates-screen').waitFor();
  await page.locator('[data-testid^="template-option-"]').first().click();
  await byId(page, 'apply-templates-confirm').click();
  await byId(page, 'apply-result').waitFor();
  check((await text(page, 'apply-result')).includes('Added 1 task'), 'its tasks are copied into the trip');
  await shot(page, '09-apply-result');

  setStep('change the saved list; the trip is unaffected until it is added again');
  await page.goto(templateUrl);
  await byId(page, 'template-editor').waitFor();
  await byId(page, 'add-task-Gear-input').fill('Microspikes');
  await byId(page, 'add-task-Gear-button').click();
  await within(page, 'template-editor', 'Microspikes').waitFor();
  await page.goto(`${tripUrl}/prepare`);
  await byId(page, 'section-card-gear').click();
  await within(page, 'section-screen-custom', 'Trekking poles').waitFor();
  check(
    !(await within(page, 'section-screen-custom', 'Microspikes').isVisible()),
    'changing the saved list did not change the trip',
  );
  await page.goto(`${tripUrl}/prepare`);
  await byId(page, 'apply-templates').click();
  await page.locator('[data-testid^="template-option-"]').first().click();
  await byId(page, 'apply-templates-confirm').click();
  await byId(page, 'apply-result').waitFor();
  const reapply = await text(page, 'apply-result');
  check(
    reapply.includes('Added 1 task') && reapply.includes('already on this trip'),
    `re-applying adds only the missing task ("${reapply.replace(/\s+/g, ' ')}")`,
  );

  setStep('copy, put away, finish');
  const originalCompletion = await preparedPercent(page, tripUrl);
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await openTripActions(page, 'duplicate');
  await byId(page, 'home-screen').getByTestId('trip-name').filter({ hasText: 'Spiti & Chandratal (copy)' }).waitFor();
  const copyId = await openTripId(page);
  const copyUrl = `${BASE}/trips/${copyId}`;
  check(copyId !== tripId, 'the copy opens on Home');
  check((await preparedPercent(page, copyUrl)) === '0%', 'the copy starts with nothing ticked');
  await page.goto(copyUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await openTripActions(page, 'archive');
  await byId(page, 'next-step-archived').waitFor();
  check(true, 'the copy is put away, and says so');
  check((await preparedPercent(page, tripUrl)) === originalCompletion, 'original lists unchanged by the copy');
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await openTripActions(page, 'complete');
  await byId(page, 'next-step-finished').waitFor();
  check(true, 'original marked as finished');

  setStep('all trips: finished and put away');
  await page.goto(`${BASE}/trips`);
  await byId(page, 'trips-screen').waitFor();
  await byId(page, 'trips-empty-active').waitFor();
  await byId(page, 'segment-completed').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal', { exact: true }).waitFor();
  await byId(page, 'segment-archived').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal (copy)').waitFor();
  await page.waitForTimeout(600); // let layout animations settle
  await shot(page, '10-trips-archived');
  check(true, 'trips grouped as done and put away');
  await byId(page, 'trips-screen').locator('[data-testid^="trip-more-"]').first().click();
  await byId(page, 'sheet-action-restore').click();
  await byId(page, 'trips-empty-archived').waitFor();
  await byId(page, 'segment-active').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal (copy)').waitFor();
  check(true, 'a trip put away can be brought back');

  setStep('switching trips on Home');
  await byId(page, 'trips-screen').locator('[data-testid^="trip-card-"]').first().click();
  await byId(page, 'home-screen').waitFor();
  check((await openTripId(page)) === copyId, 'tapping a trip in the list opens it on Home');
  await page.goto(BASE);
  await byId(page, 'home-screen').waitFor();
  check((await openTripId(page)) === copyId, 'Home chooses the coming trip, not the finished one');
  await byId(page, 'trip-switcher').click();
  await byId(page, 'trip-switcher-sheet').waitFor();
  await page.waitForTimeout(400);
  await shot(page, '10b-switcher');
  check(/Plan a new trip[\s\S]*Join a friend’s trip[\s\S]*All trips \(2\)/.test(await text(page, 'trip-switcher-sheet')), 'the trip name opens: new trip, join, all trips');
  await byId(page, 'sheet-action-all-trips').click();
  await byId(page, 'trips-screen').waitFor();
  check(errors.length === 0, `no uncaught page errors (${errors.join(' | ') || 'none'})`);
  await context.close();

  // ---------------------------------------------- Session 2: full restart
  setStep('after restart');
  ({ context, page, errors, dialogs } = await launch());
  await page.goto(`${BASE}/trips`);
  await byId(page, 'trips-screen').waitFor({ timeout: 60_000 });
  await within(page, 'trips-screen', 'Spiti & Chandratal (copy)').waitFor();
  await byId(page, 'segment-completed').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal', { exact: true }).waitFor();
  check(true, 'trips and lifecycle states persisted');

  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await waitText(page, 'trip-hero-route', (v) => v.includes('Manali → Chandratal → Kaza'));
  check(true, 'route persisted');
  check((await preparedPercent(page, tripUrl)) === originalCompletion, 'ticks persisted');
  await byId(page, 'section-card-documents').click();
  await within(page, 'section-screen-documents', 'Pre-stretched, 520 pitch').waitFor();
  check(true, 'task details persisted');
  await page.goto(templateUrl);
  await byId(page, 'template-editor').waitFor();
  await within(page, 'template-editor', 'Microspikes').waitFor();
  check(true, 'saved list persisted');
  await shot(page, '11-template-after-restart');

  setStep('delete with confirmation');
  await page.goto(copyUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await openTripActions(page, 'delete');
  await byId(page, 'home-screen').waitFor();
  check(
    dialogs.some((d) => d.includes('permanently removes') && d.includes('checklist task')),
    'delete asked for explicit confirmation',
  );
  await page.goto(`${BASE}/trips`);
  await byId(page, 'trips-screen').waitFor();
  check(
    (await byId(page, 'trips-screen').getByText('Spiti & Chandratal (copy)').count()) === 0,
    'deleted trip is gone',
  );

  await page.goto(`${BASE}/profile`);
  await byId(page, 'profile-trip-count').filter({ hasText: '1' }).waitFor();
  await shot(page, '12-profile');
  check(true, 'profile reports 1 stored trip');
  check(errors.length === 0, `no uncaught page errors after restart (${errors.join(' | ') || 'none'})`);

  setStep('how it works');
  await byId(page, 'profile-how-it-works').click();
  await byId(page, 'how-it-works-screen').waitFor();
  check(/Lost\? Open the Trip tab/.test(await text(page, 'how-it-works-screen')) && /Plan[\s\S]*Prepare[\s\S]*Money[\s\S]*Memories/.test(await text(page, 'how-it-works-screen')), 'one page explains every part');
  await page.goBack();
  await byId(page, 'profile-screen').waitFor();

  setStep('privacy information');
  await byId(page, 'profile-privacy').click();
  await byId(page, 'privacy-screen').waitFor();
  check((await text(page, 'privacy-screen')).includes('No adverts, no tracking'), 'privacy screen explains what is stored and sent');
  await shot(page, '13-privacy');
  await page.goBack();

  setStep('an unexpected failure is shown in plain words and kept on the phone');
  await byId(page, 'profile-screen').waitFor();
  await page.evaluate(() => void Promise.reject(new Error('Test failure for asha@example.com')));
  await byId(page, 'problem-banner').waitFor();
  check(!(await text(page, 'problem-banner')).includes('Test failure'), 'the banner has no technical text');
  await expand(page, 'about-problems');
  const noted = await text(page, 'about-problem-item');
  check(noted.includes('Test failure for [email]'), `the note leaves out the address (${noted})`);
  await byId(page, 'about-problems-clear').click();
  await byId(page, 'about-problem-item').waitFor({ state: 'detached' });
  check(true, 'the list can be cleared');
  await context.close();

});
