import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Link2, Loader2, ShieldAlert } from 'lucide-react';
import { betaReaderApi } from '../../../api/betaReaderApi';
import { BetaReaderTokenResponse, BetaReaderTokenSummary, ChapterVisibility } from '../../../types';
import { Button } from '../../ui/Button';
import { BetaReaderTokenList } from './BetaReaderTokenList';

export interface BetaReaderChapterOption {
  chapterNumber: number;
  title: string;
  visibility?: ChapterVisibility;
}

interface BetaReaderTokenPanelProps {
  workId: string;
  chapters: BetaReaderChapterOption[];
}

function formatExpiration(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function resolveFullReaderUrl(readerUrl: string): string {
  if (typeof window === 'undefined') return readerUrl;
  if (readerUrl.startsWith('http://') || readerUrl.startsWith('https://')) return readerUrl;
  const normalized = readerUrl.startsWith('/') ? readerUrl : `/${readerUrl}`;
  return `${window.location.origin}${normalized}`;
}

export function BetaReaderTokenPanel({ workId, chapters }: BetaReaderTokenPanelProps) {
  const [tokens, setTokens] = useState<BetaReaderTokenSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedChapter, setSelectedChapter] = useState<number | ''>(
    chapters[0]?.chapterNumber ?? ''
  );
  const [generating, setGenerating] = useState(false);
  const [createdToken, setCreatedToken] = useState<BetaReaderTokenResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const linkInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSelectedChapter((current) => {
      if (current !== '' && chapters.some((c) => c.chapterNumber === current)) return current;
      return chapters[0]?.chapterNumber ?? '';
    });
  }, [chapters]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setCreatedToken(null);
    setConfirmRevokeId(null);

    betaReaderApi
      .listTokens(workId)
      .then((list) => {
        if (active) setTokens(list);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Não foi possível carregar os links beta.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workId]);

  const handleGenerate = async () => {
    if (selectedChapter === '' || generating) return;
    setGenerating(true);
    setError(null);
    setCopied(false);
    try {
      const created = await betaReaderApi.generateToken(workId, Number(selectedChapter));
      setCreatedToken(created);
      const updatedList = await betaReaderApi.listTokens(workId);
      setTokens(updatedList);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível gerar o link de Beta Reader.'
      );
    } finally {
      setGenerating(false);
    }
  };

  const fullCreatedUrl = createdToken ? resolveFullReaderUrl(createdToken.readerUrl) : '';
  const selectedChapterOption = chapters.find((c) => c.chapterNumber === selectedChapter);

  const handleCopy = async () => {
    if (!fullCreatedUrl) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(fullCreatedUrl);
      } else {
        // Fallback para navegadores/contextos sem Clipboard API.
        const input = linkInputRef.current;
        if (!input) throw new Error('Campo do link indisponível.');
        input.focus();
        input.select();
        if (!document.execCommand('copy')) throw new Error('Cópia não suportada.');
      }
      setCopied(true);
    } catch {
      setError(
        'Não foi possível copiar automaticamente. Selecione o link no campo acima e copie com Ctrl+C.'
      );
    }
  };

  const handleRevoke = async (tokenId: string) => {
    setRevokingId(tokenId);
    setError(null);
    try {
      await betaReaderApi.revokeToken(workId, tokenId);
      setTokens((current) => current.filter((item) => item.tokenId !== tokenId));
      if (createdToken?.tokenId === tokenId) setCreatedToken(null);
      setConfirmRevokeId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível revogar o link.');
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <section
      aria-label="Links de Beta Reader"
      className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-4 sm:p-5 space-y-4"
    >
      <div>
        <p className="font-pixel text-[11px] uppercase tracking-wider text-[var(--mn-yellow)] flex items-center gap-2">
          <Link2 size={14} aria-hidden="true" />
          Beta Reader (48h)
        </p>
        <p className="font-body text-sm text-[var(--mn-mute)] mt-1">
          Gere links privados de revisão com validade de 48 horas. Quem tiver o link lê o capítulo sem precisar de login ou assinatura.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 border-2 border-[var(--mn-red)] bg-[var(--mn-ink)] p-3 font-body text-sm text-[var(--mn-paper)]"
        >
          <ShieldAlert size={16} className="text-[var(--mn-red)] shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {chapters.length === 0 ? (
        <p className="font-body text-sm text-[var(--mn-mute)] border border-dashed border-[var(--mn-line)] p-3 bg-[var(--mn-ink)]">
          Publique ou salve pelo menos um capítulo nesta obra para gerar links de Beta Reader.
        </p>
      ) : (
        <div className="flex flex-wrap items-end gap-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-3">
          <label className="flex-1 min-w-[220px] space-y-1">
            <span className="block font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
              Capítulo para revisão
            </span>
            <select
              aria-label="Capítulo para gerar link beta"
              value={selectedChapter}
              onChange={(e) =>
                setSelectedChapter(e.target.value === '' ? '' : Number(e.target.value))
              }
              className="w-full bg-[var(--mn-ink-2)] border-2 border-[var(--mn-line)] px-3 py-2 font-body text-sm text-[var(--mn-paper)] focus:outline-none focus:border-[var(--mn-yellow)]"
            >
              {chapters.map((ch) => (
                <option key={ch.chapterNumber} value={ch.chapterNumber}>
                  #{ch.chapterNumber} — {ch.title}{ch.visibility === 'PRIVATE' ? ' (Privado)' : ''}
                </option>
              ))}
            </select>
            {selectedChapterOption && (
              <span className="block font-body text-[11px] text-[var(--mn-mute)]">
                {selectedChapterOption.visibility === 'PRIVATE'
                  ? 'Capítulo privado: o leitor só consegue abrir por este link.'
                  : 'Capítulo já público: o link abre o capítulo sem login, útil para revisão fora do app.'}
              </span>
            )}
          </label>

          <Button
            type="button"
            variant="primary"
            disabled={generating || selectedChapter === ''}
            onClick={() => void handleGenerate()}
          >
            {generating ? (
              <>
                <Loader2 size={15} className="mr-2 animate-spin" />
                GERANDO...
              </>
            ) : (
              <>
                <Link2 size={15} className="mr-2" />
                GERAR LINK BETA
              </>
            )}
          </Button>
        </div>
      )}

      {createdToken && (
        <div role="status" className="border-2 border-[var(--mn-ok)] bg-[var(--mn-ink)] p-3.5 space-y-2">
          <p className="font-pixel text-[10px] uppercase text-[var(--mn-ok)]">
            Link Beta gerado para o capítulo #{createdToken.chapterNumber} · Expira em{' '}
            {formatExpiration(createdToken.expiresAt)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={linkInputRef}
              type="text"
              readOnly
              aria-label="Link completo do Beta Reader"
              value={fullCreatedUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-[220px] bg-[var(--mn-ink-2)] border border-[var(--mn-line)] px-3 py-2 font-body text-xs text-[var(--mn-paper)] select-all"
            />
            <Button
              type="button"
              variant="secondary"
              onClick={() => void handleCopy()}
              className="!min-h-[38px] !px-3 !text-xs"
            >
              {copied ? (
                <>
                  <Check size={14} className="mr-1.5 text-[var(--mn-ok)]" />
                  LINK COPIADO
                </>
              ) : (
                <>
                  <Copy size={14} className="mr-1.5" />
                  COPIAR LINK
                </>
              )}
            </Button>
            <a
              href={fullCreatedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 border-2 border-[var(--mn-line)] px-3 py-2 font-pixel text-[11px] uppercase text-[var(--mn-paper)] hover:border-[var(--mn-yellow)] hover:text-[var(--mn-yellow)]"
            >
              <ExternalLink size={13} aria-hidden="true" /> ABRIR
            </a>
          </div>
          <p className="font-body text-[11px] text-[var(--mn-yellow)]">
            Copie ou abra o link agora: por segurança, ele não é armazenado e não poderá ser exibido
            novamente depois que você sair desta tela.
          </p>
        </div>
      )}

      <BetaReaderTokenList
        tokens={tokens}
        loading={loading}
        confirmRevokeId={confirmRevokeId}
        revokingId={revokingId}
        formatExpiration={formatExpiration}
        onRequestRevoke={setConfirmRevokeId}
        onConfirmRevoke={(id) => void handleRevoke(id)}
      />
    </section>
  );
}
