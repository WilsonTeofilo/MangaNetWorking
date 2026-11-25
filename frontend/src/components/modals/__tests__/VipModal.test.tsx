import { describe, it, expect, vi, beforeEach, afterEach, beforeAll } from 'vitest';
import { act } from 'react';
import { createRoot, Root } from 'react-dom/client';
import { VipModal } from '../VipModal';
import { monetizationApi } from '../../../api/monetizationApi';

beforeAll(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});

let mockModalState = { isOpen: true };
const mockCloseVip = vi.fn();
let mockUser = {
  uid: 'user-123',
  name: 'Leitor Teste',
  email: 'leitor@test.com',
  isVip: false,
};
const mockCreateVipCheckout = vi.fn().mockResolvedValue({
  checkoutUrl: 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=123',
  priceBrl: 14.90,
});

vi.mock('../../../context/ModalContext', () => ({
  useModals: () => ({
    vipData: mockModalState,
    closeVip: mockCloseVip,
  }),
}));

vi.mock('../../../context/AuthContext', () => ({
  useAuth: () => ({
    user: mockUser,
    createVipCheckout: mockCreateVipCheckout,
  }),
}));

describe('VipModal (TASK-128 Preço Dinâmico & UX)', () => {
  let container: HTMLDivElement | null = null;
  let root: Root | null = null;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    mockModalState = { isOpen: true };
    mockUser = {
      uid: 'user-123',
      name: 'Leitor Teste',
      email: 'leitor@test.com',
      isVip: false,
    };
    vi.clearAllMocks();
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    if (container) {
      container.remove();
      container = null;
    }
    vi.restoreAllMocks();
  });

  it('renders loading state ("...") immediately without showing any persistent travessão "—"', async () => {
    let resolvePrice: (val: any) => void = () => {};
    const pendingPromise = new Promise<{ priceBrl: number }>((resolve) => {
      resolvePrice = resolve;
    });
    vi.spyOn(monetizationApi, 'getVipPrice').mockReturnValue(pendingPromise);

    await act(async () => {
      root?.render(<VipModal />);
    });

    // Enquanto carrega, exibe o indicador leve "..."
    expect(container?.textContent).toContain('...');
    // Não pode conter o travessão "—" no valor do preço
    expect(container?.textContent).not.toContain('—');

    // Limpa a promise pendente
    await act(async () => {
      resolvePrice({ priceBrl: 14.90 });
    });
  });

  it('fetches VIP price dynamically and displays formatted price in BRL on open', async () => {
    const getVipPriceSpy = vi.spyOn(monetizationApi, 'getVipPrice').mockResolvedValue({
      priceBrl: 14.90,
    });

    await act(async () => {
      root?.render(<VipModal />);
    });

    expect(getVipPriceSpy).toHaveBeenCalledTimes(1);

    // Exibe o preço formatado em pt-BR (14,90) no card principal
    expect(container?.textContent).toContain('14,90');
    // Exibe o preço formatado no botão CTA de checkout
    expect(container?.textContent).toMatch(/ASSINAR VIA CHECKOUT PRO\s*—\s*R\$\s*14,90/);
    // Elimina completamente o travessão "—" isolado de ausência de preço
    expect(container?.querySelector('.font-display')?.textContent?.trim()).toBe('14,90');
  });

  it('handles price fetch failure gracefully without breaking the modal UI', async () => {
    vi.spyOn(monetizationApi, 'getVipPrice').mockRejectedValue(new Error('Falha de conexão'));

    await act(async () => {
      root?.render(<VipModal />);
    });

    // O modal deve continuar visível e utilizável
    expect(container?.textContent).toContain('ASSINATURA VIP');
    expect(container?.textContent).toContain('ASSINAR VIA CHECKOUT PRO');
  });

  it('does not render or query API when vipData.isOpen is false', async () => {
    mockModalState = { isOpen: false };
    const getVipPriceSpy = vi.spyOn(monetizationApi, 'getVipPrice');

    await act(async () => {
      root?.render(<VipModal />);
    });

    expect(getVipPriceSpy).not.toHaveBeenCalled();
    expect(container?.innerHTML).toBe('');
  });

  it('executes checkout flow and redirects to Mercado Pago on click', async () => {
    vi.spyOn(monetizationApi, 'getVipPrice').mockResolvedValue({ priceBrl: 14.90 });

    const assignMock = vi.fn();
    delete (window as any).location;
    window.location = { assign: assignMock } as any;

    await act(async () => {
      root?.render(<VipModal />);
    });

    const button = container?.querySelector('button[class*="bg-[var(--mn-yellow)]"]') as HTMLButtonElement;
    expect(button).toBeTruthy();

    await act(async () => {
      button.click();
    });

    expect(mockCreateVipCheckout).toHaveBeenCalledTimes(1);
    expect(assignMock).toHaveBeenCalledWith('https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=123');
  });

  it('disables button when user is already a VIP subscriber', async () => {
    mockUser.isVip = true;
    vi.spyOn(monetizationApi, 'getVipPrice').mockResolvedValue({ priceBrl: 14.90 });

    await act(async () => {
      root?.render(<VipModal />);
    });

    expect(container?.textContent).toContain('VOCÊ JÁ É ASSINANTE VIP');
    const button = container?.querySelector('button[class*="bg-[var(--mn-yellow)]"]') as HTMLButtonElement;
    expect(button?.disabled).toBe(true);
  });
});
