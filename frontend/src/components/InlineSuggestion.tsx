import { useEffect } from 'react';
import { motion } from 'motion/react';

interface InlineSuggestionProps {
  message: string;
  icon?: string;
  iconColor?: string;
  onDismiss: () => void;
  autoDismissMs?: number;
}

export default function InlineSuggestion({ message, icon, iconColor, onDismiss, autoDismissMs = 4000 }: InlineSuggestionProps) {
  useEffect(() => {
    const timer = setTimeout(onDismiss, autoDismissMs);
    return () => clearTimeout(timer);
  }, [onDismiss, autoDismissMs]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      onClick={onDismiss}
      className="mx-6 p-4 bg-white border-2 border-primary/20 rounded-2xl shadow-lg flex items-center gap-3 cursor-pointer"
    >
      {icon && (
        <div
          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: (iconColor || '#0055B8') + '20' }}
        >
          <span
            className="material-symbols-outlined text-lg"
            style={{ color: iconColor || '#0055B8', fontVariationSettings: "'FILL' 1" }}
          >
            {icon}
          </span>
        </div>
      )}
      <p className="text-[15px] font-semibold text-slate-700 flex-1">{message}</p>
      <span className="material-symbols-outlined text-slate-400 text-lg flex-shrink-0">close</span>
    </motion.div>
  );
}
