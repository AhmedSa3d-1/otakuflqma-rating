import type { NormalizedAnimeRecord } from '../types/anime';
import type {
  AppSettings,
  DesignProject,
  ExportRecord,
  UploadedAssetRecord,
} from '../types/studio';

const DB_NAME = 'otakuflqma_studio_db';
const DB_VERSION = 1;

const STORES = {
  animeRecords: 'animeRecords',
  projects: 'projects',
  templates: 'templates',
  assets: 'assets',
  exports: 'exports',
} as const;

const PREF_KEYS = {
  settings: 'otakuflqma_pref_settings_v2',
  searchHistory: 'otakuflqma_pref_search_history_v2',
  favorites: 'otakuflqma_pref_favorites_v2',
  autosaveProjectId: 'otakuflqma_pref_last_project_id_v2',
  autosaveDraft: 'otakuflqma_studio_autosave_v2',
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultProvider: 'anilist',
  defaultAspectRatio: 'portrait_4_5',
  defaultFontFamily: 'Cairo',
  defaultJpgQuality: 95,
  defaultFooterHandle: '@OtakuFlQma',
  defaultFooterEnabled: true,
  enabledProviders: {
    anilist: true,
    tenrai: true,
    imdb: true,
    custom: true,
  },
};

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB غير مدعوم في هذا المتصفح.'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.animeRecords)) {
        db.createObjectStore(STORES.animeRecords, { keyPath: 'internalId' });
      }
      if (!db.objectStoreNames.contains(STORES.projects)) {
        db.createObjectStore(STORES.projects, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.templates)) {
        db.createObjectStore(STORES.templates, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.assets)) {
        db.createObjectStore(STORES.assets, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.exports)) {
        db.createObjectStore(STORES.exports, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('فشل فتح IndexedDB.'));
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openStudioDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result ?? []) as T[]);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('تعذر الحفظ في IndexedDB.'));
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbClear(storeName: string): Promise<void> {
  const db = await openStudioDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Projects
export async function idbLoadProjects(): Promise<DesignProject[]> {
  const list = await idbGetAll<DesignProject>(STORES.projects);
  return list
    .map((p) => {
      const legacy = p.selectedProvider as string;
      const migratedProvider =
        legacy === 'mal'
          ? 'tenrai'
          : legacy === 'tmdb'
          ? 'anilist'
          : p.selectedProvider;
      return migratedProvider === p.selectedProvider
        ? p
        : { ...p, selectedProvider: migratedProvider };
    })
    .sort(
      (a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || '')
    );
}

export async function idbSaveProject(
  project: DesignProject
): Promise<DesignProject[]> {
  const stamped: DesignProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  await idbPut(STORES.projects, stamped);
  try {
    window.localStorage.setItem(PREF_KEYS.autosaveProjectId, stamped.id);
  } catch {
    // ignore preference storage failure
  }
  return idbLoadProjects();
}

export async function idbDeleteProject(
  projectId: string
): Promise<DesignProject[]> {
  await idbDelete(STORES.projects, projectId);
  return idbLoadProjects();
}

// Templates
export async function idbLoadTemplates(): Promise<DesignProject[]> {
  const list = await idbGetAll<DesignProject>(STORES.templates);
  return list.sort(
    (a, b) => Date.parse(b.updatedAt || '') - Date.parse(a.updatedAt || '')
  );
}

export async function idbSaveTemplate(
  project: DesignProject
): Promise<DesignProject[]> {
  const copy: DesignProject = {
    ...project,
    id: `custom-tpl-${Date.now()}`,
    updatedAt: new Date().toISOString(),
  };
  await idbPut(STORES.templates, copy);
  return idbLoadTemplates();
}

export async function idbDeleteTemplate(
  templateId: string
): Promise<DesignProject[]> {
  await idbDelete(STORES.templates, templateId);
  return idbLoadTemplates();
}

// Anime Records Cache & Workspace
export async function idbLoadAnimeRecords(): Promise<NormalizedAnimeRecord[]> {
  const list = await idbGetAll<NormalizedAnimeRecord>(STORES.animeRecords);
  return list
    .map((rec) => {
      const legacyRatings = rec.ratingsByProvider as Record<string, unknown>;
      if (legacyRatings && legacyRatings['mal'] && !rec.ratingsByProvider.tenrai) {
        return {
          ...rec,
          tenraiId: rec.tenraiId ?? rec.malId,
          ratingsByProvider: {
            ...rec.ratingsByProvider,
            tenrai: {
              ...(legacyRatings['mal'] as NonNullable<NormalizedAnimeRecord['ratingsByProvider']['tenrai']>),
              provider: 'tenrai' as const,
            },
          },
        };
      }
      return rec;
    })
    .sort(
      (a, b) => Date.parse(b.lastSyncedAt || '') - Date.parse(a.lastSyncedAt || '')
    );
}

export async function idbSaveAnimeRecord(
  record: NormalizedAnimeRecord
): Promise<NormalizedAnimeRecord[]> {
  await idbPut(STORES.animeRecords, record);
  return idbLoadAnimeRecords();
}

// Uploaded Image Assets (stored in IndexedDB, never localStorage!)
export async function idbLoadAssets(): Promise<UploadedAssetRecord[]> {
  const list = await idbGetAll<UploadedAssetRecord>(STORES.assets);
  return list.sort(
    (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || '')
  );
}

export async function idbSaveAsset(
  asset: UploadedAssetRecord
): Promise<UploadedAssetRecord[]> {
  await idbPut(STORES.assets, asset);
  return idbLoadAssets();
}

export async function idbDeleteAsset(
  id: string
): Promise<UploadedAssetRecord[]> {
  await idbDelete(STORES.assets, id);
  return idbLoadAssets();
}

// Exports History
export async function idbLoadExports(): Promise<ExportRecord[]> {
  const list = await idbGetAll<ExportRecord>(STORES.exports);
  return list
    .sort(
      (a, b) =>
        Date.parse(b.exportedAt || '') - Date.parse(a.exportedAt || '')
    )
    .slice(0, 40);
}

export async function idbAppendExport(
  record: ExportRecord
): Promise<ExportRecord[]> {
  await idbPut(STORES.exports, record);
  return idbLoadExports();
}

// Full Backup & Restore
export interface StudioBackupBundle {
  version: 2;
  exportedAt: string;
  projects: DesignProject[];
  templates: DesignProject[];
  animeRecords: NormalizedAnimeRecord[];
  exports: ExportRecord[];
  settings: AppSettings;
}

export async function createFullBackupBundle(): Promise<StudioBackupBundle> {
  const [projects, templates, animeRecords, exports] = await Promise.all([
    idbLoadProjects(),
    idbLoadTemplates(),
    idbLoadAnimeRecords(),
    idbLoadExports(),
  ]);
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    projects,
    templates,
    animeRecords,
    exports,
    settings: loadAppSettings(),
  };
}

export async function restoreFullBackupBundle(
  raw: unknown
): Promise<{ ok: true; counts: { projects: number; anime: number } } | { ok: false; error: string }> {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'ملف النسخة الاحتياطية غير صالح.' };
  }
  const bundle = raw as Partial<StudioBackupBundle>;
  if (!Array.isArray(bundle.projects)) {
    return { ok: false, error: 'النسخة الاحتياطية تفتقد قائمة المشاريع.' };
  }
  for (const p of bundle.projects) {
    if (p && typeof p.id === 'string') await idbPut(STORES.projects, p);
  }
  if (Array.isArray(bundle.templates)) {
    for (const t of bundle.templates) {
      if (t && typeof t.id === 'string') await idbPut(STORES.templates, t);
    }
  }
  if (Array.isArray(bundle.animeRecords)) {
    for (const a of bundle.animeRecords) {
      if (a && typeof a.internalId === 'string') {
        await idbPut(STORES.animeRecords, a);
      }
    }
  }
  if (bundle.settings) {
    saveAppSettings({ ...DEFAULT_APP_SETTINGS, ...bundle.settings });
  }
  return {
    ok: true,
    counts: {
      projects: bundle.projects.length,
      anime: Array.isArray(bundle.animeRecords) ? bundle.animeRecords.length : 0,
    },
  };
}

export async function clearAllStudioCaches(): Promise<void> {
  await Promise.all([
    idbClear(STORES.animeRecords),
    idbClear(STORES.exports),
  ]);
  try {
    window.localStorage.removeItem(PREF_KEYS.searchHistory);
  } catch {
    // ignore
  }
}

// Small Preferences in LocalStorage
export function loadAppSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(PREF_KEYS.settings);
    if (!raw) return DEFAULT_APP_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const rawProv = parsed.defaultProvider as string | undefined;
    const migratedProvider =
      rawProv === 'mal'
        ? 'tenrai'
        : rawProv === 'tmdb'
        ? 'anilist'
        : rawProv === 'anilist' ||
          rawProv === 'tenrai' ||
          rawProv === 'imdb' ||
          rawProv === 'custom'
        ? rawProv
        : DEFAULT_APP_SETTINGS.defaultProvider;

    return {
      ...DEFAULT_APP_SETTINGS,
      ...parsed,
      defaultProvider: migratedProvider,
      enabledProviders: {
        ...DEFAULT_APP_SETTINGS.enabledProviders,
        ...(parsed.enabledProviders ?? {}),
      },
    };
  } catch {
    return DEFAULT_APP_SETTINGS;
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(PREF_KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSearchHistory(): string[] {
  try {
    const raw = window.localStorage.getItem(PREF_KEYS.searchHistory);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function pushSearchHistory(term: string): string[] {
  const clean = term.trim();
  if (!clean) return loadSearchHistory();
  const next = [
    clean,
    ...loadSearchHistory().filter((t) => t.toLowerCase() !== clean.toLowerCase()),
  ].slice(0, 12);
  try {
    window.localStorage.setItem(PREF_KEYS.searchHistory, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function loadFavoriteAnimeIds(): string[] {
  try {
    const raw = window.localStorage.getItem(PREF_KEYS.favorites);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteAnimeId(internalId: string): string[] {
  const curr = loadFavoriteAnimeIds();
  const next = curr.includes(internalId)
    ? curr.filter((id) => id !== internalId)
    : [internalId, ...curr];
  try {
    window.localStorage.setItem(PREF_KEYS.favorites, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function saveLightAutosaveDraft(project: DesignProject): void {
  // Strip large inline base64 images if approaching quota when writing draft
  try {
    window.localStorage.setItem(PREF_KEYS.autosaveDraft, JSON.stringify(project));
  } catch {
    // Quota fallback: save lightweight structure without data: URLs
    try {
      const stripped: DesignProject = {
        ...project,
        backgroundImage: {
          ...project.backgroundImage,
          url: project.backgroundImage.url.startsWith('data:')
            ? ''
            : project.backgroundImage.url,
        },
        characterImage: {
          ...project.characterImage,
          url: project.characterImage.url.startsWith('data:')
            ? ''
            : project.characterImage.url,
        },
      };
      window.localStorage.setItem(
        PREF_KEYS.autosaveDraft,
        JSON.stringify(stripped)
      );
    } catch {
      // ignore
    }
  }
}

export function loadLightAutosaveDraft(): DesignProject | null {
  try {
    const raw = window.localStorage.getItem(PREF_KEYS.autosaveDraft);
    return raw ? (JSON.parse(raw) as DesignProject) : null;
  } catch {
    return null;
  }
}
