import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { agentChat, type AgentAction, type AgentMessage } from '../lib/api';
import { getFeatureById } from '../lib/featureRegistry';

interface AgentChatProps {
  isOpen: boolean;
  language: 'en' | 'bm';
  onClose: () => void;
  onNavigate: (featureId: string) => void;
}

interface ChatMessage extends AgentMessage {
  actions?: AgentAction[];
}

const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

function formatValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function getToolLabel(tool: string, language: 'en' | 'bm'): string {
  const labels: Record<string, { en: string; bm: string }> = {
    initiate_transfer: { en: 'Transfer', bm: 'Pindahan' },
    pay_bill: { en: 'Bill payment', bm: 'Bayaran bil' },
    top_up_wallet: { en: 'Wallet top-up', bm: 'Tambah wang' },
    pay_parking: { en: 'Parking payment', bm: 'Bayaran parking' },
    check_balance: { en: 'Wallet balance', bm: 'Baki dompet' },
    check_rewards: { en: 'GOrewards', bm: 'GOrewards' },
  };
  return labels[tool]?.[language] || tool.replaceAll('_', ' ');
}

export default function AgentChat({ isOpen, language, onClose, onNavigate }: AgentChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [textInput, setTextInput] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [confirmedActions, setConfirmedActions] = useState<Record<string, 'confirmed' | 'cancelled'>>({});
  const recognitionRef = useRef<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (!isOpen) {
      window.speechSynthesis?.cancel();
      recognitionRef.current?.stop();
      setIsListening(false);
      setIsSpeaking(false);
    }
  }, [isOpen]);

  function speakReply(text: string) {
    if (!window.speechSynthesis || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'bm' ? 'ms-MY' : 'en-MY';
    utterance.rate = 0.85;
    utterance.pitch = 1.0;
    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  async function submitMessage(rawText: string) {
    const text = rawText.trim();
    if (!text || isLoading) return;

    const userMessage: ChatMessage = { role: 'user', content: text };
    const history = messages.map(({ role, content }) => ({ role, content })).slice(-20);
    setMessages(prev => [...prev, userMessage]);
    setTextInput('');
    setIsLoading(true);

    try {
      const response = await agentChat(text, history, language);
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.reply,
        actions: response.actions,
      };
      setMessages(prev => [...prev, assistantMessage]);
      speakReply(response.reply);
    } catch {
      const fallback = language === 'bm'
        ? 'Maaf, ada masalah. Sila cuba lagi.'
        : 'Sorry, something went wrong. Please try again.';
      setMessages(prev => [...prev, { role: 'assistant', content: fallback }]);
      speakReply(fallback);
    } finally {
      setIsLoading(false);
    }
  }

  function toggleListening() {
    if (!SpeechRecognition || isLoading) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'bm' ? 'ms-MY' : 'en-MY';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      setIsListening(false);
      submitMessage(transcript);
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }

  function renderAction(action: AgentAction, messageIndex: number, actionIndex: number) {
    const key = `${messageIndex}-${actionIndex}`;

    if (action.type === 'navigate') {
      const featureId = formatValue(action.result.feature_id || action.params.feature_id);
      const feature = getFeatureById(featureId);
      return (
        <div key={key} className="bg-blue-50 border-2 border-primary/30 rounded-2xl p-4 mt-3">
          <p className="font-bold text-slate-800 mb-3">{language === 'bm' ? 'Buka ciri ini' : 'Open this feature'}</p>
          <button
            onClick={() => onNavigate(featureId)}
            className="w-full min-h-12 rounded-xl bg-primary text-white font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            <span className="material-symbols-outlined">{feature?.icon || 'open_in_new'}</span>
            {language === 'bm' ? 'Pergi ke' : 'Go to'} {feature ? (language === 'bm' ? feature.labelBm : feature.label) : featureId}
          </button>
        </div>
      );
    }

    if (action.type === 'action' && action.requiresConfirmation) {
      const state = confirmedActions[key];
      return (
        <div key={key} className="bg-blue-50 border-2 border-primary/30 rounded-2xl p-4 mt-3">
          <p className="font-bold text-slate-800 mb-2">{getToolLabel(action.tool, language)}</p>
          <div className="space-y-1 mb-4 text-sm text-slate-700">
            {Object.entries(action.result).map(([name, value]) => (
              <div key={name} className="flex justify-between gap-3">
                <span className="capitalize text-slate-500">{name.replaceAll('_', ' ')}</span>
                <span className="font-semibold text-right">{formatValue(value)}</span>
              </div>
            ))}
          </div>
          {state ? (
            <p className={`font-bold ${state === 'confirmed' ? 'text-tertiary' : 'text-slate-500'}`}>
              {state === 'confirmed'
                ? (language === 'bm' ? 'Berjaya disahkan.' : 'Confirmed successfully.')
                : (language === 'bm' ? 'Dibatalkan.' : 'Cancelled.')}
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setConfirmedActions(prev => ({ ...prev, [key]: 'confirmed' }))}
                className="min-h-11 rounded-xl bg-primary text-white font-bold active:scale-[0.98] transition-transform"
              >
                {language === 'bm' ? 'Sahkan' : 'Confirm'}
              </button>
              <button
                onClick={() => setConfirmedActions(prev => ({ ...prev, [key]: 'cancelled' }))}
                className="min-h-11 rounded-xl bg-white border border-slate-200 text-slate-600 font-bold active:scale-[0.98] transition-transform"
              >
                {language === 'bm' ? 'Batal' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div key={key} className="bg-blue-50 border-2 border-primary/30 rounded-2xl p-4 mt-3">
        <p className="font-bold text-slate-800 mb-2">{getToolLabel(action.tool, language)}</p>
        <div className="space-y-1 text-sm text-slate-700">
          {Object.entries(action.result).map(([name, value]) => (
            <div key={name} className="flex justify-between gap-3">
              <span className="capitalize text-slate-500">{name.replaceAll('_', ' ')}</span>
              <span className="font-semibold text-right">{formatValue(value)}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 28, stiffness: 260 }}
          className="fixed bottom-0 left-0 right-0 z-[60] bg-white rounded-t-3xl shadow-2xl max-h-[85vh] flex flex-col border-t border-primary/20"
        >
          <header className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-3xl">record_voice_over</span>
              <h2 className="text-lg font-black text-slate-900">{language === 'bm' ? 'Pembantu AI' : 'AI Assistant'}</h2>
              {isSpeaking && <span className="material-symbols-outlined text-primary animate-pulse">graphic_eq</span>}
            </div>
            <div className="flex items-center gap-2">
              {isSpeaking && (
                <button
                  onClick={() => {
                    window.speechSynthesis?.cancel();
                    setIsSpeaking(false);
                  }}
                  className="px-3 py-2 rounded-full bg-slate-100 text-slate-600 text-sm font-bold"
                >
                  {language === 'bm' ? 'Henti' : 'Stop'}
                </button>
              )}
              <button onClick={onClose} className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-slate-600">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {messages.length === 0 && (
              <div className="bg-blue-50 border-2 border-primary/30 rounded-2xl p-4 text-slate-700">
                <p className="font-bold text-slate-900 mb-1">
                  {language === 'bm' ? 'Cakap apa yang anda perlukan.' : 'Say what you need.'}
                </p>
                <p className="text-sm">
                  {language === 'bm' ? 'Contoh: Semak baki saya, atau buka Parking.' : 'Try: Check my balance, or open Parking.'}
                </p>
              </div>
            )}

            {messages.map((message, messageIndex) => (
              <div key={`${message.role}-${messageIndex}`}>
                <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={message.role === 'user'
                    ? 'bg-primary text-white rounded-2xl rounded-br-md px-4 py-3 max-w-[80%] text-base font-semibold'
                    : 'bg-slate-100 text-slate-800 rounded-2xl rounded-bl-md px-4 py-3 max-w-[80%] text-base'}
                  >
                    <div className="flex gap-2">
                      <span className="material-symbols-outlined text-[20px] shrink-0">
                        {message.role === 'user' ? 'mic' : 'volume_up'}
                      </span>
                      <span>{message.content}</span>
                    </div>
                  </div>
                </div>
                {message.actions?.map((action, actionIndex) => renderAction(action, messageIndex, actionIndex))}
              </div>
            ))}

            {isLoading && (
              <div className="bg-slate-100 text-slate-500 rounded-2xl rounded-bl-md px-4 py-3 w-fit flex gap-1">
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" />
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:120ms]" />
                <span className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:240ms]" />
              </div>
            )}
            <div ref={scrollRef} />
          </div>

          <div className="px-5 pt-3 pb-5 border-t border-slate-100 bg-white">
            <form
              onSubmit={event => {
                event.preventDefault();
                submitMessage(textInput);
              }}
              className="flex gap-2 mb-4"
            >
              <input
                value={textInput}
                onChange={event => setTextInput(event.target.value)}
                disabled={isLoading}
                placeholder={language === 'bm' ? 'Taip di sini...' : 'Type instead...'}
                className="h-10 text-sm rounded-full border border-slate-200 px-4 flex-1 outline-none focus:border-primary"
              />
              <button disabled={isLoading || !textInput.trim()} className="h-10 px-4 rounded-full bg-primary text-white font-bold disabled:opacity-40">
                {language === 'bm' ? 'Hantar' : 'Send'}
              </button>
            </form>

            <div className="flex flex-col items-center">
              <button
                onClick={toggleListening}
                disabled={!SpeechRecognition || isLoading}
                className={`w-[72px] h-[72px] rounded-full flex items-center justify-center shadow-xl active:scale-95 transition-all ${
                  isListening ? 'bg-error animate-pulse ring-4 ring-error/30' : 'bg-primary'
                } disabled:opacity-40`}
                aria-label={isListening ? 'Stop recording' : 'Start recording'}
              >
                <span className="material-symbols-outlined text-white" style={{ fontVariationSettings: "'FILL' 1", fontSize: '36px' }}>
                  {isListening ? 'stop' : 'mic'}
                </span>
              </button>
              <p className="text-[13px] text-slate-500 text-center mt-2 font-semibold">
                {!SpeechRecognition
                  ? (language === 'bm' ? 'Suara tidak disokong' : 'Voice not supported')
                  : isListening
                    ? (language === 'bm' ? 'Mendengar...' : 'Listening...')
                    : (language === 'bm' ? 'Tekan untuk bercakap' : 'Tap to speak')}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
