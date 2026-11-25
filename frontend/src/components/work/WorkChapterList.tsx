import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpDown,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Flag,
  Heart,
  Loader2,
} from 'lucide-react';
import { Work, Chapter, VolumeSummary, ChapterType } from '../../types';
import { Sticker } from '../ui/Sticker';
import { useAuth } from '../../context/AuthContext';
import { useModals } from '../../context/ModalContext';
import { isChapterEarlyAccess } from '../../utils/discoveryAlgorithm';

const CHAPTER_TYPE_BADGE: Partial<Record<ChapterType, string>> = {
  FRONTISPIECE: 'Abertura Ilustrada',
  PROLOGUE: 'Prólogo',
  INTERLUDE: 'Interlúdio',
  EPILOGUE: 'Epílogo',
  AFTERWORD: 'Posfácio',
  SPECIAL: 'Especial',
};

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function isRecentRelease(publicReleaseAt?: string): boolean {
  if (!publicReleaseAt) return false;
  const publishedMs = new Date(publicReleaseAt).getTime();
  if (Number.isNaN(publishedMs)) return false;
  const now = Date.now();
  return publishedMs <= now && now - publishedMs <= SEVEN_DAYS_MS;
}

function formatVolumeHeading(vol: VolumeSummary): string {
  const base = `Volume ${vol.volumeNumber}`;
  const trimmed = vol.title?.trim();
  if (!trimmed || trimmed.toLowerCase() === base.toLowerCase()) {
    return base;
  }
  return `${base} — ${trimmed}`;
}

export interface WorkChapterListProps {
  work: Work;
  chapters: Chapter[];
  volumes?: VolumeSummary[];
  resumeChapter?: Chapter;
  chapterFinished?: boolean;
  chaptersError: boolean;
  sortOrder: 'asc' | 'desc';
  onToggleSortOrder: () => void;
  onChapterClick: (chapter: Chapter) => void;
  offlineChapterIds: Set<string>;
  downloadingChapterId: string | null;
  onDownloadOffline: (e: React.MouseEvent, chapter: Chapter) => void;
}

export function WorkChapterList({
  work,
  chapters,
  volumes,
  resumeChapter,
  chapterFinished = false,
  chaptersError,
  sortOrder,
  onToggleSortOrder,
  onChapterClick,
  offlineChapterIds,
  downloadingChapterId,
  onDownloadOffline,
}: WorkChapterListProps) {
  const { user, isMemberOf } = useAuth();
  const { openReport } = useModals();

  const resolvedVolumes = useMemo<VolumeSummary[]>(() => {
    if (volumes && volumes.length > 0) return volumes;
    if (chapters.length > 0) {
      return [
        {
          id: 'volume-1-fallback',
          volumeNumber: 1,
          title: 'Volume 1',
          coverUrl: work.coverUrl || undefined,
          status: work.status === 'completed' ? 'COMPLETED' : 'IN_PROGRESS',
          illustrationCount: 0,
          maxIllustrations: 0,
          chapters,
        },
      ];
    }
    return [];
  }, [volumes, chapters, work.coverUrl, work.status]);

  const [expandedVolumeIds, setExpandedVolumeIds] = useState<Set<string>>(() => new Set());
  const autoExpandedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (resolvedVolumes.length === 0) return;
    const targetKey = `${work.id}:${resumeChapter?.id ?? 'latest'}:${resolvedVolumes.length}`;
    if (autoExpandedKeyRef.current === targetKey) return;

    let targetVolumeId: string | undefined;
    if (resumeChapter) {
      const match = resolvedVolumes.find(
        (v) =>
          v.id === resumeChapter.volumeId ||
          v.chapters.some((c) => c.id === resumeChapter.id)
      );
      targetVolumeId = match?.id;
    }
    if (!targetVolumeId) {
      const latestVol = [...resolvedVolumes].sort((a, b) => a.volumeNumber - b.volumeNumber).pop();
      targetVolumeId = latestVol?.id;
    }

    if (targetVolumeId) {
      setExpandedVolumeIds(new Set([targetVolumeId]));
      autoExpandedKeyRef.current = targetKey;
    }
  }, [work.id, resolvedVolumes, resumeChapter]);

  const toggleVolume = (volumeId: string) => {
    setExpandedVolumeIds((prev) => {
      const next = new Set(prev);
      if (next.has(volumeId)) {
        next.delete(volumeId);
      } else {
        next.add(volumeId);
      }
      return next;
    });
  };

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between border-b-2 border-[var(--mn-line)] pb-3">
        <h2 className="font-display text-2xl sm:text-3xl text-[var(--mn-paper)] uppercase tracking-wide">
          ESTANTE DE VOLUMES & CAPÍTULOS
        </h2>

        <button
          type="button"
          onClick={onToggleSortOrder}
          className="flex items-center gap-1.5 font-pixel text-[12px] text-[var(--mn-yellow)] hover:underline"
        >
          <ArrowUpDown size={12} />
          <span>{sortOrder === 'asc' ? 'CRESCENTE' : 'DECRESCENTE'}</span>
        </button>
      </div>

      {chaptersError && resolvedVolumes.length === 0 && (
        <p className="py-6 font-body text-sm text-[var(--mn-mute)]">
          Não foi possível carregar os capítulos agora. Recarregue a página.
        </p>
      )}

      <div className="space-y-3">
        {resolvedVolumes.map((vol) => {
          const isExpanded = expandedVolumeIds.has(vol.id);
          const coverSrc = vol.coverUrl || work.coverUrl;
          const isCompleted = vol.status === 'COMPLETED';
          const chapterCount = vol.chapters.length;

          return (
            <div
              key={vol.id}
              className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)]"
            >
              <button
                type="button"
                onClick={() => toggleVolume(vol.id)}
                aria-expanded={isExpanded}
                aria-controls={`volume-panel-${vol.id}`}
                className="w-full flex items-center justify-between gap-3 p-3.5 bg-[var(--mn-ink-2)] hover:bg-[var(--mn-ink-3)] transition-colors text-left"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {coverSrc ? (
                    <img
                      src={coverSrc}
                      alt={formatVolumeHeading(vol)}
                      className="w-11 h-16 object-cover border border-[var(--mn-line)] shrink-0"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-11 h-16 border border-[var(--mn-line)] bg-[var(--mn-ink)] flex items-center justify-center shrink-0 text-[var(--mn-mute)]">
                      <BookOpen size={16} />
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-lg sm:text-xl text-[var(--mn-paper)] uppercase tracking-wide truncate">
                        {formatVolumeHeading(vol)}
                      </h3>
                      <span
                        className={`px-2 py-0.5 font-pixel text-[11px] uppercase border ${
                          isCompleted
                            ? 'border-[var(--mn-ok)] text-[var(--mn-ok)] bg-[var(--mn-ok)]/10'
                            : 'border-[var(--mn-yellow)] text-[var(--mn-yellow)] bg-[var(--mn-yellow)]/10'
                        }`}
                      >
                        {isCompleted ? 'FINALIZADO' : 'EM ANDAMENTO'}
                      </span>
                    </div>
                    <p className="font-body text-xs text-[var(--mn-mute)] tabular-nums">
                      {`${chapterCount} ${chapterCount === 1 ? 'capítulo' : 'capítulos'}`}
                    </p>
                  </div>
                </div>

                <span className="p-1.5 text-[var(--mn-mute)] shrink-0">
                  {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </span>
              </button>

              {isExpanded && (
                <div id={`volume-panel-${vol.id}`} className="border-t-2 border-[var(--mn-line)]">
                  {vol.chapters.length === 0 ? (
                    <p className="p-4 font-body text-xs text-[var(--mn-mute)]">
                      Nenhum capítulo publicado neste volume ainda.
                    </p>
                  ) : (
                    vol.chapters.map((chap) => {
                      const isLocked = isChapterEarlyAccess(chap) && !isMemberOf(work.authorId);
                      const isResumeTarget = resumeChapter?.id === chap.id && !chapterFinished;
                      const isRead =
                        (resumeChapter?.id === chap.id && chapterFinished) ||
                        (resumeChapter !== undefined && chap.number < resumeChapter.number);
                      const isNew =
                        !isResumeTarget &&
                        !isRead &&
                        !isLocked &&
                        isRecentRelease(chap.publicReleaseAt);
                      const typeLabel = chap.chapterType
                        ? CHAPTER_TYPE_BADGE[chap.chapterType]
                        : undefined;

                      return (
                        <div
                          key={chap.id}
                          onClick={() => onChapterClick(chap)}
                          className={`flex items-center justify-between p-3.5 border-b last:border-b-0 border-[var(--mn-line)] hover:bg-[var(--mn-ink-2)] cursor-pointer group transition-colors ${
                            isResumeTarget ? 'bg-[var(--mn-yellow)]/5' : ''
                          }`}
                        >
                          <div className="flex items-center gap-4 min-w-0">
                            <span className="font-display text-2xl text-[var(--mn-yellow)] tracking-tight w-12 text-center shrink-0 tabular-nums">
                              #{chap.number < 10 ? `0${chap.number}` : chap.number}
                            </span>

                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="font-display text-lg text-[var(--mn-paper)] group-hover:text-[var(--mn-yellow)] transition-colors uppercase truncate">
                                  {chap.title}
                                </h4>

                                {typeLabel && (
                                  <span className="px-1.5 py-0.5 font-pixel text-[10px] uppercase border border-[var(--mn-line)] text-[var(--mn-mute)] bg-[var(--mn-ink-2)]">
                                    {typeLabel}
                                  </span>
                                )}

                                {isResumeTarget && (
                                  <span className="px-2 py-0.5 font-pixel text-[10px] uppercase bg-[var(--mn-yellow)] text-[var(--mn-ink)] font-bold">
                                    Continuar de onde parou
                                  </span>
                                )}

                                {isRead && (
                                  <span className="px-1.5 py-0.5 font-pixel text-[10px] uppercase border border-[var(--mn-line)] text-[var(--mn-mute)] opacity-75">
                                    Lido
                                  </span>
                                )}

                                {isNew && (
                                  <span className="px-1.5 py-0.5 font-pixel text-[10px] uppercase border border-[var(--mn-ok)] text-[var(--mn-ok)] bg-[var(--mn-ok)]/10">
                                    Novo
                                  </span>
                                )}
                              </div>

                              <p className="font-body text-xs text-[var(--mn-mute)] tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1">
                                <span>
                                  {chap.format === 'PROSE'
                                    ? 'Light novel · prosa'
                                    : 'Mangá · páginas ilustradas'}
                                </span>
                                <span
                                  className="inline-flex items-center gap-1"
                                  title="Visualizações do capítulo"
                                >
                                  <Eye size={12} aria-hidden="true" />
                                  {Number(chap.views ?? 0).toLocaleString('pt-BR')}
                                </span>
                                <span
                                  className="inline-flex items-center gap-1"
                                  title="Curtidas do capítulo"
                                >
                                  <Heart size={12} aria-hidden="true" />
                                  {Number(chap.likes ?? 0).toLocaleString('pt-BR')}
                                </span>
                              </p>

                              {chap.isEarlyAccess && (
                                <p className="font-pixel text-[12px] uppercase text-[var(--mn-ok)]">
                                  {isLocked
                                    ? `LANÇAMENTO EM ${new Date(chap.publicReleaseAt).toLocaleDateString('pt-BR')} · ANTECIPADO PARA MEMBROS`
                                    : `LANÇAMENTO EM ${new Date(chap.publicReleaseAt).toLocaleDateString('pt-BR')}`}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            {chap.format !== 'PROSE' && (
                              <button
                                type="button"
                                onClick={(e) => onDownloadOffline(e, chap)}
                                title={
                                  offlineChapterIds.has(chap.id)
                                    ? 'Capítulo salvo para leitura offline (Clique para remover)'
                                    : user?.isVip
                                    ? 'Baixar capítulo para leitura offline'
                                    : 'Recurso exclusivo para assinantes VIP MangaNetWorking'
                                }
                                className={`p-1.5 border transition-all flex items-center gap-1.5 font-pixel text-[12px] uppercase ${
                                  offlineChapterIds.has(chap.id)
                                    ? 'border-[var(--mn-ok)] bg-[var(--mn-ok)]/10 text-[var(--mn-ok)]'
                                    : 'border-[var(--mn-line)] text-[var(--mn-mute)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)]'
                                }`}
                              >
                                {downloadingChapterId === chap.id ? (
                                  <Loader2 size={13} className="animate-spin text-[var(--mn-yellow)]" />
                                ) : offlineChapterIds.has(chap.id) ? (
                                  <>
                                    <CheckCircle2 size={13} />
                                    <span className="hidden sm:inline">OFFLINE</span>
                                  </>
                                ) : (
                                  <>
                                    <Download size={13} />
                                    <span className="hidden sm:inline">BAIXAR</span>
                                  </>
                                )}
                              </button>
                            )}

                            {isLocked ? (
                              <Sticker kind="members" />
                            ) : (
                              <span className="font-pixel text-[12px] text-[var(--mn-mute)] group-hover:text-[var(--mn-yellow)]">
                                LER →
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Botão de Denúncia Discreto */}
      <div className="pt-4 flex justify-end">
        <button
          type="button"
          onClick={() => openReport(work.id, work.title)}
          className="inline-flex items-center gap-1.5 font-body text-xs text-[var(--mn-mute)] hover:text-[var(--mn-red)] transition-colors"
        >
          <Flag size={13} />
          <span>DENUNCIAR ESTA OBRA</span>
        </button>
      </div>
    </section>
  );
}
