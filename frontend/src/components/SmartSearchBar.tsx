import { useState, useRef } from 'react';
import SpeechButton from './SpeechButton';

interface SmartSearchBarProps {
  language: 'en' | 'bm';
  disabled?: boolean;
  onSubmit: (text: string, inputType: 'text' | 'speech') => void;
}

export default function SmartSearchBar({ language, disabled, onSubmit }: SmartSearchBarProps) {
  const [text, setText] = useState('');
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function handleSubmit() {
    if (!text.trim()) return;
    onSubmit(text.trim(), 'text');
    setText('');
    setExpanded(false);
  }

  function handleSpeechResult(transcript: string) {
    setText(transcript);
    onSubmit(transcript, 'speech');
    setText('');
    setExpanded(false);
  }

  if (!expanded) {
    return (
      <button
        onClick={() => {
          setExpanded(true);
          setTimeout(() => inputRef.current?.focus(), 100);
        }}
        className="mx-6 mb-4 h-[52px] px-5 bg-white border-2 border-slate-200 rounded-2xl flex items-center gap-3 text-slate-400 active:border-primary transition-colors w-[calc(100%-48px)]"
      >
        <span className="material-symbols-outlined text-xl">search</span>
        <span className="text-[16px] font-medium">
          {language === 'bm' ? 'Apa yang anda perlukan?' : 'What do you need?'}
        </span>
      </button>
    );
  }

  return (
    <div className="mx-6 mb-4 flex gap-2 items-center">
      <div className="flex-1 relative">
        <input
          ref={inputRef}
          type="text"
          value={text}
          onChange={e => setText(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSubmit()}
          onBlur={() => { if (!text) setTimeout(() => setExpanded(false), 200); }}
          placeholder={language === 'bm' ? 'Contoh: "Saya nak bayar parking"' : 'e.g. "I need to pay parking"'}
          className="w-full h-[52px] px-5 pr-14 rounded-2xl border-2 border-primary bg-white text-[16px] placeholder:text-slate-400 focus:outline-none"
          disabled={disabled}
        />
        <SpeechButton
          onResult={handleSpeechResult}
          language={language}
          disabled={disabled || false}
        />
      </div>
      <button
        onClick={handleSubmit}
        disabled={disabled || !text.trim()}
        className="h-[52px] w-[52px] rounded-2xl bg-primary text-white flex items-center justify-center active:scale-95 transition-all disabled:opacity-40 flex-shrink-0"
      >
        <span className="material-symbols-outlined text-xl">send</span>
      </button>
    </div>
  );
}
