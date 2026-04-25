import { useState, useEffect, useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import FeatureTile from './FeatureTile';
import SmartSearchBar from './SmartSearchBar';
import InlineSuggestion from './InlineSuggestion';
import AiAssistCard from './AiAssistCard';
import AgentChat from './AgentChat';
import { recordUsage, getAdaptiveFeatures } from '../lib/adaptiveEngine';
import { type FeatureDef } from '../lib/featureRegistry';
import { sendRecommendationFeedback, suggest, trackUsage as apiTrack, type AssistPlan } from '../lib/api';

interface AdaptiveLiteModeProps {
  onToggleMode: () => void;
  onOpenDashboard: () => void;
}

export default function AdaptiveLiteMode({ onToggleMode, onOpenDashboard }: AdaptiveLiteModeProps) {
  const [features, setFeatures] = useState<FeatureDef[]>(() => getAdaptiveFeatures());
  const [language, setLanguage] = useState<'en' | 'bm'>('en');
  const [notification, setNotification] = useState<{ message: string; icon?: string; iconColor?: string } | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [newFeatureIds, setNewFeatureIds] = useState<Set<string>>(new Set());
  const [currentAssist, setCurrentAssist] = useState<{ plan: AssistPlan; suggestId: string } | null>(null);
  const [highlightedFeatureId, setHighlightedFeatureId] = useState<string | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const prevFeatureIdsRef = useRef<string[]>(
    features.filter(f => f.basePriority >= 100).map(f => f.id)
  );

  const refreshFeatures = useCallback(() => {
    const updated = getAdaptiveFeatures();
    const prevIds = prevFeatureIdsRef.current;
    const newOnes = updated.filter(f => !prevIds.includes(f.id));

    if (newOnes.length > 0) {
      setNewFeatureIds(prev => {
        const next = new Set(prev);
        newOnes.forEach(f => next.add(f.id));
        return next;
      });

      const names = newOnes.map(f => language === 'bm' ? f.labelBm : f.label).join(', ');
      setNotification({
        message: language === 'bm'
          ? `${names} ditambah ke akses pantas anda!`
          : `${names} added to your quick access!`,
        icon: newOnes[0].icon,
        iconColor: undefined,
      });

      setTimeout(() => {
        setNewFeatureIds(new Set());
      }, 5000);
    }

    prevFeatureIdsRef.current = updated.map(f => f.id);
    setFeatures(updated);
  }, [language]);

  useEffect(() => {
    // Refresh immediately on mount so features promoted in standard mode show instantly
    refreshFeatures();
    const interval = setInterval(refreshFeatures, 1000);
    return () => clearInterval(interval);
  }, [refreshFeatures]);

  function handleFeatureTap(featureId: string) {
    if (highlightedFeatureId === featureId) setHighlightedFeatureId(null);
    recordUsage(featureId, 'tap_lite');
    apiTrack(featureId, 'tap_lite');
    refreshFeatures();
  }

  function clearHighlightLater() {
    setTimeout(() => setHighlightedFeatureId(null), 5000);
  }

  function handleAcceptPrimary(featureId: string) {
    if (currentAssist) {
      sendRecommendationFeedback(currentAssist.suggestId, 'accepted_primary', featureId);
    }
    recordUsage(featureId, 'intent_match');
    apiTrack(featureId, 'intent_match');
    setCurrentAssist(null);
    setHighlightedFeatureId(null);
    refreshFeatures();
  }

  function handleAcceptSecondary(featureId: string) {
    if (currentAssist) {
      sendRecommendationFeedback(currentAssist.suggestId, 'accepted_secondary', featureId);
    }
    recordUsage(featureId, 'intent_match');
    apiTrack(featureId, 'intent_match');
    setCurrentAssist(null);
    setHighlightedFeatureId(null);
    refreshFeatures();
  }

  function handleAgentNavigate(featureId: string) {
    setHighlightedFeatureId(featureId);
    clearHighlightLater();
    recordUsage(featureId, 'intent_match');
    apiTrack(featureId, 'intent_match');
    refreshFeatures();
  }

  function handleDismissAssist(action: 'dismissed' | 'ignored' = 'dismissed') {
    if (currentAssist) {
      sendRecommendationFeedback(currentAssist.suggestId, action);
    }
    setCurrentAssist(null);
    setHighlightedFeatureId(null);
  }

  async function handleSearch(text: string, inputType: 'text' | 'speech') {
    setIsSearching(true);
    try {
      const result = await suggest(text, inputType, language);

      setCurrentAssist({ plan: result.assist_plan, suggestId: result.id });
      setHighlightedFeatureId(result.assist_plan.primary_feature_id);
      clearHighlightLater();

      setNotification({
        message: result.suggestion_copy,
        icon: result.app_icon,
        iconColor: result.app_color,
      });

      refreshFeatures();
    } catch {
      setNotification({
        message: language === 'bm'
          ? 'Maaf, ada masalah. Cuba lagi.'
          : 'Something went wrong. Please try again.',
      });
    } finally {
      setIsSearching(false);
    }
  }

  const topFeatures = features.slice(0, 2);
  const extraFeatures = features.slice(2);

  const tileSize = (index: number): 'large' | 'medium' | 'small' => {
    if (features.length <= 2) return 'large';
    if (index < 2) return features.length <= 4 ? 'medium' : 'medium';
    return features.length <= 4 ? 'medium' : 'small';
  };

  return (
    <div className="bg-surface font-sans text-on-background min-h-screen flex flex-col pb-32 overflow-x-hidden max-w-screen">
      {/* Header */}
      <header className="bg-white flex justify-between items-center w-full px-6 py-4 border-b-2 border-slate-200">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-primary">
            <img
              alt="Profile photo"
              className="w-full h-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCv2gj7aXgN0kcYYtQJqBud_0fT1WhNnEizOSE4-sboyfz0BIqs_gNkfygG-JaPNsT8FUTt7fOvrXWLqeCqwx1Gbef95VAlnAuN-rWEcne7NfkKT-lsGDOrECg8qA1rGSU34XHkTSvC65dhuMgQuGpCchtmHOHEk-FVzWsYAWxrrwId6UiY7VIL6vLITucowqZltf3DEvaWXGAFAsawFGB2-qJ0yFtQwzzqgo_uknvqvTbcgRj68ZHSt_RfGvBhP-zRqLsUJTJwfcls"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-slate-500 text-[14px] font-semibold tracking-wide">
              {language === 'bm' ? 'Baki Dompet' : 'Wallet Balance'}
            </span>
            <h1 className="font-bold text-2xl tracking-tight text-[#0055B8]">RM 55.93</h1>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setLanguage(l => l === 'en' ? 'bm' : 'en')}
            className="px-3 py-2 rounded-full bg-slate-100 text-[13px] font-bold text-slate-600 active:bg-slate-200 transition-colors"
          >
            {language === 'en' ? 'BM' : 'EN'}
          </button>
          <button
            onClick={onToggleMode}
            className="w-[52px] h-[52px] flex items-center justify-center rounded-full bg-secondary-container border-2 border-on-secondary-container shadow-md active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[24px] text-on-secondary-container" style={{ fontVariationSettings: "'FILL' 1" }}>eco</span>
          </button>
        </div>
      </header>

      {/* Feature Tiles */}
      <main className="flex-grow px-[24px] py-6 space-y-4">
        {/* Top 2 features */}
        <section className="grid grid-cols-2 gap-4">
          <AnimatePresence>
            {topFeatures.map((f, i) => (
              <motion.div key={f.id} layout>
                <FeatureTile
                  feature={f}
                  size={tileSize(i)}
                  language={language}
                  isNew={newFeatureIds.has(f.id)}
                  isHighlighted={highlightedFeatureId === f.id}
                  onTap={handleFeatureTap}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </section>

        {/* Additional promoted features */}
        {extraFeatures.length > 0 && (
          <motion.section
            layout
            className="grid grid-cols-2 gap-4"
          >
            <AnimatePresence>
              {extraFeatures.map((f, i) => (
                <motion.div key={f.id} layout>
                  <FeatureTile
                    feature={f}
                    size={tileSize(i + 2)}
                    language={language}
                    isNew={newFeatureIds.has(f.id)}
                    isHighlighted={highlightedFeatureId === f.id}
                    onTap={handleFeatureTap}
                  />
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.section>
        )}

        {/* AI assist or local notification */}
        <AnimatePresence>
          {currentAssist ? (
            <AiAssistCard
              assistPlan={currentAssist.plan}
              suggestId={currentAssist.suggestId}
              language={language}
              onAcceptPrimary={handleAcceptPrimary}
              onAcceptSecondary={handleAcceptSecondary}
              onDismiss={() => handleDismissAssist('dismissed')}
              onIgnored={() => handleDismissAssist('ignored')}
            />
          ) : notification && (
            <InlineSuggestion
              message={notification.message}
              icon={notification.icon}
              iconColor={notification.iconColor}
              onDismiss={() => setNotification(null)}
            />
          )}
        </AnimatePresence>
      </main>

      {/* Floating AI Assistant Button + Smart Search Bar */}
      <div className="fixed bottom-[100px] left-0 right-0 z-40">
        <div className="relative mx-6">
          {/* Floating bot button – sits above-right of the search bar */}
          <button
            onClick={() => setIsChatOpen(true)}
            className="absolute -top-16 right-0 w-[52px] h-[52px] rounded-full bg-primary text-white flex items-center justify-center shadow-lg active:scale-90 transition-all duration-200 z-50"
            aria-label={language === 'bm' ? 'Bantuan AI' : 'AI Assistant'}
          >
            <span
              className="material-symbols-outlined text-[28px]"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              smart_toy
            </span>
          </button>
        </div>
        <SmartSearchBar
          language={language}
          disabled={isSearching}
          onSubmit={handleSearch}
        />
      </div>

      <AgentChat
        isOpen={isChatOpen}
        language={language}
        onClose={() => setIsChatOpen(false)}
        onNavigate={handleAgentNavigate}
      />

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 w-full z-50 bg-white border-t-2 border-slate-200 flex justify-center items-center px-4 h-[100px] shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="absolute inset-0 flex justify-around items-center px-8">
          <button
            onClick={onToggleMode}
            className="flex flex-col items-center gap-1 text-slate-400 active:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-3xl">arrow_back</span>
            <span className="font-semibold text-[12px]">
              {language === 'bm' ? 'Penuh' : 'Full'}
            </span>
          </button>
          <div className="w-[100px]" />

          <button
            onClick={onOpenDashboard}
            className="flex flex-col items-center gap-1 text-slate-400 active:text-primary transition-colors"
          >
            <span className="material-symbols-outlined text-3xl">monitoring</span>
            <span className="font-semibold text-[12px]">
              {language === 'bm' ? 'Paparan' : 'Insights'}
            </span>
          </button>
        </div>

        <button className="relative -top-5 w-[88px] h-[88px] rounded-full bg-primary flex flex-col items-center justify-center shadow-xl border-4 border-white active:scale-90 transition-all duration-200 z-10">
          <span className="material-symbols-outlined text-white text-4xl mb-0.5" style={{ fontVariationSettings: "'FILL' 1", fontSize: '42px' }}>qr_code_scanner</span>
          <span className="text-white font-bold text-[11px] tracking-wider uppercase">SCAN</span>
        </button>
      </nav>
    </div>
  );
}
