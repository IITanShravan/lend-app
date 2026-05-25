import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Customer } from '../db';
import { 
  Search, 
  UserPlus, 
  Plus, 
  Minus, 
  Phone, 
  MapPin, 
  Calendar,
  Send, 
  X, 
  Volume2,
  Users,
  Trash2,
  RotateCcw
} from 'lucide-react';
import { useSpeech } from '../hooks/useSpeech';

export const Customers: React.FC = () => {
  const { t, language, addCreditTransaction, addPaymentTransaction } = useApp();
  const { speakPendingAmount } = useSpeech();

  // Reactive IndexedDB Queries
  const customers = useLiveQuery(() => db.customers.toArray()) || [];
  const products = useLiveQuery(() => db.products.toArray()) || [];
  const transactions = useLiveQuery(() => db.transactions.toArray()) || [];

  // Local Component State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  
  // Tab state: 'regular' or 'temporary'
  const [customerTypeTab, setCustomerTypeTab] = useState<'regular' | 'temporary'>('regular');
  // Multi-select for temporary customers
  const [selectedTempIds, setSelectedTempIds] = useState<string[]>([]);

  // Modals state
  const [isAddCustOpen, setIsAddCustOpen] = useState(false);
  const [isAddCreditOpen, setIsAddCreditOpen] = useState(false);
  const [isPayOpen, setIsPayOpen] = useState(false);
  
  // Delete Customer Security states
  const [isDeleteCustOpen, setIsDeleteCustOpen] = useState(false);
  const [mathNum1, setMathNum1] = useState(0);
  const [mathNum2, setMathNum2] = useState(0);
  const [mathAnswer, setMathAnswer] = useState('');

  // Clear Ledger History states
  const [isClearHistoryOpen, setIsClearHistoryOpen] = useState(false);
  const [clearHistoryMath1, setClearHistoryMath1] = useState(0);
  const [clearHistoryMath2, setClearHistoryMath2] = useState(0);
  const [clearHistoryMathAnswer, setClearHistoryMathAnswer] = useState('');

  // Bulk Delete state
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);

  const handleOpenDeleteCustomerModal = () => {
    const num1 = Math.floor(Math.random() * 9) + 6; // 6 to 14
    const num2 = Math.floor(Math.random() * 8) + 3; // 3 to 10
    setMathNum1(num1);
    setMathNum2(num2);
    setMathAnswer('');
    setIsDeleteCustOpen(true);
  };

  const handleDeleteCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || parseInt(mathAnswer, 10) !== mathNum1 + mathNum2) return;
    try {
      // 1. Delete customer
      await db.customers.delete(selectedCustomerId);
      // 2. Wipe their transactions
      await db.transactions.where('customerId').equals(selectedCustomerId).delete();
      
      // Close & reset
      setSelectedCustomerId(null);
      setIsDeleteCustOpen(false);
    } catch (err) {
      console.error("Failed to delete customer:", err);
    }
  };

  const handleClearHistorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || parseInt(clearHistoryMathAnswer, 10) !== clearHistoryMath1 + clearHistoryMath2) return;
    try {
      // 1. Clear transactions
      await db.transactions.where('customerId').equals(selectedCustomerId).delete();
      // 2. Reset customer metrics to 0
      await db.customers.update(selectedCustomerId, {
        totalCredit: 0,
        totalPaid: 0,
        pendingAmount: 0,
        riskScore: 0,
        riskCategory: 'low'
      });
      setIsClearHistoryOpen(false);
    } catch (err) {
      console.error("Failed to clear history:", err);
    }
  };

  const handleBulkDeleteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedTempIds.length === 0) return;
    try {
      // 1. Delete customers in bulk
      await db.customers.bulkDelete(selectedTempIds);
      // 2. Delete transactions in bulk
      await db.transactions.where('customerId').anyOf(selectedTempIds).delete();

      setSelectedTempIds([]);
      setSelectedCustomerId(null);
      setIsBulkDeleteOpen(false);
    } catch (err) {
      console.error("Failed to bulk delete temporary customers:", err);
    }
  };

  // Form states
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [isTempCustomer, setIsTempCustomer] = useState(false);
  const [tempCustomerDetails, setTempCustomerDetails] = useState('');
  
  // Credit Transaction state
  const [selectedProductId, setSelectedProductId] = useState('');
  const [creditQty, setCreditQty] = useState(1);
  const [creditRate, setCreditRate] = useState(0);
  const [creditAdvance, setCreditAdvance] = useState(0);
  const [creditNotes, setCreditNotes] = useState('');
  const [tempItems, setTempItems] = useState<{ productId: string; name: string; qty: number; price: number; category: string }[]>([]);

  // Payment Transaction state
  const [payAmount, setPayAmount] = useState(0);
  const [payNotes, setPayNotes] = useState('');

  // Selected customer details
  const activeCustomer = customers.find(c => c.id === selectedCustomerId) || null;
  const activeTransactions = transactions
    .filter(t => t.customerId === selectedCustomerId)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()); // Newest first

  // Filtering customer list by search query AND temporary tab
  const filteredCustomers = customers.filter(c => {
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.phone.includes(searchQuery);
    if (customerTypeTab === 'temporary') {
      return matchesSearch && !!c.isTemporary;
    } else {
      return matchesSearch && !c.isTemporary;
    }
  });

  // Handle Product Select change
  const handleProductSelect = (prodId: string) => {
    setSelectedProductId(prodId);
    const prod = products.find(p => p.id === prodId);
    if (prod) {
      setCreditRate(prod.price);
    }
  };

  // Add Item to current temporary bill
  const handleAddTempItem = () => {
    if (!selectedProductId) return;
    const prod = products.find(p => p.id === selectedProductId);
    if (prod) {
      setTempItems([
        ...tempItems,
        {
          productId: prod.id,
          name: prod.name,
          qty: creditQty,
          price: creditRate,
          category: prod.category
        }
      ]);
      // Reset input fields
      setSelectedProductId('');
      setCreditQty(1);
      setCreditRate(0);
    }
  };

  // Submit Credit Entry
  const handleCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || tempItems.length === 0) return;
    
    try {
      await addCreditTransaction(
        selectedCustomerId,
        tempItems,
        creditAdvance,
        creditNotes || (language === 'hi' ? "उधार एंट्री दर्ज" : "Udhaar ledger entry")
      );
      
      // Reset & close
      setTempItems([]);
      setCreditAdvance(0);
      setCreditNotes('');
      setIsAddCreditOpen(false);
    } catch (err) {
      console.error(err);
    }
  };

  // Submit Payment Record
  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomerId || payAmount <= 0) return;

    try {
      await addPaymentTransaction(
        selectedCustomerId,
        payAmount,
        payNotes || (language === 'hi' ? "नकद भुगतान प्राप्त" : "Cash payment received")
      );

      // Reset & close
      setPayAmount(0);
      setPayNotes('');
      setIsPayOpen(false);
    } catch (err) {
      console.error(err);
    }
  };

  // Add Customer Submit
  const handleAddCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName || !newCustPhone) return;

    try {
      const newId = 'c_' + Date.now();
      await db.customers.add({
        id: newId,
        name: newCustName,
        phone: newCustPhone,
        address: newCustAddress || undefined,
        createdAt: new Date().toISOString(),
        pendingAmount: 0,
        totalCredit: 0,
        totalPaid: 0,
        riskScore: 0,
        riskCategory: 'low',
        isTemporary: isTempCustomer,
        tempDetails: isTempCustomer ? tempCustomerDetails : undefined
      });

      // Reset, close & select
      setNewCustName('');
      setNewCustPhone('');
      setNewCustAddress('');
      setIsTempCustomer(false);
      setTempCustomerDetails('');
      setIsAddCustOpen(false);
      
      // Automatically switch tab to match added customer type
      setCustomerTypeTab(isTempCustomer ? 'temporary' : 'regular');
      setSelectedCustomerId(newId);
    } catch (err) {
      console.error(err);
    }
  };

  // WhatsApp reminder generator
  const triggerWhatsAppReminder = (cust: Customer) => {
    const message = language === 'hi'
      ? `नमस्ते ${cust.name}, लक्ष्मी एल्युमिनियम & हार्डवेयर शॉप पर आपका कुल बकाया उधार ₹${cust.pendingAmount} है। कृपया जल्द ही भुगतान करें। धन्यवाद!`
      : `Namaste ${cust.name}, your total pending amount at Luxmi Aluminum Hardware Shop is ₹${cust.pendingAmount}. Please clear your dues at your earliest convenience. Thank you!`;
    
    const waUrl = `https://wa.me/91${cust.phone}?text=${encodeURIComponent(message)}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-6rem)] md:h-[calc(100vh-4rem)] animate-fade-in p-1 select-none">
      
      {/* Left Column: Customer Selector */}
      <div className="w-full md:w-80 flex flex-col glass border border-slate-100 dark:border-slate-800/80 rounded-3xl p-4 shrink-0 max-h-full">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-extrabold text-sm text-slate-800 dark:text-white uppercase tracking-wider">
            {t('customerList')}
          </h3>
          <button
            onClick={() => setIsAddCustOpen(true)}
            className="w-8 h-8 rounded-xl bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center cursor-pointer shadow-md shadow-amber-500/10"
          >
            <UserPlus className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder={t('searchCustomer')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 text-xs font-semibold focus:outline-none focus:border-amber-500 text-slate-700 dark:text-slate-300"
          />
        </div>

        {/* Customer Type Segmented Switcher */}
        <div className="flex bg-slate-100 dark:bg-slate-950 p-1 rounded-2xl mb-3 border border-slate-200/40 dark:border-slate-800/30 shrink-0">
          <button
            onClick={() => {
              setCustomerTypeTab('regular');
              setSelectedTempIds([]); // Reset selection when swapping tabs
            }}
            className={`flex-1 py-2 text-center text-xs font-black rounded-xl transition-all cursor-pointer ${
              customerTypeTab === 'regular'
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/10'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
            }`}
          >
            {t('regularTab')}
          </button>
          <button
            onClick={() => {
              setCustomerTypeTab('temporary');
              setSelectedTempIds([]);
            }}
            className={`flex-1 py-2 text-center text-xs font-black rounded-xl transition-all cursor-pointer ${
              customerTypeTab === 'temporary'
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/10'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300'
            }`}
          >
            {t('temporaryTab')}
          </button>
        </div>

        {/* Bulk Action Panel for Temporary Customers */}
        {customerTypeTab === 'temporary' && selectedTempIds.length > 0 && (
          <div className="mb-3 p-2 bg-red-500/10 border border-red-500/20 rounded-2xl flex justify-between items-center animate-fade-in shrink-0">
            <span className="text-[10px] font-black text-red-600 dark:text-red-400 pl-2">
              {selectedTempIds.length} {language === 'hi' ? "चयनित" : "Selected"}
            </span>
            <button
              onClick={() => setIsBulkDeleteOpen(true)}
              className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white font-extrabold text-[10px] rounded-xl cursor-pointer transition-all shadow-md shadow-red-500/10"
            >
              {language === 'hi' ? "सभी हटाएं" : "Delete Selected"}
            </button>
          </div>
        )}

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {filteredCustomers.length > 0 ? (
            filteredCustomers.map((cust) => {
              const isSelected = selectedCustomerId === cust.id;
              const isChecked = selectedTempIds.includes(cust.id);
              return (
                <div key={cust.id} className="flex items-center gap-2 w-full">
                  {customerTypeTab === 'temporary' && (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={(e) => {
                        e.stopPropagation();
                        if (isChecked) {
                          setSelectedTempIds(selectedTempIds.filter(id => id !== cust.id));
                        } else {
                          setSelectedTempIds([...selectedTempIds, cust.id]);
                        }
                      }}
                      className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-amber-500 focus:ring-amber-500 cursor-pointer accent-amber-500 shrink-0"
                    />
                  )}
                  <button
                    onClick={() => setSelectedCustomerId(cust.id)}
                    className={`flex-1 flex justify-between items-center p-3 rounded-2xl border text-left cursor-pointer transition-all ${
                      isSelected 
                        ? 'bg-amber-500 border-amber-500 text-white shadow-lg shadow-amber-500/15' 
                        : 'border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/20 text-slate-700 dark:text-slate-300 bg-white/50 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-9 h-9 rounded-xl font-black text-xs flex items-center justify-center shrink-0 ${
                        isSelected 
                          ? 'bg-white/20 text-white' 
                          : 'bg-amber-500/10 text-amber-500 dark:bg-amber-500/20'
                      }`}>
                        {cust.name.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-bold block truncate">{cust.name}</span>
                        <span className={`text-[9px] font-bold block ${isSelected ? 'text-amber-100' : 'text-slate-400'}`}>
                          {cust.phone}
                        </span>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className={`text-xs font-black block ${
                        isSelected ? 'text-white' : cust.pendingAmount > 0 ? 'text-red-500' : 'text-slate-400'
                      }`}>
                        ₹{cust.pendingAmount}
                      </span>
                    </div>
                  </button>
                </div>
              );
            })
          ) : (
            <p className="text-[11px] font-semibold text-slate-400 text-center py-12">
              {customerTypeTab === 'temporary' ? t('noTempCustomers') : (language === 'hi' ? "कोई ग्राहक नहीं मिला" : "No customers found")}
            </p>
          )}
        </div>
      </div>

      {/* Right Column: Customer Details & Ledgers */}
      <div className="flex-1 glass border border-slate-100 dark:border-slate-800/80 rounded-3xl p-6 flex flex-col max-h-full overflow-hidden">
        {activeCustomer ? (
          <>
            {/* Header Details */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-slate-100 dark:border-slate-800 pb-5 gap-4 w-full">
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <div className="w-14 h-14 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 text-amber-500 text-xl font-black flex items-center justify-center shrink-0">
                  {activeCustomer.name.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-black text-slate-800 dark:text-white leading-tight truncate max-w-[200px] sm:max-w-[300px]" title={activeCustomer.name}>
                      {activeCustomer.name}
                    </h2>
                    {activeCustomer.isTemporary && (
                      <span className="px-2 py-0.5 rounded text-[8px] font-extrabold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400 uppercase tracking-wide shrink-0">
                        {t('tempCustomer')}
                      </span>
                    )}
                    <span className={`px-2 py-0.5 rounded text-[8px] font-extrabold uppercase shrink-0 ${
                      activeCustomer.riskCategory === 'high' 
                        ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400' 
                        : activeCustomer.riskCategory === 'medium'
                        ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400'
                        : 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400'
                    }`}>
                      {t((activeCustomer.riskCategory + 'Risk') as any)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-y-1 gap-x-4 text-[10px] font-semibold text-slate-400 dark:text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      {activeCustomer.phone}
                    </span>
                    {activeCustomer.address && (
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {activeCustomer.address}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {new Date(activeCustomer.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                  {activeCustomer.isTemporary && activeCustomer.tempDetails && (
                    <div className="mt-1.5 flex items-start gap-1 text-[10px] font-extrabold text-blue-600 dark:text-blue-400">
                      <span className="shrink-0 bg-blue-500/10 px-1 rounded text-[8px] uppercase tracking-wider">{t('tempDetails')}:</span>
                      <span className="italic">{activeCustomer.tempDetails}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0 flex-wrap sm:flex-nowrap justify-end">
                {/* Voice Speak Pending Amount */}
                <button
                  onClick={() => speakPendingAmount(activeCustomer.name, activeCustomer.pendingAmount, language)}
                  className="w-10 h-10 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 flex items-center justify-center cursor-pointer border border-amber-500/10 shrink-0"
                  title="Speak Pending Amount"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                
                {/* Clear History Button (Selectively Enabled on ₹0 Pending) */}
                <button
                  onClick={() => {
                    const num1 = Math.floor(Math.random() * 8) + 5; // 5 to 12
                    const num2 = Math.floor(Math.random() * 7) + 2; // 2 to 8
                    setClearHistoryMath1(num1);
                    setClearHistoryMath2(num2);
                    setClearHistoryMathAnswer('');
                    setIsClearHistoryOpen(true);
                  }}
                  disabled={activeCustomer.pendingAmount > 0 || activeTransactions.length === 0}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all shrink-0 ${
                    activeCustomer.pendingAmount === 0 && activeTransactions.length > 0
                      ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 border-amber-500/10 cursor-pointer'
                      : 'bg-slate-100 text-slate-300 dark:bg-slate-900/50 dark:text-slate-700 border-transparent cursor-not-allowed'
                  }`}
                  title={
                    activeCustomer.pendingAmount > 0 
                      ? (language === 'hi' ? "इतिहास साफ़ करने के लिए पहले पूरा बकाया चुकाएं" : "Pay all dues first to clear history")
                      : activeTransactions.length === 0
                      ? (language === 'hi' ? "कोई इतिहास नहीं है" : "No history to clear")
                      : t('clearHistory')
                  }
                >
                  <RotateCcw className="w-5 h-5" />
                </button>

                {/* Delete Customer Button (Selectively Enabled on ₹0 Outstanding) */}
                <button
                  onClick={handleOpenDeleteCustomerModal}
                  disabled={activeCustomer.pendingAmount > 0}
                  className={`w-10 h-10 rounded-xl flex items-center justify-center border transition-all shrink-0 ${
                    activeCustomer.pendingAmount === 0
                      ? 'bg-red-500/10 hover:bg-red-500/20 text-red-500 border-red-500/10 cursor-pointer active:scale-95'
                      : 'bg-slate-100 text-slate-300 dark:bg-slate-900/50 dark:text-slate-700 border-transparent cursor-not-allowed'
                  }`}
                  title={
                    activeCustomer.pendingAmount > 0 
                      ? (language === 'hi' ? "बकाया होने पर ग्राहक हटा नहीं सकते, पहले पूरा हिसाब चुकता करें" : "Cannot delete customer with remaining dues, clear outstanding balance first")
                      : (language === 'hi' ? "ग्राहक खाता हटाएं" : "Delete Customer Account")
                  }
                >
                  <Trash2 className="w-5 h-5" />
                </button>

                {/* Simplified Credit Entry (Red Plus) */}
                <button
                  onClick={() => setIsAddCreditOpen(true)}
                  className="w-10 h-10 rounded-xl bg-red-500 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer shadow-md shadow-red-500/10 shrink-0 transition-all active:scale-95"
                  title={t('addCreditEntry')}
                >
                  <Plus className="w-5 h-5" />
                </button>

                {/* Simplified Record Payment (Green Minus) */}
                <button
                  onClick={() => setIsPayOpen(true)}
                  className="w-10 h-10 rounded-xl bg-green-500 hover:bg-green-600 text-white flex items-center justify-center cursor-pointer shadow-md shadow-green-500/10 shrink-0 transition-all active:scale-95"
                  title={t('recordPayment')}
                >
                  <Minus className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Micro Dashboard Cards for Selected Customer */}
            <div className="grid grid-cols-3 gap-4 my-5 shrink-0">
              <div className="p-3 bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between">
                <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wide">{t('totalCredit')}</span>
                <span className="text-sm font-black text-slate-800 dark:text-white mt-1">₹{activeCustomer.totalCredit}</span>
              </div>
              <div className="p-3 bg-slate-50 dark:bg-slate-955 rounded-2xl border border-slate-100 dark:border-slate-800/80 flex flex-col justify-between">
                <span className="text-[9px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wide">{t('totalPaid')}</span>
                <span className="text-sm font-black text-green-500 mt-1">₹{activeCustomer.totalPaid}</span>
              </div>
              <div className="p-3 bg-red-500/5 rounded-2xl border border-red-500/10 flex flex-col justify-between">
                <span className="text-[9px] font-extrabold text-red-400 dark:text-red-500/70 uppercase tracking-wide">{t('remainingDue')}</span>
                <span className="text-sm font-black text-red-500 mt-1">₹{activeCustomer.pendingAmount}</span>
              </div>
            </div>

            {/* Smart Reminder Box */}
            {activeCustomer.pendingAmount > 0 && (
              <div className="mb-5 p-4 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/20 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shrink-0 font-semibold">
                <div>
                  <h4 className="text-xs font-extrabold text-amber-800 dark:text-amber-300">
                    {t('smsReminder')}
                  </h4>
                  <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 mt-0.5 italic">
                    "{language === 'hi' 
                      ? `नमस्ते ${activeCustomer.name}, लक्ष्मी दुकान पर आपका ₹${activeCustomer.pendingAmount} बकाया है...` 
                      : `Namaste ${activeCustomer.name}, your pending amount at Luxmi Aluminum Hardware is ₹${activeCustomer.pendingAmount}...`}"
                  </p>
                </div>
                <button
                  onClick={() => triggerWhatsAppReminder(activeCustomer)}
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer shadow-lg shadow-amber-500/10"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t('oneClickReminder')}
                </button>
              </div>
            )}

            {/* Ledger Transactions Timeline */}
            <div className="flex-1 overflow-y-auto pr-1">
              <h3 className="text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-3">
                {t('udhaarLedger')}
              </h3>
              <div className="space-y-3">
                {activeTransactions.length > 0 ? (
                  activeTransactions.map((tx) => (
                    <div 
                      key={tx.id} 
                      className={`p-4 rounded-2xl border ${
                        tx.type === 'payment' 
                          ? 'bg-green-500/5 border-green-500/10 dark:bg-green-950/10 dark:border-green-800/10' 
                          : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800/80'
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex px-1.5 py-0.5 rounded text-[8px] font-black uppercase ${
                              tx.type === 'payment' 
                                ? 'bg-green-100 text-green-700 dark:bg-green-950/60 dark:text-green-400' 
                                : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-400'
                            }`}>
                              {tx.type === 'payment' ? t('totalPaid') : t('totalCredit')}
                            </span>
                            <span className="text-[10px] font-bold text-slate-400">
                              {new Date(tx.date).toLocaleString()}
                            </span>
                          </div>
                          {tx.notes && (
                            <p className="text-xs font-bold text-slate-600 dark:text-slate-300 mt-2">
                              {tx.notes}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <span className={`text-sm font-black block ${
                            tx.type === 'payment' ? 'text-green-500' : 'text-red-500'
                          }`}>
                            {tx.type === 'payment' ? `- ₹${tx.paidAmount}` : `+ ₹${tx.totalAmount}`}
                          </span>
                          {tx.type === 'credit' && tx.paidAmount > 0 && (
                            <span className="text-[10px] font-semibold text-slate-400 block mt-0.5">
                              {language === 'hi' ? 'जमा' : 'Paid'}: ₹{tx.paidAmount} ({language === 'hi' ? 'बकाया' : 'Remaining'}: ₹{tx.remainingAmount})
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Items details nested */}
                      {tx.items && tx.items.length > 0 && (
                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                          {tx.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                              <span>
                                {item.productName} 
                                <span className="text-slate-400 font-medium ml-1">x{item.qty}</span>
                              </span>
                              <span className="font-extrabold text-slate-700 dark:text-slate-300">
                                ₹{item.qty * item.price}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-xs font-semibold text-slate-400 py-12 text-center bg-slate-50 dark:bg-slate-950 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                    {t('noTransactions')}
                  </p>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3">
            <Users className="w-12 h-12 text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-center">
              {language === 'hi' ? "विवरण देखने के लिए बाईं ओर से ग्राहक चुनें" : "Select a customer from the left list to view ledger details"}
            </p>
          </div>
        )}
      </div>

      {/* Add Customer Modal */}
      {isAddCustOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">{t('addCustomer')}</h3>
              <button onClick={() => setIsAddCustOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('name')} *</label>
                <input
                  type="text"
                  required
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('phone')} *</label>
                <input
                  type="tel"
                  required
                  pattern="[0-9]{10}"
                  placeholder="e.g. 9876543210"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('address')}</label>
                <input
                  type="text"
                  value={newCustAddress}
                  onChange={(e) => setNewCustAddress(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>

              {/* Temporary Customer checkbox toggle */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="isTempCustomer"
                  checked={isTempCustomer}
                  onChange={(e) => setIsTempCustomer(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500 cursor-pointer accent-amber-500"
                />
                <label htmlFor="isTempCustomer" className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  {t('tempCustomer')}
                </label>
              </div>

              {/* Temporary Customer details textarea */}
              {isTempCustomer && (
                <div className="space-y-1 animate-fade-in">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('tempDetails')} ({language === 'hi' ? 'वैकल्पिक' : 'Optional'})</label>
                  <textarea
                    placeholder={language === 'hi' ? "उदा. 'चाय के लिए आया, १ दिन का काम' (वैकल्पिक)" : "e.g. Came for tea, 1-day construction layout worker (Optional)"}
                    value={tempCustomerDetails}
                    onChange={(e) => setTempCustomerDetails(e.target.value)}
                    rows={2}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500 resize-none"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCustOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-500 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs cursor-pointer shadow-md shadow-amber-500/10"
                >
                  {t('save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Credit (Udhaar) Entry Modal */}
      {isAddCreditOpen && activeCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800 max-h-[90vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center shrink-0">
              <h3 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">
                {t('addCreditEntry')} - {activeCustomer.name}
              </h3>
              <button onClick={() => { setIsAddCreditOpen(false); setTempItems([]); }} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto space-y-5 flex-1">
              
              {/* Product selector panel */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end bg-slate-50 dark:bg-slate-950 p-4 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('productName')}</label>
                  <select
                    value={selectedProductId}
                    onChange={(e) => handleProductSelect(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300"
                  >
                    <option value="">-- Select Product --</option>
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  
                  {/* QUANTITY SELECTOR WITH + AND - BUTTONS */}
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">{t('quantity')}</label>
                    <div className="flex items-center bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-0.5 h-[34px]">
                      <button
                        type="button"
                        onClick={() => setCreditQty(q => Math.max(1, q - 1))}
                        className="w-7 h-7 flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 font-extrabold cursor-pointer transition-all active:scale-90"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min="1"
                        value={creditQty}
                        onChange={(e) => setCreditQty(parseInt(e.target.value, 10) || 1)}
                        className="w-full text-center font-bold text-xs bg-transparent border-0 focus:outline-none text-slate-700 dark:text-slate-300 py-1 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none focus:ring-0 px-0"
                      />
                      <button
                        type="button"
                        onClick={() => setCreditQty(q => q + 1)}
                        className="w-7 h-7 flex items-center justify-center bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 font-extrabold cursor-pointer transition-all active:scale-90"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">{t('rate').split(' ')[0]}</label>
                    <input
                      type="number"
                      min="0"
                      value={creditRate}
                      onChange={(e) => setCreditRate(parseFloat(e.target.value) || 0)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-center focus:outline-none text-slate-700 dark:text-slate-300 h-[34px]"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddTempItem}
                  disabled={!selectedProductId}
                  className="w-full py-2 px-3 rounded-xl bg-amber-500 text-white font-bold text-xs cursor-pointer shadow-md disabled:opacity-40 disabled:cursor-not-allowed hover:bg-amber-600 flex items-center justify-center gap-1.5 h-[34px]"
                >
                  <Plus className="w-4 h-4" />
                  {language === 'hi' ? "जोड़ें" : "Add Item"}
                </button>
              </div>

              {/* Temporary items list */}
              {tempItems.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase">{language === 'hi' ? "चयनित सामान की सूची:" : "Items in this credit bill:"}</span>
                  <div className="border border-slate-100 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {tempItems.map((item, idx) => (
                      <div key={idx} className="flex justify-between items-center p-3 bg-slate-50/50 dark:bg-slate-900/50 text-xs font-semibold animate-fade-in">
                        <div className="flex flex-col">
                          <span className="text-slate-800 dark:text-white font-bold">{item.name}</span>
                          <span className="text-[10px] text-slate-400">Qty: {item.qty} x ₹{item.price}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-extrabold text-slate-800 dark:text-slate-100">₹{item.qty * item.price}</span>
                          <button
                            type="button"
                            onClick={() => setTempItems(tempItems.filter((_, i) => i !== idx))}
                            className="text-red-500 hover:text-red-700 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Secondary transaction form */}
              <form onSubmit={handleCreditSubmit} className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">
                      {language === 'hi' ? "कुल बिल का योग:" : "Bill Grand Total:"}
                    </label>
                    <div className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 font-black text-sm text-slate-800 dark:text-slate-100">
                      ₹{tempItems.reduce((sum, item) => sum + (item.qty * item.price), 0)}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase">{t('paidAmount')} / Advance</label>
                    <input
                      type="number"
                      min="0"
                      max={tempItems.reduce((sum, item) => sum + (item.qty * item.price), 0)}
                      value={creditAdvance}
                      onChange={(e) => setCreditAdvance(parseFloat(e.target.value) || 0)}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                    />
                  </div>
                </div>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('notes')}</label>
                  <input
                    type="text"
                    value={creditNotes}
                    onChange={(e) => setCreditNotes(e.target.value)}
                    placeholder="e.g. Delivered on shop"
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => { setIsAddCreditOpen(false); setTempItems([]); }}
                    className="flex-1 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-500 cursor-pointer"
                  >
                    {t('cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={tempItems.length === 0}
                    className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs cursor-pointer shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {language === 'hi' ? "उधार बही में दर्ज करें" : "Save Credit Entry"}
                  </button>
                </div>
              </form>

            </div>
          </div>
        </div>
      )}

      {/* Record Payment Entry Modal */}
      {isPayOpen && activeCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">
                {t('recordPayment')} - {activeCustomer.name}
              </h3>
              <button onClick={() => setIsPayOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handlePaySubmit} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">
                  {language === 'hi' ? "कुल लंबित बकाया (Total Pending):" : "Total Pending Dues:"}
                </label>
                <div className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-red-500/5 font-black text-sm text-red-500">
                  ₹{activeCustomer.pendingAmount}
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{language === 'hi' ? "प्राप्त जमा राशि (₹) *" : "Payment Received Amount (₹) *"}</label>
                <input
                  type="number"
                  required
                  min="1"
                  max={activeCustomer.pendingAmount}
                  value={payAmount}
                  onChange={(e) => setPayAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('notes')}</label>
                <input
                  type="text"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                  placeholder="e.g. Paid via GPay / Cash"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsPayOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-500 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={payAmount <= 0}
                  className="flex-1 py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white font-extrabold text-xs cursor-pointer shadow-md disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {language === 'hi' ? "जमा एंट्री दर्ज करें" : "Save Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Customer Math Puzzle Modal */}
      {isDeleteCustOpen && activeCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-red-500/5">
              <h3 className="font-black text-sm text-red-500 uppercase tracking-wider">
                {language === 'hi' ? "सुरक्षा पुष्टि: ग्राहक हटाएं" : "Confirm Security: Delete Customer"}
              </h3>
              <button 
                onClick={() => setIsDeleteCustOpen(false)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDeleteCustomerSubmit} className="p-6 space-y-4">
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-xs font-semibold text-red-600 dark:text-red-400 space-y-2 leading-relaxed">
                <p className="font-extrabold uppercase">⚠️ {language === 'hi' ? "चेतावनी (WARNING)" : "CRITICAL WARNING"}</p>
                <p>
                  {language === 'hi' 
                    ? `क्या आप सचमुच "${activeCustomer.name}" को हमेशा के लिए हटाना चाहते हैं?` 
                    : `Are you sure you want to permanently delete "${activeCustomer.name}"?`}
                </p>
                <p className="text-[11px]">
                  {language === 'hi'
                    ? "ऐसा करने पर इस ग्राहक की पूरी उधारी बही (Ledger) और लेनदेन का इतिहास हमेशा के लिए नष्ट हो जाएगा। इसे वापस नहीं लाया जा सकता।"
                    : "This action will permanently wipe their outstanding balance, credit ledger, and entire transaction history. This cannot be undone."}
                </p>
              </div>

              {/* Math Equation Puzzle Section */}
              <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">
                  {language === 'hi' ? "गलत बटन दबाने से बचने के लिए गणित हल करें:" : "Solve equation to prevent accidental deletion:"}
                </span>
                <span className="text-sm font-black text-slate-800 dark:text-white block mt-1">
                  {language === 'hi' ? `बताएं: ${mathNum1} + ${mathNum2} कितना होता है?` : `What is ${mathNum1} + ${mathNum2}?`}
                </span>
                <input
                  type="number"
                  required
                  placeholder={language === 'hi' ? "उत्तर यहाँ लिखें..." : "Enter correct sum..."}
                  value={mathAnswer}
                  onChange={(e) => setMathAnswer(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-center focus:outline-none text-slate-700 dark:text-slate-300 focus:border-red-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteCustOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-500 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={parseInt(mathAnswer, 10) !== mathNum1 + mathNum2}
                  className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-extrabold text-xs cursor-pointer shadow-md disabled:opacity-30 disabled:cursor-not-allowed active:scale-95"
                >
                  {language === 'hi' ? "बही से हमेशा के लिए हटाएं" : "Permanently Delete Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Clear Ledger History Math Puzzle Modal */}
      {isClearHistoryOpen && activeCustomer && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-amber-500/5">
              <h3 className="font-black text-sm text-amber-500 uppercase tracking-wider">
                {t('confirmClearHistory')}
              </h3>
              <button 
                onClick={() => setIsClearHistoryOpen(false)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleClearHistorySubmit} className="p-6 space-y-4">
              <div className="p-4 bg-amber-500/10 border border-amber-500/20 rounded-2xl text-xs font-semibold text-amber-700 dark:text-amber-400 space-y-2 leading-relaxed">
                <p className="font-extrabold uppercase">⚠️ {language === 'hi' ? "चेतावनी" : "WARNING"}</p>
                <p>{t('clearHistoryExplanation')}</p>
              </div>

              {/* Math Equation Puzzle Section */}
              <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide block">
                  {t('solveToClearHistory')}
                </span>
                <span className="text-sm font-black text-slate-800 dark:text-white block mt-1">
                  {language === 'hi' ? `बताएं: ${clearHistoryMath1} + ${clearHistoryMath2} कितना होता है?` : `What is ${clearHistoryMath1} + ${clearHistoryMath2}?`}
                </span>
                <input
                  type="number"
                  required
                  placeholder={language === 'hi' ? "उत्तर लिखें..." : "Enter correct sum..."}
                  value={clearHistoryMathAnswer}
                  onChange={(e) => setClearHistoryMathAnswer(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-bold text-center focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsClearHistoryOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-500 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  disabled={parseInt(clearHistoryMathAnswer, 10) !== clearHistoryMath1 + clearHistoryMath2}
                  className="flex-1 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs cursor-pointer shadow-md disabled:opacity-30 disabled:cursor-not-allowed active:scale-95"
                >
                  {t('clearHistory')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation Modal */}
      {isBulkDeleteOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center bg-red-500/5">
              <h3 className="font-black text-sm text-red-500 uppercase tracking-wider">
                {language === 'hi' ? "चयनित ग्राहक हटाएं" : "Bulk Delete Temporary Customers"}
              </h3>
              <button 
                onClick={() => setIsBulkDeleteOpen(false)} 
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleBulkDeleteSubmit} className="p-6 space-y-4">
              <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-2xl text-xs font-semibold text-red-600 dark:text-red-400 space-y-2 leading-relaxed">
                <p className="font-extrabold uppercase">⚠️ {language === 'hi' ? "महत्वपूर्ण चेतावनी" : "IMPORTANT WARNING"}</p>
                <p>{t('bulkDeleteExplanation')}</p>
                <p className="text-[11px] font-bold">
                  {language === 'hi'
                    ? `चुने गए कुल ग्राहकों की संख्या: ${selectedTempIds.length}`
                    : `Total temporary customers to be deleted: ${selectedTempIds.length}`}
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsBulkDeleteOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-500 cursor-pointer"
                >
                  {t('cancel')}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-white font-extrabold text-xs cursor-pointer shadow-md active:scale-95"
                >
                  {language === 'hi' ? "सभी चयनितों को हटाएं" : "Confirm Bulk Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
