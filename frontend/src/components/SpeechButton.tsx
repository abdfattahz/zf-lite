import { useState, useRef } from 'react';

interface SpeechButtonProps {
  onResult: (transcript: string) => void;
  language: 'en' | 'bm';
  disabled: boolean;
}

const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

export default function SpeechButton({ onResult, language, disabled }: SpeechButtonProps) {
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<any>(null);

  if (!SpeechRecognition) return null;

  function toggleListening() {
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
      onResult(transcript);
      setIsListening(false);
    };

    recognition.onerror = () => {
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    recognition.start();
    setIsListening(true);
  }

  return (
    <button
      onClick={toggleListening}
      disabled={disabled}
      className={`absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center transition-all ${
        isListening
          ? 'bg-error text-white animate-pulse'
          : 'bg-slate-100 text-slate-500 active:bg-slate-200'
      } disabled:opacity-40`}
      aria-label={isListening ? 'Stop recording' : 'Start recording'}
    >
      <span className="material-symbols-outlined text-xl" style={{ fontVariationSettings: "'FILL' 1" }}>
        {isListening ? 'stop' : 'mic'}
      </span>
    </button>
  );
}
