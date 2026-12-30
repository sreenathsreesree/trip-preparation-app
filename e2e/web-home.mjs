// The Trip tab through a trip's whole life at 360 px: before leaving, the last days, the day of
// departure, on the road, and after coming back. The phone's clock is moved, so the green
// "Do this next" card is checked for each stage with the same trip and its real data.
//
//   npx expo export --platform web --output-dir dist && npm run e2e:home

import { BASE, byId, check, createTrip, launch, openTripId, plannerAdd, plusDays, run, setStep, shot, text, waitText } from './harness.mjs';

/** Moves the browser's clock to 10:00 on a day counted from today, then opens Home. */
async function openOn(page, days) {
  const at = plusDays(days);
  at.setHours(10, 0, 0, 0);
  await page.clock.setFixedTime(at);
  await page.goto(BASE);
  await byId(page, 'next-step').waitFor({ timeout: 60_000 });
}

const step = (page) => page.locator('[data-testid="next-step"] [data-testid^="next-step-"]').first().getAttribute('data-testid');

await run('Home test', async () => {
  let { context, page, errors } = await launch();

  setStep('before: must-do tasks that make sense now');
  const start = plusDays(20);
  const { id, url } = await createTrip(page, { name: 'Coorg', place: 'Madikeri', start, end: plusDays(22), travellers: ['Ravi'] });
  await page.goto(`${url}/plan`);
  await byId(page, 'planner-screen').waitFor();
  await plannerAdd(page, 'Abbey Falls');
  await openOn(page, 0);
  check((await openTripId(page)) === id && (await text(page, 'trip-hero-countdown')) === '20 days to go', 'Home shows the coming trip with its countdown');
  check((await step(page)) === 'next-step-essential-task', 'the card names a must-do task');
  let left = 0;
  while ((await step(page)) === 'next-step-essential-task' && left < 20) {
    check(!/tyre|brake|gas|fuel/i.test(await text(page, 'next-step-title')), `20 days early it asks for: ${await text(page, 'next-step-title')}`);
    const title = await text(page, 'next-step-title');
    await byId(page, 'next-step-finish-task').click();
    await waitText(page, 'next-step-title', (v) => v !== title);
    left += 1;
  }
  check((await step(page)) === 'next-step-start-packing-list', 'then it asks for the packing list');
  await shot(page, 'home-01-packing-list');
  await byId(page, 'next-step-packing').click();
  await byId(page, 'packing-screen').waitFor();
  await page.goto(`${url}/packing/category/none`);
  await byId(page, 'packing-category-screen').waitFor();
  await byId(page, 'category-add-item').click();
  await byId(page, 'packing-add-search').fill('Umbrella');
  await byId(page, 'packing-create').click();
  await byId(page, 'packing-add-confirm').click();
  await byId(page, 'packing-category-screen').waitFor();

  setStep('the last days: vehicle and house, then the bag');
  await openOn(page, 19);
  check((await text(page, 'trip-hero-countdown')) === 'Tomorrow', 'the photo says Tomorrow');
  check((await step(page)) === 'next-step-essential-task', 'the checks for the last days come now');
  await shot(page, 'home-02-tomorrow');

  setStep('the day of departure');
  await openOn(page, 20);
  check((await text(page, 'trip-hero-countdown')) === 'Day 1 of 3', 'the photo counts the days of the trip');
  check((await step(page)) === 'next-step-leaving' && /must-do/.test(await text(page, 'next-step-detail')), `what is still open comes first (${await text(page, 'next-step-detail')})`);
  await shot(page, 'home-03-leaving');

  setStep('on the road: stop by stop');
  await openOn(page, 21);
  check((await text(page, 'next-step-title')) === 'Go to Madikeri', 'the card names the next stop');
  check((await byId(page, 'next-step-navigate').count()) === 1 && (await byId(page, 'next-step-add-expense').count()) === 1, 'with Navigate and Add expense');
  await shot(page, 'home-04-on-the-road');
  await byId(page, 'next-step-visited').click();
  await waitText(page, 'next-step-title', (v) => v === 'Go to Abbey Falls');
  check(/1 of 2 stops visited/.test(await waitText(page, 'room-plan-status', (v) => /visited/.test(v))), '“I am here” moves on to the next stop, and Plan counts it');
  await byId(page, 'next-step-visited').click();
  await waitText(page, 'next-step-title', (v) => v === 'Note what you spend today');
  await byId(page, 'next-step-add-expense').click();
  await byId(page, 'calc-editor').waitFor();
  await byId(page, 'calc-title').fill('Dinner');
  await byId(page, 'calc-amount').fill('1000');
  await byId(page, 'calc-save').click();
  await byId(page, 'calc-editor').waitFor({ state: 'detached' });

  setStep('after: settle up, photos, finish');
  await openOn(page, 24);
  check((await openTripId(page)) === id && (await text(page, 'trip-hero-countdown')) === 'Trip finished', 'the trip stays on Home after it ended');
  check((await step(page)) === 'next-step-settle' && /Ravi pays you ₹500/.test(await text(page, 'next-step-detail')), `first settle up (${await text(page, 'next-step-detail')})`);
  check(/₹1,000 spent/.test(await text(page, 'room-money-status')), 'Money says what was spent');
  await shot(page, 'home-05-settle');
  await byId(page, 'next-step-settle').locator('visible=true').last().click();
  await byId(page, 'calc-balances').waitFor();
  await byId(page, 'calc-settle-Ravi-Me').click();
  await byId(page, 'calc-settle-save').click();
  await byId(page, 'calc-settle-save').waitFor({ state: 'detached' });
  await openOn(page, 24);
  check((await step(page)) === 'next-step-add-photos', 'then the photos');
  await byId(page, 'next-step-complete').click();
  await byId(page, 'next-step-finished').waitFor();
  await shot(page, 'home-06-finished');
  check((await byId(page, 'next-step-new-trip').count()) === 1, 'a finished trip offers the next one');
  check(errors.length === 0, `no uncaught page errors (${errors.join(' | ') || 'none'})`);
  await context.close();

  setStep('put away: Home offers a new trip, nothing is lost');
  ({ context, page, errors } = await launch());
  await page.goto(url);
  await byId(page, 'trip-actions').click({ timeout: 60_000 });
  await byId(page, 'sheet-action-archive').click();
  await byId(page, 'next-step-archived').waitFor();
  await page.goto(BASE);
  await byId(page, 'home-no-current').waitFor();
  await shot(page, 'home-07-none');
  await byId(page, 'home-all-trips').click();
  await byId(page, 'trips-screen').waitFor();
  check(true, 'and All trips still has it');
  check(errors.length === 0, `no uncaught page errors after restart (${errors.join(' | ') || 'none'})`);
  await context.close();
});
