import { motion } from 'motion/react';
import type { FeatureDef } from '../lib/featureRegistry';

interface FeatureTileProps {
  feature: FeatureDef;
  size: 'large' | 'medium' | 'small';
  language: 'en' | 'bm';
  isNew?: boolean;
  isHighlighted?: boolean;
  onTap: (featureId: string) => void;
}

const SIZE_CONFIG = {
  large: { minH: 'min-h-[180px]', iconSize: '64px', textSize: 'text-[28px] leading-[36px]', iconBox: 'w-20 h-20', gap: 'gap-5' },
  medium: { minH: 'min-h-[140px]', iconSize: '48px', textSize: 'text-[22px] leading-[28px]', iconBox: 'w-16 h-16', gap: 'gap-4' },
  small: { minH: 'min-h-[120px]', iconSize: '40px', textSize: 'text-[18px] leading-[24px]', iconBox: 'w-14 h-14', gap: 'gap-3' },
};

export default function FeatureTile({ feature, size, language, isNew, isHighlighted, onTap }: FeatureTileProps) {
  const config = SIZE_CONFIG[size];
  const label = language === 'bm' ? feature.labelBm : feature.label;

  return (
    <motion.button
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 300, damping: 25 }}
      onClick={() => onTap(feature.id)}
      className={`w-full bg-white border-2 border-slate-200 rounded-[24px] p-6 flex flex-col items-center justify-center ${config.gap} ${config.minH} active:bg-blue-50 active:border-primary transition-all duration-200 shadow-sm relative ${isHighlighted ? 'ring-4 ring-primary/50 animate-pulse scale-105 border-primary' : ''}`}
    >
      {isNew && (
        <motion.span
          initial={{ opacity: 0, y: -5 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute top-3 right-3 bg-secondary-container text-on-secondary-container text-[11px] font-bold px-2 py-0.5 rounded-full"
        >
          NEW
        </motion.span>
      )}
      <div className={`${config.iconBox} rounded-full ${feature.colorClass} flex items-center justify-center`}>
        <span
          className={`material-symbols-outlined ${feature.textColorClass}`}
          style={{
            fontSize: config.iconSize,
            fontVariationSettings: feature.iconFill ? "'FILL' 1" : "'FILL' 0",
          }}
        >
          {feature.icon}
        </span>
      </div>
      <span className={`${config.textSize} font-bold text-primary`}>
        {label}
      </span>
    </motion.button>
  );
}
