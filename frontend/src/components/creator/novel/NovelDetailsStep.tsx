import React from 'react';
import { BookOpen, Upload } from 'lucide-react';
import {
  ALL_CHAPTER_TYPES,
  CHAPTER_TYPE_HINT,
  CHAPTER_TYPE_LABEL,
} from './novelEditorTypes';
import { ChapterType, PROSE_EDITORIAL_POLICY } from '../../../utils/proseEditorialPolicy';
import { VolumeSummaryDto } from '../../../api/workApi';
import { Field } from '../../ui/Field';
import { ImageCropper } from '../../common/ImageCropper';

interface NovelDetailsStepProps {
  chapterType: ChapterType;
  setChapterType: (type: ChapterType) => void;
  chapterTitle: string;
  setChapterTitle: (title: string) => void;
  releaseDate: string;
  setReleaseDate: (date: string) => void;
  volumes?: VolumeSummaryDto[];
  selectedVolumeId: string;
  setSelectedVolumeId: (volumeId: string) => void;
  coverPreview: string | null;
  coverInputRef: React.RefObject<HTMLInputElement | null>;
  onCoverFileSelected: (file: File) => void;
  onOpenCrop: () => void;
  onRemoveCover: () => void;
  titleError: string | null;
  typeError: string | null;
  prologueTaken: boolean;
  editingNumber?: number | null;
  nextChapterNumber: number;
  markDirty: () => void;
  cropOpen?: boolean;
  onCloseCrop?: () => void;
  onCropConfirmed?: (file: File, previewUrl: string) => void;
}

export function NovelDetailsStep({
  chapterType,
  setChapterType,
  chapterTitle,
  setChapterTitle,
  releaseDate,
  setReleaseDate,
  volumes = [],
  selectedVolumeId,
  setSelectedVolumeId,
  coverPreview,
  coverInputRef,
  onCoverFileSelected,
  onOpenCrop,
  onRemoveCover,
  titleError,
  typeError,
  prologueTaken,
  editingNumber,
  nextChapterNumber,
  markDirty,
  cropOpen,
  onCloseCrop,
  onCropConfirmed,
}: NovelDetailsStepProps) {
  const isEditing = editingNumber !== null && editingNumber !== undefined;
  const typeLimitLabel =
    chapterType === 'FRONTISPIECE'
      ? 'texto opcional (0 caracteres) e pelo menos 1 ilustração'
      : `${(chapterType === 'REGULAR'
          ? PROSE_EDITORIAL_POLICY.minimum
          : PROSE_EDITORIAL_POLICY.specialMinimum
        ).toLocaleString('pt-BR')} a ${PROSE_EDITORIAL_POLICY.maximum.toLocaleString('pt-BR')} caracteres visíveis`;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* 3. Título do Capítulo */}
      <div>
        <Field
          label="TÍTULO DO CAPÍTULO"
          value={chapterTitle}
          onChange={(e) => {
            setChapterTitle(e.target.value);
            markDirty();
          }}
          placeholder="Ex: O despertar da cicatriz"
          error={titleError ?? undefined}
          required
        />
        <p
          className={`text-xs font-body mt-1 ${
            !isEditing && chapterType === 'PROLOGUE' && prologueTaken
              ? 'text-[var(--mn-red)]'
              : 'text-[var(--mn-mute)]'
          }`}
        >
          {isEditing
            ? `Editando capítulo #${editingNumber}`
            : chapterType === 'PROLOGUE'
              ? prologueTaken
                ? 'Capítulo 0 já existe nesta obra — escolha outro tipo ou edite o prólogo existente.'
                : 'Será indexado como Capítulo 0'
              : `Será indexado como Capítulo ${nextChapterNumber}`}
        </p>
      </div>

      <details className="group border border-[var(--mn-line)] p-4 space-y-4" open={Boolean(typeError || releaseDate || coverPreview || chapterType !== 'REGULAR')}>
        <summary className="cursor-pointer font-semibold text-[var(--mn-yellow)]">
          {CHAPTER_TYPE_LABEL[chapterType]} · Tipo, volume, data e capa
        </summary>
      {/* 1. Tipo de Capítulo */}
      <div>
        <label className="block font-body text-xs font-semibold text-[var(--mn-mute)] uppercase tracking-wider mb-2">
          TIPO DE CAPÍTULO
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {ALL_CHAPTER_TYPES.map((t) => {
            const isPrologueBlocked = t === 'PROLOGUE' && prologueTaken;
            const selected = chapterType === t;
            return (
              <button
                key={t}
                type="button"
                disabled={isPrologueBlocked}
                aria-pressed={selected}
                onClick={() => {
                  setChapterType(t);
                  markDirty();
                }}
                className={`p-3 border-2 text-left transition-all ${
                  selected && isPrologueBlocked
                    ? 'border-[var(--mn-red)] bg-[var(--mn-red)]/15 text-[var(--mn-paper)] shadow-[2px_2px_0_var(--mn-red)]'
                    : selected
                      ? 'border-[var(--mn-yellow)] bg-[var(--mn-yellow)] text-black font-bold shadow-[2px_2px_0_var(--mn-paper)]'
                      : isPrologueBlocked
                        ? 'border-[var(--mn-line)] opacity-60 bg-[var(--mn-ink-2)] text-[var(--mn-mute)] hover:border-[var(--mn-red)]'
                        : 'border-[var(--mn-line)] bg-[var(--mn-ink)] text-[var(--mn-paper)] hover:border-[var(--mn-paper)]'
                }`}
              >
                <div className="font-display text-sm uppercase">{CHAPTER_TYPE_LABEL[t]}</div>
                <div className="text-xs font-body mt-1 opacity-80">{CHAPTER_TYPE_HINT[t]}</div>
                {isPrologueBlocked && (
                  <div className="text-[11px] font-pixel uppercase text-[var(--mn-yellow)] mt-1">
                    Capítulo 0 já existe na obra
                  </div>
                )}
              </button>
            );
          })}
        </div>
        <p
          role="note"
          className="mt-2 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] px-3 py-2 text-xs font-body text-[var(--mn-mute)]"
        >
          Limite para <strong className="text-[var(--mn-paper)]">{CHAPTER_TYPE_LABEL[chapterType]}</strong>:{' '}
          <strong className="text-[var(--mn-yellow)]">{typeLimitLabel}</strong>. Trocar o tipo não apaga
          o que você já escreveu — só atualiza o limite exigido.
        </p>
        {(typeError || (prologueTaken && chapterType === 'PROLOGUE')) && (
          <p
            role="alert"
            className="mt-2 border-2 border-[var(--mn-red)] bg-[var(--mn-red)]/10 px-3 py-2 text-xs font-body text-[var(--mn-paper)]"
          >
            {typeError ??
              'Esta obra já possui um capítulo 0 (Prólogo). Apenas um capítulo 0 é permitido por obra — edite o prólogo existente ou escolha outro tipo.'}
          </p>
        )}
      </div>

      {/* 2. Volume de Destino */}
      {volumes.length > 0 && (
        <div>
          <label
            htmlFor="ln-volume-select"
            className="flex items-center gap-1.5 font-body text-xs font-semibold text-[var(--mn-mute)] uppercase tracking-wider mb-2"
          >
            <BookOpen className="w-3.5 h-3.5 text-[var(--mn-yellow)]" />
            VOLUME DE DESTINO
          </label>
          <select
            id="ln-volume-select"
            value={selectedVolumeId}
            onChange={(e) => {
              setSelectedVolumeId(e.target.value);
              markDirty();
            }}
            className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2.5 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
          >
            {volumes.map((vol) => (
              <option key={vol.id} value={vol.id}>
                Vol. #{vol.volumeNumber} — {vol.title} ({vol.illustrationCount}/{vol.maxIllustrations} ilustrações ·{' '}
                {vol.status === 'COMPLETED' ? 'Finalizado' : 'Em andamento'})
              </option>
            ))}
          </select>
          <p className="text-xs font-body text-[var(--mn-mute)] mt-1">
            Por padrão, o último volume em andamento é selecionado automaticamente. Cada volume comporta até 18 ilustrações.
          </p>
        </div>
      )}

      {/* 4. Agendamento Opcional */}
      <div>
        <Field
          label="DATA E HORA DE LANÇAMENTO (OPCIONAL)"
          type="datetime-local"
          value={releaseDate}
          onChange={(e) => {
            setReleaseDate(e.target.value);
            markDirty();
          }}
        />
        <p className="text-xs font-body text-[var(--mn-mute)] mt-1">
          Deixe vazio para publicar agora ou escolha uma data futura para agendar.
        </p>
      </div>

      {/* 5. Capa Opcional do Capítulo */}
      <div>
        <label className="block font-body text-xs font-semibold text-[var(--mn-mute)] uppercase tracking-wider mb-2">
          CAPA DO CAPÍTULO (OPCIONAL)
        </label>
        <div className="flex flex-wrap items-center gap-4">
          {coverPreview ? (
            <div className="relative border-2 border-[var(--mn-line)] w-28 h-40 overflow-hidden bg-black group">
              <img src={coverPreview} alt="Capa" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={onOpenCrop}
                className="absolute inset-0 bg-black/60 opacity-100 sm:opacity-0 group-hover:opacity-100 focus-visible:opacity-100 flex items-center justify-center font-display text-xs uppercase tracking-wider text-[var(--mn-paper)] transition-opacity"
              >
                Reajustar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="w-28 h-40 border-2 border-dashed border-[var(--mn-line)] hover:border-[var(--mn-yellow)] flex flex-col items-center justify-center gap-2 font-display text-xs uppercase tracking-wider text-[var(--mn-mute)] hover:text-[var(--mn-paper)] transition-colors"
            >
              <Upload className="w-5 h-5" />
              <span>Enviar capa</span>
            </button>
          )}

          <div className="space-y-2 text-xs font-body text-[var(--mn-mute)]">
            <p>Se não enviar, a light novel usará a capa principal da obra.</p>
            {coverPreview && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => coverInputRef.current?.click()}
                  className="underline hover:text-[var(--mn-paper)]"
                >
                  Trocar arquivo
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={onRemoveCover}
                  className="text-[var(--mn-red)] underline"
                >
                  Remover
                </button>
              </div>
            )}
          </div>
        </div>

        <input
          ref={coverInputRef as React.RefObject<HTMLInputElement>}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onCoverFileSelected(file);
          }}
          className="hidden"
        />
      </div>

      </details>
      {/* Modal de Crop de Capa */}
      {cropOpen && coverPreview && (
        <ImageCropper
          sourceUrl={coverPreview}
          outputWidth={600}
          outputHeight={800}
          onConfirm={(blob: Blob) => {
            const file = new File([blob], 'cover.jpg', { type: 'image/jpeg' });
            onCropConfirmed?.(file, URL.createObjectURL(blob));
            onCloseCrop?.();
            markDirty();
          }}
          onCancel={() => onCloseCrop?.()}
        />
      )}
    </div>
  );
}
