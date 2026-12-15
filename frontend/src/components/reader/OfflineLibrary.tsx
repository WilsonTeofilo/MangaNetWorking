import { useEffect, useState } from 'react';
import { offlineStorage, type OfflineChapterMeta } from '../../services/offlineStorage';

export function OfflineLibrary({ accountId }: { accountId: string }) {
  const [chapters, setChapters] = useState(() => offlineStorage.getOfflineChapters(accountId));
  const [selected, select] = useState<OfflineChapterMeta | null>(null);
  const [page, setPage] = useState(0);
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const update = () => setChapters(offlineStorage.getOfflineChapters(accountId));
    void offlineStorage.prune(accountId).catch(() => {});
    const timer = window.setInterval(update, 1000);
    window.addEventListener('offline-storage-updated', update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('offline-storage-updated', update);
    };
  }, [accountId]);

  const active = chapters.find(chapter => chapter.chapterId === selected?.chapterId);
  const source = active?.pages[page];
  useEffect(() => {
    setImage(null);
    setLoading(Boolean(source));
    if (!source) return;
    let cancelled = false;
    let preview: string | null = null;
    void offlineStorage.getOfflinePageBlobUrl(source, accountId).then(url => {
      if (cancelled && url) URL.revokeObjectURL(url);
      if (!cancelled) { preview = url; setImage(url); setLoading(false); }
    });
    return () => { cancelled = true; if (preview) URL.revokeObjectURL(preview); };
  }, [accountId, source]);

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-5 bg-[var(--mn-ink)] p-5 text-[var(--mn-paper)]">
      <h1 className="text-3xl font-bold">Biblioteca offline</h1>
      {active ? (
        <>
          <button type="button" onClick={() => select(null)}>Voltar aos downloads</button>
          <h2 className="text-xl">{active.chapterTitle}</h2>
          {image ? <img className="mx-auto max-w-full" src={image} alt={`Página ${page + 1}`} />
            : <p role="status">{loading ? 'Carregando página…' : 'Página indisponível. Baixe o capítulo novamente quando voltar a ficar online.'}</p>}
          <nav className="flex items-center justify-between" aria-label="Páginas">
            <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Anterior</button>
            <span>{page + 1} de {active.pages.length}</span>
            <button type="button" disabled={page + 1 >= active.pages.length} onClick={() => setPage(page + 1)}>Próxima</button>
          </nav>
        </>
      ) : (
        <ul className="space-y-3">
          {chapters.map(chapter => <li key={chapter.chapterId}>
            <button className="min-h-11 text-left underline" type="button" onClick={() => { select(chapter); setPage(0); }}>
              {chapter.workTitle} · {chapter.chapterTitle}
            </button>
          </li>)}
          {!chapters.length && <li>Nenhum download com licença válida.</li>}
        </ul>
      )}
    </main>
  );
}
