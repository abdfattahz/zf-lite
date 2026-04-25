import { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { getFeatureScores, getAdaptiveFeatures, getEventCount, resetProfile } from '../lib/adaptiveEngine';
import { FEATURE_REGISTRY, type FeatureDef } from '../lib/featureRegistry';
import { getProfile, getLogs, getRecommendationStats, type LogEntry, type RecommendationStats } from '../lib/api';

interface CaregiverDashboardProps {
  onBack: () => void;
}

export default function CaregiverDashboard({ onBack }: CaregiverDashboardProps) {
  const [activeFeatures, setActiveFeatures] = useState<FeatureDef[]>([]);
  const [scores, setScores] = useState<Map<string, number>>(new Map());
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [recommendationStats, setRecommendationStats] = useState<RecommendationStats>({ total: 0, accepted: 0, dismissed: 0, ignored: 0, acceptanceRate: 0 });
  const [totalEvents, setTotalEvents] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setIsLoading(true);

    const localScores = getFeatureScores();
    const localFeatures = getAdaptiveFeatures();
    const localEvents = getEventCount();

    setScores(localScores);
    setActiveFeatures(localFeatures);
    setTotalEvents(localEvents);

    try {
      const remoteLogs = await getLogs();
      setLogs(remoteLogs);
    } catch {
      setLogs([]);
    }

    try {
      setRecommendationStats(await getRecommendationStats());
    } catch {
      setRecommendationStats({ total: 0, accepted: 0, dismissed: 0, ignored: 0, acceptanceRate: 0 });
    }

    try {
      const profile = await getProfile();
      if (profile.totalInteractions > 0) {
        const merged = new Map(localScores);
        for (const [k, v] of Object.entries(profile.featureScores)) {
          const current = merged.get(k) ?? 0;
          merged.set(k, Math.max(current, v));
        }
        setScores(merged);
      }
    } catch { /* use local data */ }

    setIsLoading(false);
  }

  const scoredFeatures = FEATURE_REGISTRY
    .map(f => ({ feature: f, score: scores.get(f.id) ?? f.basePriority }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score);

  const maxScore = scoredFeatures.length > 0 ? scoredFeatures[0].score : 1;

  const topFeature = scoredFeatures[0]?.feature;
  const supportMoments = logs.filter(log => log.caregiver_signal === 'support_needed' || log.caregiver_signal === 'repeated_confusion');

  function generateInsight(): string {
    if (scoredFeatures.length <= 2) return 'Not enough data yet. Usage patterns will appear as the user interacts with the app.';

    const top3 = scoredFeatures.slice(0, 3).map(s => s.feature.label);
    const newlyAdded = activeFeatures.filter(f => f.basePriority === 0);

    let insight = `The user primarily uses ${top3.join(', ')}.`;
    if (newlyAdded.length > 0) {
      const names = newlyAdded.map(f => f.label).join(', ');
      insight += ` Recently, ${names} ${newlyAdded.length === 1 ? 'was' : 'were'} added to Lite Mode based on usage patterns.`;
    }
    insight += ` Consider helping with ${scoredFeatures[scoredFeatures.length - 1]?.feature.label || 'new features'} if needed.`;
    return insight;
  }

  return (
    <div className="bg-surface font-sans text-on-background min-h-screen flex flex-col pb-28">
      <header className="bg-white px-6 py-4 border-b-2 border-slate-200 flex items-center gap-4">
        <button
          onClick={onBack}
          className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center active:bg-slate-200 transition-colors"
        >
          <span className="material-symbols-outlined text-slate-600">arrow_back</span>
        </button>
        <div className="flex-1">
          <h1 className="text-[20px] font-bold text-slate-800">Caregiver Dashboard</h1>
          <p className="text-[14px] text-slate-500">
            {totalEvents} interactions tracked
          </p>
        </div>
        <button
          onClick={() => { resetProfile(); loadData(); }}
          className="px-3 py-2 rounded-full bg-slate-100 text-[13px] font-bold text-slate-600 active:bg-slate-200 transition-colors"
        >
          Reset
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <span className="material-symbols-outlined animate-spin text-4xl text-primary">progress_activity</span>
          </div>
        ) : (
          <>
            {/* Active Lite Mode Features */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-[24px] p-6 border-2 border-slate-200 shadow-sm"
            >
              <h2 className="text-[18px] font-bold text-slate-800 mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary" style={{ fontVariationSettings: "'FILL' 1" }}>dashboard</span>
                Active in Lite Mode
              </h2>
              <div className="grid grid-cols-3 gap-3">
                {activeFeatures.map(feature => (
                  <div key={feature.id} className="flex flex-col items-center gap-2 p-3 bg-slate-50 rounded-2xl border border-slate-200">
                    <div className={`w-12 h-12 rounded-xl ${feature.colorClass} flex items-center justify-center`}>
                      <span
                        className={`material-symbols-outlined ${feature.textColorClass} text-2xl`}
                        style={{ fontVariationSettings: feature.iconFill ? "'FILL' 1" : "'FILL' 0" }}
                      >
                        {feature.icon}
                      </span>
                    </div>
                    <span className="text-[13px] font-semibold text-slate-700 text-center">{feature.label}</span>
                    {feature.basePriority === 0 && (
                      <span className="text-[10px] font-bold text-primary bg-blue-50 px-2 py-0.5 rounded-full">LEARNED</span>
                    )}
                  </div>
                ))}
              </div>
            </motion.section>

            {/* AI Support Moments */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="bg-white rounded-[24px] p-6 border-2 border-slate-200 shadow-sm"
            >
              <h2 className="text-[18px] font-bold text-slate-800 mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">support_agent</span>
                AI Support Moments
              </h2>
              {supportMoments.length === 0 ? (
                <p className="text-[14px] text-slate-500">No support signals detected yet</p>
              ) : (
                <div className="space-y-3">
                  {supportMoments.slice(0, 5).map(log => {
                    const isRepeated = log.caregiver_signal === 'repeated_confusion';
                    return (
                      <div key={log.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                        <div className="flex items-center justify-between mb-2">
                          <span className={`text-[11px] font-bold px-2 py-1 rounded-full ${isRepeated ? 'bg-red-100 text-red-700' : 'bg-orange-100 text-orange-700'}`}>
                            {isRepeated ? 'Repeated Confusion' : 'Support Needed'}
                          </span>
                          <span className="text-[12px] text-slate-400">
                            {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[14px] text-slate-600 mb-2">"{log.raw_input}"</p>
                        <p className="text-[13px] text-slate-500">{log.suggestion_copy}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </motion.section>

            {/* AI Recommendation Acceptance */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="bg-white rounded-[24px] p-6 border-2 border-slate-200 shadow-sm"
            >
              <h2 className="text-[18px] font-bold text-slate-800 mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">recommend</span>
                AI Recommendations
              </h2>
              <div className="flex items-center gap-5 mb-4">
                <div className="w-24 h-24 rounded-full border-[10px] border-primary flex items-center justify-center bg-blue-50">
                  <span className="text-[24px] font-black text-primary">{recommendationStats.acceptanceRate}%</span>
                </div>
                <div>
                  <p className="text-[14px] text-slate-500">Acceptance rate</p>
                  <p className="text-[26px] font-bold text-slate-800">{recommendationStats.total}</p>
                  <p className="text-[13px] text-slate-500">total recommendations</p>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-green-50 p-3 text-center">
                  <p className="text-[20px] font-bold text-green-700">{recommendationStats.accepted}</p>
                  <p className="text-[11px] font-bold text-green-700">Accepted</p>
                </div>
                <div className="rounded-2xl bg-amber-50 p-3 text-center">
                  <p className="text-[20px] font-bold text-amber-700">{recommendationStats.dismissed}</p>
                  <p className="text-[11px] font-bold text-amber-700">Dismissed</p>
                </div>
                <div className="rounded-2xl bg-slate-100 p-3 text-center">
                  <p className="text-[20px] font-bold text-slate-600">{recommendationStats.ignored}</p>
                  <p className="text-[11px] font-bold text-slate-600">Ignored</p>
                </div>
              </div>
            </motion.section>

            {/* Feature Scores Chart */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-white rounded-[24px] p-6 border-2 border-slate-200 shadow-sm"
            >
              <h2 className="text-[18px] font-bold text-slate-800 mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">bar_chart</span>
                Usage Patterns
              </h2>
              <div className="space-y-3">
                {scoredFeatures.map(({ feature, score }) => (
                  <div key={feature.id}>
                    <div className="flex justify-between items-center mb-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`material-symbols-outlined text-[16px] ${feature.textColorClass}`}
                          style={{ fontVariationSettings: feature.iconFill ? "'FILL' 1" : "'FILL' 0" }}
                        >
                          {feature.icon}
                        </span>
                        <span className="text-[14px] font-semibold text-slate-700">{feature.label}</span>
                      </div>
                      <span className="text-[13px] font-bold text-slate-500">{Math.round(score)}</span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(score / maxScore) * 100}%` }}
                        transition={{ duration: 0.6, ease: 'easeOut' }}
                        className="h-full rounded-full bg-primary"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </motion.section>

            {/* AI Insight */}
            <motion.section
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-gradient-to-br from-primary to-primary-container rounded-[24px] p-6 text-white shadow-md"
            >
              <h2 className="text-[18px] font-bold mb-3 flex items-center gap-2">
                <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>psychology</span>
                AI Insight
              </h2>
              <p className="text-[15px] leading-relaxed opacity-90">
                {generateInsight()}
              </p>
              {topFeature && (
                <div className="mt-4 bg-white/15 rounded-xl p-3 flex items-center gap-3">
                  <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>{topFeature.icon}</span>
                  <div>
                    <p className="text-[13px] font-bold">Most Used Feature</p>
                    <p className="text-[16px] font-bold">{topFeature.label}</p>
                  </div>
                </div>
              )}
            </motion.section>

            {/* Recent Activity */}
            {logs.length > 0 && (
              <motion.section
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="bg-white rounded-[24px] p-6 border-2 border-slate-200 shadow-sm"
              >
                <h2 className="text-[18px] font-bold text-slate-800 mb-4 flex items-center gap-2">
                  <span className="material-symbols-outlined text-primary">history</span>
                  Recent Queries
                </h2>
                <div className="space-y-3">
                  {logs.slice(0, 8).map(log => (
                    <div key={log.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[13px] font-bold text-primary">
                          {log.mapped_intent.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[12px] text-slate-400">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-[14px] text-slate-600">"{log.raw_input}"</p>
                    </div>
                  ))}
                </div>
              </motion.section>
            )}
          </>
        )}
      </div>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-0 w-full z-50 bg-white border-t-2 border-slate-200 flex justify-around items-center px-4 h-[88px]">
        <button
          onClick={onBack}
          className="flex flex-col items-center justify-center text-slate-500 px-4 py-2 hover:bg-slate-50 rounded-xl transition-colors"
        >
          <span className="material-symbols-outlined text-2xl">assistant</span>
          <span className="font-semibold text-[11px] mt-1">Lite Mode</span>
        </button>
        <button className="flex flex-col items-center justify-center bg-blue-50 text-primary rounded-xl px-5 py-2 border-2 border-primary">
          <span className="material-symbols-outlined text-2xl" style={{ fontVariationSettings: "'FILL' 1" }}>monitoring</span>
          <span className="font-semibold text-[11px] mt-1">Insights</span>
        </button>
      </nav>
    </div>
  );
}
