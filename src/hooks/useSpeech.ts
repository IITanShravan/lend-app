import { useState, useCallback, useRef } from 'react';
import { db, type Product } from '../db';

interface ParsedItem {
  productId: string;
  name: string;
  qty: number;
  price: number;
  category: string;
}

interface ParsedSpeechResult {
  customerName: string;
  type: 'credit' | 'payment';
  items: ParsedItem[];
  amount: number; // For payments
  notes: string;
}

// Map Hindi number words to standard numbers
const hindiNumbersMap: { [key: string]: number } = {
  'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9, 'दस': 10,
  '१': 1, '२': 2, '३': 3, '४': 4, '५': 5, '६': 6, '७': 7, '८': 8, '९': 9, '१०': 10
};

export const useSpeech = () => {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const recognitionRef = useRef<any>(null);

  // Parse Hindi or Hinglish input to ledger entries
  const parseHindiSpeech = async (text: string): Promise<ParsedSpeechResult | null> => {
    if (!text) return null;

    const cleanedText = text.toLowerCase().trim();
    
    // Normalize Hindi numbers in text
    let normalizedText = cleanedText;
    Object.keys(hindiNumbersMap).forEach(key => {
      const reg = new RegExp(key, 'g');
      normalizedText = normalizedText.replace(reg, String(hindiNumbersMap[key]));
    });

    console.log("Speech text normalized:", normalizedText);

    // Initial variables
    let customerName = '';
    let type: 'credit' | 'payment' = 'credit';
    let items: ParsedItem[] = [];
    let amount = 0;
    let notes = `बोलकर दर्ज (Spoken): "${text}"`;

    // 1. Detect Customer Name (Usually matches "... ko" or "... को" or "... ने" or "... ne")
    // e.g. "Ramesh ko..." / "रमेश को..." or "Suresh ne..." / "सुरेश ने..."
    const customerMatch = normalizedText.match(/^([a-z\u0900-\u097F\s]+?)\s*(?:ko|को|ne|ने|ने|के|ke)\s/i);
    if (customerMatch) {
      customerName = customerMatch[1].trim();
    } else {
      // Fallback: take first word as name if not found
      const firstWord = normalizedText.split(/\s+/)[0];
      if (firstWord && firstWord.length > 2) {
        customerName = firstWord;
      }
    }

    // Capitalize English names
    if (/^[a-z]+$/i.test(customerName)) {
      customerName = customerName.charAt(0).toUpperCase() + customerName.slice(1);
    }

    // 2. Detect Transaction Type
    // Credit triggers: "udhaar", "udhar", "उधार", "खाता", "khata"
    // Payment triggers: "jama", "जमा", "diya", "दिए", "रुपए", "rupay", "payment", "पेमेंट"
    const isPayment = /jama|जमा|diya|दिए|pay|पेमेंट|payment|जमा किए/i.test(normalizedText);
    if (isPayment) {
      type = 'payment';
      // Search for cash amount (e.g. "500 jama" or "500 rupees")
      const moneyMatch = normalizedText.match(/(\d+)\s*(?:rupees|rupay|रुपए|रु|rs|₹|jama|जमा)/i);
      if (moneyMatch) {
        amount = parseInt(moneyMatch[1], 10);
      }
    } else {
      type = 'credit';
      
      // 3. Extract items (e.g. "5 chai aur 2 cold drink")
      // Remove customer name part to make item scanning cleaner
      const itemSection = customerMatch ? normalizedText.substring(customerMatch[0].length) : normalizedText;
      
      // Load all products to check against phonetic similarities
      const allProducts = await db.products.toArray();

      // Split items by separators like "aur", "and", "और", ","
      const parts = itemSection.split(/\s*(?:aur|and|और|तथा|,)\s*/i);

      for (const part of parts) {
        // Match numbers and descriptions: e.g. "5 chai", "1 aluminum pipe"
        const itemMatch = part.match(/(\d+)\s*(.+)$/);
        if (itemMatch) {
          const qty = parseInt(itemMatch[1], 10);
          const itemQuery = itemMatch[2].replace(/udhaar|udhar|उधार|khata|खाता/g, '').trim();

          if (!itemQuery) continue;

          // Perform lightweight phonetic mapping
          let matchedProduct: Product | undefined;
          
          // Match by string containment
          matchedProduct = allProducts.find(p => 
            p.name.toLowerCase().includes(itemQuery) || 
            itemQuery.includes(p.category.toLowerCase().replace(' items', '').replace(' tools', ''))
          );

          // Category/keyword matches if exact product not found
          if (!matchedProduct) {
            if (/chai|चाय|tea/i.test(itemQuery)) {
              matchedProduct = allProducts.find(p => p.id === 'p1'); // Special Milk Tea
            } else if (/cola|coke|cold|drink|sprite|कोल्ड ड्रिंक|सोडा/i.test(itemQuery)) {
              matchedProduct = allProducts.find(p => p.id === 'p3' || p.id === 'p4'); // Sprite/Coke
            } else if (/aluminum|section|चैनल|एल्युमिनियम/i.test(itemQuery)) {
              matchedProduct = allProducts.find(p => p.id === 'p6'); // Aluminum Section
            } else if (/screw|पेच|कील|हार्डवेयर|औजार/i.test(itemQuery)) {
              matchedProduct = allProducts.find(p => p.id === 'p9'); // Screws
            } else if (/pipe|पाइप/i.test(itemQuery)) {
              matchedProduct = allProducts.find(p => p.id === 'p13'); // PVC Pipe
            }
          }

          if (matchedProduct) {
            items.push({
              productId: matchedProduct.id,
              name: matchedProduct.name,
              qty,
              price: matchedProduct.price,
              category: matchedProduct.category
            });
          } else {
            // Add as a custom unrecognized hardware item
            items.push({
              productId: '',
              name: itemQuery.charAt(0).toUpperCase() + itemQuery.slice(1),
              qty,
              price: 20, // default dummy price
              category: 'Hardware tools'
            });
          }
        }
      }
    }

    return {
      customerName,
      type,
      items,
      amount,
      notes
    };
  };

  const startListening = useCallback(() => {
    setError('');
    setTranscript('');
    
    // Check Speech Recognition support in browser
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Speech recognition is not supported in this browser. Use Chrome on Android for best results.");
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'hi-IN'; // Default to Hindi-India speech recognition

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onerror = (event: any) => {
        console.error("Speech Error:", event);
        setError(`Speech Error: ${event.error}`);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.onresult = (event: any) => {
        const text = event.results[0][0].transcript;
        setTranscript(text);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      setError(`Failed to start recording: ${err.message}`);
      setIsListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  }, []);

  // Text-To-Speech helper to read pending amount in Hindi/English
  const speakPendingAmount = useCallback((customerName: string, amount: number, lang: 'en' | 'hi') => {
    if (!window.speechSynthesis) return;

    window.speechSynthesis.cancel(); // Stop any active speech

    const msgText = lang === 'hi' 
      ? `नमस्ते, ${customerName} का कुल बकाया राशि ₹${amount} है।`
      : `Namaste, the total pending dues for ${customerName} is ₹${amount}.`;

    const utterance = new SpeechSynthesisUtterance(msgText);
    utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 0.9; // Slightly slower for clear understanding
    window.speechSynthesis.speak(utterance);
  }, []);

  return {
    isListening,
    transcript,
    error,
    startListening,
    stopListening,
    parseHindiSpeech,
    speakPendingAmount
  };
};
