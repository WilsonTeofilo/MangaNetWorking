/**
 * Owner API — endpoints exclusivos para ROLE_OWNER.
 */

import { ApiError } from './client';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

// ─── Types ───────────────────────────────────────────────────────────────────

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

// ─── API calls ───────────────────────────────────────────────────────────────

async function apiFetch<T>(url: string): Promise<T> {
  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError(res.status, data?.message || res.statusText, data);
  }
  return res.json() as Promise<T>;
}

export const ownerApi = {
  /**
   * Busca candidatos à Premiação Semestral.
   * @param semester Ex: "2026-S1" | "2026-S2"
   * @param limit    Quantidade por formato (1–10, default: 3)
   */
  getAwardsCandidates(semester: string, limit = 3): Promise<AwardsCandidatesResponse> {
    const params = new URLSearchParams({ semester, limit: String(limit) });
    return apiFetch<AwardsCandidatesResponse>(
      `${API_BASE}/owner/awards/candidates?${params.toString()}`
    );
  },
};
