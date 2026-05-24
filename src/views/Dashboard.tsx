import React from 'react';
import { useApp } from '../context/AppContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { 
  IndianRupee, 
  TrendingUp, 
  AlertTriangle, 
  Users, 
  CheckCircle,
  Package 
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

export const Dashboard: React.FC = () => {
  const { t, language } = useApp();

  // Reactive DB queries via Dexie hooks
  const customers = useLiveQuery(() => db.customers.toArray()) || [];
  const products = useLiveQuery(() => db.products.toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];

  // 1. Calculate Aggregates
  const totalPending = customers.reduce((sum, c) => sum + c.pendingAmount, 0);

  // Daily Sales (transactions created today)
  const todayStr = new Date().toDateString();
  const todayTransactions = transactions.filter(tx => new Date(tx.date).toDateString() === todayStr);
  const dailySales = todayTransactions.reduce((sum, tx) => {
    // If credit transaction, sales = total amount. If payment transaction, it's not a sale, but payment receipt.
    return sum + (tx.type === 'credit' ? tx.totalAmount : 0);
  }, 0);

  // Monthly Profit (Mocked as 25% of total sales this month for general store calculations)
  const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const monthlySales = transactions.reduce((sum, tx) => {
    const txDate = new Date(tx.date);
    if (tx.type === 'credit' && txDate >= firstDayOfMonth) {
      return sum + tx.totalAmount;
    }
    return sum;
  }, 0);
  const monthlyProfit = Math.round(monthlySales * 0.22); // 22% average retail hardware profit margin

  // 2. Identify top debtors
  const topDebtors = [...customers]
    .filter(c => c.pendingAmount > 0)
    .sort((a, b) => b.pendingAmount - a.pendingAmount)
    .slice(0, 5);

  // 3. Low stock count & list
  const lowStockProducts = products.filter(p => p.stock <= p.lowStockLimit);

  // 4. Graph Data Preparation (Last 7 days credit vs payments)
  const getLast7DaysData = () => {
    const data = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dStr = d.toDateString();
      const formattedDate = d.toLocaleDateString(language === 'hi' ? 'hi-IN' : 'en-US', { day: 'numeric', month: 'short' });

      const dayTxs = transactions.filter(tx => new Date(tx.date).toDateString() === dStr);
      const creditAmt = dayTxs.filter(tx => tx.type === 'credit').reduce((s, tx) => s + tx.totalAmount, 0);
      const paymentAmt = dayTxs.filter(tx => tx.type === 'payment').reduce((s, tx) => s + tx.paidAmount, 0);

      data.push({
        name: formattedDate,
        [t('totalCredit')]: creditAmt,
        [t('totalPaid')]: paymentAmt,
      });
    }
    return data;
  };
  
  const chartData = getLast7DaysData();

  // 5. Pie chart category data
  const getCategoryData = () => {
    const catMap: { [key: string]: number } = {};
    
    // Sum credit volumes by category
    transactions.forEach(tx => {
      if (tx.type === 'credit') {
        tx.items.forEach(item => {
          catMap[item.category] = (catMap[item.category] || 0) + (item.qty * item.price);
        });
      }
    });

    const categories = Object.keys(catMap).map(cat => ({
      name: language === 'hi' ? t('categoriesList')[cat as any] || cat : cat,
      value: catMap[cat]
    }));

    return categories.length > 0 ? categories : [
      { name: t('categoriesList').Tea, value: 400 },
      { name: t('categoriesList').Beverages, value: 300 },
      { name: t('categoriesList')['Aluminum items'], value: 1200 },
      { name: t('categoriesList')['Hardware tools'], value: 800 }
    ];
  };

  const pieData = getCategoryData();
  const COLORS = ['#F59E0B', '#3B82F6', '#10B981', '#EC4899', '#8B5CF6', '#64748B'];

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fade-in p-1">
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
            {t('dashboard')}
          </h2>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            {t('metricsTitle')}
          </p>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-500/10 text-amber-600 dark:bg-amber-500/20 dark:text-amber-400 border border-amber-500/20 font-bold text-xs">
          <CheckCircle className="w-4 h-4" />
          <span>{language === 'hi' ? "डेटा पूरी तरह ऑफलाइन सुरक्षित है" : "Data Secure Offline"}</span>
        </div>
      </div>

      {/* Low stock alerts top strip */}
      {lowStockProducts.length > 0 && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 dark:border-red-500/30 rounded-2xl flex items-center justify-between text-red-600 dark:text-red-400">
          <div className="flex items-center gap-3 font-semibold text-sm">
            <AlertTriangle className="w-5 h-5 animate-bounce" />
            <span>
              {language === 'hi' 
                ? `चेतावनी: ${lowStockProducts.length} सामान का स्टॉक कम है!` 
                : `Alert: ${lowStockProducts.length} products are running low on stock!`}
            </span>
          </div>
          <span className="text-xs font-extrabold uppercase tracking-wider bg-red-500 text-white px-3 py-1 rounded-xl">
            {t('lowStock')}
          </span>
        </div>
      )}

      {/* Grid Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {/* Total Pending Balance Card */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md relative overflow-hidden flex flex-col justify-between group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-500/10 rounded-bl-full flex items-center justify-center transition-all group-hover:scale-110">
            <IndianRupee className="w-8 h-8 text-red-500/80 translate-x-2 -translate-y-2" />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {t('totalPending')}
            </span>
            <span className="text-3xl font-black text-red-500">
              ₹{totalPending.toLocaleString('en-IN')}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-4">
            {language === 'hi' ? "ग्राहकों से वापस लेना है" : "Active credit to collect"}
          </p>
        </div>

        {/* Daily Sales Card */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md relative overflow-hidden flex flex-col justify-between group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/10 rounded-bl-full flex items-center justify-center transition-all group-hover:scale-110">
            <TrendingUp className="w-8 h-8 text-amber-500/80 translate-x-2 -translate-y-2" />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {t('dailySales')}
            </span>
            <span className="text-3xl font-black text-slate-800 dark:text-white">
              ₹{dailySales.toLocaleString('en-IN')}
            </span>
          </div>
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 mt-4">
            {language === 'hi' ? `${todayTransactions.length} लेनदेन आज किए गए` : `${todayTransactions.length} transaction entries today`}
          </p>
        </div>

        {/* Monthly Profit Card */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md relative overflow-hidden flex flex-col justify-between group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-green-500/10 rounded-bl-full flex items-center justify-center transition-all group-hover:scale-110">
            <CheckCircle className="w-8 h-8 text-green-500/80 translate-x-2 -translate-y-2" />
          </div>
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 block mb-1">
              {t('monthlyProfit')}
            </span>
            <span className="text-3xl font-black text-green-500 dark:text-green-400">
              ₹{monthlyProfit.toLocaleString('en-IN')}
            </span>
          </div>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 mt-4">
            {language === 'hi' ? "अनुमानित शुद्ध बचत (22% मार्जिन)" : "Est. net retail savings (22% avg)"}
          </p>
        </div>
      </div>

      {/* Analytics & Graphs */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Trend Area Chart (Col span 2) */}
        <div className="lg:col-span-2 p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md flex flex-col justify-between">
          <div className="flex justify-between items-center mb-6">
            <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              {language === 'hi' ? "उधार बनाम भुगतान रिपोर्ट" : "Udhaar vs Payments Trend"}
            </h4>
            <span className="text-[10px] bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl font-bold uppercase text-slate-500">
              {language === 'hi' ? "7 दिन" : "Last 7 Days"}
            </span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorCredit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#F59E0B" stopOpacity={0.0}/>
                  </linearGradient>
                  <linearGradient id="colorPayment" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" className="dark:stroke-slate-800" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94A3B8" fontSize={10} tickLine={false} />
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'rgba(30, 41, 59, 0.95)', 
                    borderRadius: '16px', 
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px'
                  }} 
                />
                <Area type="monotone" dataKey={t('totalCredit')} stroke="#F59E0B" strokeWidth={2.5} fillOpacity={1} fill="url(#colorCredit)" />
                <Area type="monotone" dataKey={t('totalPaid')} stroke="#10B981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPayment)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category breakdown (Col span 1) */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md flex flex-col justify-between">
          <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-6">
            {language === 'hi' ? "श्रेणी अनुसार बिक्री" : "Sales Category Split"}
          </h4>
          <div className="h-48 relative flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {pieData.map((_, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ 
                    backgroundColor: 'rgba(30, 41, 59, 0.95)', 
                    borderRadius: '16px', 
                    border: 'none',
                    color: '#fff',
                    fontSize: '12px'
                  }} 
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4 max-h-[100px] overflow-y-auto pr-1">
            {pieData.slice(0, 4).map((entry, index) => (
              <div key={entry.name} className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: COLORS[index % COLORS.length] }}></span>
                <span className="truncate">{entry.name}</span>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Debtor tables & Low stock products grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Top outstanding dues */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              {t('topCustomersDues')}
            </h4>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="space-y-3">
            {topDebtors.length > 0 ? (
              topDebtors.map((c) => (
                <div key={c.id} className="flex justify-between items-center p-3 rounded-2xl border border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/20">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-500 font-extrabold text-sm flex items-center justify-center">
                      {c.name.charAt(0)}
                    </div>
                    <div>
                      <span className="text-sm font-bold text-slate-800 dark:text-white block">{c.name}</span>
                      <span className="text-[10px] font-semibold text-slate-400">{c.phone}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-black text-red-500 block">₹{c.pendingAmount}</span>
                    <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-extrabold uppercase ${
                      c.riskCategory === 'high' 
                        ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400' 
                        : c.riskCategory === 'medium'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                        : 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400'
                    }`}>
                      {t((c.riskCategory + 'Risk') as any)}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs font-semibold text-slate-400 py-6 text-center">
                {language === 'hi' ? "सभी ग्राहकों का खाता चुकता है!" : "All accounts cleared!"}
              </p>
            )}
          </div>
        </div>

        {/* Low Stock Alerts Catalog view */}
        <div className="p-6 rounded-3xl glass border border-slate-100 dark:border-slate-800/80 shadow-md flex flex-col justify-between space-y-4">
          <div className="flex justify-between items-center">
            <h4 className="font-extrabold text-sm text-slate-800 dark:text-slate-200 uppercase tracking-wider">
              {t('lowStockAlerts')}
            </h4>
            <Package className="w-4 h-4 text-slate-400" />
          </div>
          <div className="space-y-3 flex-1 overflow-y-auto max-h-[300px] pr-1">
            {lowStockProducts.length > 0 ? (
              lowStockProducts.map((p) => (
                <div key={p.id} className="flex justify-between items-center p-3 rounded-2xl border border-slate-100 dark:border-slate-800/50 hover:bg-slate-50 dark:hover:bg-slate-800/20">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{p.category === 'Tea' ? '☕' : p.category === 'Beverages' ? '🥤' : p.category === 'Aluminum items' ? '⬜' : '🛠️'}</span>
                    <div>
                      <span className="text-sm font-bold text-slate-800 dark:text-white block">{p.name}</span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {language === 'hi' ? `श्रेणी: ${t('categoriesList')[p.category as any] || p.category}` : `Cat: ${p.category}`}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-black text-red-500 block">
                      {p.stock}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 block">
                      {language === 'hi' ? `सीमा: ${p.lowStockLimit}` : `Limit: ${p.lowStockLimit}`}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
                <CheckCircle className="w-8 h-8 text-green-500" />
                <p className="text-xs font-bold text-center">
                  {language === 'hi' ? "सभी सामानों का स्टॉक सुरक्षित है!" : "All items have healthy stock!"}
                </p>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
