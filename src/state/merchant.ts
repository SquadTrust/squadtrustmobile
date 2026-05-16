import {create} from 'zustand';

export interface Merchant {
  id: string;
  name: string;
  phone: string;
  trustScore: number;
  todaySalesKobo: number;
  squadMerchantId: string;
  loanEligible: boolean;
  loanLimitKobo: number;
  terminalId?: string;
}

interface MerchantStore {
  merchant: Merchant | null;
  setMerchant: (merchant: Merchant) => void;
  clearMerchant: () => void;
  addSaleKobo: (amountKobo: number) => void;
}

// Demo seed merchants — phones match backend scripts/seed_demo.py exactly
export const DEMO_MERCHANTS: Record<string, Merchant> = {
  '08023456789': {
    id: 'demo-1',
    name: 'Aisha Mohammed',
    phone: '08023456789',
    trustScore: 720,
    todaySalesKobo: 4500000, // ₦45,000
    squadMerchantId: 'SBWCKYR7RP',
    loanEligible: true,
    loanLimitKobo: 10000000, // ₦100,000
  },
  '08134567890': {
    id: 'demo-2',
    name: 'Tunde Adekunle',
    phone: '08134567890',
    trustScore: 0,
    todaySalesKobo: 0,
    squadMerchantId: 'SBWCKYR7RP',
    loanEligible: false,
    loanLimitKobo: 0,
  },
  '08045678901': {
    id: 'demo-3',
    name: 'Chioma Okafor',
    phone: '08045678901',
    trustScore: 880,
    todaySalesKobo: 12000000, // ₦120,000
    squadMerchantId: 'SBWCKYR7RP',
    loanEligible: true,
    loanLimitKobo: 50000000, // ₦500,000
  },
};

export const useMerchantStore = create<MerchantStore>(set => ({
  merchant: null,
  setMerchant: merchant => set({merchant}),
  clearMerchant: () => set({merchant: null}),
  addSaleKobo: amountKobo =>
    set(state =>
      state.merchant
        ? {
            merchant: {
              ...state.merchant,
              todaySalesKobo: state.merchant.todaySalesKobo + amountKobo,
            },
          }
        : state,
    ),
}));
