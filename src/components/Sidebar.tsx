import React from 'react';
import { useApp } from '../context/AppContext';
import { 
  Home, 
  Users, 
  Package, 
  TrendingUp, 
  Moon, 
  Sun, 
  Globe2 
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab }) => {
  const { language, setLanguage, theme, toggleTheme, t } = useApp();

  const navItems = [
    { id: 'dashboard', label: t('dashboard'), icon: Home },
    { id: 'customers', label: t('customers'), icon: Users },
    { id: 'inventory', label: t('inventory'), icon: Package },
    { id: 'analytics', label: t('analytics'), icon: TrendingUp },
  ];

  return (
    <>
      {/* Sidebar for Desktop / Tablet (Lenovo Tab K10 Landscape) */}
      <aside className="hidden md:flex flex-col w-72 h-screen glass border-r border-slate-200/50 dark:border-slate-800/50 sticky top-0 left-0 p-6 select-none shrink-0">
        {/* Brand Header */}
        <div className="mb-8 pt-2">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-500 flex items-center justify-center text-white font-extrabold text-xl shadow-lg shadow-amber-500/20">
              L
            </div>
            <div>
              <h1 className="text-lg font-bold leading-tight tracking-tight text-slate-800 dark:text-white">
                Luxmi Shop
              </h1>
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
                {language === 'hi' ? 'एल्युमिनियम & हार्डवेयर' : 'Aluminum & Hardware'}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-4 px-4 py-3.5 rounded-2xl text-left font-medium text-[15px] cursor-pointer ${
                  isActive 
                    ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/15' 
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/50 dark:hover:bg-slate-800/40'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'text-white' : 'text-slate-400 dark:text-slate-400'}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Bottom Toggles & Quick Actions */}
        <div className="space-y-4 pt-4 border-t border-slate-200/30 dark:border-slate-800/30">
          {/* Language Toggle */}
          <button
            onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200/50 dark:border-slate-800/50 text-left text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
          >
            <div className="flex items-center gap-3 font-semibold">
              <Globe2 className="w-4 h-4 text-slate-400" />
              <span>{language === 'en' ? 'हिंदी (Hindi)' : 'English'}</span>
            </div>
            <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md text-slate-500 dark:text-slate-400 font-bold border border-slate-200/20">
              {language.toUpperCase()}
            </span>
          </button>

          {/* Theme Toggle */}
          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between px-4 py-3 rounded-xl border border-slate-200/50 dark:border-slate-800/50 text-left text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
          >
            <div className="flex items-center gap-3 font-semibold">
              {theme === 'light' ? (
                <>
                  <Moon className="w-4 h-4 text-slate-400" />
                  <span>{t('dark')}</span>
                </>
              ) : (
                <>
                  <Sun className="w-4 h-4 text-slate-400" />
                  <span>{t('light')}</span>
                </>
              )}
            </div>
            <span className="text-xs bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md text-slate-500 dark:text-slate-400 font-bold border border-slate-200/20">
              {theme.toUpperCase()}
            </span>
          </button>
        </div>
      </aside>

      {/* Bottom Bar for Mobile Layout */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 h-16 glass border-t border-slate-200/30 dark:border-slate-800/30 flex items-center justify-around px-4 pb-safe z-50">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-1 w-14 h-12 rounded-xl cursor-pointer ${
                isActive ? 'text-amber-500 font-semibold' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] tracking-tight">{item.label.split(' ')[0]}</span>
            </button>
          );
        })}
        {/* Quick Language Toggle on Mobile */}
        <button
          onClick={() => setLanguage(language === 'en' ? 'hi' : 'en')}
          className="flex flex-col items-center justify-center gap-1 w-14 h-12 text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Globe2 className="w-5 h-5 text-amber-500/80" />
          <span className="text-[10px] tracking-tight">{language.toUpperCase()}</span>
        </button>
      </nav>
    </>
  );
};
