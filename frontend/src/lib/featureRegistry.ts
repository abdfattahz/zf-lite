export interface FeatureDef {
  id: string;
  label: string;
  labelBm: string;
  icon: string;
  iconFill: boolean;
  colorClass: string;
  textColorClass: string;
  basePriority: number;
  category: 'core' | 'payments' | 'wallet' | 'transport' | 'lifestyle' | 'finance' | 'services';
  intentId?: string;
}

export const FEATURE_REGISTRY: FeatureDef[] = [
  { id: 'apply', label: 'Apply', labelBm: 'Permohonan', icon: 'assignment', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 0, category: 'services' },
  { id: 'transfer', label: 'Transfer', labelBm: 'Pindahan', icon: 'send', iconFill: true, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 100, category: 'core' },
  { id: 'cashflow', label: 'Cash flow', labelBm: 'Aliran Wang', icon: 'pie_chart', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 100, category: 'core' },
  { id: 'pay', label: 'Pay', labelBm: 'Bayar', icon: 'qr_code_scanner', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 50, category: 'payments' },
  { id: 'add_money', label: 'Add Money', labelBm: 'Tambah Wang', icon: 'add_circle', iconFill: true, colorClass: 'bg-amber-50', textColorClass: 'text-secondary', basePriority: 50, category: 'wallet' },
  { id: 'parking', label: 'Parking', labelBm: 'Parking', icon: 'local_parking', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 0, category: 'payments', intentId: 'parking_payment' },
  { id: 'food_order', label: 'Food', labelBm: 'Makanan', icon: 'restaurant', iconFill: false, colorClass: 'bg-green-50', textColorClass: 'text-tertiary', basePriority: 0, category: 'lifestyle', intentId: 'food_order' },
  { id: 'transit', label: 'Transit', labelBm: 'Transit', icon: 'train', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 0, category: 'transport', intentId: 'transit' },
  { id: 'topup', label: 'Top Up', labelBm: 'Tambah Nilai', icon: 'account_balance_wallet', iconFill: true, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 0, category: 'wallet', intentId: 'wallet_topup' },
  { id: 'cards', label: 'Cards', labelBm: 'Kad', icon: 'credit_card', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 0, category: 'wallet' },
  { id: 'healthcare', label: 'Health', labelBm: 'Kesihatan', icon: 'local_hospital', iconFill: false, colorClass: 'bg-red-50', textColorClass: 'text-error', basePriority: 0, category: 'lifestyle', intentId: 'healthcare' },
  { id: 'rewards', label: 'GOrewards', labelBm: 'GOrewards', icon: 'stars', iconFill: true, colorClass: 'bg-amber-50', textColorClass: 'text-secondary', basePriority: 0, category: 'lifestyle' },
  { id: 'bills', label: 'Bills', labelBm: 'Bil', icon: 'receipt_long', iconFill: false, colorClass: 'bg-blue-50', textColorClass: 'text-primary', basePriority: 0, category: 'payments' },
];

export const MAX_LITE_FEATURES = 6;
export const MIN_LITE_FEATURES = 2;
export const PROMOTION_THRESHOLD = 10;

export function getFeatureById(id: string): FeatureDef | undefined {
  return FEATURE_REGISTRY.find(f => f.id === id);
}

export function getFeatureByIntent(intentId: string): FeatureDef | undefined {
  return FEATURE_REGISTRY.find(f => f.intentId === intentId);
}
