import { create } from 'zustand';
import type { SubscriptionWithPauses, SubscriptionInput } from '../db/types';
import * as repo from '../db/repository';

interface State {
  items: SubscriptionWithPauses[];
  loaded: boolean;
  loading: boolean;
  load: () => Promise<void>;
  refresh: () => Promise<void>;
  add: (input: SubscriptionInput) => Promise<number>;
  update: (id: number, input: SubscriptionInput) => Promise<void>;
  remove: (id: number) => Promise<void>;
  cancel: (id: number, endDate: string) => Promise<void>;
  reactivate: (id: number) => Promise<void>;
  pause: (id: number, startDate: string) => Promise<void>;
  resume: (id: number, endDate: string) => Promise<void>;
  getById: (id: number) => SubscriptionWithPauses | undefined;
}

export const useSubscriptions = create<State>((set, get) => ({
  items: [],
  loaded: false,
  loading: false,

  async load() {
    if (get().loaded || get().loading) return;
    set({ loading: true });
    const items = await repo.listSubscriptions();
    set({ items, loaded: true, loading: false });
  },

  async refresh() {
    const items = await repo.listSubscriptions();
    set({ items });
  },

  async add(input) {
    const id = await repo.createSubscription(input);
    await get().refresh();
    return id;
  },

  async update(id, input) {
    await repo.updateSubscription(id, input);
    await get().refresh();
  },

  async remove(id) {
    await repo.deleteSubscription(id);
    await get().refresh();
  },

  async cancel(id, endDate) {
    await repo.cancelSubscription(id, endDate);
    await get().refresh();
  },

  async reactivate(id) {
    await repo.reactivateSubscription(id);
    await get().refresh();
  },

  async pause(id, startDate) {
    await repo.pauseSubscription(id, startDate);
    await get().refresh();
  },

  async resume(id, endDate) {
    await repo.resumeSubscription(id, endDate);
    await get().refresh();
  },

  getById(id) {
    return get().items.find((s) => s.id === id);
  },
}));
