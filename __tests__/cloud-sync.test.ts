const mockSignInEmail = jest.fn();
const mockSignOutUser = jest.fn();
const mockGetSyncQueue = jest.fn();
const mockCompleteSyncItem = jest.fn();
const mockUpdateSyncItem = jest.fn();
const mockMarkMealSyncState = jest.fn();
const mockAssignSyncQueueTargetUid = jest.fn();
const mockMergeCloudMeals = jest.fn();
const mockApplyCloudChanges = jest.fn();

jest.mock('@/lib/auth', () => ({
  signInEmail: mockSignInEmail,
  signOutUser: mockSignOutUser
}));

jest.mock('firebase/auth', () => ({
  onAuthStateChanged: jest.fn(() => () => undefined)
}));

jest.mock('@/lib/firebase', () => ({
  auth: {},
  db: {},
  isFirebaseConfigured: true
}));

jest.mock('@/lib/offline-storage', () => ({
  addToSyncQueue: jest.fn(),
  assignSyncQueueTargetUid: mockAssignSyncQueueTargetUid,
  getSyncQueue: mockGetSyncQueue,
  markMealSyncState: mockMarkMealSyncState,
  completeSyncItem: mockCompleteSyncItem,
  getSyncQueueCount: jest.fn().mockResolvedValue(0),
  mealFreshness: (meal: { updatedAtMs: number }) => meal.updatedAtMs,
  mergeCloudMeals: mockMergeCloudMeals,
  applyCloudChanges: mockApplyCloudChanges,
  updateSyncItem: mockUpdateSyncItem
}));

const mockSetDoc = jest.fn();
const mockDeleteDoc = jest.fn();
const mockGetDocsFromServer = jest.fn();
const mockOnSnapshot = jest.fn();
const mockDoc = jest.fn(() => ({ path: 'x' }));
const mockCollection = jest.fn(() => ({ path: 'c' }));

class MockTimestamp {
  private millis: number;

  constructor(secondsOrMillis: number, nanoseconds?: number) {
    // Mirror Firestore's (seconds, nanoseconds) constructor when two args are given.
    this.millis = nanoseconds === undefined ? secondsOrMillis : secondsOrMillis * 1000 + nanoseconds / 1e6;
  }

  static fromDate(date: Date) {
    return new MockTimestamp(date.getTime());
  }

  toMillis() {
    return this.millis;
  }

  toDate() {
    return new Date(this.millis);
  }
}

jest.mock('firebase/firestore', () => ({
  collection: mockCollection,
  deleteDoc: mockDeleteDoc,
  doc: mockDoc,
  getDocsFromServer: mockGetDocsFromServer,
  onSnapshot: mockOnSnapshot,
  serverTimestamp: jest.fn(() => 'server-ts'),
  setDoc: mockSetDoc,
  Timestamp: MockTimestamp
}));

const { __private, syncNow, signInWithEmailPassword } = require('@/lib/cloud-sync');

describe('cloud-sync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetSyncQueue.mockResolvedValue([]);
    mockMergeCloudMeals.mockResolvedValue(0);
    mockApplyCloudChanges.mockResolvedValue(0);
    mockSetDoc.mockResolvedValue(undefined);
    mockDeleteDoc.mockResolvedValue(undefined);
    mockGetDocsFromServer.mockResolvedValue({ docs: [] });
    mockOnSnapshot.mockReturnValue(() => undefined);
  });

  test('syncNow returns guidance when user is not signed in', async () => {
    const result = await syncNow();

    expect(result.errors[0]).toContain('Sign in with email/password');
    expect(result.pushed).toBe(0);
    expect(result.pulled).toBe(0);
  });

  test('signInWithEmailPassword uses auth helper', async () => {
    mockSignInEmail.mockResolvedValue({
      user: { uid: 'u1', isAnonymous: false }
    });

    await signInWithEmailPassword('user@example.com', 'pw');

    expect(mockSignInEmail).toHaveBeenCalledWith('user@example.com', 'pw');
  });

  test('flushSyncQueue uploads create/update and deletes', async () => {
    mockGetSyncQueue.mockResolvedValue([
      {
        id: 'a',
        entityType: 'meal',
        entityId: 'm1',
        operation: 'create',
        payload: {
          mealName: 'Pasta',
          date: new MockTimestamp(1000),
          tags: ['t1'],
          updatedAtMs: 1000
        },
        timestamp: 1
      },
      {
        id: 'b',
        entityType: 'meal',
        entityId: 'm2',
        operation: 'delete',
        timestamp: 2
      }
    ]);

    const result = await __private.flushSyncQueue('uid-1');

    expect(result.errors).toHaveLength(0);
    expect(result.pushed).toBe(2);
    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    expect(mockDeleteDoc).toHaveBeenCalledTimes(1);
    expect(mockCompleteSyncItem).toHaveBeenCalledTimes(2);
    expect(mockCompleteSyncItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }));
    expect(mockMarkMealSyncState).not.toHaveBeenCalled();
  });

  test('flushSyncQueue uploads IndexedDB-cloned dates as real Timestamps', async () => {
    mockGetSyncQueue.mockResolvedValue([
      {
        id: 'a',
        entityType: 'meal',
        entityId: 'm1',
        operation: 'update',
        // Structured clone strips the Timestamp prototype
        payload: { mealName: 'Pasta', date: { seconds: 5, nanoseconds: 0 }, updatedAtMs: 1 },
        timestamp: 1
      }
    ]);

    const result = await __private.flushSyncQueue('uid-1');

    expect(result.errors).toHaveLength(0);
    const uploaded = mockSetDoc.mock.calls[0][1];
    expect(uploaded.date).toBeInstanceOf(MockTimestamp);
    expect(uploaded.date.toMillis()).toBe(5000);
  });

  test('flushSyncQueue records failures without blocking other items', async () => {
    mockSetDoc.mockRejectedValueOnce(new Error('denied'));
    mockGetSyncQueue.mockResolvedValue([
      { id: 'a', entityType: 'meal', entityId: 'm1', operation: 'update', payload: { mealName: 'A', date: new MockTimestamp(1), updatedAtMs: 1 }, timestamp: 1 },
      { id: 'b', entityType: 'meal', entityId: 'm2', operation: 'update', payload: { mealName: 'B', date: new MockTimestamp(1), updatedAtMs: 1 }, timestamp: 2 }
    ]);

    const result = await __private.flushSyncQueue('uid-1');

    expect(result.pushed).toBe(1);
    expect(result.errors).toEqual(['Meal m1: denied']);
    expect(mockUpdateSyncItem).toHaveBeenCalledWith('a', expect.objectContaining({ retryCount: 1, lastError: 'denied' }));
    expect(mockMarkMealSyncState).toHaveBeenCalledWith('m1', 'error', true);
    expect(mockCompleteSyncItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'b' }));
  });

  test('planPushRounds keeps items for the same meal in separate rounds', () => {
    const item = (id: string, entityId: string) => ({ id, entityId, entityType: 'meal', operation: 'update', timestamp: 0 });
    const rounds = __private.planPushRounds([item('1', 'm1'), item('2', 'm2'), item('3', 'm1')]);

    expect(rounds.map((round: Array<{ id: string }>) => round.map(i => i.id))).toEqual([['1', '2'], ['3']]);
  });

  test('initialPullAndMerge merges what the server returns', async () => {
    mockGetDocsFromServer.mockResolvedValue({
      docs: [{ id: 'm1', data: () => ({ mealName: 'Pasta', date: new MockTimestamp(2000), updatedAtMs: 2000 }) }]
    });
    mockMergeCloudMeals.mockResolvedValue(1);

    expect(await __private.initialPullAndMerge('uid-1')).toBe(1);
    expect(mockMergeCloudMeals).toHaveBeenCalledWith('uid-1', [
      expect.objectContaining({ id: 'm1', mealName: 'Pasta', updatedAtMs: 2000 })
    ]);
  });

  test('nothing is merged when the server cannot be read', async () => {
    mockGetDocsFromServer.mockRejectedValue(new Error('unavailable'));

    const result = await __private.runSignedInSync('uid-1');

    expect(result.errors).toEqual(['unavailable']);
    expect(mockMergeCloudMeals).not.toHaveBeenCalled();
  });
});
