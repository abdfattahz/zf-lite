import { recordUsage } from '../lib/adaptiveEngine';
import { trackUsage } from '../lib/api';

interface StandardModeProps {
  onToggleMode: () => void;
}

function track(featureId: string) {
  recordUsage(featureId, 'tap_standard');
  trackUsage(featureId, 'tap_standard');
}

export default function StandardMode({ onToggleMode }: StandardModeProps) {
  return (
    <>
      <header className="bg-primary-container text-white pt-6 pb-8 px-[24px] rounded-b-[32px] shadow-lg relative overflow-hidden">
        {/* Background decorative elements */}
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-primary rounded-full opacity-20"></div>

        <div className="flex justify-between items-center mb-6 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full border-2 border-white/30 overflow-hidden bg-surface-container">
              <img
                alt="professional portrait"
                className="w-full h-full object-cover"
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuCNSAKmkoikTsqWa8H5g74l-jYbZA3iaGR0X-YyP-CnwmRJRYG3LlR9kee61U7hnpeK9vmA4GMng8N0P07R6ZXwMYwQmf_AKzQkuyyah1XSLc2rw3G0KsXOjNoW02Yh02Ohx2c4tf_z8QBZu4jTICwrgykf9hiKrTkRNlg0oiBydJx3l2y8PF_kXYCFOrb61TQatp1JTL6Jbm38smOj2wZY8XNY6Oz9r6nr6KhyWnCFHkOlX6WZD1EgV7m7i8gp-PWceQFSGnqY1pkb"
              />
            </div>
            <div className="flex flex-col">
              <span className="text-[16px] leading-[24px] font-semibold text-white/80 opacity-90 tracking-[0.02em]">Good Morning,</span>
              <span className="text-[24px] leading-[32px] font-bold leading-tight">RM 55.93</span>
            </div>
            <button className="ml-1 p-1 hover:bg-white/10 rounded-full transition-colors hidden sm:block">
              <span className="material-symbols-outlined text-white/80" style={{ fontVariationSettings: "'FILL' 0" }}>visibility</span>
            </button>
          </div>
          <div className="flex gap-4">
            <button className="w-12 h-12 flex flex-shrink-0 items-center justify-center bg-white/10 rounded-full active:scale-90 transition-all">
              <span className="material-symbols-outlined">radio_button_checked</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-4 relative z-10">
          <div className="flex items-center justify-between">
            <a className="text-white/90 text-[16px] leading-[24px] font-semibold flex items-center gap-1 hover:underline" href="#">
              View asset details <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </a>
            <a className="text-white/90 text-[16px] leading-[24px] font-semibold flex items-center gap-1 hover:underline" href="#">
              Transactions <span className="material-symbols-outlined text-[18px]">history</span>
            </a>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button onClick={() => track('add_money')} className="bg-secondary-container text-on-secondary-container h-[60px] rounded-xl flex items-center justify-center gap-2 font-bold text-[18px] active:bg-secondary-fixed transition-colors border-b-4 border-on-secondary-container/20">
              <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>add_circle</span>
              Add money
            </button>
            <button onClick={() => track('pay')} className="bg-white/10 backdrop-blur-md text-white border-2 border-white/20 h-[60px] rounded-xl flex items-center justify-center gap-2 text-[16px] font-semibold active:bg-white/20 transition-colors">
              <span className="material-symbols-outlined">qr_code_scanner</span>
              Pay
            </button>
          </div>
        </div>
      </header>

      <main className="px-[24px] -mt-4 relative z-20">
        <div className="bg-white rounded-[24px] p-6 shadow-xl border border-slate-200 grid grid-cols-4 gap-4 mb-8">
          <button onClick={() => track('apply')} className="flex flex-col items-center gap-2">
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-primary active:scale-95 transition-transform">
              <span className="material-symbols-outlined text-3xl">assignment</span>
            </div>
            <span className="text-[13px] font-semibold text-center">Apply</span>
          </button>
          <button onClick={() => track('cashflow')} className="flex flex-col items-center gap-2">
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-primary active:scale-95 transition-transform">
              <span className="material-symbols-outlined text-3xl">trending_up</span>
            </div>
            <span className="text-[13px] font-semibold text-center">Cash flow</span>
          </button>
          <button onClick={() => track('transfer')} className="flex flex-col items-center gap-2">
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-primary active:scale-95 transition-transform">
              <span className="material-symbols-outlined text-3xl">move_up</span>
            </div>
            <span className="text-[13px] font-semibold text-center">Transfer</span>
          </button>
          <button onClick={() => track('cards')} className="flex flex-col items-center gap-2">
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center text-primary active:scale-95 transition-transform">
              <span className="material-symbols-outlined text-3xl">credit_card</span>
            </div>
            <span className="text-[13px] font-semibold text-center">Cards</span>
          </button>
        </div>

        {/* Promotional Banners Section (Bento style) */}
        <div className="grid grid-cols-2 gap-4 mb-8">
          <div className="col-span-2 relative h-40 rounded-3xl overflow-hidden bg-gradient-to-br from-primary to-primary-container p-6 flex flex-col justify-end text-white border-2 border-primary-container shadow-md">
            <img
              alt="savings theme"
              className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-60"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuB5NbJdRfhepHZXkPQFWaUtEw0z7UK2ndPdi8tQQSyt6TsoANouZnfS_yF4Zk9aaITBPzcv1eCa51nuV4k3SfPqXgo0Z_cK2GI9BGr9p8YuE8QwDHWIWPylUNSrgpbDDKkQv3y4ttmT9mA3FtdVt75WaCaKmFBdo7H-jaws072VqOyuPan9nSKQfwFzO0wf6zDnkMx_ZdsUYyemrtJZVCN1EVjkbbPdRcTyAAFiN1Rl5u9z6HH3G2XADXM8FuXe4MqMP6P2J9ZGo6n0"
            />
            <div className="relative z-10">
              <span className="bg-secondary-container text-on-secondary-container px-3 py-1 rounded-full text-xs font-bold mb-2 inline-block">HOT DEAL</span>
              <h3 className="text-[24px] leading-[32px] font-bold text-white leading-tight">Grow your money up to 4.5% p.a.</h3>
            </div>
          </div>

          <div className="aspect-square bg-tertiary rounded-3xl p-5 flex flex-col justify-between text-white border-2 border-tertiary-container">
            <span className="material-symbols-outlined text-tertiary-fixed text-4xl">eco</span>
            <div>
              <h4 className="font-bold text-lg">BUDI95</h4>
              <p className="text-xs opacity-80">Fuel subsidies</p>
            </div>
          </div>

          <div className="aspect-square bg-secondary-container rounded-3xl p-5 flex flex-col justify-between text-on-secondary-container border-2 border-secondary-fixed">
            <span className="material-symbols-outlined text-on-secondary-container text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>stars</span>
            <div>
              <h4 className="font-bold text-lg">GOrewards</h4>
              <p className="text-xs opacity-80">Point collection</p>
            </div>
          </div>
        </div>
      </main>

      {/* Floating 'L' Mode Trigger */}
      <div className="fixed bottom-28 right-6 z-50">
        <button
          onClick={onToggleMode}
          className="relative w-[72px] h-[72px] rounded-full shadow-2xl flex items-center justify-center active:scale-95 transition-transform overflow-hidden bg-secondary-container border-2 border-black"
        >
          <span className="material-symbols-outlined text-[36px] text-black" style={{ fontVariationSettings: "'FILL' 1" }}>eco</span>
        </button>
      </div>

      {/* Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-0 w-full z-50 bg-white border-t-2 border-slate-200 h-[88px] flex justify-around items-center px-4">
        <a className="flex flex-col items-center justify-center bg-blue-50 text-primary rounded-xl px-5 py-2 border-2 border-primary" href="#">
          <span className="material-symbols-outlined" style={{ fontVariationSettings: "'FILL' 1" }}>home</span>
          <span className="font-semibold text-[11px] mt-1">Home</span>
        </a>
        <a className="flex flex-col items-center justify-center text-slate-500 px-4 py-2 hover:bg-slate-50 rounded-xl transition-colors" href="#">
          <span className="material-symbols-outlined">shopping_bag</span>
          <span className="font-semibold text-[11px] mt-1">eShop</span>
        </a>

        {/* Scan Center Button */}
        <div className="relative -top-6">
          <button className="w-[76px] h-[76px] bg-primary rounded-full flex flex-col items-center justify-center text-white shadow-[0_8px_20px_rgba(0,63,139,0.3)] border-4 border-white active:scale-90 transition-all">
            <span className="material-symbols-outlined text-3xl">qr_code_scanner</span>
            <span className="text-[10px] font-bold uppercase tracking-wider mt-0.5">Scan</span>
          </button>
        </div>

        <a className="flex flex-col items-center justify-center text-slate-500 px-4 py-2 hover:bg-slate-50 rounded-xl transition-colors" href="#">
          <span className="material-symbols-outlined">payments</span>
          <span className="font-semibold text-[11px] mt-1">GOFinance</span>
        </a>
        <a className="flex flex-col items-center justify-center text-slate-500 px-4 py-2 hover:bg-slate-50 rounded-xl transition-colors" href="#">
          <span className="material-symbols-outlined">location_on</span>
          <span className="font-semibold text-[11px] mt-1">Near Me</span>
        </a>
      </nav>
    </>
  );
}
