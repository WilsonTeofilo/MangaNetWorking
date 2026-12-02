import { useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Pencil,
  Plus,
  Upload,
  X,
} from 'lucide-react';
import { VolumeSummaryDto, workApi } from '../../../api/workApi';
import { storageApi } from '../../../api/storageApi';
import { Button } from '../../ui/Button';
import { ConfirmModal } from '../../ui/ConfirmModal';
import { ImageCropper } from '../../common/ImageCropper';
import { VolumeCreateForm } from './VolumeCreateForm';

interface CreatorVolumesPanelProps {
  workId: string;
  workFormat?: 'MANGA' | 'LIGHT_NOVEL' | null;
  volumes: VolumeSummaryDto[];
  loading: boolean;
  onVolumesChanged: () => void;
}

export function CreatorVolumesPanel({
  workId,
  workFormat,
  volumes,
  loading,
  onVolumesChanged,
}: CreatorVolumesPanelProps) {
  const [creatingOpen, setCreatingOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCoverUrl, setNewCoverUrl] = useState<string | null>(null);

  const [editingVolumeId, setEditingVolumeId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCoverUrl, setEditCoverUrl] = useState<string | null>(null);

  const [cropTarget, setCropTarget] = useState<'new' | 'edit' | null>(null);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropSourceUrl, setCropSourceUrl] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [volumePendingComplete, setVolumePendingComplete] = useState<VolumeSummaryDto | null>(null);

  const newCoverInputRef = useRef<HTMLInputElement | null>(null);
  const editCoverInputRef = useRef<HTMLInputElement | null>(null);

  const isLightNovel = workFormat === 'LIGHT_NOVEL';

  const openCropFromFile = (target: 'new' | 'edit', file: File) => {
    setCropTarget(target);
    setCropFile(file);
    setCropSourceUrl(null);
  };

  const handleCropConfirmed = async (blob: Blob) => {
    if (!cropTarget) return;
    const file = new File([blob], 'volume-cover.jpg', { type: 'image/jpeg' });
    setBusyId(cropTarget === 'new' ? 'create' : editingVolumeId);
    setError(null);
    try {
      const uploaded = await storageApi.uploadFile(file);
      if (cropTarget === 'new') {
        setNewCoverUrl(uploaded.url);
      } else {
        setEditCoverUrl(uploaded.url);
      }
      setCropTarget(null);
      setCropFile(null);
      setCropSourceUrl(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao enviar capa do volume.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateVolume = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyId('create');
    setError(null);
    setFeedback(null);
    try {
      await workApi.createVolume(workId, {
        title: newTitle.trim() || undefined,
        coverUrl: newCoverUrl ?? undefined,
      });
      setNewTitle('');
      setNewCoverUrl(null);
      setCreatingOpen(false);
      setFeedback('Novo volume criado com sucesso.');
      onVolumesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível criar o volume.');
    } finally {
      setBusyId(null);
    }
  };

  const startEditingVolume = (vol: VolumeSummaryDto) => {
    setEditingVolumeId(vol.id);
    setEditTitle(vol.title ?? '');
    setEditCoverUrl(vol.coverUrl ?? null);
    setError(null);
    setFeedback(null);
  };

  const handleUpdateVolume = async (volumeId: string) => {
    setBusyId(volumeId);
    setError(null);
    setFeedback(null);
    try {
      await workApi.updateVolume(workId, volumeId, {
        title: editTitle.trim(),
        coverUrl: editCoverUrl ?? '',
      });
      setEditingVolumeId(null);
      setFeedback('Volume atualizado.');
      onVolumesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível atualizar o volume.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCompleteVolume = (vol: VolumeSummaryDto) => {
    setVolumePendingComplete(vol);
  };

  const confirmCompleteVolume = async () => {
    if (!volumePendingComplete) return;
    const vol = volumePendingComplete;
    setBusyId(vol.id);
    setError(null);
    setFeedback(null);
    try {
      await workApi.completeVolume(workId, vol.id);
      setFeedback(`Vol. #${vol.volumeNumber} marcado como finalizado.`);
      setVolumePendingComplete(null);
      onVolumesChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível finalizar o volume.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5" /> VOLUMES DA OBRA ({volumes.length})
          </p>
          <p className="font-body text-xs text-[var(--mn-mute)] mt-0.5">
            Organize arcos em volumes com capa própria.{' '}
            {isLightNovel
              ? 'Cada volume suporta até 18 ilustrações intercaladas.'
              : 'Capítulos existentes continuam editáveis mesmo após finalizar o volume.'}
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => {
            setCreatingOpen((prev) => !prev);
            setError(null);
          }}
          className="!px-4 !py-2 text-xs inline-flex items-center gap-1.5"
        >
          {creatingOpen ? (
            <>
              <X className="w-3.5 h-3.5" /> FECHAR
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" /> NOVO VOLUME
            </>
          )}
        </Button>
      </div>

      {error && (
        <p role="alert" className="border-2 border-[var(--mn-red)] bg-[var(--mn-ink)] p-2.5 text-xs font-body text-[var(--mn-red)]">
          {error}
        </p>
      )}
      {feedback && (
        <p className="border-2 border-[var(--mn-ok)] bg-[var(--mn-ink)] p-2.5 text-xs font-body text-[var(--mn-ok)]">
          {feedback}
        </p>
      )}

      {/* Formulário de Novo Volume */}
      {creatingOpen && (
        <VolumeCreateForm
          volumeNumber={volumes.length + 1}
          title={newTitle}
          onTitleChange={setNewTitle}
          coverUrl={newCoverUrl}
          onRemoveCover={() => setNewCoverUrl(null)}
          onPickCoverFile={(file) => openCropFromFile('new', file)}
          coverInputRef={newCoverInputRef}
          submitting={busyId === 'create'}
          onSubmit={handleCreateVolume}
        />
      )}

      {loading ? (
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
          Carregando volumes...
        </p>
      ) : volumes.length === 0 ? (
        <p className="font-body text-xs text-[var(--mn-mute)]">
          Nenhum volume cadastrado ainda. Um Volume 1 é criado automaticamente ao publicar o primeiro capítulo, ou clique em <strong>NOVO VOLUME</strong> para personalizar título e capa.
        </p>
      ) : (
        <ul className="space-y-3">
          {volumes.map((vol) => {
            const isEditingThis = editingVolumeId === vol.id;
            const maxIll = vol.maxIllustrations || 18;
            const illPercent = Math.min(100, Math.round((vol.illustrationCount / maxIll) * 100));
            const atLimit = vol.illustrationCount >= maxIll;

            return (
              <li
                key={vol.id}
                className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-3 space-y-3"
              >
                {isEditingThis ? (
                  <div className="flex flex-col sm:flex-row gap-4 items-start">
                    <div className="shrink-0">
                      {editCoverUrl ? (
                        <div className="relative w-16 h-24 border-2 border-[var(--mn-line)] overflow-hidden bg-black">
                          <img
                            src={editCoverUrl}
                            alt={vol.title}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => editCoverInputRef.current?.click()}
                            className="absolute bottom-0 inset-x-0 bg-black/80 text-[10px] font-pixel text-[var(--mn-paper)] py-0.5 text-center"
                          >
                            TROCAR
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => editCoverInputRef.current?.click()}
                          className="w-16 h-24 border-2 border-dashed border-[var(--mn-line)] hover:border-[var(--mn-yellow)] flex flex-col items-center justify-center gap-1 font-pixel text-[10px] uppercase text-[var(--mn-mute)]"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>CAPA</span>
                        </button>
                      )}
                      <input
                        ref={editCoverInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) openCropFromFile('edit', file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </div>

                    <div className="flex-1 w-full space-y-2">
                      <label className="block font-pixel text-[10px] uppercase text-[var(--mn-yellow)]">
                        EDITAR VOL. #{vol.volumeNumber}
                      </label>
                      <input
                        type="text"
                        maxLength={150}
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-1.5 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          variant="primary"
                          disabled={busyId === vol.id}
                          onClick={() => void handleUpdateVolume(vol.id)}
                          className="!px-3 !py-1.5 text-xs"
                        >
                          {busyId === vol.id ? 'SALVANDO...' : 'SALVAR VOLUME'}
                        </Button>
                        {editCoverUrl && (
                          <Button
                            variant="ghost"
                            onClick={() => setEditCoverUrl(null)}
                            className="!px-3 !py-1.5 text-xs text-[var(--mn-red)]"
                          >
                            REMOVER CAPA
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          onClick={() => setEditingVolumeId(null)}
                          className="!px-3 !py-1.5 text-xs"
                        >
                          CANCELAR
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {vol.coverUrl ? (
                        <img
                          src={vol.coverUrl}
                          alt={vol.title}
                          loading="lazy"
                          decoding="async"
                          className="w-12 h-16 object-cover border border-[var(--mn-line)] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-16 border border-[var(--mn-line)] bg-[var(--mn-ink-2)] flex items-center justify-center font-display text-xs text-[var(--mn-mute)] shrink-0">
                          V{vol.volumeNumber}
                        </div>
                      )}

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-pixel text-[11px] uppercase text-[var(--mn-yellow)]">
                            VOL. #{vol.volumeNumber}
                          </span>
                          <span className="font-display text-sm text-[var(--mn-paper)] uppercase truncate">
                            {vol.title}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 border font-pixel text-[10px] uppercase ${
                              vol.status === 'COMPLETED'
                                ? 'border-[var(--mn-ok)] text-[var(--mn-ok)]'
                                : 'border-[var(--mn-yellow)] text-[var(--mn-yellow)]'
                            }`}
                          >
                            {vol.status === 'COMPLETED' ? 'FINALIZADO' : 'EM ANDAMENTO'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 font-body text-xs text-[var(--mn-mute)] tabular-nums">
                          <span>{vol.chapters.length} capítulo(s)</span>
                          {isLightNovel && (
                            <span className={atLimit ? 'text-[var(--mn-red)] font-bold' : ''}>
                              Ilustrações: <strong className="text-[var(--mn-paper)]">{vol.illustrationCount}</strong> / {maxIll}
                            </span>
                          )}
                        </div>

                        {isLightNovel && (
                          <div className="w-48 max-w-full h-1.5 bg-[var(--mn-ink-2)] border border-[var(--mn-line)] overflow-hidden">
                            <div
                              className={`h-full ${
                                atLimit
                                  ? 'bg-[var(--mn-red)]'
                                  : vol.illustrationCount >= maxIll - 3
                                    ? 'bg-[var(--mn-yellow)]'
                                    : 'bg-[var(--mn-ok)]'
                              }`}
                              style={{ width: `${illPercent}%` }}
                            />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        variant="ghost"
                        onClick={() => startEditingVolume(vol)}
                        className="!px-3 !py-1.5 text-xs"
                      >
                        <Pencil className="w-3.5 h-3.5" /> EDITAR
                      </Button>

                      {vol.status === 'IN_PROGRESS' && (
                        <Button
                          variant="ghost"
                          disabled={busyId === vol.id}
                          onClick={() => handleCompleteVolume(vol)}
                          className="!px-3 !py-1.5 text-xs text-[var(--mn-ok)]"
                          title="Finalizar volume (capítulos existentes continuam editáveis)"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />{' '}
                          {busyId === vol.id ? 'FINALIZANDO...' : 'FINALIZAR VOLUME'}
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {(cropFile || cropSourceUrl) && (
        <ImageCropper
          file={cropFile}
          sourceUrl={cropSourceUrl}
          outputWidth={900}
          outputHeight={1200}
          confirmLabel="USAR CAPA DO VOLUME"
          busy={Boolean(busyId)}
          error={error}
          onCancel={() => {
            setCropTarget(null);
            setCropFile(null);
            setCropSourceUrl(null);
          }}
          onConfirm={handleCropConfirmed}
        />
      )}

      <ConfirmModal
        open={volumePendingComplete !== null}
        title="Finalizar Volume"
        description={
          volumePendingComplete
            ? `Finalizar "Vol. #${volumePendingComplete.volumeNumber} — ${volumePendingComplete.title}"? Capítulos existentes continuam editáveis.`
            : ''
        }
        confirmLabel={busyId ? 'FINALIZANDO...' : 'FINALIZAR VOLUME'}
        tone="warning"
        busy={Boolean(busyId)}
        onConfirm={() => void confirmCompleteVolume()}
        onCancel={() => setVolumePendingComplete(null)}
      />
    </div>
  );
}
