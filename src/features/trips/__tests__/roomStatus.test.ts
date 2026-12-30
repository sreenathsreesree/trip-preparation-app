import { countdownTitle, describePayments, memoriesStatus, moneyStatus, planStatus, prepareStatus } from '../roomStatus';

const total = (currency: string, groupMinor: number, personalMinor = 0) => ({ currency, groupMinor, personalMinor, myMinor: 0 });

it('says where the plan stands', () => {
  expect(planStatus({ places: 0, stops: 0, visited: 0 })).toBe('No places yet');
  expect(planStatus({ places: 1, stops: 0, visited: 0 })).toBe('1 place, no route yet');
  expect(planStatus({ places: 3, stops: 2, visited: 0 })).toBe('3 places, route is set');
  expect(planStatus({ places: 3, stops: 3, visited: 1 })).toBe('1 of 3 stops visited');
});

it('says how much is prepared', () => {
  expect(prepareStatus({ done: 0, total: 0, essentialsOpen: 0 })).toBe('Nothing on your lists yet');
  expect(prepareStatus({ done: 14, total: 32, essentialsOpen: 3 })).toBe('14 of 32 done · 3 must-do left');
  expect(prepareStatus({ done: 14, total: 32, essentialsOpen: 0 })).toBe('14 of 32 done');
  expect(prepareStatus({ done: 32, total: 32, essentialsOpen: 0 })).toBe('All 32 done');
});

it('shows spending, else the budget, else what the room is for', () => {
  expect(moneyStatus({ totals: [total('INR', 1_200_000, 40_000)], budget: null })).toBe('₹12,400 spent');
  expect(moneyStatus({ totals: [total('INR', 100_00), total('USD', 20_00)], budget: null })).toMatch(/^₹100 \+ .*20 spent$/);
  expect(moneyStatus({ totals: [], budget: { minor: 2_000_000, currency: 'INR' } })).toBe('Budget ₹20,000');
  expect(moneyStatus({ totals: [], budget: null })).toBe('Costs, and who owes whom');
});

it('counts photos and journal entries', () => {
  expect(memoriesStatus({ photos: 48, entries: 5, phase: 'ended' })).toBe('48 photos and 5 journal entries');
  expect(memoriesStatus({ photos: 1, entries: 0, phase: 'ongoing' })).toBe('1 photo');
  expect(memoriesStatus({ photos: 0, entries: 0, phase: 'upcoming' })).toBe('Add photos during the trip');
  expect(memoriesStatus({ photos: 0, entries: 0, phase: 'ended' })).toBe('No photos yet');
});

it('describes payments from the user’s side, own payments first', () => {
  const names = new Map([['me', 'Asha'], ['r', 'Ravi'], ['m', 'Meera']]);
  const debt = (fromId: string, toId: string, rupees: number) => ({ fromId, toId, amountMinor: rupees * 100, currency: 'INR' });
  expect(describePayments({ meId: 'me', debts: [debt('r', 'm', 50), debt('r', 'me', 1300), debt('me', 'm', 20)] }, names)).toEqual([
    'Ravi pays you ₹1,300',
    'You pay Meera ₹20',
    'Ravi pays Meera ₹50',
  ]);
  expect(describePayments({ meId: null, debts: [debt('x', 'm', 50)] }, names)).toEqual(['Someone pays Meera ₹50']);
});

it('counts down to the trip and through it', () => {
  const at = { phase: 'upcoming' as const, completed: false, daysToGo: 11, dayNumber: 0, days: 5 };
  expect(countdownTitle(at)).toBe('11 days to go');
  expect(countdownTitle({ ...at, daysToGo: 1 })).toBe('Tomorrow');
  expect(countdownTitle({ ...at, phase: 'ongoing', dayNumber: 2 })).toBe('Day 2 of 5');
  expect(countdownTitle({ ...at, phase: 'ended' })).toBe('Trip finished');
  expect(countdownTitle({ ...at, completed: true })).toBe('Trip finished');
});
