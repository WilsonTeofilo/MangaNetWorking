import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client';
import { Sparkles, Check, ShieldAlert, Smartphone } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../ui/Button';
import { useModals } from '../../context/ModalContext';
import { useAuth } from '../../context/AuthContext';
import { monetizationApi } from '../../api/monetizationApi';

export function VipModal() {
  const { vipData, closeVip } = useModals();
  const { user, createVipCheckout } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [isPriceLoading, setIsPriceLoading] = useState(false);
  const [priceBrl, setPriceBrl] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (vipData.isOpen && priceBrl === null) {
      setIsPriceLoading(true);
      monetizationApi.getVipPrice()
        .then((data) => {
          if (isMounted) {
            setPriceBrl(data.priceBrl);
            setIsPriceLoading(false);
          }
        })
        .catch(() => {
          if (isMounted) {
            setIsPriceLoading(false);
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [vipData.isOpen, priceBrl]);

  const handleSubscribe = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const checkoutResponse = await createVipCheckout();
      setPriceBrl(checkoutResponse.priceBrl);
      const checkout = new URL(checkoutResponse.checkoutUrl);
      if (checkout.protocol !== 'https:' || !/(^|\.)mercadopago\.com(\.br)?$/i.test(checkout.hostname)) {
        throw new Error('O servidor retornou um endereço de checkout inválido.');
      }
      window.location.assign(checkout.href);
    } catch (error) {
      setErrorMessage(error instanceof ApiError ? error.message : 'Não foi possível iniciar o checkout. Tente novamente.');
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen={vipData.isOpen}
      onClose={closeVip}
      title="ASSINATURA VIP"
      subtitle="Experiência MangaNetWorking Pura & Sem Anúncios"
    >
      <div className="space-y-5">
          {/* Preço e Destaque Oficial */}
          <div className="bg-[var(--mn-ink)] border-2 border-[var(--mn-yellow)] p-4 text-center shadow-[4px_4px_0_var(--mn-yellow)]">
            <span className="font-pixel text-[12px] uppercase tracking-widest text-[var(--mn-yellow)] block mb-1">
              PREMIUM GLOBAL DA PLATAFORMA
            </span>
            <div className="flex items-baseline justify-center gap-1">
              <span className="font-body text-sm font-bold text-[var(--mn-mute)]">R$</span>
              <span className={`font-display text-4xl font-bold text-[var(--mn-paper)] tabular-nums ${isPriceLoading ? 'animate-pulse opacity-75' : ''}`}>
                {priceBrl !== null
                  ? new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(priceBrl)
                  : '...'}
              </span>
              <span className="font-pixel text-[12px] text-[var(--mn-mute)]">/ 30 DIAS</span>
            </div>
            <span className="font-body text-[12px] text-[var(--mn-mute)] block mt-1">
              Cancele quando quiser · Pagamento via PIX ou Cartão
            </span>
          </div>

          {/* Vantagens Inclusas */}
          <div className="space-y-2">
            <h5 className="font-pixel text-[12px] uppercase tracking-wider text-[var(--mn-mute)]">
              VANTAGENS EXCLUSIVAS VIP:
            </h5>
            <ul className="space-y-2 text-xs font-body text-[var(--mn-paper)]">
              <li className="flex items-start gap-2">
                <Check size={14} className="text-[var(--mn-ok)] mt-0.5 shrink-0" />
                <span><strong>Zero Anúncios:</strong> Leitura 100% contínua sem nenhum banner ou interrupção publicitária.</span>
              </li>
              <li className="flex items-start gap-2">
                <Check size={14} className="text-[var(--mn-ok)] mt-0.5 shrink-0" />
                <span><strong>Selo VIP Cosmético:</strong> Destaque oficial dourado no seu avatar e nos comentários.</span>
              </li>
              <li className="flex items-start gap-2">
                <Smartphone size={14} className="text-[var(--mn-yellow)] mt-0.5 shrink-0" />
                <span><strong>Leitura Offline:</strong> assinantes VIP podem baixar capítulos no navegador (PWA) e ler sem internet. O download seguro dentro do app móvel chega na próxima fase.</span>
              </li>
            </ul>
          </div>

          {/* Alerta de Integridade Editorial (Respeito aos Criadores) */}
          <div className="bg-[var(--mn-ink-2)] border-2 border-[var(--mn-red)] p-3 text-left space-y-1">
            <div className="flex items-center gap-1.5 text-[var(--mn-red)] font-pixel text-[12px] uppercase font-bold">
              <ShieldAlert size={14} />
              <span>REGRA DE OURO EDITORIAL</span>
            </div>
            <p className="font-body text-[12px] text-[var(--mn-mute)] leading-relaxed">
              O VIP da plataforma <strong>NÃO dá acesso antecipado</strong> aos capítulos exclusivos de criadores. Para ler capítulos antecipados de um autor específico, apoie diretamente o <strong>Clube de Membros</strong> dele (com 83% de repasse líquido para o artista).
            </p>
          </div>

          {/* CTA de Assinatura */}
          <div className="pt-2">
            <Button
              variant="primary"
              onClick={handleSubscribe}
              disabled={isLoading || user.isVip}
              className="w-full !py-3 !text-base flex items-center justify-center gap-2"
            >
              <Sparkles size={16} />
              <span>{isLoading ? 'CONECTANDO AO MERCADO PAGO…' : user.isVip ? 'VOCÊ JÁ É ASSINANTE VIP' : `ASSINAR VIA CHECKOUT PRO${priceBrl === null ? '' : ` — ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(priceBrl)}`}`}</span>
            </Button>
            {errorMessage && <p role="alert" className="mt-3 text-sm text-[var(--mn-red)]">{errorMessage}</p>}
          </div>
      </div>
    </Modal>
  );
}
