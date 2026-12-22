/**
 * @jest-environment jsdom
 *
 * Two devices with real (fake-indexeddb) storage, syncing through a simulated
 * Firestore collection.
 */

import 'fake-indexeddb/auto';
import type { Meal } from '@/lib/offline-storage';

if (!global.structuredClone) {
  global.structuredClone = (obj: unknown) => JSON.parse(JSON.stringify(obj));
}

type CloudDoc = Record<string, unknown>;
type Change = { type: 'added' | 'modified' | 'removed'; doc: { id: string; data: () => CloudDoc } };

const mockCloud = new Map<string, CloudDoc>();
let mockOnPush: (() => Promise<void>) | null = null;
let mockSetDocError: Error | null = null;

jest.mock('@/lib/firebase', () => ({ auth: {}, db: {}, isFirebaseConfigured: true }));
jest.mock('@/lib/auth', () => ({}));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  Timestamp: jest.requireActual('firebase/firestore').Timestamp,
  serverTimestamp: () => 'server-ts',
  collection: () => ({}),
  doc: (_db: unknown, ...path: string[]) => path[path.length - 1],
  onSnapshot: jest.fn(),
  getDocsFromServer: async () => ({
    docs: Array.from(mockCloud).map(([id, data]) => ({ id, data: () => data }))
  }),
  setDoc: async (id: string, data: CloudDoc) => {
    await mockOnPush?.();
    if (mockSetDocError) throw mockSetDocError;
    mockCloud.set(id, data);
  },
  deleteDoc: async (id: string) => {
    mockCloud.delete(id);
  }
}));

import { Timestamp } from 'firebase/firestore';
import * as storage from '@/lib/offline-storage';
import { __private } from '@/lib/cloud-sync';

const UID = 'uid-1';
const FDBFactory = require('fake-indexeddb/lib/FDBFactory');

const newDevice = (): IDBFactory => new FDBFactory();
const use = (device: IDBFactory) => {
  storage.resetDbPromise();
  global.indexedDB = device;
};
const sync = async (uid = UID) => {
  const result = await __private.runSignedInSync(uid);
  return result.errors;
};
const names = async () => (await storage.getAllMeals()).map(meal => meal.mealName).sort();
const cloudNames = () => Array.from(mockCloud.values()).map(meal => meal.mealName).sort();
const tick = () => new Promise(resolve => setTimeout(resolve, 2));
const meal = (id: string, mealName: string): Meal => ({
  id,
  mealName,
  date: Timestamp.fromDate(new Date('2024-03-15T00:00:00')),
  tags: []
});

describe('sync between two devices', () => {
  let phone: IDBFactory;
  let laptop: IDBFactory;

  // Both devices start with the same two synced dishes.
  beforeEach(async () => {
    jest.spyOn(console, 'log').mockImplementation(() => undefined);
    mockCloud.clear();
    mockOnPush = null;
    mockSetDocError = null;
    phone = newDevice();
    laptop = newDevice();

    use(phone);
    await storage.saveMeal(meal('a', 'Pasta'));
    await storage.saveMeal(meal('b', 'Soup'));
    expect(await sync()).toEqual([]);
    use(laptop);
    expect(await sync()).toEqual([]);
    expect(await names()).toEqual(['Pasta', 'Soup']);
    await tick();
  });

  test('a deleted dish stays deleted on both devices', async () => {
    use(phone);
    await storage.deleteMeal('a');
    await sync();
    expect(await names()).toEqual(['Soup']);
    expect(cloudNames()).toEqual(['Soup']);

    use(laptop);
    await sync();
    expect(await names()).toEqual(['Soup']);
    expect(await storage.getMealCount()).toBe(1);

    use(phone);
    await sync();
    expect(await names()).toEqual(['Soup']);
    expect(cloudNames()).toEqual(['Soup']);
  });

  test('deleting every instance of a dish by name sticks', async () => {
    await storage.deleteMealsByName('Pasta');
    await sync();
    await sync();
    expect(await names()).toEqual(['Soup']);
    expect(cloudNames()).toEqual(['Soup']);
  });

  test('a dish added offline is uploaded, not mistaken for a deleted one', async () => {
    await storage.saveMeal(meal('c', 'Curry'));
    await sync();
    expect(cloudNames()).toEqual(['Curry', 'Pasta', 'Soup']);
    expect(await names()).toEqual(['Curry', 'Pasta', 'Soup']);
  });

  test('a dish uploaded without an account id can still be deleted elsewhere', async () => {
    use(phone);
    await storage.saveMeal(meal('c', 'Curry'));
    await __private.flushSyncQueue(UID);
    mockCloud.delete('c');
    await sync();
    expect(await names()).toEqual(['Pasta', 'Soup']);
  });

  test('an unsent edit outlives a delete on the other device', async () => {
    use(phone);
    await storage.deleteMeal('a');
    await sync();

    use(laptop);
    await storage.updateMeal('a', { mealName: 'Pasta bake' });
    await sync();
    expect(await names()).toEqual(['Pasta bake', 'Soup']);
    expect(cloudNames()).toEqual(['Pasta bake', 'Soup']);
  });

  test('an older unsent edit does not overwrite a newer one', async () => {
    use(phone);
    await storage.updateMeal('a', { mealName: 'Old edit' });
    await tick();

    use(laptop);
    await storage.updateMeal('a', { mealName: 'New edit' });
    await sync();

    use(phone);
    await sync();
    expect(await names()).toEqual(['New edit', 'Soup']);
    expect(cloudNames()).toEqual(['New edit', 'Soup']);
    expect(await storage.getSyncQueueCount()).toBe(0);
  });

  test('an empty cloud is refilled instead of emptying the device', async () => {
    mockCloud.clear();
    await sync();
    expect(await names()).toEqual(['Pasta', 'Soup']);
    expect(cloudNames()).toEqual(['Pasta', 'Soup']);
  });

  test('signing in to another account uploads the dishes there', async () => {
    mockCloud.clear();
    mockCloud.set('z', { mealName: 'Tacos', date: Timestamp.now(), updatedAtMs: 1 });
    await sync('uid-2');
    expect(await names()).toEqual(['Pasta', 'Soup', 'Tacos']);
    expect(cloudNames()).toEqual(['Pasta', 'Soup', 'Tacos']);
  });

  test.each([null, new Error('unavailable')])(
    'a delete made while the dish is uploading is not lost (upload error: %s)',
    async (uploadError) => {
      await storage.updateMeal('a', { mealName: 'Edited' });
      mockSetDocError = uploadError;
      mockOnPush = async () => {
        mockOnPush = null;
        await tick();
        await storage.deleteMeal('a');
      };
      await sync();
      mockSetDocError = null;
      expect(await names()).toEqual(['Soup']);

      await sync();
      expect(await names()).toEqual(['Soup']);
      expect(cloudNames()).toEqual(['Soup']);
    }
  );

  describe('live changes', () => {
    const cloudMeal = (id: string, mealName: string, updatedAtMs: number) =>
      ({ ...meal(id, mealName), updatedAtMs });
    const listen = async (...changes: Change[]) => {
      const { onSnapshot } = jest.requireMock('firebase/firestore');
      onSnapshot.mockReturnValue(() => undefined);
      __private.startRealtimeListener(`listener-${Math.random()}`);
      await onSnapshot.mock.calls.at(-1)[1]({ docChanges: () => changes });
    };
    const change = (type: Change['type'], m: Meal): Change =>
      ({ type, doc: { id: m.id, data: () => ({ ...m }) } });

    test('adds, updates and removes dishes', async () => {
      await listen(
        change('added', cloudMeal('c', 'Curry', 5)),
        change('modified', cloudMeal('a', 'Pasta bake', Date.now() + 1000)),
        change('removed', cloudMeal('b', 'Soup', 5))
      );
      expect(await names()).toEqual(['Curry', 'Pasta bake']);
      expect(await storage.getMealCount()).toBe(2);
    });

    test('does not restore a dish whose delete is waiting to upload', async () => {
      await storage.deleteMeal('a');
      await listen(change('added', cloudMeal('a', 'Pasta', Date.now() + 1000)));
      expect(await names()).toEqual(['Soup']);
    });

    test('does not remove a dish with an edit waiting to upload', async () => {
      await storage.updateMeal('a', { mealName: 'Edited' });
      await listen(change('removed', cloudMeal('a', 'Pasta', 5)));
      expect(await names()).toEqual(['Edited', 'Soup']);
    });
  });
});
