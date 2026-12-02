/**
 * Owner API — endpoints exclusivos para ROLE_OWNER.
 */

import { request } from './client';

export interface AwardsCandidateItem {
  workId: string;
  slug: string;
  title: string;
  authorHandle: string;
  totalViews: number;
  totalLikes: number;
  totalFavorites: number;
  totalChapters: number;
  reportCount: number;
}

export interface AwardsCandidatesResponse {
  semester: string;
  topManga: AwardsCandidateItem[];
  topLightNovel: AwardsCandidateItem[];
}

export const ownerApi = {
  /**
   * Busca candidatos à Premiação Semestral.
   * @param semester Ex: "2026-S1" | "2026-S2"
   * @param limit    Quantidade por formato (1–10, default: 3)
   */
  getAwardsCandidates(semester: string, limit = 3, signal?: AbortSignal): Promise<AwardsCandidatesResponse> {
    const params = new URLSearchParams({ semester, limit: String(limit) });
    return request<AwardsCandidatesResponse>(`/owner/awards/candidates?${params.toString()}`, {
      method: 'GET',
      signal,
    });
  },
};
