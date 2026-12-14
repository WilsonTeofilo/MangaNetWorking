import { Trash2 } from 'lucide-react';
import { BetaReaderTokenSummary } from '../../../types';
import { Button } from '../../ui/Button';

interface BetaReaderTokenListProps {
  tokens: BetaReaderTokenSummary[];
  loading: boolean;
  confirmRevokeId: string | null;
  revokingId: string | null;
  formatExpiration: (iso: string) => string;
  onRequestRevoke: (tokenId: string | null) => void;
  onConfirmRevoke: (tokenId: string) => void;
}

export function BetaReaderTokenList({
  tokens,
  loading,
  confirmRevokeId,
  revokingId,
  formatExpiration,
  onRequestRevoke,
  onConfirmRevoke,
}: BetaReaderTokenListProps) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="font-pixel text-[11px] uppercase text-[var(--mn-mute)]">
          Links emitidos ({tokens.length})
        </p>
        {loading && (
          <span className="font-pixel text-[10px] uppercase text-[var(--mn-mute)]">
            Carregando...
          </span>
        )}
      </div>

      {!loading && tokens.length === 0 ? (
        <p className="font-body text-sm text-[var(--mn-mute)] border border-[var(--mn-line)] bg-[var(--mn-ink)] p-3">
          Nenhum link de Beta Reader ativo ou emitido para esta obra. Gere um link acima e copie-o
          na hora — por segurança, ele não pode ser exibido novamente depois.
        </p>
      ) : (
        <ul className="space-y-2">
          {tokens.map((token) => {
            const isConfirming = confirmRevokeId === token.tokenId;
            const isRevoking = revokingId === token.tokenId;
            return (
              <li
                key={token.tokenId}
                className="flex flex-wrap items-center justify-between gap-3 border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] px-3 py-2.5"
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-body text-sm text-[var(--mn-paper)]">
                    <span className="font-pixel text-[11px] text-[var(--mn-yellow)]">
                      #{token.chapterNumber} — {token.chapterTitle}
                    </span>
                    {token.expired && (
                      <span className="border border-[var(--mn-red)] px-1.5 py-0.5 font-pixel text-[9px] uppercase text-[var(--mn-red)]">
                        EXPIRADO
                      </span>
                    )}
                  </div>
                  <p className="font-body text-xs text-[var(--mn-mute)]">
                    Expira em: {formatExpiration(token.expiresAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {isConfirming ? (
                    <>
                      <Button
                        type="button"
                        variant="danger"
                        disabled={isRevoking}
                        onClick={() => onConfirmRevoke(token.tokenId)}
                        className="!min-h-[34px] !px-3 !text-xs"
                      >
                        {isRevoking ? 'REVOGANDO...' : 'CONFIRMAR'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        disabled={isRevoking}
                        onClick={() => onRequestRevoke(null)}
                        className="!min-h-[34px] !px-2 !text-xs"
                      >
                        CANCELAR
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => onRequestRevoke(token.tokenId)}
                      className="!min-h-[34px] !px-2.5 !text-xs text-[var(--mn-red)] hover:text-[var(--mn-red)]"
                    >
                      <Trash2 size={13} className="mr-1" />
                      REVOGAR
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
