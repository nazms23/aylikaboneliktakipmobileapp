import { create } from 'zustand';
import * as repo from '../db/repository';
import type { SettingsMap } from '../db/types';
import { DEFAULT_SETTINGS } from '../db/types';

interface State {
  settings: SettingsMap;
  loaded: boolean;
  load: () => Promise<void>;
  set: <K extends keyof SettingsMap>(key: K, value: SettingsMap[K]) => Promise<void>;
}

export const useSettings = create<State>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  loaded: false,

  async load() {
    if (get().loaded) return;
    const settings = await repo.getAllSettings();
    set({ settings, loaded: true });
  },

  async set(key, value) {
    await repo.setSetting(key, value);
    set({ settings: { ...get().settings, [key]: value } });
  },
}));
