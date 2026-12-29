// End-to-end smoke test against the static web export.
//
//   npx expo export --platform web --output-dir dist
//   npm run e2e:web
//
// Drives the app in a small-phone viewport: create a multi-stop trip, edit it,
// work the checklist (priorities, details, reorder), build a template, apply
// and re-apply it, duplicate/complete/archive/restore trips, then fully restart
// the browser (same profile) to check persistence, and finally delete a trip.
// See harness.mjs for the server, browser and assertion helpers.

import { BASE, byId, check, expand, EXTERNAL_BASE, iso, launch, plannerAdd, plannerMove, run, setStep, shot, text, waitText, within } from './harness.mjs';

const now = new Date();
const start = new Date(now.getFullYear(), now.getMonth() + 1, 5);
const end = new Date(now.getFullYear(), now.getMonth() + 1, 9);

async function openTripActions(page, action) {
  await byId(page, 'trip-actions').click();
  await byId(page, `sheet-action-${action}`).click();
}

await run('Web smoke test', async () => {
  // ---------------------------------------------------------------- Session 1
  let { context, page, errors, dialogs } = await launch();
  setStep('home (empty)');
  await page.goto(BASE);
  await byId(page, 'home-empty').waitFor({ timeout: 60_000 });
  const isolated = await page.evaluate(() => globalThis.crossOriginIsolated);
  if (EXTERNAL_BASE) console.log(`  · cross-origin isolated: ${isolated}`);
  else check(isolated, 'page is cross-origin isolated');

  setStep('create: basics (destinations come later, in the planner)');
  await byId(page, 'home-plan-trip').click();
  await byId(page, 'trip-name-input').waitFor();
  await byId(page, 'wizard-next').click();
  check(await page.getByText('Give your trip a name.').isVisible(), 'validation blocks an empty step');
  await byId(page, 'trip-name-input').fill('Spiti Valley Ride');
  await byId(page, 'destinations-planner-link').waitFor();
  await byId(page, 'category-mountains').click();
  await shot(page, '01-create-basics');
  await byId(page, 'wizard-next').click();

  setStep('create: dates and travellers');
  await byId(page, 'trip-calendar-next-month').click();
  await byId(page, `calendar-day-${iso(start)}`).click();
  await byId(page, `calendar-day-${iso(end)}`).click();
  await byId(page, 'traveller-name-0').fill('Asha');
  await byId(page, 'traveller-add').click();
  await byId(page, 'traveller-name-1').fill('Kabir');
  await byId(page, 'traveller-kind-1').click(); // adult -> child
  await byId(page, 'traveller-add').click();
  await byId(page, 'traveller-name-2').fill('Ravi');
  await shot(page, '02-create-when');
  await byId(page, 'wizard-next').click();

  setStep('create: transport');
  await byId(page, 'transport-car').click();
  await shot(page, '03-create-how');
  await byId(page, 'wizard-create').click();

  setStep('dashboard: start planning three stops');
  await byId(page, 'trip-dashboard').waitFor();
  const tripUrl = page.url().split('?')[0];
  const tripPath = new URL(tripUrl).pathname;
  check(await within(page, 'trip-dashboard', 'No destinations yet').isVisible(), 'a trip can be saved before choosing destinations');
  await byId(page, 'trip-created-start-planning').getByText('Start planning', { exact: true }).click();
  await byId(page, 'planner-empty').waitFor();
  for (const stop of ['Manali', 'Kaza', 'Chandratal']) await plannerAdd(page, stop);
  await plannerMove(page, 'Chandratal', 'up'); // Manali, Chandratal, Kaza
  await page.waitForTimeout(300);
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  check(
    await within(page, 'trip-dashboard', 'Manali → Chandratal → Kaza', { exact: false }).isVisible(),
    'route keeps stop order',
  );
  const tripId = tripPath.split('/').pop();
  const dashboardPercent0 = await waitText(page, 'completion-percent', (v) => v.length > 0);
  for (const kind of ['packing', 'documents', 'vehicle', 'tasks', 'shopping', 'home']) {
    check((await byId(page, `section-card-${kind}`).count()) === 0, `no ${kind} section card on the dashboard`);
  }
  check((await page.locator('[data-testid="trip-dashboard"] [data-testid^="task-check-"]').count()) === 0, 'no checklist tasks on the dashboard');
  await shot(page, '04-dashboard');

  setStep('Open preparation checklist: this trip, expanded, with its sections');
  await byId(page, 'open-checklist').click();
  await byId(page, 'checklists-screen').waitFor();
  await byId(page, `checklist-trip-sections-${tripId}`).waitFor();
  for (const kind of ['documents', 'vehicle', 'tasks', 'shopping', 'home']) {
    await byId(page, `section-card-${kind}`).waitFor();
  }
  check((await byId(page, 'section-card-packing').count()) === 0, 'a new trip has no Packing checklist section (packing lives in Packing)');
  await byId(page, 'checklist-packing-row').waitFor();
  check(true, 'five standard sections for a car trip, plus the Packing list, on the Checklist tab');
  check((await text(page, `checklist-trip-percent-${tripId}`)) === dashboardPercent0, `the Checklist shows the dashboard’s figure (${dashboardPercent0})`);
  await shot(page, '04b-checklist');
  await page.goto(`${BASE}/checklists`);
  await byId(page, `checklist-trip-toggle-${tripId}`).waitFor({ timeout: 60_000 });
  check((await byId(page, `checklist-trip-sections-${tripId}`).count()) === 0, 'a single trip starts compact');
  check(/%/.test(await text(page, `checklist-trip-percent-${tripId}`)) && /done/.test(await text(page, `checklist-trip-count-${tripId}`)), 'its overall progress shows without expanding');
  check(/Show sections/.test(await text(page, `checklist-trip-toggle-${tripId}`)), 'expanding is obvious');
  await byId(page, `checklist-trip-toggle-${tripId}`).click();
  await byId(page, `checklist-trip-sections-${tripId}`).waitFor();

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

  setStep('readiness matches after ticking a task');
  await sectionScreen.locator('[data-testid^="task-check-"]').first().click();
  await page.waitForTimeout(300);
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  const dashboardPercent1 = await waitText(page, 'completion-percent', (v) => v !== dashboardPercent0);
  await byId(page, 'open-checklist').click();
  await waitText(page, `checklist-trip-percent-${tripId}`, (v) => v === dashboardPercent1);
  check(true, `dashboard and Checklist update together (${dashboardPercent0} → ${dashboardPercent1})`);

  setStep('edit trip details');
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  const completionBeforeEdit = await waitText(page, 'completion-percent', (v) => v.length > 0);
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
  check(await within(page, 'trip-dashboard', '1 adult, 1 child').isVisible(), 'traveller removal saved');
  check(
    (await text(page, 'completion-percent')) === completionBeforeEdit,
    'editing details leaves the checklist untouched',
  );

  setStep('create a template');
  await page.goto(`${BASE}/checklists`);
  await byId(page, 'checklists-screen').waitFor();
  await byId(page, 'segment-templates').click();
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
  check(true, 'template with a section and an essential task');

  setStep('apply template to the trip');
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await byId(page, 'open-checklist').click();
  await byId(page, 'apply-templates').click();
  await byId(page, 'apply-templates-screen').waitFor();
  await page.locator('[data-testid^="template-option-"]').first().click();
  await byId(page, 'apply-templates-confirm').click();
  await byId(page, 'apply-result').waitFor();
  check((await text(page, 'apply-result')).includes('Added 1 task'), 'template tasks copied into the trip');
  await shot(page, '09-apply-result');

  setStep('edit template; trip is unaffected until re-applied');
  await page.goto(templateUrl);
  await byId(page, 'template-editor').waitFor();
  await byId(page, 'add-task-Gear-input').fill('Microspikes');
  await byId(page, 'add-task-Gear-button').click();
  await within(page, 'template-editor', 'Microspikes').waitFor();
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await byId(page, 'open-checklist').click();
  await byId(page, 'section-card-gear').click();
  await within(page, 'section-screen-custom', 'Trekking poles').waitFor();
  check(
    !(await within(page, 'section-screen-custom', 'Microspikes').isVisible()),
    'template edit did not change the trip',
  );
  await page.goto(tripUrl);
  await byId(page, 'open-checklist').click();
  await byId(page, 'apply-templates').click();
  await page.locator('[data-testid^="template-option-"]').first().click();
  await byId(page, 'apply-templates-confirm').click();
  await byId(page, 'apply-result').waitFor();
  const reapply = await text(page, 'apply-result');
  check(
    reapply.includes('Added 1 task') && reapply.includes('already on this trip'),
    `re-applying adds only the missing task ("${reapply.replace(/\s+/g, ' ')}")`,
  );

  setStep('duplicate, complete, archive, restore');
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  const originalCompletion = await waitText(page, 'completion-percent', (v) => v.length > 0);
  await openTripActions(page, 'duplicate');
  await page.waitForURL((url) => url.pathname !== tripPath && url.pathname.startsWith('/trips/'));
  await within(page, 'trip-dashboard', 'Spiti & Chandratal (copy)').waitFor();
  const copyUrl = page.url();
  // Reload so only the copy's dashboard is mounted.
  await page.goto(copyUrl);
  await byId(page, 'trip-dashboard').waitFor();
  check(
    (await waitText(page, 'completion-percent', (v) => v.length > 0)) === '0%',
    'duplicate starts with nothing ticked',
  );
  await openTripActions(page, 'archive');
  await byId(page, 'archived-notice').waitFor();
  check(true, 'copy archived');
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  check(
    (await waitText(page, 'completion-percent', (v) => v.length > 0)) === originalCompletion,
    'original checklist unchanged by duplicate',
  );
  await openTripActions(page, 'complete');
  await byId(page, 'completed-notice').waitFor();
  check(true, 'original marked completed');

  await page.goto(`${BASE}/trips`);
  await byId(page, 'trips-screen').waitFor();
  await byId(page, 'trips-empty-active').waitFor();
  await byId(page, 'segment-completed').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal', { exact: true }).waitFor();
  await byId(page, 'segment-archived').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal (copy)').waitFor();
  await page.waitForTimeout(600); // let layout animations settle
  await shot(page, '10-trips-archived');
  check(true, 'trips grouped as completed and archived');
  await byId(page, 'trips-screen').locator('[data-testid^="trip-more-"]').first().click();
  await byId(page, 'sheet-action-restore').click();
  await byId(page, 'trips-empty-archived').waitFor();
  await byId(page, 'segment-active').click();
  await within(page, 'trips-screen', 'Spiti & Chandratal (copy)').waitFor();
  check(true, 'archived trip restored to active');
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
  check(
    await within(page, 'trip-dashboard', 'Manali → Chandratal → Kaza', { exact: false }).isVisible(),
    'route persisted',
  );
  check(
    (await waitText(page, 'completion-percent', (v) => v.length > 0)) === originalCompletion,
    'ticks persisted',
  );
  await byId(page, 'open-checklist').click();
  await byId(page, 'section-card-documents').click();
  await within(page, 'section-screen-documents', 'Pre-stretched, 520 pitch').waitFor();
  check(true, 'task details persisted');
  await page.goto(templateUrl);
  await byId(page, 'template-editor').waitFor();
  await within(page, 'template-editor', 'Microspikes').waitFor();
  check(true, 'template persisted');
  await shot(page, '11-template-after-restart');

  setStep('delete with confirmation');
  await page.goto(copyUrl);
  await byId(page, 'trip-dashboard').waitFor();
  await openTripActions(page, 'delete');
  await byId(page, 'trips-screen').waitFor();
  check(
    dialogs.some((d) => d.includes('permanently removes') && d.includes('checklist task')),
    'delete asked for explicit confirmation',
  );
  check(
    (await byId(page, 'trips-screen').getByText('Spiti & Chandratal (copy)').count()) === 0,
    'deleted trip is gone',
  );

  await page.goto(`${BASE}/profile`);
  await byId(page, 'profile-trip-count').filter({ hasText: '1' }).waitFor();
  await shot(page, '12-profile');
  check(true, 'profile reports 1 stored trip');
  check(errors.length === 0, `no uncaught page errors after restart (${errors.join(' | ') || 'none'})`);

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
