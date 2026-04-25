import React from 'react';

interface LiteModeProps {
  onToggleMode: () => void;
}

export default function LiteMode({ onToggleMode }: LiteModeProps) {
  return (
    <div className="bg-surface font-sans text-on-background min-h-screen flex flex-col pb-32">
      <header className="bg-white flex justify-between items-center w-full px-6 py-4 border-b-2 border-slate-200 transition-all">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-primary">
            <img
              alt="Profile photo"
              className="w-full h-full object-cover"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuCv2gj7aXgN0kcYYtQJqBud_0fT1WhNnEizOSE4-sboyfz0BIqs_gNkfygG-JaPNsT8FUTt7fOvrXWLqeCqwx1Gbef95VAlnAuN-rWEcne7NfkKT-lsGDOrECg8qA1rGSU34XHkTSvC65dhuMgQuGpCchtmHOHEk-FVzWsYAWxrrwId6UiY7VIL6vLITucowqZltf3DEvaWXGAFAsawFGB2-qJ0yFtQwzzqgo_uknvqvTbcgRj68ZHSt_RfGvBhP-zRqLsUJTJwfcls"
            />
          </div>
          <div className="flex flex-col">
            <span className="text-slate-500 text-[14px] font-semibold tracking-wide">Wallet Balance</span>
            <h1 className="font-bold text-2xl tracking-tight text-[#0055B8]">RM 55.93</h1>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleMode}
            className="w-[60px] h-[60px] flex items-center justify-center rounded-full bg-secondary-container border-2 border-on-secondary-container shadow-md active:scale-95 transition-transform"
          >
            <span className="material-symbols-outlined text-[24px] text-on-secondary-container" style={{ fontVariationSettings: "'FILL' 1" }}>eco</span>
          </button>
          <button className="p-2 text-[#0055B8] active:bg-blue-50 active:scale-95 transition-transform duration-150 rounded-full hidden sm:block">
            <span className="material-symbols-outlined text-3xl">radio_button_checked</span>
          </button>
        </div>
      </header>

      <main className="flex-grow px-[24px] py-8 space-y-6">
        <section className="grid grid-cols-1 gap-6">
          <button className="w-full bg-white border-2 border-slate-200 rounded-[24px] p-8 flex flex-col items-center justify-center gap-6 min-h-[220px] active:bg-blue-50 active:border-primary transition-all duration-200 shadow-sm">
            <div className="w-24 h-24 rounded-full bg-blue-50 flex items-center justify-center">
              <span className="material-symbols-outlined text-[64px] text-primary" style={{ fontSize: '64px' }}>send</span>
            </div>
            <span className="text-[32px] leading-[40px] font-bold text-primary">Transfer</span>
          </button>

          <button className="w-full bg-white border-2 border-slate-200 rounded-[24px] p-8 flex flex-col items-center justify-center gap-6 min-h-[220px] active:bg-blue-50 active:border-primary transition-all duration-200 shadow-sm">
            <div className="w-24 h-24 rounded-full bg-blue-50 flex items-center justify-center">
              <span className="material-symbols-outlined text-[64px] text-primary" style={{ fontSize: '64px' }}>pie_chart</span>
            </div>
            <span className="text-[32px] leading-[40px] font-bold text-primary">Cash flow</span>
          </button>
        </section>
      </main>

      {/* Bottom Navigation for Lite Mode */}
      <nav className="fixed bottom-0 left-0 w-full z-50 bg-white border-t-2 border-slate-200 flex justify-center items-center px-4 h-[112px] shadow-[0_-4px_20px_rgba(0,0,0,0.05)]">
        <div className="absolute inset-0 flex justify-around items-center px-8 text-slate-300 pointer-events-none">
          <div className="flex flex-col items-center gap-1">
            <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>home</span>
            <span className="font-semibold text-sm">Home</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <span className="material-symbols-outlined text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>person</span>
            <span className="font-semibold text-sm">Profile</span>
          </div>
        </div>

        <button className="relative -top-6 w-[100px] h-[100px] rounded-full bg-primary flex flex-col items-center justify-center shadow-xl border-4 border-white active:scale-90 transition-all duration-200 group">
          <span className="material-symbols-outlined text-white text-5xl mb-1" style={{ fontVariationSettings: "'FILL' 1", fontSize: "48px" }}>qr_code_scanner</span>
          <span className="text-white font-bold text-sm tracking-wider uppercase">SCAN</span>
        </button>
      </nav>
    </div>
  );
}
