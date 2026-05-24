import React, { createContext, useContext, useState, useEffect } from 'react';
import { db, seedDatabase, type Customer, type Transaction } from '../db';
import { en } from '../locales/en';
import { hi } from '../locales/hi';

type LanguageType = 'en' | 'hi';
type ThemeType = 'light' | 'dark';

interface AppContextProps {
  language: LanguageType;
  theme: ThemeType;
  setLanguage: (lang: LanguageType) => void;
  toggleTheme: () => void;
  t: (key: keyof typeof en) => any;
  isDbReady: boolean;
  
  // High-level transaction actions (handles secondary updates like stocks & customer totals)
  addCreditTransaction: (
    customerId: string, 
    items: { productId: string; name: string; qty: number; price: number; category: string }[], 
    paidAmount: number, 
    notes: string
  ) => Promise<void>;
  
  addPaymentTransaction: (
    customerId: string, 
    paidAmount: number, 
    notes: string
  ) => Promise<void>;

  refreshRiskScores: () => Promise<void>;
}

const AppContext = createContext<AppContextProps | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<LanguageType>(() => {
    return (localStorage.getItem('luxmi_lang') as LanguageType) || 'en';
  });
  
  const [theme, setThemeState] = useState<ThemeType>(() => {
    return (localStorage.getItem('luxmi_theme') as ThemeType) || 'light';
  });

  const [isDbReady, setIsDbReady] = useState(false);

  // Initialize and Seed IndexedDB on mount
  useEffect(() => {
    const initDb = async () => {
      try {
        await db.open();
        await seedDatabase();
        setIsDbReady(true);
      } catch (err) {
        console.error("IndexedDB Open / Seed failed:", err);
        // Fallback if open throws
        setIsDbReady(true); 
      }
    };
    initDb();
  }, []);

  // Sync theme to document body
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const setLanguage = (lang: LanguageType) => {
    setLanguageState(lang);
    localStorage.setItem('luxmi_lang', lang);
  };

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setThemeState(nextTheme);
    localStorage.setItem('luxmi_theme', nextTheme);
  };

  // Translation lookup helper
  const t = (key: keyof typeof en): any => {
    const dict = language === 'hi' ? hi : en;
    return dict[key] || en[key] || String(key);
  };

  // Internal risk score algorithm (calculates risk based on debt metrics)
  const calculateCustomerRisk = (cust: Customer, oldestUnpaidDays: number): { score: number; cat: 'low' | 'medium' | 'high' } => {
    if (cust.pendingAmount <= 0) {
      return { score: 0, cat: 'low' };
    }

    let score = 0;

    // 1. Debt Volume Factor (Pending / Credit ratio)
    const ratio = cust.pendingAmount / (cust.totalCredit || 1);
    score += ratio * 35; // Max 35 points for high debt ratio

    // 2. Total Outstanding Magnitude
    // Over 5000 pending adds significant risk
    if (cust.pendingAmount > 5000) {
      score += Math.min(25, (cust.pendingAmount / 5000) * 10); // Max 25 points
    }

    // 3. Outstanding Age factor
    if (oldestUnpaidDays > 30) {
      score += 40; // High penalty for >30 days delay
    } else if (oldestUnpaidDays > 14) {
      score += 20; // Moderate penalty
    }

    const finalScore = Math.min(100, Math.round(score));
    let cat: 'low' | 'medium' | 'high' = 'low';
    if (finalScore > 70) cat = 'high';
    else if (finalScore > 30) cat = 'medium';

    return { score: finalScore, cat };
  };

  const refreshRiskScores = async () => {
    const customers = await db.customers.toArray();
    for (const cust of customers) {
      // Find oldest transaction that has pending balance
      const txs = await db.transactions
        .where('customerId')
        .equals(cust.id)
        .toArray();
      
      let oldestUnpaidDays = 0;
      const unpaidTxs = txs.filter(t => t.type === 'credit' && t.remainingAmount > 0);
      
      if (unpaidTxs.length > 0) {
        const oldestDate = new Date(
          unpaidTxs.reduce((oldest, current) => 
            new Date(current.date) < new Date(oldest.date) ? current : oldest
          ).date
        );
        oldestUnpaidDays = (Date.now() - oldestDate.getTime()) / (1000 * 60 * 60 * 24);
      }

      const risk = calculateCustomerRisk(cust, oldestUnpaidDays);
      
      await db.customers.update(cust.id, {
        riskScore: risk.score,
        riskCategory: risk.cat
      });
    }
  };

  // Helper action: Add Credit Entry (reduces stock, recalculates pending debt)
  const addCreditTransaction = async (
    customerId: string, 
    items: { productId: string; name: string; qty: number; price: number; category: string }[], 
    paidAmount: number, 
    notes: string
  ) => {
    const customer = await db.customers.get(customerId);
    if (!customer) throw new Error("Customer not found");

    // Calculate total amount
    const totalAmount = items.reduce((sum, item) => sum + (item.qty * item.price), 0);
    const remainingAmount = totalAmount - paidAmount;

    // 1. Create Credit Transaction record
    const txId = 't_' + Date.now();
    const newTx: Transaction = {
      id: txId,
      customerId,
      customerName: customer.name,
      date: new Date().toISOString(),
      type: 'credit',
      totalAmount,
      paidAmount,
      remainingAmount,
      items: items.map(i => ({
        productName: i.name,
        qty: i.qty,
        price: i.price,
        category: i.category
      })),
      notes
    };
    await db.transactions.add(newTx);

    // 2. Reduce product inventory stock
    for (const item of items) {
      if (item.productId) {
        const prod = await db.products.get(item.productId);
        if (prod) {
          const nextStock = Math.max(0, prod.stock - item.qty);
          await db.products.update(item.productId, { stock: nextStock });
        }
      }
    }

    // 3. Update customer aggregates
    const nextPending = customer.pendingAmount + remainingAmount;
    const nextTotalCredit = customer.totalCredit + totalAmount;
    const nextTotalPaid = customer.totalPaid + paidAmount;

    await db.customers.update(customerId, {
      pendingAmount: nextPending,
      totalCredit: nextTotalCredit,
      totalPaid: nextTotalPaid
    });

    // 4. Update risk score
    await refreshRiskScores();
  };

  // Helper action: Add Payment Entry (credits payments and updates totals)
  const addPaymentTransaction = async (
    customerId: string, 
    paidAmount: number, 
    notes: string
  ) => {
    const customer = await db.customers.get(customerId);
    if (!customer) throw new Error("Customer not found");

    // 1. Add payment transaction record
    const txId = 't_' + Date.now();
    const newTx: Transaction = {
      id: txId,
      customerId,
      customerName: customer.name,
      date: new Date().toISOString(),
      type: 'payment',
      totalAmount: 0,
      paidAmount,
      remainingAmount: Math.max(0, customer.pendingAmount - paidAmount),
      items: [],
      notes
    };
    await db.transactions.add(newTx);

    // 2. Adjust remaining balance on oldest credits first
    let creditRemainingToClear = paidAmount;
    const customerCredits = await db.transactions
      .where('customerId')
      .equals(customerId)
      .and(t => t.type === 'credit' && t.remainingAmount > 0)
      .toArray();
    
    // Sort credit transactions ascending (oldest first) to clear oldest debts first
    customerCredits.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    for (const cred of customerCredits) {
      if (creditRemainingToClear <= 0) break;

      const clearAmt = Math.min(cred.remainingAmount, creditRemainingToClear);
      const nextRemaining = cred.remainingAmount - clearAmt;
      const nextPaid = cred.paidAmount + clearAmt;

      await db.transactions.update(cred.id, {
        remainingAmount: nextRemaining,
        paidAmount: nextPaid
      });

      creditRemainingToClear -= clearAmt;
    }

    // 3. Update customer record aggregates
    const nextPending = Math.max(0, customer.pendingAmount - paidAmount);
    const nextTotalPaid = customer.totalPaid + paidAmount;

    await db.customers.update(customerId, {
      pendingAmount: nextPending,
      totalPaid: nextTotalPaid
    });

    // 4. Update risk score
    await refreshRiskScores();
  };

  return (
    <AppContext.Provider value={{
      language,
      theme,
      setLanguage,
      toggleTheme,
      t,
      isDbReady,
      addCreditTransaction,
      addPaymentTransaction,
      refreshRiskScores
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
};
