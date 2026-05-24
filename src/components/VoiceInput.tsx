import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { useSpeech } from '../hooks/useSpeech';
import { Mic, MicOff, Check, AlertCircle, X, ChevronRight } from 'lucide-react';
import { db } from '../db';

interface VoiceInputProps {
  onSuccess?: () => void;
}

export const VoiceInput: React.FC<VoiceInputProps> = ({ onSuccess }) => {
  const { t, addCreditTransaction, addPaymentTransaction, language } = useApp();
  const { isListening, transcript, error, startListening, stopListening, parseHindiSpeech } = useSpeech();
  
  const [isOpen, setIsOpen] = useState(false);
  const [parsedResult, setParsedResult] = useState<any>(null);
  const [simulatedText, setSimulatedText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Sample Hindi triggers for simulated testing (ideal for desktops or instant demos)
  const voiceTemplates = [
    { text: "रमेश को ५ चाय और २ कोल्ड ड्रिंक उधार", label: "Credit: Ramesh 5 Tea, 2 Soda" },
    { text: "सुरेश ने ५०० रुपये जमा किए", label: "Payment: Suresh ₹500" },
    { text: "अमित को १० स्टील पेच बॉक्स उधार", label: "Credit: Amit 10 Screw Box" },
    { text: "विजय को ३ काली चाय उधार", label: "Credit: Vijay 3 Black Tea" },
    { text: "महेश को २ फाइबर शीट उधार", label: "Credit: Mahesh 2 Fiber Sheets" }
  ];

  // React to voice transcripts matching real speech
  useEffect(() => {
    if (transcript) {
      handleParseText(transcript);
    }
  }, [transcript]);

  const handleParseText = async (text: string) => {
    setIsProcessing(true);
    setParsedResult(null);
    try {
      const parsed = await parseHindiSpeech(text);
      setParsedResult(parsed);
    } catch (err) {
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApplyEntry = async () => {
    if (!parsedResult) return;
    setIsProcessing(true);
    try {
      // 1. Check or Auto-Create Customer
      let customer = await db.customers
        .where('name')
        .equalsIgnoreCase(parsedResult.customerName)
        .first();

      if (!customer) {
        // Fallback search by string similarity
        const allCusts = await db.customers.toArray();
        customer = allCusts.find(c => 
          c.name.toLowerCase().includes(parsedResult.customerName.toLowerCase()) ||
          parsedResult.customerName.toLowerCase().includes(c.name.toLowerCase())
        );
      }

      let targetCustomerId = '';
      if (!customer) {
        // Auto-create customer
        const newCustId = 'c_' + Date.now();
        await db.customers.add({
          id: newCustId,
          name: parsedResult.customerName,
          phone: '9999999999', // dummy phone
          address: 'वॉयस इनपुट द्वारा बनाया गया (Voice Created)',
          createdAt: new Date().toISOString(),
          pendingAmount: 0,
          totalCredit: 0,
          totalPaid: 0,
          riskScore: 0,
          riskCategory: 'low'
        });
        targetCustomerId = newCustId;
      } else {
        targetCustomerId = customer.id;
      }

      // 2. Commit transaction
      if (parsedResult.type === 'payment') {
        await addPaymentTransaction(
          targetCustomerId,
          parsedResult.amount,
          parsedResult.notes
        );
      } else {
        // Map products
        await addCreditTransaction(
          targetCustomerId,
          parsedResult.items,
          0, // Spoken transactions are full credit initially
          parsedResult.notes
        );
      }

      setSuccessMsg(language === 'hi' ? "खाता बही में सफलतापूर्वक दर्ज हो गया!" : "Successfully added to ledger!");
      
      setTimeout(() => {
        setIsOpen(false);
        setSuccessMsg('');
        setParsedResult(null);
        setSimulatedText('');
        if (onSuccess) onSuccess();
      }, 1500);

    } catch (err) {
      console.error("Failed to apply voice entry:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      {/* Floating Microphone Action Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 md:bottom-10 md:right-10 w-16 h-16 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center shadow-2xl pulse-glow-amber transition-all cursor-pointer z-40 border-4 border-white dark:border-slate-900"
      >
        <Mic className="w-7 h-7" />
      </button>

      {/* Modern voice modal overlay */}
      {isOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col max-h-[85vh]">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 flex items-center justify-center text-amber-500">
                  <Mic className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 dark:text-white">{t('voiceTitle')}</h3>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{t('voiceInputDesc')}</p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsOpen(false);
                  setParsedResult(null);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Native voice section */}
              <div className="flex flex-col items-center justify-center py-6 bg-slate-50 dark:bg-slate-950/40 rounded-2xl border border-slate-100 dark:border-slate-800/80">
                <button
                  onClick={isListening ? stopListening : startListening}
                  className={`w-20 h-20 rounded-full flex items-center justify-center shadow-xl transition-all cursor-pointer ${
                    isListening 
                      ? 'bg-red-500 text-white animate-pulse' 
                      : 'bg-amber-500 hover:bg-amber-600 text-white'
                  }`}
                >
                  {isListening ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
                </button>
                <p className="mt-4 font-bold text-[15px] text-slate-700 dark:text-slate-300">
                  {isListening ? t('listening') : t('startListening')}
                </p>
                {error && (
                  <p className="mt-2 text-xs font-semibold text-red-500 text-center px-4">
                    {error}
                  </p>
                )}
              </div>

              {/* Text Injection / Quick Simulation Panel */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {language === 'hi' ? "हिंदी डेमो वाक्य (क्लिक करें):" : "Hindi Demo Prompts (Click to simulation):"}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {voiceTemplates.map((template, idx) => (
                    <button
                      key={idx}
                      onClick={() => {
                        setSimulatedText(template.text);
                        handleParseText(template.text);
                      }}
                      className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-amber-500/10 hover:border-amber-500/30 text-left text-xs text-slate-600 dark:text-slate-300 cursor-pointer font-semibold"
                    >
                      <span className="font-semibold text-slate-800 dark:text-slate-200">"{template.text}"</span>
                      <div className="flex items-center gap-1 text-[10px] text-amber-500">
                        <span>{template.label.split(':')[0]}</span>
                        <ChevronRight className="w-3 h-3" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Speech recognition raw output */}
              {(transcript || simulatedText) && (
                <div className="p-4 bg-amber-500/5 border border-amber-500/10 rounded-2xl">
                  <span className="text-xs font-semibold text-amber-600 dark:text-amber-400 block mb-1">
                    {t('voiceResult')}
                  </span>
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-100 italic">
                    "{transcript || simulatedText}"
                  </p>
                </div>
              )}

              {/* Parsing Loader */}
              {isProcessing && (
                <div className="flex items-center justify-center gap-3 py-6 text-sm text-slate-500 dark:text-slate-400">
                  <div className="w-5 h-5 rounded-full border-2 border-amber-500 border-t-transparent animate-spin"></div>
                  <span className="font-bold">{language === 'hi' ? "हिसाब की जांच हो रही है..." : "Analyzing transaction..."}</span>
                </div>
              )}

              {/* Success Notification */}
              {successMsg && (
                <div className="p-4 bg-green-500 text-white rounded-2xl font-bold flex items-center justify-center gap-3 shadow-lg shadow-green-500/10">
                  <Check className="w-5 h-5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* NLP Parse Output Details */}
              {parsedResult && !isProcessing && !successMsg && (
                <div className="space-y-4 border border-slate-100 dark:border-slate-800 p-5 rounded-2xl bg-slate-50/50 dark:bg-slate-900/50">
                  <h4 className="font-bold text-sm text-slate-800 dark:text-slate-200 flex items-center gap-2 border-b border-slate-200/50 dark:border-slate-800/50 pb-2">
                    <Check className="w-4 h-4 text-green-500" />
                    {t('parsedDetails')}
                  </h4>
                  
                  <div className="grid grid-cols-2 gap-4 text-xs font-semibold">
                    <div>
                      <span className="text-slate-400 block mb-0.5">{t('name')}</span>
                      <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                        {parsedResult.customerName}
                      </span>
                      {/* Alert if customer doesn't exist */}
                      <div className="mt-1 flex items-center gap-1 text-[10px] text-amber-500">
                        <AlertCircle className="w-3 h-3" />
                        <span>{language === 'hi' ? "नया ग्राहक बनेगा (Will be added)" : "New account will be created"}</span>
                      </div>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">{t('theme').split(' ')[0]} (Type)</span>
                      <span className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        parsedResult.type === 'payment' 
                          ? 'bg-green-100 text-green-700 dark:bg-green-950/50 dark:text-green-400' 
                          : 'bg-red-100 text-red-700 dark:bg-red-950/50 dark:text-red-400'
                      }`}>
                        {parsedResult.type === 'payment' ? t('totalPaid') : t('totalCredit')}
                      </span>
                    </div>
                  </div>

                  {/* If Credit Entry, show products parsed */}
                  {parsedResult.type === 'credit' && parsedResult.items.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-slate-400">{t('productCatalog').split(' ')[0]}</span>
                      <div className="space-y-1.5 max-h-[150px] overflow-y-auto">
                        {parsedResult.items.map((item: any, idx: number) => (
                          <div key={idx} className="flex justify-between items-center text-xs border border-slate-100 dark:border-slate-800 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 font-semibold text-slate-700 dark:text-slate-300">
                            <span>{item.name} <span className="text-slate-400 font-medium">x{item.qty}</span></span>
                            <span className="font-extrabold text-slate-800 dark:text-slate-200">₹{item.qty * item.price}</span>
                          </div>
                        ))}
                      </div>
                      
                      {/* Total Aggregates */}
                      <div className="flex justify-between items-center border-t border-slate-200/50 dark:border-slate-800/50 pt-3">
                        <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{t('totalAmount')}</span>
                        <span className="text-base font-black text-amber-500">
                          ₹{parsedResult.items.reduce((sum: number, i: any) => sum + (i.qty * i.price), 0)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* If Payment entry, show amount */}
                  {parsedResult.type === 'payment' && (
                    <div className="flex justify-between items-center border-t border-slate-200/50 dark:border-slate-800/50 pt-3">
                      <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100">{t('totalPaid')}</span>
                      <span className="text-base font-black text-green-500">
                        ₹{parsedResult.amount}
                      </span>
                    </div>
                  )}

                  {/* Apply Trigger */}
                  <button
                    onClick={handleApplyEntry}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm cursor-pointer shadow-lg shadow-amber-500/10"
                  >
                    <Check className="w-4 h-4" />
                    {t('applyVoiceEntry')}
                  </button>
                </div>
              )}

              {parsedResult && parsedResult.type === 'credit' && parsedResult.items.length === 0 && (
                <div className="p-4 bg-red-500/5 border border-red-500/10 rounded-2xl text-xs font-semibold text-red-500 text-center flex flex-col items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-red-500" />
                  <span>{t('parseError')}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
