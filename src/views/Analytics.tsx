import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Customer, type Product } from '../db';
import { 
  Search, 
  AlertOctagon, 
  ShieldCheck, 
  AlertTriangle, 
  RefreshCw,
  Sparkles
} from 'lucide-react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  ReferenceLine
} from 'recharts';

export const Analytics: React.FC = () => {
  const { t, language, refreshRiskScores } = useApp();

  // Reactive DB queries
  const customers = useLiveQuery(() => db.customers.toArray()) || [];
  const products = useLiveQuery(() => db.products.toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];

  // Local State
  const [nlpQuery, setNlpQuery] = useState('');
  const [nlpResults, setNlpResults] = useState<{ type: 'customers' | 'transactions' | 'products' | 'metrics'; data: any } | null>(null);
  const [nlpMessage, setNlpMessage] = useState('');
  const [isRiskLoading, setIsRiskLoading] = useState(false);

  // Default pre-filled NLP trigger templates
  const querySuggestions = [
    { label: "Today's total sales", q: "Today's sales" },
    { label: "Pending > 5000", q: "Show customers with more than 5000 pending" },
    { label: "Low stock items", q: "Show low stock products" },
    { label: "High risk customers", q: "Show high risk" }
  ];

  // Recalculate Risk levels
  const handleRecalculateRisk = async () => {
    setIsRiskLoading(true);
    try {
      await refreshRiskScores();
    } catch (err) {
      console.error(err);
    } finally {
      setIsRiskLoading(false);
    }
  };

  // Local NLP natural query parser
  const handleRunNlpQuery = (queryText: string) => {
    if (!queryText) return;
    const cleanQ = queryText.toLowerCase().trim();
    setNlpMessage('');
    setNlpResults(null);

    // 1. Check "Today's total sales" / "आज की बिक्री"
    if (cleanQ.includes('today') || cleanQ.includes('sales') || cleanQ.includes('आज') || cleanQ.includes('बिक्री')) {
      const todayStr = new Date().toDateString();
      const todayTxs = transactions.filter(t => new Date(t.date).toDateString() === todayStr);
      const creditTotal = todayTxs.filter(t => t.type === 'credit').reduce((s, t) => s + t.totalAmount, 0);
      const paymentTotal = todayTxs.filter(t => t.type === 'payment').reduce((s, t) => s + t.paidAmount, 0);
      
      setNlpResults({
        type: 'metrics',
        data: {
          title: language === 'hi' ? "आज की बिक्री रिपोर्ट" : "Today's Sales Report",
          items: [
            { label: language === 'hi' ? "आज की कुल बिक्री (उधार)" : "Today's Credit Sales", val: `₹${creditTotal}` },
            { label: language === 'hi' ? "आज का नकद कलेक्शन" : "Today's Cash Collection", val: `₹${paymentTotal}` },
            { label: language === 'hi' ? "कुल कुल लेनदेन संख्या" : "Total Transaction Logs", val: todayTxs.length }
          ]
        }
      });
      setNlpMessage(language === 'hi' ? "आज का हिसाब निकाल लिया गया है!" : "Retrieved today's transaction journal logs.");
      return;
    }

    // 2. Check "Pending > 5000" / "5000 से ज्यादा बकाया"
    const pendingNumMatch = cleanQ.match(/(?:pending|due|balance|baki|बकाया|उधार)\s*(?:>|more than|से ज्यादा|अधिक)?\s*(\d+)/i);
    if (pendingNumMatch || cleanQ.includes('pending') || cleanQ.includes('बकाया')) {
      const limit = pendingNumMatch ? parseInt(pendingNumMatch[1], 10) : 5000;
      const matchedCusts = customers.filter(c => c.pendingAmount > limit);
      
      setNlpResults({
        type: 'customers',
        data: matchedCusts
      });
      setNlpMessage(
        language === 'hi' 
          ? `₹${limit} से ज्यादा बकाया वाले ${matchedCusts.length} ग्राहक मिले!` 
          : `Found ${matchedCusts.length} customers with outstanding pending balances > ₹${limit}.`
      );
      return;
    }

    // 3. Check "Low stock" / "कम स्टॉक"
    if (cleanQ.includes('stock') || cleanQ.includes('low') || cleanQ.includes('कम') || cleanQ.includes('खाली')) {
      const matchedProds = products.filter(p => p.stock <= p.lowStockLimit);
      setNlpResults({
        type: 'products',
        data: matchedProds
      });
      setNlpMessage(
        language === 'hi'
          ? `स्टॉक लिमिट से कम वाले ${matchedProds.length} सामान मिले!`
          : `Identified ${matchedProds.length} products with stock below threshold levels.`
      );
      return;
    }

    // 4. Check "High Risk" / "रिस्क"
    if (cleanQ.includes('risk') || cleanQ.includes('जोखिम') || cleanQ.includes('रिस्क') || cleanQ.includes('खतरनाक')) {
      const matchedCusts = customers.filter(c => c.riskCategory === 'high');
      setNlpResults({
        type: 'customers',
        data: matchedCusts
      });
      setNlpMessage(
        language === 'hi'
          ? `हाई रिस्क (जोखिम वाले) ${matchedCusts.length} खाताधारक मिले!`
          : `Identified ${matchedCusts.length} high repayment risk customer accounts.`
      );
      return;
    }

    // Fallback if not matching keywords
    setNlpMessage(
      language === 'hi'
        ? "समझ नहीं पाया। कृपया 'Today sales', 'Pending > 2000' या 'Low stock' लिखकर पूछें।"
        : "Query not recognized. Try: 'Today's sales', 'Pending > 2000', or 'Low stock items'."
    );
  };

  // Group customer counts by risk
  const highRiskCount = customers.filter(c => c.riskCategory === 'high').length;
  const mediumRiskCount = customers.filter(c => c.riskCategory === 'medium').length;
  const lowRiskCount = customers.filter(c => c.riskCategory === 'low').length;

  // Recharts Debt dispersion Bar Chart Data
  const getRiskChartData = () => {
    return customers.map(c => ({
      name: c.name.split(' ')[0],
      pendingAmount: c.pendingAmount,
      "Risk Score": c.riskScore
    })).sort((a, b) => b.pendingAmount - a.pendingAmount).slice(0, 8);
  };

  const riskChartData = getRiskChartData();

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fade-in p-1 select-none">
      
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
            {t('analytics')}
          </h2>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            {language === 'hi' ? "स्मार्ट हिसाब व उधार विश्लेषण" : "Smart analytics & natural language ledger queries"}
          </p>
        </div>
        
        {/* Recalculate Risk Engine */}
        <button
          onClick={handleRecalculateRisk}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-500/10 text-amber-600 hover:bg-amber-500/20 dark:bg-amber-500/20 dark:text-amber-400 font-bold text-xs cursor-pointer border border-amber-500/20 shadow-sm"
        >
          <RefreshCw className={`w-4 h-4 ${isRiskLoading ? 'animate-spin' : ''}`} />
          <span>{language === 'hi' ? "जोखिम अपडेट करें" : "Refresh Risk Engine"}</span>
        </button>
      </div>

      {/* Smart Query NLP Input Section */}
      <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800 shadow-md space-y-4">
        <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-500 animate-pulse" />
          {language === 'hi' ? "लक्ष्मी AI / बोलकर / लिखकर हिसाब खोजें" : "Luxmi Smart Query Box"}
        </h4>
        
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-4" />
            <input
              type="text"
              placeholder={t('nlpQueryPlaceholder')}
              value={nlpQuery}
              onChange={(e) => setNlpQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleRunNlpQuery(nlpQuery)}
              className="w-full pl-11 pr-4 py-3.5 rounded-2xl border border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 text-xs font-semibold focus:outline-none focus:border-amber-500 text-slate-700 dark:text-slate-300 shadow-sm"
            />
          </div>
          <button
            onClick={() => handleRunNlpQuery(nlpQuery)}
            className="px-6 py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs cursor-pointer shadow-md shadow-amber-500/10 whitespace-nowrap"
          >
            {t('nlpQueryBtn')}
          </button>
        </div>

        {/* Suggested NLP Clicks */}
        <div className="flex flex-wrap gap-2 pt-1.5 items-center">
          <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">{language === 'hi' ? "सुझाव:" : "Suggestions:"}</span>
          {querySuggestions.map((item, idx) => (
            <button
              key={idx}
              onClick={() => {
                setNlpQuery(item.q);
                handleRunNlpQuery(item.q);
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-100 dark:border-slate-800/80 bg-white dark:bg-slate-900 text-[10px] font-bold text-slate-500 hover:text-amber-500 hover:border-amber-500/30 cursor-pointer transition-all"
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* NLP Display Results Table */}
        {nlpMessage && (
          <div className="mt-4 pt-4 border-t border-slate-200/40 dark:border-slate-800/40 space-y-4 animate-fade-in">
            <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 italic">
              * {nlpMessage}
            </p>

            {/* If metrics matched */}
            {nlpResults && nlpResults.type === 'metrics' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {nlpResults.data.items.map((m: any, idx: number) => (
                  <div key={idx} className="p-4 rounded-2xl border border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold">
                    <span className="text-slate-400 block mb-1">{m.label}</span>
                    <span className="text-lg font-black text-slate-800 dark:text-white">{m.val}</span>
                  </div>
                ))}
              </div>
            )}

            {/* If customers list matched */}
            {nlpResults && nlpResults.type === 'customers' && (
              <div className="border border-slate-100 dark:border-slate-800/80 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {nlpResults.data.length > 0 ? (
                  nlpResults.data.map((c: Customer) => (
                    <div key={c.id} className="flex justify-between items-center p-3.5 bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <div>
                        <span className="font-extrabold text-slate-800 dark:text-white block">{c.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium mt-0.5 block">{c.phone}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-red-500 block">₹{c.pendingAmount}</span>
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase mt-1 ${
                          c.riskCategory === 'high' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'
                        }`}>
                          {t((c.riskCategory + 'Risk') as any)}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-semibold text-slate-400 text-center py-4">{language === 'hi' ? "कोई ग्राहक मेल नहीं खाता" : "No customers matched your filter."}</p>
                )}
              </div>
            )}

            {/* If products matched */}
            {nlpResults && nlpResults.type === 'products' && (
              <div className="border border-slate-100 dark:border-slate-800/80 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                {nlpResults.data.length > 0 ? (
                  nlpResults.data.map((p: Product) => (
                    <div key={p.id} className="flex justify-between items-center p-3.5 bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold text-slate-700 dark:text-slate-300">
                      <div>
                        <span className="font-extrabold text-slate-800 dark:text-white block">{p.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium mt-0.5 block">{t('categoriesList')[p.category as any] || p.category}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-black text-red-500 block">{p.stock} units remaining</span>
                        <span className="text-[9px] text-slate-400 font-bold">Min alert threshold: {p.lowStockLimit}</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-semibold text-slate-400 text-center py-4">{language === 'hi' ? "कोई सामान कम स्टॉक में नहीं है" : "All products are cataloged in safe stocks."}</p>
                )}
              </div>
            )}

          </div>
        )}
      </div>

      {/* Grid: Risk overview & chart */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Risk Level Dispersion Dashboard */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800 shadow-md flex flex-col justify-between space-y-6">
          <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
            {t('riskPredictor')}
          </h4>

          {/* Cards dispersion */}
          <div className="space-y-3 flex-1 flex flex-col justify-center">
            <div className="p-4 rounded-2xl border border-red-500/10 bg-red-500/[0.02] flex justify-between items-center">
              <div className="flex items-center gap-3">
                <AlertOctagon className="w-5 h-5 text-red-500 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">{t('highRisk')}</span>
                  <span className="text-[9px] text-slate-400">{t('riskExplanation').split(' ')[0]}</span>
                </div>
              </div>
              <span className="text-lg font-black text-red-500">{highRiskCount}</span>
            </div>

            <div className="p-4 rounded-2xl border border-amber-500/10 bg-amber-500/[0.02] flex justify-between items-center">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">{t('mediumRisk')}</span>
                  <span className="text-[9px] text-slate-400">{t('riskExplanation').split(' ')[0]}</span>
                </div>
              </div>
              <span className="text-lg font-black text-amber-500">{mediumRiskCount}</span>
            </div>

            <div className="p-4 rounded-2xl border border-green-500/10 bg-green-500/[0.02] flex justify-between items-center">
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-green-500 shrink-0" />
                <div>
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 block">{t('lowRisk')}</span>
                  <span className="text-[9px] text-slate-400">{t('riskExplanation').split(' ')[0]}</span>
                </div>
              </div>
              <span className="text-lg font-black text-green-500">{lowRiskCount}</span>
            </div>
          </div>
        </div>

        {/* Risk Outstanding Dispersion Bar Chart */}
        <div className="lg:col-span-2 p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800 shadow-md flex flex-col justify-between">
          <div className="flex justify-between items-center mb-6">
            <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              {language === 'hi' ? "शीर्ष उधार ग्राहक बनाम जोखिम स्कोर" : "Top Outstanding Dues & Customer Risk Index"}
            </h4>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskChartData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-slate-800" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={9} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={9} tickLine={false} />
                <Tooltip
                  contentStyle={{ 
                    backgroundColor: 'rgba(30, 41, 59, 0.95)', 
                    borderRadius: '16px', 
                    border: 'none',
                    color: '#fff',
                    fontSize: '11px'
                  }} 
                />
                <ReferenceLine y={5000} label={{ value: '₹5k Dues Limit', fill: '#EF4444', fontSize: 8 }} stroke="#EF4444" strokeDasharray="3 3" />
                {/* Outstanding amount bar chart */}
                <Bar name={language === 'hi' ? 'बकाया उधार' : 'Pending Dues'} dataKey="pendingAmount" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                {/* Risk score bar chart */}
                <Bar dataKey="Risk Score" fill="#F59E0B" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
};
