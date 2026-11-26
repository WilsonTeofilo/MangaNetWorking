import { request } from './client';
import { VolumeStatus } from '../types';
import {
  ChapterSummaryDto,
  CommentLikeDto,
  CommentPageDto,
  VolumeSummaryDto,
  WorkCommentDto,
} from './workApiTypes';

/**
 * Endpoints de volumes e comentários de obras, reexportados via `workApi`.
 */
export const workVolumesCommentsApi = {
  /** Lista os volumes da obra com contagem de ilustrações e capítulos. */
  listVolumes(workId: string) {
    return request<VolumeSummaryDto[]>(`/works/${encodeURIComponent(workId)}/volumes`, {
      method: 'GET',
    });
  },

  /** Cria um novo volume na obra (Light Novel ou Mangá). */
  createVolume(
    workId: string,
    payload: { volumeNumber?: number; title?: string; coverUrl?: string } = {}
  ) {
    return request<VolumeSummaryDto>(`/works/${encodeURIComponent(workId)}/volumes`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  /** Atualiza título, capa ou status de um volume da obra. */
  updateVolume(
    workId: string,
    volumeId: string,
    payload: { title?: string; coverUrl?: string; status?: VolumeStatus }
  ) {
    return request<VolumeSummaryDto>(
      `/works/${encodeURIComponent(workId)}/volumes/${encodeURIComponent(volumeId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  /** Marca o volume como COMPLETED (capítulos existentes continuam editáveis). */
  completeVolume(workId: string, volumeId: string) {
    return request<VolumeSummaryDto>(
      `/works/${encodeURIComponent(workId)}/volumes/${encodeURIComponent(volumeId)}/complete`,
      { method: 'POST' }
    );
  },

  /** Move um capítulo existente para outro volume da mesma obra. */
  moveChapterToVolume(workId: string, chapterId: string, volumeId: string) {
    return request<ChapterSummaryDto>(
      `/works/${encodeURIComponent(workId)}/chapters/${encodeURIComponent(chapterId)}/volume`,
      {
        method: 'PATCH',
        body: JSON.stringify({ volumeId }),
      }
    );
  },

  /**
   * Comentários da obra: leitura pública, escrita por qualquer conta autenticada.
   * O username do autor sempre aparece; nome e avatar só são expostos quando o
   * perfil do autor está público (regra decidida no servidor).
   */
  listComments(
    workId: string,
    options: { chapterId?: string; page?: number; size?: number; sort?: 'top' | 'new' } = {}
  ) {
    const params = new URLSearchParams();
    if (options.chapterId) params.set('chapterId', options.chapterId);
    params.set('page', String(options.page ?? 0));
    params.set('size', String(options.size ?? 20));
    params.set('sort', options.sort ?? 'top');
    return request<CommentPageDto>(
      `/works/${encodeURIComponent(workId)}/comments?${params.toString()}`,
      { method: 'GET' }
    );
  },

  createComment(workId: string, body: string, chapterId?: string, parentId?: string) {
    return request<WorkCommentDto>(`/works/${encodeURIComponent(workId)}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, chapterId: chapterId ?? null, parentId: parentId ?? null }),
    });
  },

  editComment(workId: string, commentId: string, body: string) {
    return request<WorkCommentDto>(
      `/works/${encodeURIComponent(workId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'PUT', body: JSON.stringify({ body }) }
    );
  },

  deleteComment(workId: string, commentId: string) {
    return request<{ message: string }>(
      `/works/${encodeURIComponent(workId)}/comments/${encodeURIComponent(commentId)}`,
      { method: 'DELETE' }
    );
  },

  toggleCommentLike(workId: string, commentId: string) {
    return request<CommentLikeDto>(
      `/works/${encodeURIComponent(workId)}/comments/${encodeURIComponent(commentId)}/like`,
      { method: 'POST' }
    );
  },

  reportComment(workId: string, commentId: string, reason: string, details?: string) {
    return request<{ message: string }>(
      `/works/${encodeURIComponent(workId)}/comments/${encodeURIComponent(commentId)}/report`,
      { method: 'POST', body: JSON.stringify({ reason, details: details ?? null }) }
    );
  },
};
