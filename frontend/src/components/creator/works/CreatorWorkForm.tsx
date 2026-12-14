import { Crop, Upload } from 'lucide-react';
import { Button } from '../../ui/Button';
import { Field } from '../../ui/Field';
import { WorkPublicationType } from '../../../types';
import { GENRES } from './useCreatorWorks';

export interface CreatorWorkFormProps {
  editingId: string | null;
  title: string;
  onTitleChange: (value: string) => void;
  synopsis: string;
  onSynopsisChange: (value: string) => void;
  genres: string[];
  onToggleGenre: (genre: string) => void;
  format: 'MANGA' | 'LIGHT_NOVEL';
  onFormatChange: (format: 'MANGA' | 'LIGHT_NOVEL') => void;
  publicationType: WorkPublicationType;
  onPublicationTypeChange: (pt: WorkPublicationType) => void;
  status: 'ongoing' | 'draft' | 'completed';
  onStatusChange: (status: 'ongoing' | 'draft' | 'completed') => void;
  cover: { url: string; previewUrl: string } | null;
  banner: { url: string; previewUrl: string } | null;
  declared: boolean;
  onDeclaredChange: (declared: boolean) => void;
  saving: boolean;
  error: string | null;
  message: string | null;
  createdWorkId?: string | null;
  onNavigateToChapters?: (workId?: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onCancelEdit: () => void;
  onClose: () => void;
  onSelectCropFile: (target: 'cover' | 'banner', file: File) => void;
  onAdjustCrop: (target: 'cover' | 'banner', url: string) => void;
}

export function CreatorWorkForm({
  editingId,
  title,
  onTitleChange,
  synopsis,
  onSynopsisChange,
  genres,
  onToggleGenre,
  format,
  onFormatChange,
  publicationType,
  onPublicationTypeChange,
  status,
  onStatusChange,
  cover,
  banner,
  declared,
  onDeclaredChange,
  saving,
  error,
  message,
  createdWorkId,
  onNavigateToChapters,
  onSubmit,
  onCancelEdit,
  onClose,
  onSelectCropFile,
  onAdjustCrop,
}: CreatorWorkFormProps) {
  return (
    <form onSubmit={onSubmit} className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl text-[var(--mn-paper)] uppercase">
          {editingId ? 'Configurar obra' : 'Lançar nova obra'}
        </h2>
        <div className="flex items-center gap-2">
          {editingId && (
            <Button type="button" variant="ghost" onClick={onCancelEdit}>
              CANCELAR EDIÇÃO
            </Button>
          )}
          <Button type="button" variant="ghost" onClick={onClose}>
            FECHAR
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="space-y-4">
          <Field label="TÍTULO DA OBRA" value={title} onChange={(event) => onTitleChange(event.target.value)} />

          <div className="space-y-1.5">
            <label htmlFor="work-synopsis" className="font-body text-sm font-semibold text-[var(--mn-paper)] block">
              SINOPSE
            </label>
            <textarea
              id="work-synopsis"
              value={synopsis}
              onChange={(event) => onSynopsisChange(event.target.value)}
              rows={4}
              minLength={100}
              maxLength={500}
              className="w-full p-3 bg-[var(--mn-ink-2)] text-[var(--mn-paper)] font-body text-sm border-2 border-[var(--mn-line)] focus:border-[var(--mn-paper)] focus:shadow-[3px_3px_0_var(--mn-yellow)] outline-none"
            />
            <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
              {synopsis.trim().length}/500 caracteres · mínimo de 100
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-body text-sm font-semibold text-[var(--mn-paper)]">CATEGORIAS</p>
            <div className="flex flex-wrap gap-2">
              {GENRES.map((genre) => {
                const labelMap: Record<string, string> = {
                  ACAO: 'Ação',
                  AVENTURA: 'Aventura',
                  ROMANCE: 'Romance',
                  FANTASIA: 'Fantasia',
                  SCI_FI: 'Ficção Científica',
                  SHONEN: 'Shonen',
                  DRAMA: 'Drama',
                  TERROR: 'Terror',
                };
                const selected = genres.includes(genre);
                return (
                  <button
                    key={genre}
                    type="button"
                    onClick={() => onToggleGenre(genre)}
                    aria-pressed={selected}
                    className={`px-3.5 py-1.5 border-2 font-body text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[var(--mn-yellow)] text-black border-white shadow-[2px_2px_0_var(--mn-ink)]'
                        : 'border-[var(--mn-line)] text-[var(--mn-paper)] hover:border-white'
                    }`}
                  >
                    {labelMap[genre] ?? genre}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <p className="font-body text-sm font-semibold text-[var(--mn-paper)]">FORMATO</p>
            <div className="flex flex-wrap gap-2">
              {(['MANGA', 'LIGHT_NOVEL'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => onFormatChange(option)}
                  aria-pressed={format === option}
                  className={`px-3.5 py-1.5 border-2 font-body text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    format === option
                      ? 'bg-[var(--mn-yellow)] text-black border-white shadow-[2px_2px_0_var(--mn-ink)]'
                      : 'border-[var(--mn-line)] text-[var(--mn-paper)] hover:border-white'
                  }`}
                >
                  {option === 'MANGA' ? 'MANGÁ (PÁGINAS)' : 'LIGHT NOVEL (PROSA)'}
                </button>
              ))}
            </div>
            {!editingId && (
              <p className="text-xs font-body text-[var(--mn-mute)] mt-1">
                {format === 'MANGA'
                  ? 'Mangá: capítulos publicados como páginas de imagem (JPG/PNG/WebP).'
                  : 'Light Novel: capítulos escritos em blocos de texto com editor visual.'}
              </p>
            )}
          </div>

          {format === 'MANGA' && (
            <div className="space-y-2">
              <p className="font-body text-sm font-semibold text-[var(--mn-paper)]">TIPO DE PUBLICAÇÃO</p>
              <div className="flex flex-wrap gap-2">
                {(['SERIALIZED', 'ONE_SHOT'] as const).map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    disabled={Boolean(editingId)}
                    title={editingId ? 'Altere via painel da obra após salvar' : undefined}
                    onClick={() => onPublicationTypeChange(opt)}
                    aria-pressed={publicationType === opt}
                    className={`px-3.5 py-1.5 border-2 font-body text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      publicationType === opt
                        ? 'bg-[var(--mn-yellow)] text-black border-white shadow-[2px_2px_0_var(--mn-ink)]'
                        : 'border-[var(--mn-line)] text-[var(--mn-paper)] hover:border-white'
                    }`}
                  >
                    {opt === 'SERIALIZED' ? 'SERIADO' : 'ONE-SHOT'}
                  </button>
                ))}
              </div>
              <p className="text-xs font-body text-[var(--mn-mute)] mt-1">
                {publicationType === 'ONE_SHOT'
                  ? 'One-Shot: obra completa em um único capítulo. Sem volumes.'
                  : 'Seriado: publicação contínua em múltiplos capítulos e volumes.'}
              </p>
            </div>
          )}

          {editingId && (
            <div className="space-y-2">
              <p className="font-body text-sm font-semibold text-[var(--mn-paper)]">ESTADO</p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { value: 'ongoing', label: 'EM LANÇAMENTO' },
                    { value: 'draft', label: 'RASCUNHO' },
                    { value: 'completed', label: 'CONCLUÍDA' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => onStatusChange(option.value)}
                    aria-pressed={status === option.value}
                    className={`px-3.5 py-1.5 border-2 font-body text-xs sm:text-sm font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                      status === option.value
                        ? 'bg-[var(--mn-yellow)] text-black border-white shadow-[2px_2px_0_var(--mn-ink)]'
                        : 'border-[var(--mn-line)] text-[var(--mn-paper)] hover:border-white'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Capa e banner (a obra, não o capítulo) */}
        <div className="space-y-4">
          <div className="border-2 border-[var(--mn-line)] p-4 space-y-2">
            <label className="font-body text-xs sm:text-sm font-bold uppercase text-[var(--mn-paper)] tracking-wide block">
              CAPA DA OBRA <span className="text-[var(--mn-red)]">*</span>
              <span className="ml-1.5 font-body font-normal normal-case text-xs text-[var(--mn-mute)]">Retrato 2:3 — obrigatória</span>
            </label>
            {cover ? (
              <img
                src={cover.previewUrl}
                alt="Capa da obra"
                className="w-32 h-48 object-cover border-2 border-[var(--mn-line)]"
              />
            ) : (
              <p className="font-body text-xs font-semibold uppercase text-[var(--mn-mute)]">Nenhum arquivo selecionado</p>
            )}
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 border-2 border-[var(--mn-line)] px-3.5 py-2 font-body text-xs font-bold uppercase text-[var(--mn-paper)] hover:border-white cursor-pointer">
                <Upload size={14} /> {cover ? 'TROCAR CAPA' : 'ENVIAR CAPA'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) {
                      onSelectCropFile('cover', file);
                    }
                  }}
                />
              </label>
              {cover && (
                <button
                  type="button"
                  onClick={() => onAdjustCrop('cover', cover.url)}
                  className="inline-flex items-center gap-2 border-2 border-[var(--mn-line)] px-3 py-2 font-pixel text-[11px] uppercase text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
                  title="Reenquadra a capa atual arrastando, sem subir um arquivo novo"
                >
                  <Crop size={13} /> AJUSTAR CAPA
                </button>
              )}
            </div>
          </div>

          <div className="border-2 border-[var(--mn-line)] p-4 space-y-2">
            <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">BANNER (16:9)</p>
            {banner && (
              <img
                src={banner.previewUrl}
                alt="Banner da obra"
                className="w-full h-24 object-cover border-2 border-[var(--mn-line)]"
              />
            )}
            <div className="flex flex-wrap gap-2">
              <label className="inline-flex items-center gap-2 border-2 border-[var(--mn-line)] px-3 py-2 font-pixel text-[11px] uppercase text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] cursor-pointer">
                <Upload size={13} /> {banner ? 'TROCAR BANNER' : 'ENVIAR BANNER'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) {
                      onSelectCropFile('banner', file);
                    }
                  }}
                />
              </label>
              {banner && (
                <button
                  type="button"
                  onClick={() => onAdjustCrop('banner', banner.url)}
                  className="inline-flex items-center gap-2 border-2 border-[var(--mn-line)] px-3 py-2 font-pixel text-[11px] uppercase text-[var(--mn-paper)] hover:border-[var(--mn-yellow)]"
                  title="Reenquadra o banner atual arrastando, sem subir um arquivo novo"
                >
                  <Crop size={13} /> AJUSTAR BANNER
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={declared}
          onChange={(event) => onDeclaredChange(event.target.checked)}
          className="mt-1 w-5 h-5 accent-[var(--mn-yellow)] cursor-pointer"
        />
        <span className="font-display text-sm text-[var(--mn-paper)] uppercase leading-snug">
          Declaro que esta obra é de minha autoria original e não viola direitos de terceiros.
        </span>
      </label>

      {error && (
        <p role="alert" className="border-2 border-[var(--mn-red)] p-3 font-body text-sm text-[var(--mn-paper)]">
          {error}
        </p>
      )}

      {createdWorkId ? (
        <div
          role="status"
          className="border-2 border-[var(--mn-ok)] bg-[var(--mn-ok)]/10 p-3 font-body text-sm text-[var(--mn-paper)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <span className="text-[var(--mn-ok)] font-semibold">✅ Obra criada!</span>
            <a
              href={`?aba=obras&obra=${createdWorkId}`}
              onClick={(e) => {
                if (onNavigateToChapters) {
                  e.preventDefault();
                  onNavigateToChapters(createdWorkId);
                }
              }}
              className="text-[var(--mn-yellow)] hover:underline inline-flex items-center gap-1 font-semibold"
            >
              Publique o primeiro capítulo agora →
            </a>
          </div>
        </div>
      ) : (
        message && (
          <p role="status" className="border-2 border-[var(--mn-ok)] p-3 font-body text-sm text-[var(--mn-paper)]">
            {message}
          </p>
        )
      )}

      <Button type="submit" variant="primary" disabled={saving || Boolean(createdWorkId)}>
        {saving ? 'SALVANDO...' : createdWorkId ? 'OBRA CRIADA!' : editingId ? 'SALVAR CONFIGURAÇÃO DA OBRA' : 'LANÇAR OBRA NO CATÁLOGO'}
      </Button>
    </form>
  );
}
