import { describe, expect, it, vi } from 'vitest';
import source from '../../../public/sw.js?raw';

function worker() {
  const handlers = new Map<string, (event: any) => void>();
  const cache = { match: vi.fn(), keys: vi.fn(async () => [
    'manganetworking-offline-v1', 'manganetworking-shell-v8', 'manganetworking-offline-v2:A',
    'manganetworking-offline-v2:B', 'manganetworking-shell-v10', 'cache-de-outro-app',
  ]), delete: vi.fn(async (name: string) => Boolean(name)) };
  const self = { location: { origin: 'https://manga.test' }, addEventListener: (name: string, handler: (event: any) => void) => handlers.set(name, handler),
    skipWaiting: vi.fn(), clients: { claim: vi.fn() } };
  new Function('self', 'caches', 'fetch', source)(self, cache, vi.fn());
  return { handlers, cache };
}

describe('SEC-06 — Service Worker não contorna autorização de mídia', () => {
  it('API/storage/uploads/beta nunca consultam o cache global', () => {
    const { handlers, cache } = worker();
    for (const path of ['/api/storage/private.jpg', '/api/uploads/private.jpg', '/api/auth/me', '/api/beta-reader/token/files/image.jpg']) {
      const respondWith = vi.fn();
      handlers.get('fetch')!({ request: { url: 'https://manga.test' + path, method: 'GET' }, respondWith });
      expect(respondWith).not.toHaveBeenCalled();
    }
    expect(cache.match).not.toHaveBeenCalled();
  });

  it('ativação remove cache antigo compartilhado e preserva caches v2 por conta', async () => {
    const { handlers, cache } = worker();
    let completed!: Promise<unknown>;
    handlers.get('activate')!({ waitUntil: (value: Promise<unknown>) => { completed = value; } });
    await completed;
    expect(cache.delete.mock.calls.map(args => args[0])).toEqual([
      'manganetworking-offline-v1', 'manganetworking-shell-v8',
    ]);
  });
});
