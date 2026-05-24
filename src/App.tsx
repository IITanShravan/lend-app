import React, { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Sidebar';
import { VoiceInput } from './components/VoiceInput';
import { Dashboard } from './views/Dashboard';
import { Customers } from './views/Customers';
import { Inventory } from './views/Inventory';
import { Analytics } from './views/Analytics';
import { Settings } from './views/Settings';
import { Globe2 } from 'lucide-react';

const MainAppContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const { language, setLanguage, isDbReady } = useApp();

  const renderActiveView = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'customers':
        return <Customers />;
      case 'inventory':
        return <Inventory />;
      case 'analytics':
        return <Analytics />;
      case 'settings':
        return <Settings />;
      default:
        return <Dashboard />;
    }
  };

  // Loading spinner if IndexedDB is opening
  if (!isDbReady) {
    return (
      <div className="w-screen h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-white select-none">
        <div className="w-12 h-12 rounded-full border-4 border-amber-500 border-t-transparent animate-spin mb-4 shadow-lg shadow-amber-500/10"></div>
        <h2 className="text-base font-extrabold tracking-tight">Luxmi Shop App</h2>
        <p className="text-xs font-semibold text-slate-400 mt-1">सुरक्षित डेटाबेस लोड हो रहा है... (IndexedDB)</p>
      </div>
    );
  }

  return (
    <div className="w-screen h-screen overflow-hidden bg-slate-50/50 dark:bg-slate-950 flex flex-col md:flex-row relative">
      {/* Sidebar Navigation */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Pane */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        
        {/* Mobile Top Navigation strip */}
        <header className="md:hidden h-14 shrink-0 glass border-b border-slate-200/30 dark:border-slate-800/30 flex items-center justify-between px-6 z-10 select-none">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-amber-500 flex items-center justify-center text-white font-black text-sm">
              L
            </div>
            <span className="text-xs font-extrabold tracking-tight text-slate-800 dark:text-white">
              Luxmi Shop App
            </span>
          </div>
          <button
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            className="flex items-center gap-1 text-[10px] font-black text-amber-500 uppercase cursor-pointer"
          >
            <Globe2 className="w-4 h-4" />
            <span>{language.toUpperCase()}</span>
          </button>
        </header>

        {/* Dynamic sub-view slot */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 bg-slate-50/20 dark:bg-slate-950/20">
          {renderActiveView()}
        </div>
      </main>

      {/* Floating Microphone Helper with NLP triggers */}
      <VoiceInput onSuccess={() => setActiveTab('customers')} />
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainAppContent />
    </AppProvider>
  );
}
