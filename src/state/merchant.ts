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
}

interface MerchantStore {
  merchant: Merchant | null;
  setMerchant: (merchant: Merchant) => void;
  clearMerchant: () => void;
  addSaleKobo: (amountKobo: number) => void;
}

// Demo seed merchants — mirror of backend seed_demo.py
export const DEMO_MERCHANTS: Record<string, Merchant> = {
  '08000000001': {
    id: 'demo-1',
    name: 'Aisha Mohammed',
    phone: '08000000001',
    trustScore: 720,
    todaySalesKobo: 4500000, // NGN 45,000
    squadMerchantId: 'SBWCKYR7RP',
    loanEligible: true,
    loanLimitKobo: 10000000, // NGN 100,000
  },
  '08000000002': {
    id: 'demo-2',
    name: 'Tunde Adekunle',
    phone: '08000000002',
    trustScore: 0,
    todaySalesKobo: 0,
    squadMerchantId: 'SBWCKYR7RP',
    loanEligible: false,
    loanLimitKobo: 0,
  },
  '08000000003': {
    id: 'demo-3',
    name: 'Chioma Okafor',
    phone: '08000000003',
    trustScore: 880,
    todaySalesKobo: 12000000, // NGN 120,000
    squadMerchantId: 'SBWCKYR7RP',
    loanEligible: true,
    loanLimitKobo: 50000000, // NGN 500,000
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
