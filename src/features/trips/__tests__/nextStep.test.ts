import { nextStep, type NextStepInput, type OpenTask } from '../nextStep';

const task = (title: string, patch: Partial<OpenTask> = {}): OpenTask => ({ id: `t-${title}`, sectionId: 's1', title, sectionTitle: 'Papers', kind: 'documents', mustDo: true, ...patch });

const base: NextStepInput = {
  phase: 'upcoming',
  lifecycle: 'active',
  daysToGo: 20,
  dayNumber: 0,
  places: 2,
  stops: [],
  open: [],
  packing: { packed: 5, total: 5 },
  payments: [],
  memories: 0,
};
const step = (patch: Partial<NextStepInput>) => nextStep({ ...base, ...patch });

describe('before the trip', () => {
  it('starts with a place, whatever else is open', () => {
    const s = step({ places: 0, open: [task('Driving licence')] });
    expect(s.kind).toBe('choose-place');
    expect(s.actions[0]?.target).toBe('add-place');
  });

  it('names the first must-do task and counts the rest', () => {
    const s = step({ open: [task('Snacks', { mustDo: false }), task('Driving licence'), task('Insurance')] });
    expect(s).toMatchObject({ kind: 'essential-task', title: 'Driving licence', detail: 'Papers · 1 more to do now', task: { id: 't-Driving licence', sectionId: 's1' } });
    expect(s.actions.map((a) => a.target)).toEqual(['open-section', 'finish-task']);
    expect(step({ open: [task('Driving licence')] }).detail).toBe('Papers · the last one for now');
  });

  it('keeps leaving-home and vehicle tasks for the last days', () => {
    const lock = task('Lock all doors', { kind: 'home', sectionTitle: 'Before leaving home' });
    const tyres = task('Check tyres', { kind: 'vehicle', sectionTitle: 'Vehicle check' });
    expect(step({ daysToGo: 20, open: [lock, tyres] })).toMatchObject({ kind: 'on-track', detail: '20 days to go. Only 2 last-minute tasks left for the last days.' });
    expect(step({ daysToGo: 7, open: [lock, tyres] })).toMatchObject({ kind: 'essential-task', title: 'Check tyres' });
    expect(step({ daysToGo: 2, open: [lock] }).kind).toBe('on-track');
    expect(step({ daysToGo: 1, open: [lock] })).toMatchObject({ kind: 'essential-task', title: 'Lock all doors' });
  });

  it('asks for a packing list, and for packing only close to departure', () => {
    expect(step({ packing: { packed: 0, total: 0 } }).kind).toBe('start-packing-list');
    expect(step({ daysToGo: 20, packing: { packed: 1, total: 5 } })).toMatchObject({ kind: 'on-track', detail: '20 days to go. Only packing left for the last days.' });
    expect(step({ daysToGo: 3, packing: { packed: 4, total: 5 } })).toMatchObject({ kind: 'pack', detail: '1 thing left to pack. 3 days to go.' });
    expect(step({ daysToGo: 1, packing: { packed: 1, total: 5 } }).detail).toBe('4 things left to pack. You leave tomorrow.');
  });

  it('then the smaller tasks, then says the trip is ready', () => {
    expect(step({ open: [task('Snacks', { mustDo: false })] })).toMatchObject({ kind: 'other-tasks', detail: 'The must-do tasks are done. 1 smaller task left.' });
    expect(step({})).toMatchObject({ kind: 'ready', detail: 'Everything on your lists is done. 20 days to go.' });
  });
});

describe('during the trip', () => {
  const stops = [
    { nodeId: 'n1', name: 'Manali', visited: true },
    { nodeId: 'n2', name: 'Kaza', visited: false },
  ];

  it('points at the next stop that was not visited', () => {
    const s = step({ phase: 'ongoing', dayNumber: 2, stops, open: [task('Driving licence')] });
    expect(s).toMatchObject({ kind: 'go-to-stop', title: 'Go to Kaza', detail: 'Stop 2 of 2 on your route', stopId: 'n2' });
    expect(s.actions.map((a) => a.target)).toEqual(['navigate', 'visited', 'add-expense']);
  });

  it('checks open must-do tasks on the morning of departure', () => {
    const fresh = stops.map((s) => ({ ...s, visited: false }));
    const s = step({ phase: 'ongoing', dayNumber: 1, stops: fresh, open: [task('Lock all doors', { kind: 'home' })] });
    expect(s).toMatchObject({ kind: 'leaving', detail: '1 must-do task still open.' });
    expect(s.actions.map((a) => a.target)).toEqual(['prepare', 'navigate']);
    // Once on the way, the lists no longer get in front of the route.
    expect(step({ phase: 'ongoing', dayNumber: 1, stops, open: [task('Lock all doors')] }).kind).toBe('go-to-stop');
  });

  it('offers expenses and photos when there is no stop left', () => {
    expect(step({ phase: 'ongoing', dayNumber: 3 })).toMatchObject({ kind: 'on-the-road' });
    expect(step({ phase: 'ongoing', dayNumber: 3, stops: [{ nodeId: 'n1', name: 'Manali', visited: true }] }).detail).toBe('You have been to every stop on your route.');
  });
});

describe('after the trip', () => {
  it('settles up first, naming at most two payments', () => {
    const s = step({ phase: 'ended', payments: ['Ravi pays you ₹1,300', 'Meera pays you ₹800', 'You pay Asha ₹50'] });
    expect(s).toMatchObject({ kind: 'settle', detail: 'Ravi pays you ₹1,300 · Meera pays you ₹800 · 1 more' });
  });

  it('then photos, then finishing the trip', () => {
    expect(step({ phase: 'ended' }).kind).toBe('add-photos');
    expect(step({ phase: 'ended', memories: 3 })).toMatchObject({ kind: 'finish-trip' });
  });

  it('a finished trip suggests the next one, an archived trip can come back', () => {
    expect(step({ phase: 'ended', lifecycle: 'completed' }).actions[0]?.target).toBe('new-trip');
    expect(step({ lifecycle: 'archived' }).actions[0]?.target).toBe('restore');
  });
});

it('every step has a title, a detail and one to three buttons', () => {
  const inputs: Partial<NextStepInput>[] = [
    {},
    { places: 0 },
    { open: [task('a')] },
    { packing: { packed: 0, total: 0 } },
    { phase: 'ongoing', dayNumber: 1 },
    { phase: 'ended' },
    { phase: 'ended', lifecycle: 'completed' },
    { lifecycle: 'archived' },
  ];
  for (const input of inputs) {
    const s = step(input);
    expect(s.title).not.toBe('');
    expect(s.detail).not.toBe('');
    expect(s.actions.length).toBeGreaterThanOrEqual(1);
    expect(s.actions.length).toBeLessThanOrEqual(3);
  }
});
