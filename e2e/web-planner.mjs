// End-to-end test of the destination planner against the web export.
//
//   npx expo export --platform web --output-dir dist
//   npm run e2e:planner
//
// In a small-phone viewport: create a trip without destinations, start
// planning from the dashboard, build a nested plan, check that only main
// destinations become the trip's destinations, promote / move / reorder
// without touching the route, manage the route separately, remove with an
// explained route impact, rename from the place screen, use the Home and
// trip-menu entry points, then restart the browser to check persistence.

import { BASE, byId, check, createTrip, dragRouteStop, expand, launch, plannerAdd, plannerMove, run, setStep, shot, text, waitText, within } from './harness.mjs';

const now = new Date();
const day = (d) => new Date(now.getFullYear(), now.getMonth() + 1, d);

async function destinationsOnDashboard(page, tripUrl) {
  await page.goto(tripUrl);
  await byId(page, 'trip-dashboard').waitFor();
  // The trip header shows the trip's destinations in order.
  return (await text(page, 'trip-hero')).split('\n').map((l) => l.trim());
}

async function routeStops(page, tripUrl) {
  await page.goto(`${tripUrl}/plan/route`);
  await byId(page, 'plan-route').waitFor();
  await page.waitForTimeout(200);
  const ids = await page.locator('[data-testid^="route-stop-"]').evaluateAll((els) => els.map((e) => e.dataset.testid));
  return ids.map((id) => id.replace('route-stop-', ''));
}

async function openPlanner(page, tripUrl) {
  await page.goto(`${tripUrl}/plan`);
  await byId(page, 'planner-screen').waitFor();
}

await run('Planner test', async () => {
  let { context, page, errors, dialogs } = await launch();

  setStep('create a trip without destinations');
  const { url: tripUrl } = await createTrip(page, { name: 'Kerala Road Trip', start: day(10), end: day(15) });
  check((await byId(page, 'next-step-choose-place').count()) === 1 && (await text(page, 'room-plan-status')).length > 0, 'without a place, the green card asks for one first');
  await shot(page, 'm5-02-home-created');
  await byId(page, 'next-step-add-place').click();
  await byId(page, 'plan-add').waitFor();
  check(page.url().includes('/plan/add'), 'and its button opens Add a place');
  await page.goto(`${tripUrl}/plan`);
  await byId(page, 'planner-empty').waitFor();
  await shot(page, 'm5-03-planner-empty');
  check(true, 'empty planner explains what to do');

  setStep('build a nested plan');
  await plannerAdd(page, 'Munnar');
  await plannerAdd(page, 'Athirappilly');
  for (const place of ['Chokramudi Point', 'Echo Point', 'Mattupetty Dam']) await plannerAdd(page, place, { parent: 'Munnar' });
  await plannerAdd(page, 'Nearby Attraction A', { parent: 'Mattupetty Dam' });
  await plannerAdd(page, 'Athirappilly Waterfalls', { parent: 'Athirappilly', toggleRoute: true });
  await plannerAdd(page, 'Vazhachal Waterfalls', { parent: 'Athirappilly' });
  await waitText(page, 'planner-screen', (v) => v.includes('2 main places, 6 inside · 3 stops on the route'));
  check(true, 'counts main places, places inside them and stops on the route');
  await page.waitForTimeout(300);
  await shot(page, 'm5-04-planner-tree');
  check(
    (await destinationsOnDashboard(page, tripUrl)).includes('Munnar → Athirappilly'),
    'only main destinations become the trip’s destinations',
  );
  check(
    JSON.stringify(await routeStops(page, tripUrl)) === JSON.stringify(['Munnar', 'Athirappilly']) &&
      (await text(page, 'route-stop-Athirappilly')).includes('Also visiting: Athirappilly Waterfalls'),
    'route lists the chosen main destinations; a chosen place inside one travels on its card',
  );

  setStep('same-name warning and collapse');
  await openPlanner(page, tripUrl);
  await byId(page, 'planner-add').click();
  await byId(page, 'rec-no-location').waitFor();
  check((await page.locator('[data-testid^="rec-add-"]').count()) === 0, 'no recommendations without a location; no sample places');
  await byId(page, 'plan-add-name').fill('echo point');
  await byId(page, 'plan-add-save').click();
  await byId(page, 'plan-add-same-name').waitFor();
  check(true, 'adding a same-named place asks first');
  await byId(page, 'plan-add').getByText('Cancel', { exact: true }).click();
  await byId(page, 'planner-screen').waitFor();
  await byId(page, 'plan-toggle-Munnar').click();
  await page.waitForTimeout(200);
  check((await byId(page, 'planner-screen').getByText('Chokramudi Point').count()) === 0, 'collapsing hides nested places');
  await byId(page, 'plan-toggle-Munnar').click();
  await byId(page, 'plan-row-Chokramudi Point').waitFor();

  setStep('promote a nested place');
  await byId(page, 'plan-more-Echo Point').click();
  await byId(page, 'sheet-action-promote').waitFor();
  await page.waitForTimeout(400);
  await shot(page, 'm5-05-node-actions');
  await byId(page, 'sheet-action-promote').click();
  await waitText(page, 'planner-screen', (v) => v.includes('3 main places'));
  check(
    (await destinationsOnDashboard(page, tripUrl)).includes('Munnar → Echo Point → Athirappilly'),
    'promoting adds a trip destination right after its old main destination',
  );
  check(
    JSON.stringify(await routeStops(page, tripUrl)) === JSON.stringify(['Munnar', 'Athirappilly']) &&
      (await text(page, 'route-stop-Athirappilly')).includes('Also visiting: Athirappilly Waterfalls'),
    'promoting does not change the route',
  );

  setStep('move into another place');
  await openPlanner(page, tripUrl);
  await byId(page, 'plan-more-Munnar').click();
  await byId(page, 'sheet-action-move').click();
  await byId(page, 'plan-move').waitFor();
  check(await byId(page, 'plan-move-into-Nearby Attraction A').isDisabled(), 'cannot move a place inside its own places');
  await shot(page, 'm5-06-move');
  await openPlanner(page, tripUrl);
  await byId(page, 'plan-more-Echo Point').click();
  await byId(page, 'sheet-action-move').click();
  await byId(page, 'plan-move-into-Athirappilly').click();
  await byId(page, 'planner-screen').waitFor();
  check(
    (await destinationsOnDashboard(page, tripUrl)).includes('Munnar → Athirappilly'),
    'nesting a main destination removes it from the trip’s destinations',
  );

  setStep('reorder main destinations');
  await openPlanner(page, tripUrl);
  await plannerMove(page, 'Athirappilly', 'up');
  await page.waitForTimeout(300);
  check((await destinationsOnDashboard(page, tripUrl)).includes('Athirappilly → Munnar'), 'reordering updates the trip everywhere');
  check(
    JSON.stringify(await routeStops(page, tripUrl)) === JSON.stringify(['Munnar', 'Athirappilly']) &&
      (await text(page, 'route-stop-Athirappilly')).includes('Also visiting: Athirappilly Waterfalls'),
    'reordering destinations does not reorder the route',
  );

  setStep('manage the route separately');
  await dragRouteStop(page, 'Athirappilly', 'Munnar', 'before');
  await page.waitForTimeout(300);
  check(JSON.stringify(await routeStops(page, tripUrl)) === JSON.stringify(['Athirappilly', 'Munnar']), 'route stops can be reordered by dragging');
  check((await page.locator('[data-testid="route-add-Echo Point"]').count()) === 0, 'places inside a destination are not offered as separate route stops');
  await byId(page, 'route-remove-Munnar').click();
  await page.waitForTimeout(300);
  await shot(page, 'm5-07-route');
  check(JSON.stringify(await routeStops(page, tripUrl)) === JSON.stringify(['Athirappilly']), 'route stops can be removed');
  await byId(page, 'route-add-Munnar').click();
  await page.waitForTimeout(300);
  check(JSON.stringify(await routeStops(page, tripUrl)) === JSON.stringify(['Athirappilly', 'Munnar']), 'main destinations can be added back');
  await byId(page, 'route-remove-Munnar').click();
  await page.waitForTimeout(300);
  await openPlanner(page, tripUrl);
  await byId(page, 'plan-row-Munnar').waitFor();
  check(true, 'removing a route stop keeps the place in the plan');

  setStep('remove with an explained route impact');
  await byId(page, 'plan-more-Athirappilly').click();
  await byId(page, 'sheet-action-remove').click();
  await byId(page, 'plan-remove-options').waitFor();
  await shot(page, 'm5-08-remove-options');
  await byId(page, 'sheet-action-with-children').click();
  await waitText(page, 'planner-screen', (v) => v.includes('1 main place,'));
  const removal = dialogs.at(-1) ?? '';
  check(
    removal.includes('Your route loses 2 stops') && removal.includes('Athirappilly Waterfalls') && removal.includes('no longer be one of this trip'),
    'removal explained its effect on the route and destinations first',
  );
  check((await routeStops(page, tripUrl)).length === 0, 'removed places left the route');

  setStep('rename from the place screen');
  await openPlanner(page, tripUrl);
  await byId(page, 'plan-open-Munnar').click();
  await byId(page, 'plan-place').waitFor();
  await byId(page, 'plan-place-maps').waitFor();
  await expand(page, 'detail-section-notes');
  await byId(page, 'plan-place-name').fill('Munnar Hills');
  await byId(page, 'plan-place-notes').fill('Two nights, tea estates');
  await byId(page, 'plan-place-save').click();
  await within(page, 'plan-place', 'Munnar Hills').waitFor();
  await page.waitForTimeout(200);
  await shot(page, 'm5-09-place');
  check((await destinationsOnDashboard(page, tripUrl)).includes('Munnar Hills'), 'renaming a main destination renames it everywhere');

  setStep('entry points: edit form and Home');
  await byId(page, 'trip-actions').click();
  await byId(page, 'sheet-action-edit').click();
  await byId(page, 'destinations-planner-link').waitFor();
  check((await text(page, 'destinations-planner-link')).includes('Munnar Hills'), 'edit form shows planner destinations');
  await byId(page, 'edit-destinations-in-planner').click();
  await byId(page, 'planner-screen').waitFor();
  check(true, 'edit form opens the planner');
  await page.goto(BASE);
  await byId(page, 'home-screen').waitFor();
  check((await text(page, 'trip-name')) === 'Kerala Road Trip' && /place/.test(await text(page, 'room-plan-status')), 'Home opens on the trip and says how many places the plan has');
  await shot(page, 'm5-10-home');
  await byId(page, 'room-plan').click();
  await byId(page, 'planner-screen').waitFor();
  check(errors.length === 0, `no uncaught page errors (${errors.join(' | ') || 'none'})`);
  await context.close();

  setStep('after restart');
  ({ context, page, errors, dialogs } = await launch());
  await openPlanner(page, tripUrl);
  for (const name of ['Munnar Hills', 'Chokramudi Point', 'Mattupetty Dam', 'Nearby Attraction A']) {
    await byId(page, `plan-row-${name}`).waitFor({ timeout: 60_000 });
  }
  check(true, 'nested plan persisted');
  await page.goto(`${BASE}/trips`);
  await byId(page, 'trips-screen').waitFor();
  await within(page, 'trips-screen', 'Munnar Hills').waitFor();
  check(true, 'trip card route uses the planner’s destinations');
  check(errors.length === 0, `no uncaught page errors after restart (${errors.join(' | ') || 'none'})`);
  await context.close();
});
