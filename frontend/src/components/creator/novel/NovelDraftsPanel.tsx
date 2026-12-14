import { useMemo, useRef, useState } from 'react';
import {
  Clock,
  Copy,
  Download,
  FilePlus2,
  HardDrive,
  PencilLine,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../../context/AuthContext';
import { Button } from '../../ui/Button';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { CHAPTER_TYPE_LABEL } from './novelEditorTypes';
import {
  clearStoredNovelDraft,
  duplicateStoredNovelDraft,
  exportStoredNovelDraft,
  importStoredNovelDraft,
  listStoredNovelDrafts,
  StoredNovelDraftSummary,
} from './novelDraftStorage';

interface NovelDraftsPanelProps {
  workId: string;
  workTitle: string;
  onOpenDraft: (entry: StoredNovelDraftSummary) => void;
}

function formatSavedAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'data desconhecida';
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'agora mesmo';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} dia${days > 1 ? 's' : ''}`;
  return date.toLocaleDateString('pt-BR');
}

function draftLabel(entry: StoredNovelDraftSummary): string {
  if (entry.chapterNumber !== null) return `Capítulo #${entry.chapterNumber}`;
  return 'Rascunho novo';
}

function fileSafeTitle(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9-_ ]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'rascunho'
  );
}

/**
 * Biblioteca de rascunhos locais de Light Novel ("como um arquivo do Word"):
 * lista, reabre, duplica, exporta, importa e exclui rascunhos salvos neste navegador.
 */
export function NovelDraftsPanel({ workId, workTitle, onOpenDraft }: NovelDraftsPanelProps) {
  const { user } = useAuth();
  const [version, setVersion] = useState(0);
  const [pendingDelete, setPendingDelete] = useState<StoredNovelDraftSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const drafts = useMemo(
    () => listStoredNovelDrafts(user.uid, workId),
    // `version` força a releitura após excluir/duplicar/importar.
    [user.uid, workId, version]
  );

  const refresh = () => setVersion((current) => current + 1);

  const handleDuplicate = (entry: StoredNovelDraftSummary) => {
    const copy = duplicateStoredNovelDraft(entry.key, user.uid);
    if (!copy) {
      setError('Não foi possível duplicar este rascunho neste navegador.');
      return;
    }
    setError(null);
    setNotice('Rascunho duplicado. A cópia aparece no topo da lista.');
    refresh();
  };

  const handleDownload = (entry: StoredNovelDraftSummary) => {
    try {
      const blob = new Blob([exportStoredNovelDraft(entry)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${fileSafeTitle(entry.title || draftLabel(entry))}.mn-draft.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setError(null);
      setNotice('Rascunho baixado. Guarde o arquivo onde preferir.');
    } catch {
      setError('Não foi possível baixar o rascunho.');
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const imported = importStoredNovelDraft(text, user.uid, workId);
      setError(null);
      setNotice(`Rascunho importado: “${imported.title || draftLabel(imported)}”.`);
      refresh();
    } catch (err: unknown) {
      setNotice(null);
      setError(
        err instanceof Error ? err.message : 'Não foi possível importar este arquivo de rascunho.'
      );
    } finally {
      if (importInputRef.current) importInputRef.current.value = '';
    }
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    clearStoredNovelDraft(pendingDelete.key);
    setPendingDelete(null);
    setNotice('Rascunho excluído deste navegador.');
    setError(null);
    refresh();
  };

  return (
    <section className="space-y-4" aria-label="Rascunhos locais de Light Novel">
      <header className="flex flex-wrap items-start justify-between gap-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4">
        <div className="space-y-1">
          <h2 className="font-display text-xl text-[var(--mn-paper)] uppercase flex items-center gap-2">
            <HardDrive size={18} className="text-[var(--mn-yellow)]" aria-hidden="true" />
            Rascunhos locais
          </h2>
          <p className="font-body text-xs text-[var(--mn-mute)] max-w-2xl">
            Seus rascunhos de <strong className="text-[var(--mn-paper)]">{workTitle}</strong> ficam
            salvos automaticamente neste navegador, mesmo que você feche a aba. Reabra um rascunho
            para continuar de onde parou, ou baixe um arquivo de backup.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => importInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 text-xs"
          >
            <Upload size={14} aria-hidden="true" /> IMPORTAR RASCUNHO
          </Button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
            }}
          />
        </div>
      </header>

      {error && (
        <p
          role="alert"
          className="border-2 border-[var(--mn-red)] bg-[var(--mn-ink-2)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          {error}
        </p>
      )}
      {notice && !error && (
        <p
          role="status"
          className="border-2 border-[var(--mn-ok)] bg-[var(--mn-ink-2)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          {notice}
        </p>
      )}

      {drafts.length === 0 ? (
        <div className="border-2 border-dashed border-[var(--mn-line)] bg-[var(--mn-ink)] p-8 text-center space-y-2">
          <FilePlus2 size={28} className="mx-auto text-[var(--mn-mute)]" aria-hidden="true" />
          <p className="font-body text-sm text-[var(--mn-paper)]">
            Nenhum rascunho salvo para esta obra ainda.
          </p>
          <p className="font-body text-xs text-[var(--mn-mute)]">
            Comece um capítulo na aba “Capítulos &amp; Volumes”. O editor guarda seu texto
            automaticamente enquanto você escreve.
          </p>
        </div>
      ) : (
        <ul className="space-y-2">
          {drafts.map((entry) => (
            <li
              key={entry.key}
              className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 flex flex-col lg:flex-row lg:items-center gap-3 justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base text-[var(--mn-paper)] truncate">
                    {entry.title.trim() || '(sem título)'}
                  </h3>
                  {entry.isStale && (
                    <span className="border border-[var(--mn-yellow)] px-1.5 py-0.5 font-pixel text-[9px] uppercase text-[var(--mn-yellow)]">
                      antigo
                    </span>
                  )}
                  {entry.visibility === 'PRIVATE' && (
                    <span className="border border-[var(--mn-line)] px-1.5 py-0.5 font-pixel text-[9px] uppercase text-[var(--mn-mute)]">
                      privado
                    </span>
                  )}
                </div>
                <p className="font-body text-xs text-[var(--mn-mute)] flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-[var(--mn-paper)]">
                    {CHAPTER_TYPE_LABEL[entry.chapterType]}
                  </span>
                  <span>{draftLabel(entry)}</span>
                  <span className="tabular-nums">
                    {entry.chars.toLocaleString('pt-BR')} caracteres
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock size={12} aria-hidden="true" /> salvo {formatSavedAt(entry.savedAt)}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  type="button"
                  onClick={() => onOpenDraft(entry)}
                  className="inline-flex items-center gap-1.5 text-xs"
                >
                  <PencilLine size={14} aria-hidden="true" /> ABRIR NO EDITOR
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleDuplicate(entry)}
                  className="inline-flex items-center gap-1.5 text-xs"
                  title="Criar uma cópia deste rascunho"
                >
                  <Copy size={14} aria-hidden="true" /> DUPLICAR
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => handleDownload(entry)}
                  className="inline-flex items-center gap-1.5 text-xs"
                  title="Baixar um arquivo de backup"
                >
                  <Download size={14} aria-hidden="true" /> BAIXAR
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setPendingDelete(entry)}
                  className="inline-flex items-center gap-1.5 text-xs !text-[var(--mn-red)]"
                  title="Excluir este rascunho do navegador"
                >
                  <Trash2 size={14} aria-hidden="true" /> EXCLUIR
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="font-body text-[11px] text-[var(--mn-mute)]">
        Os rascunhos ficam apenas neste navegador. Limpar os dados do site ou trocar de dispositivo
        remove o acesso a eles — use “Baixar” para guardar um backup.
      </p>

      <ConfirmModal
        open={pendingDelete !== null}
        title="Excluir rascunho local"
        description={
          pendingDelete
            ? `Excluir o rascunho “${pendingDelete.title.trim() || draftLabel(pendingDelete)}” deste navegador? Essa ação não pode ser desfeita.`
            : ''
        }
        confirmLabel="EXCLUIR RASCUNHO"
        tone="danger"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
