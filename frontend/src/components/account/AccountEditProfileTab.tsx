import { useEffect, useState } from 'react';
import { Check, Instagram, Link2, UserPlus, Youtube } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { creatorApi } from '../../api/creatorApi';
import { userApi } from '../../api/authApi';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';

export interface AccountEditProfileTabProps {
  onBecomeWriter?: () => void;
  onSaved?: () => void;
}

/**
 * Edição da identidade pública, centralizada em "Minha Conta".
 *
 * - Leitor: nome de exibição.
 * - Escritor: nome, bio e os vínculos oficiais (Instagram, YouTube, portfólio),
 *   que são exatamente o que o leitor vê na página pública do autor.
 *
 * O avatar e o acesso ao perfil público ficam logo acima no cabeçalho unificado.
 */
export function AccountEditProfileTab({
  onBecomeWriter,
  onSaved,
}: AccountEditProfileTabProps) {
  const { user, refreshSession } = useAuth();
  const isCreator = Boolean(user.isCreator);

  const [name, setName] = useState(user.name ?? '');
  const [bio, setBio] = useState('');
  const [instagramUrl, setInstagramUrl] = useState('');
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [loadingLinks, setLoadingLinks] = useState(isCreator);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name ?? '');
  }, [user.name]);

  // Os vínculos sociais vivem no perfil de escritor; leitores não têm esse bloco.
  useEffect(() => {
    if (!isCreator) {
      setLoadingLinks(false);
      return;
    }
    let active = true;
    setLoadingLinks(true);
    creatorApi
      .getWorkspace()
      .then((workspace) => {
        if (!active) return;
        setBio(workspace.bio ?? '');
        setInstagramUrl(workspace.instagramUrl ?? '');
        setYoutubeUrl(workspace.youtubeUrl ?? '');
        setPortfolioUrl(workspace.portfolioUrl ?? '');
      })
      .catch(() => {
        if (active) setError('Não foi possível carregar seus vínculos sociais agora.');
      })
      .finally(() => {
        if (active) setLoadingLinks(false);
      });
    return () => {
      active = false;
    };
  }, [isCreator]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);

    const cleanName = name.trim();
    if (cleanName.length < 2) {
      setError('Informe um nome com pelo menos 2 caracteres.');
      return;
    }

    const links = [instagramUrl, youtubeUrl, portfolioUrl].filter((value) => value.trim().length > 0);
    if (isCreator && links.length === 0) {
      setError('Informe pelo menos um vínculo oficial (Instagram, YouTube ou portfólio).');
      return;
    }

    setSaving(true);
    try {
      if (isCreator) {
        await creatorApi.updateProfile({
          name: cleanName,
          bio: bio.trim(),
          instagramUrl: instagramUrl.trim(),
          youtubeUrl: youtubeUrl.trim(),
          portfolioUrl: portfolioUrl.trim(),
        });
      } else {
        await userApi.updateProfile({ name: cleanName });
      }
      await refreshSession();
      setMessage('Perfil atualizado. As mudanças já valem na sua página pública.');
      onSaved?.();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Não foi possível salvar o perfil.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink-2)] p-6 sm:p-8 space-y-6"
    >
      <div className="border-b-2 border-[var(--mn-line)] pb-4">
        <h2 className="font-display text-xl sm:text-2xl text-[var(--mn-paper)] uppercase tracking-wide">
          {isCreator ? 'PERFIL PÚBLICO & REDES SOCIAIS' : 'PERFIL DE LEITOR'}
        </h2>
        <p className="font-body text-xs text-[var(--mn-mute)] mt-1">
          {isCreator
            ? 'Edite seu nome artístico, biografia e links sociais (YouTube, Instagram, portfólio) exibidos na sua página pública.'
            : 'Defina como seu nome aparece na plataforma.'}
        </p>
      </div>

      <Field
        label="NOME DE EXIBIÇÃO"
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="Como você assina suas obras"
        maxLength={100}
        helperText="É o nome que aparece no seu perfil e nas obras."
      />

      {isCreator && (
        <>
          <div className="space-y-1.5">
            <label
              htmlFor="account-bio"
              className="font-body text-xs sm:text-sm font-semibold text-[var(--mn-paper)] uppercase block"
            >
              BIOGRAFIA
            </label>
            <textarea
              id="account-bio"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Apresente-se aos leitores e conte sobre seus projetos…"
              className="w-full p-3 bg-[var(--mn-ink)] text-[var(--mn-paper)] font-body text-sm border-2 border-[var(--mn-line)] focus:border-[var(--mn-yellow)] outline-none"
            />
            <p className="font-body text-[11px] text-[var(--mn-mute)] text-right">
              {bio.length} / 500
            </p>
          </div>

          <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-4 sm:p-5 space-y-3">
            <div className="flex items-start gap-2">
              <Link2 size={16} className="text-[var(--mn-yellow)] mt-0.5 shrink-0" />
              <div>
                <h3 className="font-display text-sm text-[var(--mn-paper)] uppercase tracking-wide">
                  VÍNCULOS SOCIAIS
                </h3>
                <p className="font-body text-xs text-[var(--mn-mute)] mt-0.5">
                  Pelo menos um link oficial é obrigatório. É a identidade externa que o leitor vê
                  no seu perfil.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              <Field
                label="INSTAGRAM"
                value={instagramUrl}
                onChange={(event) => setInstagramUrl(event.target.value)}
                placeholder="https://instagram.com/..."
                disabled={loadingLinks}
              />
              <Field
                label="YOUTUBE"
                value={youtubeUrl}
                onChange={(event) => setYoutubeUrl(event.target.value)}
                placeholder="https://youtube.com/@..."
                disabled={loadingLinks}
              />
              <Field
                label="PORTFÓLIO"
                value={portfolioUrl}
                onChange={(event) => setPortfolioUrl(event.target.value)}
                placeholder="https://behance.net/..."
                disabled={loadingLinks}
              />
            </div>

            {(instagramUrl || youtubeUrl || portfolioUrl) && (
              <div className="flex flex-wrap gap-3 pt-1">
                {instagramUrl && (
                  <span className="inline-flex items-center gap-1 font-body text-[11px] text-[var(--mn-mute)]">
                    <Instagram size={12} className="text-[var(--mn-yellow)]" /> Instagram
                  </span>
                )}
                {youtubeUrl && (
                  <span className="inline-flex items-center gap-1 font-body text-[11px] text-[var(--mn-mute)]">
                    <Youtube size={12} className="text-[var(--mn-yellow)]" /> YouTube
                  </span>
                )}
                {portfolioUrl && (
                  <span className="inline-flex items-center gap-1 font-body text-[11px] text-[var(--mn-mute)]">
                    <Link2 size={12} className="text-[var(--mn-yellow)]" /> Portfólio
                  </span>
                )}
              </div>
            )}
          </div>
        </>
      )}

      {!isCreator && onBecomeWriter && (
        <div className="border-2 border-[var(--mn-line)] bg-[var(--mn-ink)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="font-body text-xs text-[var(--mn-mute)]">
            Quer publicar mangá ou light novel? O perfil de escritor usa seus vínculos sociais como
            identidade pública.
          </p>
          <Button type="button" variant="ghost" onClick={onBecomeWriter}>
            <UserPlus size={14} /> QUERO PUBLICAR
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <Button
          type="submit"
          variant="primary"
          disabled={saving || (isCreator && loadingLinks)}
          className="!px-6 !py-2.5 font-display text-sm tracking-wider uppercase"
        >
          {saving ? 'SALVANDO…' : 'SALVAR PERFIL'}
        </Button>

        {message && (
          <div
            role="status"
            className="flex items-center gap-2 border-2 border-[var(--mn-ok)] bg-[var(--mn-ink)] px-4 py-2 font-pixel text-xs text-[var(--mn-ok)]"
          >
            <Check size={14} />
            <span>{message}</span>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="font-pixel text-xs text-[var(--mn-red)] uppercase">
          {error}
        </p>
      )}
    </form>
  );
}
