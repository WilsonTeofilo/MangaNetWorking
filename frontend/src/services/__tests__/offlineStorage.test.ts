import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { offlineStorage, OFFLINE_CACHE_PREFIX, OFFLINE_META_PREFIX } from '../offlineStorage';
import { mobileOfflineApi } from '../../api/mobileOfflineApi';

vi.mock('../../api/mobileOfflineApi', () => ({ mobileOfflineApi: { getDownloadManifest: vi.fn() } }));
const page = '/api/storage/page-1.jpg';
let stores: Map<string, Map<string, Response>>;
const image = () => new Response('real-image-fixture', { headers: { 'Content-Type': 'image/jpeg' } });

beforeEach(() => {
  localStorage.clear();
  stores = new Map();
  vi.stubGlobal('caches', {
    open: vi.fn(async (name: string) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name)!;
      return {
        put: vi.fn(async (key: string, response: Response) => { store.set(key, response.clone()); }),
        match: vi.fn(async (key: string) => store.get(key)?.clone()),
        delete: vi.fn(async (key: string | Request) => store.delete(typeof key === 'string'
          ? key : [...store.keys()].find(url => new URL(url, window.location.origin).href === key.url) ?? '')),
        keys: vi.fn(async () => [...store.keys()].map(key => ({ url: new URL(key, window.location.origin).href }))),
      };
    }),
    delete: vi.fn(async (name: string) => stores.delete(name)),
  });
  vi.stubGlobal('fetch', vi.fn(async () => image()));
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn(() => 'blob:private') });
  vi.mocked(mobileOfflineApi.getDownloadManifest).mockResolvedValue({
    chapterId: 'chapter', workTitle: 'Work', chapterNumber: 1, chapterTitle: 'Chapter',
    pages: [page], clientEncryptionKeyId: 'key', requiresSecureWindow: true,
    offlineLicenseExpiresAt: new Date(Date.now() + 60_000).toISOString(), notice: '',
  });
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('SEC-06 — cópias offline e exclusão por conta', () => {
  it('A→B→visitante→A não mistura metadados nem bytes', async () => {
    await offlineStorage.downloadChapterOffline('chapter', 'work', 'A');
    expect(offlineStorage.getOfflineChapters('A')).toHaveLength(1);
    expect(offlineStorage.getOfflineChapters('B')).toEqual([]);
    expect(await offlineStorage.getOfflinePageBlobUrl(page, 'B')).toBeNull();
    expect(await offlineStorage.getOfflinePageBlobUrl(page, null)).toBeNull();
    expect(await offlineStorage.getOfflinePageBlobUrl(page, 'A')).toBe('blob:private');
    expect(stores.has(OFFLINE_CACHE_PREFIX + 'A')).toBe(true);
    await expect(offlineStorage.downloadChapterOffline('chapter', 'work', 'guest')).rejects.toThrow();
  });

  it('expiração bloqueia listagem e bytes sem apagar rascunhos', async () => {
    await offlineStorage.downloadChapterOffline('chapter', 'work', 'expired');
    const key = OFFLINE_META_PREFIX + 'expired';
    const data = JSON.parse(localStorage.getItem(key)!);
    data[0].expiresAt = new Date(Date.now() - 1).toISOString();
    localStorage.setItem(key, JSON.stringify(data));
    expect(offlineStorage.getOfflineChapters('expired')).toEqual([]);
    expect(await offlineStorage.getOfflinePageBlobUrl(page, 'expired')).toBeNull();
    await offlineStorage.prune('expired');
    expect(stores.get(OFFLINE_CACHE_PREFIX + 'expired')?.size).toBe(0);
    expect(localStorage.getItem(key)).toBe('[]');
  });

  it('legado sem dono e conteúdo malformado nunca são promovidos à conta', () => {
    localStorage.setItem('mn_offline_chapters_meta', '[{"chapterId":"secret"}]');
    localStorage.setItem(OFFLINE_META_PREFIX + 'corrupt', '{not-json');
    expect(offlineStorage.getOfflineChapters('corrupt')).toEqual([]);
    expect(offlineStorage.getOfflineChapters('new')).toEqual([]);
    expect(localStorage.getItem('mn_offline_chapters_meta')).not.toBeNull();
  });

  it('manifesto externo, vencido ou de outro capítulo é rejeitado', async () => {
    for (const change of [{ pages: ['https://evil.test/a.jpg'] },
      { offlineLicenseExpiresAt: '2000-01-01' },
      { offlineLicenseExpiresAt: new Date(Date.now() + 60_000).toISOString().slice(0, -1) }, { chapterId: 'other' }]) {
      const original = await mobileOfflineApi.getDownloadManifest('chapter');
      vi.mocked(mobileOfflineApi.getDownloadManifest).mockResolvedValueOnce({ ...original, ...change });
      await expect(offlineStorage.downloadChapterOffline('chapter', 'work', 'invalid')).rejects.toThrow();
    }
    expect(offlineStorage.getOfflineChapters('invalid')).toEqual([]);
  });

  it('download parcial/403 não publica metadados de sucesso', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(new Response('', { status: 403 }));
    await expect(offlineStorage.downloadChapterOffline('chapter', 'work', 'denied')).rejects.toThrow();
    expect(offlineStorage.getOfflineChapters('denied')).toEqual([]);
  });

  it('exclusão seletiva preserva outras contas e legado sem dono', async () => {
    await offlineStorage.downloadChapterOffline('chapter', 'work', 'delete-a');
    await offlineStorage.downloadChapterOffline('chapter', 'work', 'keep-b');
    for (const key of ['mn:ln-draft:delete-a:work:novo', 'mn:manga-draft:delete-a:work',
      'mn:prose-marks-v2:delete-a:chapter', 'mn:ln-draft:keep-b:work:novo',
      'mn:ln-draft:work:novo']) localStorage.setItem(key, 'text');
    expect(await offlineStorage.clearAccountData('delete-a')).toBe(true);
    expect(localStorage.getItem('mn:ln-draft:delete-a:work:novo')).toBeNull();
    expect(localStorage.getItem('mn:manga-draft:delete-a:work')).toBeNull();
    expect(localStorage.getItem('mn:prose-marks-v2:delete-a:chapter')).toBeNull();
    expect(localStorage.getItem('mn:ln-draft:keep-b:work:novo')).toBe('text');
    expect(localStorage.getItem('mn:ln-draft:work:novo')).toBe('text');
    expect(stores.has(OFFLINE_CACHE_PREFIX + 'delete-a')).toBe(false);
    expect(offlineStorage.getOfflineChapters('keep-b')).toHaveLength(1);
    await expect(offlineStorage.downloadChapterOffline('chapter', 'work', 'delete-a')).rejects.toThrow();
  });

  it('falha de storage/cache é reportada, sem acesso a outra conta', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(offlineStorage.getOfflineChapters('blocked')).toEqual([]);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.mocked(caches.delete).mockRejectedValueOnce(new Error('blocked'));
    expect(await offlineStorage.clearAccountData('blocked')).toBe(false);
  });

  it('exclusão espera download pendente e impede recriação após a limpeza', async () => {
    let release!: (value: Response) => void;
    vi.mocked(fetch).mockImplementationOnce(() => new Promise(resolve => { release = resolve; }));
    const pending = offlineStorage.downloadChapterOffline('chapter', 'work', 'racing');
    await vi.waitFor(() => expect(release).toBeTypeOf('function'));
    const deletion = offlineStorage.clearAccountData('racing');
    release(image());
    await expect(pending).rejects.toThrow('cancelado');
    expect(await deletion).toBe(true);
    expect(stores.has(OFFLINE_CACHE_PREFIX + 'racing')).toBe(false);
    expect(localStorage.getItem(OFFLINE_META_PREFIX + 'racing')).toBeNull();
  });
});
