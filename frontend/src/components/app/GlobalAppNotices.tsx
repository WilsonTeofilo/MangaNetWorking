import { useAuth } from '../../context/AuthContext';
import { ReportModal } from '../modals/ReportModal';

export function GlobalAppNotices() {
  const { favoriteNotice, dismissFavoriteNotice } = useAuth();

  return (
    <>
      {favoriteNotice && (
        <div
          role="status"
          className="fixed inset-x-4 top-20 z-[100] mx-auto max-w-lg border-2 border-[var(--mn-yellow)] bg-[var(--mn-ink)] p-4 text-[var(--mn-paper)] shadow-[4px_4px_0_var(--mn-yellow)]"
        >
          <p className="font-display text-lg uppercase">Biblioteca</p>
          <p className="mt-1 text-sm">{favoriteNotice}</p>
          <button className="mt-3 underline focus-visible:outline" onClick={dismissFavoriteNotice}>
            Fechar aviso
          </button>
        </div>
      )}

      {/* Modais Globais */}
      <ReportModal />
    </>
  );
}
