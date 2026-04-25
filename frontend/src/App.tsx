import { useState } from 'react';
import StandardMode from './components/StandardMode';
import AdaptiveLiteMode from './components/AdaptiveLiteMode';
import CaregiverDashboard from './components/CaregiverDashboard';

type AppView = 'standard' | 'lite' | 'dashboard';

export default function App() {
  const [view, setView] = useState<AppView>('standard');

  return (
    <div className="min-h-screen bg-background text-on-background overflow-x-hidden">
      {view === 'standard' && (
        <StandardMode onToggleMode={() => setView('lite')} />
      )}
      {view === 'lite' && (
        <AdaptiveLiteMode
          onToggleMode={() => setView('standard')}
          onOpenDashboard={() => setView('dashboard')}
        />
      )}
      {view === 'dashboard' && (
        <CaregiverDashboard onBack={() => setView('lite')} />
      )}
    </div>
  );
}
