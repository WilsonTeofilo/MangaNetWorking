import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Flag } from 'lucide-react';
import { Work, Chapter, VolumeSummary } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useModals } from '../../context/ModalContext';
import { VolumeAccordionItem } from './VolumeAccordionItem';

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

  const isMember = isMemberOf(work.authorId);
  const isUserVip = Boolean(user?.isVip);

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
        {resolvedVolumes.map((vol) => (
          <VolumeAccordionItem
            key={vol.id}
            volume={vol}
            workFormat={work.format}
            workCoverUrl={work.coverUrl}
            isExpanded={expandedVolumeIds.has(vol.id)}
            onToggle={toggleVolume}
            resumeChapter={resumeChapter}
            chapterFinished={chapterFinished}
            isMember={isMember}
            isUserVip={isUserVip}
            onChapterClick={onChapterClick}
            offlineChapterIds={offlineChapterIds}
            downloadingChapterId={downloadingChapterId}
            onDownloadOffline={onDownloadOffline}
          />
        ))}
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
