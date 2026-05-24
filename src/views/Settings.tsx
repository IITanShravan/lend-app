import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { db, seedDatabase } from '../db';
import { 
  Download, 
  Upload, 
  Trash2, 
  RefreshCw, 
  Globe2, 
  Moon, 
  Sun, 
  ShieldAlert
} from 'lucide-react';

export const Settings: React.FC = () => {
  const { t, language, setLanguage, theme, toggleTheme } = useApp();
  const [backupMsg, setBackupMsg] = useState('');
  const [isBackupLoading, setIsBackupLoading] = useState(false);

  // Backup Export: Serializes all IndexedDB tables into a JSON download
  const handleExportBackup = async () => {
    setIsBackupLoading(true);
    setBackupMsg('');
    try {
      const customers = await db.customers.toArray();
      const products = await db.products.toArray();
      const transactions = await db.transactions.toArray();

      const backupObj = {
        version: 1,
        exportedAt: new Date().toISOString(),
        appName: "LuxmiShopDBBackup",
        data: { customers, products, transactions }
      };

      // Create blob and auto-trigger browser download
      const jsonStr = JSON.stringify(backupObj, null, 2);
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `luxmi_shop_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setBackupMsg(language === 'hi' ? "सफलतापूर्वक बैकअप फाइल डाउनलोड हो गई!" : "Backup JSON exported successfully!");
    } catch (err) {
      console.error(err);
      setBackupMsg(language === 'hi' ? "बैकअप बनाने में त्रुटि!" : "Error exporting backup!");
    } finally {
      setIsBackupLoading(false);
    }
  };

  // Backup Import: Parses a JSON file and writes to IndexedDB
  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsBackupLoading(true);
    setBackupMsg('');
    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        const jsonContent = event.target?.result as string;
        const backupObj = JSON.parse(jsonContent);

        if (backupObj.appName !== "LuxmiShopDBBackup") {
          throw new Error("Invalid backup signature file.");
        }

        const { customers, products, transactions } = backupObj.data;

        // Clear existing IndexedDB
        await db.customers.clear();
        await db.products.clear();
        await db.transactions.clear();

        // Write new bulk data
        if (customers.length > 0) await db.customers.bulkAdd(customers);
        if (products.length > 0) await db.products.bulkAdd(products);
        if (transactions.length > 0) await db.transactions.bulkAdd(transactions);

        setBackupMsg(language === 'hi' ? "बैकअप सफलतापूर्वक रीस्टोर हो गया है!" : "Ledger backup restored successfully!");
        
        setTimeout(() => {
          window.location.reload(); // Hard refresh to sync reactive live queries
        }, 1000);

      } catch (err: any) {
        console.error(err);
        setBackupMsg(language === 'hi' ? "बैकअप फाइल गलत है!" : `Error restoring backup: ${err.message}`);
      } finally {
        setIsBackupLoading(false);
      }
    };

    reader.readAsText(file);
  };

  // Danger Zone: Clear database
  const handleClearDatabase = async () => {
    const confirmed = window.confirm(
      language === 'hi' 
        ? "सावधान: क्या आप सचमुच पूरा खाता बही और स्टॉक का डेटा डिलीट करना चाहते हैं? यह वापस नहीं आएगा।"
        : "CAUTION: Are you absolutely sure you want to completely erase all ledger accounts, products, and transactions? This cannot be undone."
    );

    if (confirmed) {
      setIsBackupLoading(true);
      try {
        await db.customers.clear();
        await db.products.clear();
        await db.transactions.clear();
        setBackupMsg(language === 'hi' ? "सभी डेटा साफ कर दिया गया है!" : "Database cleared successfully!");
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } catch (err) {
        console.error(err);
      } finally {
        setIsBackupLoading(false);
      }
    }
  };

  // Re-seed Database with demo mock data
  const handleResetDemoData = async () => {
    setIsBackupLoading(true);
    try {
      await db.customers.clear();
      await db.products.clear();
      await db.transactions.clear();
      await seedDatabase();
      setBackupMsg(language === 'hi' ? "डेमो डेटा रीसेट हो गया है!" : "Demo mock data seeded successfully!");
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err) {
      console.error(err);
    } finally {
      setIsBackupLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fade-in p-1 select-none">
      
      {/* Header */}
      <div>
        <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
          {t('settings')}
        </h2>
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
          {language === 'hi' ? "भाषा, डेटा बैकअप और ऐप नियंत्रण" : "Language toggles, backups management and database restoration controls"}
        </p>
      </div>

      {/* Main Settings Body */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Core Preferences Drawer */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md space-y-5">
          <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            {language === 'hi' ? "ऐप प्राथमिकताएं" : "System Settings Preferences"}
          </h4>

          {/* Languages selection toggles */}
          <div className="flex justify-between items-center py-3 border-b border-slate-100 dark:border-slate-800/40">
            <div className="flex items-center gap-3">
              <Globe2 className="w-5 h-5 text-amber-500" />
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">{t('language')}</span>
                <span className="text-[10px] text-slate-400">English / हिंदी (Hindi) toggles</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 bg-slate-100/50 dark:bg-slate-900 border border-slate-200/20 p-1 rounded-xl">
              <button
                onClick={() => setLanguage('en')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                  language === 'en' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                EN
              </button>
              <button
                onClick={() => setLanguage('hi')}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                  language === 'hi' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                हिन्दी
              </button>
            </div>
          </div>

          {/* Theme controls */}
          <div className="flex justify-between items-center py-3 border-b border-slate-100 dark:border-slate-800/40">
            <div className="flex items-center gap-3">
              <Moon className="w-5 h-5 text-amber-500" />
              <div>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">{t('theme')}</span>
                <span className="text-[10px] text-slate-400">Customize dark or light canvas</span>
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100/50 hover:bg-slate-200/30 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer border border-slate-200/20"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4 text-amber-500" />}
              <span className="capitalize">{theme === 'light' ? t('dark') : t('light')}</span>
            </button>
          </div>
        </div>

        {/* Local Backup Restoration Area */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md space-y-5">
          <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            {language === 'hi' ? "डेटा सुरक्षा और बैकअप" : "Data Safeguards & backups"}
          </h4>
          <p className="text-[11px] font-semibold text-slate-400 leading-relaxed">
            {language === 'hi' 
              ? "चूंकि यह ऐप इसी डिवाइस में चलता है, इसलिए हम सिफारिश करते हैं कि आप सप्ताह में एक बार बैकअप फाइल डाउनलोड करें ताकि आपका खाता बही हमेशा सुरक्षित रहे।"
              : "Since your ledger is stored 100% locally in this web browser, export a backup JSON file once a week to safeguard your client records."}
          </p>

          {/* Backup messages feedback */}
          {backupMsg && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs font-semibold text-amber-600 dark:text-amber-400 text-center animate-pulse">
              {backupMsg}
            </div>
          )}

          {/* Action triggers */}
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={handleExportBackup}
              disabled={isBackupLoading}
              className="py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer shadow-md shadow-amber-500/10 flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>{language === 'hi' ? "बैकअप निकालें" : "Export Backup"}</span>
            </button>

            {/* Input trigger */}
            <div className="relative">
              <input
                type="file"
                accept=".json"
                onChange={handleImportBackup}
                disabled={isBackupLoading}
                className="hidden"
                id="upload-backup-btn"
              />
              <label
                htmlFor="upload-backup-btn"
                className="py-3 rounded-2xl border border-slate-200/50 dark:border-slate-800 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/60 text-slate-600 dark:text-slate-300 font-bold text-xs cursor-pointer shadow-sm flex items-center justify-center gap-2 border-dashed text-center"
              >
                <Upload className="w-4 h-4 text-amber-500" />
                <span>{language === 'hi' ? "बैकअप डालें" : "Import Backup"}</span>
              </label>
            </div>
          </div>
        </div>

        {/* Danger zone controls (Span across on wide view) */}
        <div className="col-span-1 md:col-span-2 p-6 rounded-3xl border border-red-500/10 bg-red-500/[0.01] shadow-md space-y-5">
          <h4 className="font-extrabold text-sm text-red-500 uppercase tracking-wider flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-red-500" />
            {language === 'hi' ? "डेंजर ज़ोन (खतरे का क्षेत्र)" : "System Reset Utilities (Danger Zone)"}
          </h4>

          <div className="flex flex-col sm:flex-row gap-4">
            <button
              onClick={handleResetDemoData}
              disabled={isBackupLoading}
              className="flex-1 py-3 rounded-2xl border border-amber-500/20 text-amber-600 dark:border-amber-500/30 dark:text-amber-400 font-bold text-xs cursor-pointer hover:bg-amber-500/5 flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{language === 'hi' ? "डेमो डेटा रीसेट करें" : "Reset mock shop defaults"}</span>
            </button>

            <button
              onClick={handleClearDatabase}
              disabled={isBackupLoading}
              className="flex-1 py-3 rounded-2xl bg-red-500 hover:bg-red-600 text-white font-bold text-xs cursor-pointer shadow-md shadow-red-500/10 flex items-center justify-center gap-2"
            >
              <Trash2 className="w-4 h-4" />
              <span>{language === 'hi' ? "पूरा डेटा साफ करें" : "Factory clean database"}</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
export default Settings;
