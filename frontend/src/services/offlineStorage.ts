import { mobileOfflineApi } from '../api/mobileOfflineApi';

export interface OfflineChapterMeta {
  chapterId: string;
  workId: string;
  workTitle: string;
  chapterNumber: number;
  chapterTitle: string;
  pages: string[];
  totalPages: number;
  downloadedAt: string;
  expiresAt: string;
}

export const OFFLINE_CACHE_PREFIX = 'manganetworking-offline-v2:';
export const OFFLINE_META_PREFIX = 'mn:offline:v2:';
const deletedAccounts = new Set<string>();
const pendingDownloads = new Map<string, Set<Promise<OfflineChapterMeta>>>();
const accountKey = (accountId: string) => encodeURIComponent(accountId);
const cacheName = (accountId: string) => OFFLINE_CACHE_PREFIX + accountKey(accountId);
const metaKey = (accountId: string) => OFFLINE_META_PREFIX + accountKey(accountId);
const LAST_ACCOUNT_KEY = 'mn:offline:last-confirmed-account';

function available(accountId?: string | null): accountId is string {
  if (!accountId || accountId === 'guest' || deletedAccounts.has(accountId)) return false;
  try {
    return localStorage.getItem(`mn:deleted-account:${accountKey(accountId)}`) === null;
  } catch { return false; }
}

function pageUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value, window.location.origin);
    return url.origin === window.location.origin
      && /^\/api\/(storage|uploads)\/[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(url.pathname);
  } catch { return false; }
}

function validMeta(value: unknown): value is OfflineChapterMeta {
  if (!value || typeof value !== 'object') return false;
  const item = value as OfflineChapterMeta;
  return typeof item.chapterId === 'string' && typeof item.workId === 'string'
    && typeof item.workTitle === 'string' && typeof item.chapterTitle === 'string'
    && Number.isInteger(item.chapterNumber) && Array.isArray(item.pages)
    && item.pages.length > 0 && item.pages.length <= 300 && item.pages.every(pageUrl)
    && typeof item.expiresAt === 'string' && /(?:Z|[+-]\d{2}:\d{2})$/.test(item.expiresAt)
    && Date.parse(item.expiresAt) > Date.now();
}

function notify() {
  window.dispatchEvent(new CustomEvent('offline-storage-updated'));
}

async function pruneAccountCache(accountId: string, chapters: OfflineChapterMeta[]) {
  if (!('caches' in window) || pendingDownloads.has(accountId)) return;
  const cache = await caches.open(cacheName(accountId));
  const complete: OfflineChapterMeta[] = [];
  for (const chapter of chapters) {
    const pages = await Promise.all(chapter.pages.map(page => cache.match(page)));
    if (pages.every(page => page?.ok)) complete.push(chapter);
  }
  if (!available(accountId) || pendingDownloads.has(accountId)) return;
  const referenced = new Set(complete.filter(validMeta)
    .flatMap(chapter => chapter.pages.map(page => new URL(page, window.location.origin).href)));
  for (const request of await cache.keys()) {
    if (!available(accountId) || pendingDownloads.has(accountId)) return;
    if (!referenced.has(request.url)) await cache.delete(request);
  }
  if (available(accountId) && !pendingDownloads.has(accountId)) {
    localStorage.setItem(metaKey(accountId), JSON.stringify(complete.filter(validMeta)));
    notify();
  }
}

export const offlineStorage = {
  rememberAccount(accountId: string | null) {
    try {
      if (accountId) localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
      else localStorage.removeItem(LAST_ACCOUNT_KEY);
    } catch { /* storage indisponível */ }
  },

  rememberedAccount(): string | null {
    try {
      const accountId = localStorage.getItem(LAST_ACCOUNT_KEY);
      return this.getOfflineChapters(accountId).length ? accountId : null;
    } catch { return null; }
  },

  getOfflineChapters(accountId?: string | null): OfflineChapterMeta[] {
    if (!available(accountId)) return [];
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(metaKey(accountId)) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter(validMeta) : [];
    } catch { return []; }
  },

  isChapterOffline(chapterId: string, accountId?: string | null): boolean {
    return this.getOfflineChapters(accountId).some(c => c.chapterId === chapterId);
  },

  downloadChapterOffline(chapterId: string, workId: string, accountId?: string | null): Promise<OfflineChapterMeta> {
    if (!available(accountId)) return Promise.reject(new Error('Entre na sua conta para baixar capítulos.'));
    const owner = accountId;
    const download = async (): Promise<OfflineChapterMeta> => {
      const manifest = await mobileOfflineApi.getDownloadManifest(chapterId);
      const meta: OfflineChapterMeta = {
        chapterId: manifest.chapterId, workId, workTitle: manifest.workTitle,
        chapterNumber: manifest.chapterNumber, chapterTitle: manifest.chapterTitle,
        pages: manifest.pages, totalPages: manifest.pages.length,
        downloadedAt: new Date().toISOString(), expiresAt: manifest.offlineLicenseExpiresAt,
      };
      if (meta.chapterId !== chapterId || !validMeta(meta)) throw new Error('Manifesto offline inválido ou expirado.');
      if (!('caches' in window)) throw new Error('Navegador não suporta leitura offline.');
      const cache = await caches.open(cacheName(owner));
      for (const url of meta.pages) {
        const response = await fetch(url, { credentials: 'include', cache: 'no-store' });
        if (!response.ok || !response.headers.get('content-type')?.startsWith('image/')) {
          throw new Error('Não foi possível baixar todas as páginas. Tente novamente.');
        }
        if (!available(owner) || Date.parse(meta.expiresAt) <= Date.now()) throw new Error('Download offline cancelado.');
        await cache.put(url, response);
      }
      if (!available(owner)) throw new Error('Download offline cancelado.');
      const existing = this.getOfflineChapters(owner).filter(c => c.chapterId !== chapterId);
      localStorage.setItem(metaKey(owner), JSON.stringify([...existing, meta]));
      notify();
      return meta;
    };
    const promise = download();
    const pending = pendingDownloads.get(owner) ?? new Set<Promise<OfflineChapterMeta>>();
    pending.add(promise);
    pendingDownloads.set(owner, pending);
    const done = () => { pending.delete(promise); if (!pending.size) pendingDownloads.delete(owner); };
    void promise.then(done, () => {
      done();
      void this.prune(owner).catch(() => {});
    });
    return promise;
  },

  async prune(accountId?: string | null): Promise<void> {
    if (!available(accountId)) return;
    await pruneAccountCache(accountId, this.getOfflineChapters(accountId));
  },

  async removeOfflineChapter(chapterId: string, accountId?: string | null): Promise<void> {
    if (!available(accountId)) return;
    const list = this.getOfflineChapters(accountId);
    const target = list.find(c => c.chapterId === chapterId);
    if (target && 'caches' in window) {
      const cache = await caches.open(cacheName(accountId));
      for (const url of target.pages) await cache.delete(url);
    }
    localStorage.setItem(metaKey(accountId), JSON.stringify(list.filter(c => c.chapterId !== chapterId)));
    notify();
  },

  async getOfflinePageBlobUrl(page: string, accountId?: string | null): Promise<string | null> {
    if (!available(accountId) || !pageUrl(page) || !('caches' in window)) return null;
    const license = this.getOfflineChapters(accountId).find(c => c.pages.includes(page));
    if (!license) return null;
    try {
      const cache = await caches.open(cacheName(accountId));
      const response = await cache.match(page);
      if (!response?.ok || !response.headers.get('content-type')?.startsWith('image/')) return null;
      const blob = await response.blob();
      if (!available(accountId) || Date.parse(license.expiresAt) <= Date.now()) return null;
      return URL.createObjectURL(blob);
    } catch { return null; }
  },

  /** Somente após confirmação da exclusão no servidor. */
  async clearAccountData(accountId: string): Promise<boolean> {
    if (!accountId || accountId === 'guest') return false;
    deletedAccounts.add(accountId);
    try {
      if (localStorage.getItem(LAST_ACCOUNT_KEY) === accountId) this.rememberAccount(null);
    } catch { /* o marcador de exclusão também impede o acesso */ }
    let complete = true;
    try { localStorage.setItem(`mn:deleted-account:${accountKey(accountId)}`, '1'); } catch { complete = false; }
    await Promise.allSettled([...(pendingDownloads.get(accountId) ?? [])]);
    const prefixes = [`mn:ln-draft:${accountId}:`, `mn:manga-draft:${accountId}:`,
      `mn:prose-marks-v2:${accountKey(accountId)}:`];
    try {
      const keys = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i));
      for (const key of keys) {
        if (key && (key === metaKey(accountId) || prefixes.some(prefix => key.startsWith(prefix)))) {
          try { localStorage.removeItem(key); } catch { complete = false; }
        }
      }
    } catch { complete = false; }
    try { if ('caches' in window) await caches.delete(cacheName(accountId)); } catch { complete = false; }
    notify();
    return complete;
  },
};
