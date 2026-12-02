export type Genre = 
  | 'Ação'
  | 'Aventura'
  | 'Shonen'
  | 'Seinen'
  | 'Fantasia'
  | 'Sci-Fi'
  | 'Sobrenatural'
  | 'Mistério'
  | 'Drama'
  | 'Comédia';

export type ChapterType =
  | 'REGULAR'
  | 'DEBUT'
  | 'PROLOGUE'
  | 'SPECIAL'
  | 'ONESHOT_CHAPTER'
  | 'FRONTISPIECE'
  | 'INTERLUDE'
  | 'EPILOGUE'
  | 'AFTERWORD';

export type WorkPublicationType = 'SERIALIZED' | 'ONE_SHOT';

export type VolumeStatus = 'IN_PROGRESS' | 'COMPLETED';

export type ChapterVisibility = 'PRIVATE' | 'PUBLISHED';

export type ProseTheme = 'dark' | 'sepia' | 'light' | 'amoled';

export interface Chapter {
  id: string;
  workId: string;
  number: number;
  title: string;
  coverUrl?: string;
  pages: string[];
  createdAt: string; // ISO
  publicReleaseAt: string; // ISO when free users unlock it
  /** Verdadeiro enquanto o capitulo esta PROGRAMADO: so membros leem antes da data. */
  isEarlyAccess?: boolean;
  visibility?: ChapterVisibility;
  views: number;
  likes: number;
  /** Curtida do capítulo pelo leitor autenticado. */
  likedByMe?: boolean;
  commentsCount: number;
  format?: 'IMAGE_PAGES' | 'PROSE';
  chapterType?: ChapterType;
  volumeId?: string;
  content?: string;
  blocksJson?: string;
  authorNoteTop?: string;
  authorNoteBottom?: string;
}

export interface VolumeSummary {
  id: string;
  volumeNumber: number;
  title: string;
  coverUrl?: string;
  status: VolumeStatus;
  illustrationCount: number;
  maxIllustrations: number;
  chapters: Chapter[];
  /** Total de páginas publicadas (mangá). */
  pageCount?: number;
  /** Piso para finalizar o volume de mangá (140). */
  minPagesToComplete?: number;
  /** Teto de páginas do volume de mangá (250). */
  maxPages?: number;
}

export interface CreatorMission {
  id: string;
  title: string;
  description: string;
  progress: number;
  target: number;
  completed: boolean;
  boostRewardMul: number; // e.g. 1.5x
  boostRewardHours: number; // e.g. 48h
}

export interface Creator {
  id: string;
  name: string;
  handle: string;
  avatarUrl: string;
  bio: string;
  pixKey: string;
  pixKeyType: 'cpf' | 'email' | 'telefone' | 'aleatoria';
  documentCpf: string;
  membershipPriceBrl: number; // Creator sets between 7.99 and 45.99
  monthlyMembersCount: number;
  totalDonationsBrl: number;
  walletBalanceBrl: number; // 83% net available for PIX payout
  pendingPayoutsBrl: number;
  worksCount: number;
  verified: boolean;
  // Algorithmic Engagement Boost (MangaTeofilo missions reward):
  engagementBoostMul: number; // e.g. 1.0 (normal) to 2.2 (active boost)
  engagementBoostUntil?: string; // ISO date
  missions: CreatorMission[];
}

export interface Work {
  id: string;
  slug: string;
  title: string;
  originalTitle?: string;
  authorId: string;
  authorName: string;
  coverUrl: string;
  bannerUrl: string;
  synopsis: string;
  genres: Genre[];
  status: 'ongoing' | 'completed' | 'hiatus';
  format?: 'MANGA' | 'LIGHT_NOVEL';
  publicationType?: WorkPublicationType;
  totalChapters: number;
  totalViews: number;
  /** Soma das curtidas reais dos capítulos; não há curtida direta da obra. */
  totalLikes: number;
  /** Leitores que favoritaram a obra na biblioteca (estrela). */
  totalFavorites?: number;
  totalComments: number;
  rating: number;
  updatedAt: string; // ISO
  chapters?: Chapter[];
  volumes?: VolumeSummary[];
  // Algorithmic computed properties
  discoveryScore?: number;
  trendingScore?: number;
  isFreshRelease?: boolean;
  activeBoostMul?: number;
}

export interface Donation {
  id: string;
  workId?: string;
  chapterId?: string;
  creatorId: string;
  donorName: string;
  donorEmail?: string;
  amountBrl: number;
  platformFeeBrl: number; // 17%
  creatorNetBrl: number; // 83%
  message?: string;
  paymentMethod: 'pix' | 'cartao';
  status: 'approved' | 'pending';
  createdAt: string;
}

export interface MembershipSubscription {
  creatorId: string;
  priceBrl: number;
  startedAt: string;
  expiresAt: string;
  status: 'active' | 'cancelled';
}

export interface UserProfile {
  /** Identificador público e segunda via de login (único e imutável). */
  username?: string;
  /** Sexo declarado no perfil. */
  sex?: 'MASCULINO' | 'FEMININO' | 'OUTRO' | 'NAO_INFORMADO';
  /** Perfil visível para outras pessoas. */
  profilePublic?: boolean;
  /** O titular ja configurou o perfil (foto/visibilidade): o primeiro acesso nao repete. */
  profileOnboardingCompleted?: boolean;
  uid: string;
  name: string;
  email: string;
  avatarUrl: string;
  isCreator: boolean;
  isModerator?: boolean;
  isOwner?: boolean;
  creatorId?: string;
  /** Handle público do autor (@). */
  creatorHandle?: string;
  isVip?: boolean;
  vipExpiresAt?: string;
  privacyConsentRequired?: boolean;
  privacyPolicyVersion?: string;
  activeMemberships: Record<string, MembershipSubscription>; // creatorId -> subscription
  favorites: string[]; // workIds
}

export interface ReadingProgress {
  workId: string;
  workTitle: string;
  chapterId: string;
  chapterNumber: number;
  page: number;
  coverUrl: string;
  updatedAt: string;
}

export type ReportReason =
  | 'COPYRIGHT_PIRACY'
  | 'PORNOGRAPHY_HENTAI'
  | 'PLAGIARISM'
  | 'ABUSIVE_CONTENT'
  | 'OTHER';

export interface ReportPayload {
  workId: string;
  chapterId?: string;
  reason: ReportReason;
  description: string;
  reporterEmail?: string;
}

export interface BetaReaderTokenResponse {
  tokenId: string;
  chapterNumber: number;
  readerUrl: string;
  expiresAt: string;
}

export interface BetaReaderTokenSummary {
  tokenId: string;
  chapterNumber: number;
  chapterTitle: string;
  expiresAt: string;
  expired: boolean;
}

export type StoryBibleCategory =
  | 'CHARACTER'
  | 'WORLD'
  | 'MAGIC_SYSTEM'
  | 'TIMELINE'
  | 'OTHER';

export interface StoryBibleNote {
  id: string;
  title: string;
  content: string;
  category: StoryBibleCategory;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStoryBibleNote {
  title: string;
  content: string;
  category: StoryBibleCategory;
}
