import { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import type { AssistPlan } from '../lib/api';
import { getFeatureById } from '../lib/featureRegistry';

interface AiAssistCardProps {
  assistPlan: AssistPlan;
  suggestId: string;
  language: 'en' | 'bm';
  onAcceptPrimary: (featureId: string) => void;
  onAcceptSecondary: (featureId: string) => void;
  onDismiss: () => void;
  onIgnored: () => void;
}

const SIGNAL_CONFIG = {
  support_needed: { label: 'Support Needed', className: 'bg-orange-100 text-orange-700 border-orange-200' },
  repeated_confusion: { label: 'Repeated Confusion', className: 'bg-red-100 text-red-700 border-red-200' },
  high_confidence: { label: 'High Confidence', className: 'bg-green-100 text-green-700 border-green-200' },
};

export default function AiAssistCard({
  assistPlan,
  suggestId,
  language,
  onAcceptPrimary,
  onAcceptSecondary,
  onDismiss,
  onIgnored,
}: AiAssistCardProps) {
  const dismissedRef = useRef(false);
  const primaryFeature = getFeatureById(assistPlan.primary_feature_id);
  const secondaryFeatures = assistPlan.secondary_feature_ids
    .map(getFeatureById)
    .filter(Boolean)
    .slice(0, 2);
  const signal = assistPlan.caregiver_signal !== 'none' ? SIGNAL_CONFIG[assistPlan.caregiver_signal] : null;

  useEffect(() => {
    dismissedRef.current = false;
    const timer = setTimeout(() => {
      if (!dismissedRef.current) {
        dismissedRef.current = true;
        onIgnored();
      }
    }, 8000);
    return () => clearTimeout(timer);
  }, [onIgnored, suggestId]);

  if (!primaryFeature) return null;

  function dismiss() {
    dismissedRef.current = true;
    onDismiss();
  }

  const primaryLabel = language === 'bm' ? primaryFeature.labelBm : primaryFeature.label;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="mx-6 bg-white border-2 border-primary/30 rounded-2xl shadow-lg p-4 relative"
    >
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-wide text-primary">AI Assist</p>
          <p className="text-[15px] text-slate-700 leading-relaxed mt-1">{assistPlan.assistant_message}</p>
        </div>
        <button onClick={dismiss} className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center flex-shrink-0">
          <span className="material-symbols-outlined text-slate-500 text-lg">close</span>
        </button>
      </div>

      {signal && (
        <span className={`inline-flex mb-3 px-2.5 py-1 rounded-full border text-[11px] font-bold ${signal.className}`}>
          {signal.label}
        </span>
      )}

      <button
        onClick={() => onAcceptPrimary(primaryFeature.id)}
        className="w-full rounded-2xl bg-blue-50 border-2 border-primary/30 p-4 flex items-center gap-4 active:scale-[0.98] transition-transform"
      >
        <div className={`w-14 h-14 rounded-2xl ${primaryFeature.colorClass} flex items-center justify-center border border-primary/10`}>
          <span
            className={`material-symbols-outlined ${primaryFeature.textColorClass} text-3xl`}
            style={{ fontVariationSettings: primaryFeature.iconFill ? "'FILL' 1" : "'FILL' 0" }}
          >
            {primaryFeature.icon}
          </span>
        </div>
        <div className="flex-1 text-left">
          <p className="text-[20px] font-bold text-primary">{primaryLabel}</p>
          <p className="text-[13px] font-semibold text-slate-500">{language === 'bm' ? 'Ketik untuk buka' : 'Tap to open'}</p>
        </div>
        <span className="material-symbols-outlined text-primary">arrow_forward</span>
      </button>

      {secondaryFeatures.length > 0 && (
        <div className="flex gap-2 mt-3">
          {secondaryFeatures.map(feature => (
            <button
              key={feature.id}
              onClick={() => onAcceptSecondary(feature.id)}
              className="flex-1 rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 flex items-center justify-center gap-2 active:bg-slate-100"
            >
              <span className={`material-symbols-outlined ${feature.textColorClass} text-xl`}>{feature.icon}</span>
              <span className="text-[13px] font-bold text-slate-700">{language === 'bm' ? feature.labelBm : feature.label}</span>
            </button>
          ))}
        </div>
      )}
    </motion.div>
  );
}
