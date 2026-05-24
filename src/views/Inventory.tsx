import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Product } from '../db';
import { 
  Search, 
  Plus, 
  Minus, 
  PackagePlus, 
  AlertTriangle, 
  Check, 
  X, 
  Scan,
  Maximize2,
  Edit3,
  Trash2
} from 'lucide-react';

export const Inventory: React.FC = () => {
  const { t, language } = useApp();

  // Reactive DB queries
  const products = useLiveQuery(() => db.products.toArray()) || [];

  // Local State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [isAddProductOpen, setIsAddProductOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);

  // Form State
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('Tea');
  const [newPrice, setNewPrice] = useState(0);
  const [newStock, setNewStock] = useState(0);
  const [newLowLimit, setNewLowLimit] = useState(10);
  const [newBarcode, setNewBarcode] = useState('');

  // Scanner Simulator State
  const [scannerResult, setScannerResult] = useState<Product | null>(null);
  const [scanMessage, setScanMessage] = useState('');

  // Edit Product State
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editName, setEditName] = useState('');
  const [editCategory, setEditCategory] = useState('Tea');
  const [editPrice, setEditPrice] = useState(0);
  const [editStock, setEditStock] = useState(0);
  const [editLowLimit, setEditLowLimit] = useState(10);
  const [editBarcode, setEditBarcode] = useState('');

  const handleOpenEditModal = (prod: Product) => {
    setEditingProduct(prod);
    setEditName(prod.name);
    setEditCategory(prod.category);
    setEditPrice(prod.price);
    setEditStock(prod.stock);
    setEditLowLimit(prod.lowStockLimit);
    setEditBarcode(prod.barcode || '');
    setIsEditProductOpen(true);
  };

  const handleEditProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editName || editPrice <= 0) return;
    try {
      await db.products.update(editingProduct.id, {
        name: editName,
        category: editCategory,
        price: editPrice,
        stock: editStock,
        lowStockLimit: editLowLimit,
        barcode: editBarcode || undefined
      });
      setIsEditProductOpen(false);
      setEditingProduct(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    const confirmed = window.confirm(
      language === 'hi' 
        ? "क्या आप सचमुच इस सामान को स्टॉक से हमेशा के लिए हटाना चाहते हैं?" 
        : "Are you sure you want to permanently delete this product from the inventory?"
    );
    if (confirmed) {
      try {
        await db.products.delete(id);
        setIsEditProductOpen(false);
        setEditingProduct(null);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const categories = [
    'All',
    'Tea',
    'Beverages',
    'Aluminum items',
    'Hardware tools',
    'Pipes',
    'Glass/fiber materials'
  ];

  // Filtering products
  const filteredProducts = products.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (p.barcode && p.barcode.includes(searchQuery));
    const matchesCat = selectedCategory === 'All' || p.category === selectedCategory;
    return matchesSearch && matchesCat;
  });

  // Quick edit stock functions (extremely practical for fast shop operations)
  const adjustStock = async (id: string, amount: number) => {
    const prod = await db.products.get(id);
    if (prod) {
      const nextStock = Math.max(0, prod.stock + amount);
      await db.products.update(id, { stock: nextStock });
    }
  };

  // Submit New Product
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || newPrice <= 0) return;

    try {
      const newId = 'p_' + Date.now();
      await db.products.add({
        id: newId,
        name: newName,
        category: newCategory,
        price: newPrice,
        stock: newStock,
        lowStockLimit: newLowLimit,
        barcode: newBarcode || undefined,
      });

      // Reset
      setNewName('');
      setNewPrice(0);
      setNewStock(0);
      setNewLowLimit(10);
      setNewBarcode('');
      setIsAddProductOpen(false);
    } catch (err) {
      console.error("Failed to add product:", err);
    }
  };

  // Simulate Barcode Scanner Trigger
  const handleSimulateScan = () => {
    setScannerResult(null);
    setScanMessage(language === 'hi' ? "कैमरा लेंस खुल रहा है..." : "Activating camera laser...");
    
    setTimeout(() => {
      // Pick a random product that has a barcode, or pick p9 (screws) or p6 (aluminum section)
      const barcodeProducts = products.filter(p => p.barcode || p.id);
      if (barcodeProducts.length > 0) {
        const randomProduct = barcodeProducts[Math.floor(Math.random() * barcodeProducts.length)];
        setScannerResult(randomProduct);
        setScanMessage(
          language === 'hi'
            ? `बारकोड सफलतापूर्वक स्कैन हुआ! सामान: ${randomProduct.name}`
            : `Barcode scanned successfully! Item: ${randomProduct.name}`
        );
      } else {
        setScanMessage(language === 'hi' ? "कोई बारकोड नहीं मिला" : "No barcode cataloged");
      }
    }, 1500);
  };

  return (
    <div className="space-y-6 pb-24 md:pb-6 animate-fade-in p-1 select-none">
      
      {/* Page Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-slate-800 dark:text-white tracking-tight">
            {t('inventory')}
          </h2>
          <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
            {t('productCatalog')}
          </p>
        </div>
        
        <div className="flex items-center gap-2">
          {/* Barcode scanner action button */}
          <button
            onClick={() => setIsScannerOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs cursor-pointer border border-slate-200/50 dark:border-slate-800"
          >
            <Scan className="w-4 h-4 text-amber-500" />
            <span>{language === 'hi' ? "बारकोड स्कैनर" : "Barcode Scanner"}</span>
          </button>
          
          <button
            onClick={() => setIsAddProductOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer shadow-md shadow-amber-500/10"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{t('addProduct')}</span>
          </button>
        </div>
      </div>

      {/* Category selector slider tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 rounded-2xl text-xs font-bold whitespace-nowrap cursor-pointer transition-all ${
              selectedCategory === cat
                ? 'bg-amber-500 text-white shadow-md shadow-amber-500/10'
                : 'bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            {cat === 'All' ? (language === 'hi' ? 'सभी सामान' : 'All Products') : (t('categoriesList')[cat as any] || cat)}
          </button>
        ))}
      </div>

      {/* Search Input Bar */}
      <div className="relative w-full max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
        <input
          type="text"
          placeholder={t('searchProduct')}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-10 pr-4 py-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 text-xs font-semibold focus:outline-none focus:border-amber-500 text-slate-700 dark:text-slate-300 shadow-sm"
        />
      </div>

      {/* Product Catalog Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredProducts.length > 0 ? (
          filteredProducts.map((p) => {
            const isLowStock = p.stock <= p.lowStockLimit;
            return (
              <div 
                key={p.id} 
                className={`p-5 rounded-3xl glass border relative overflow-hidden flex flex-col justify-between h-44 shadow-md ${
                  isLowStock 
                    ? 'border-red-500/20 bg-red-500/[0.02]' 
                    : 'border-slate-100 dark:border-slate-800/80'
                }`}
              >
                {/* Category small indicator tag */}
                <div className="flex justify-between items-start">
                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                    {t('categoriesList')[p.category as any] || p.category}
                  </span>
                  <div className="flex items-center gap-2">
                    {isLowStock && (
                      <span className="flex items-center gap-1 text-[9px] font-extrabold uppercase text-red-500 bg-red-100 dark:bg-red-950/50 dark:text-red-400 px-2 py-0.5 rounded-lg border border-red-500/10 animate-pulse">
                        <AlertTriangle className="w-3 h-3" />
                        {t('lowStock')}
                      </span>
                    )}
                    <button
                      onClick={() => handleOpenEditModal(p)}
                      className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-amber-500/15 hover:text-amber-500 flex items-center justify-center text-slate-400 cursor-pointer border border-slate-200/20 active:scale-95"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Name and Price */}
                <div className="my-2">
                  <span className="text-base font-black text-slate-800 dark:text-white block truncate leading-tight" title={p.name}>
                    {p.name}
                  </span>
                  <span className="text-sm font-black text-amber-500 block mt-0.5">
                    ₹{p.price}
                  </span>
                </div>

                {/* Stock Controls */}
                <div className="flex justify-between items-center border-t border-slate-100 dark:border-slate-800/50 pt-3">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase leading-none">{t('stock')}</span>
                    <span className={`text-base font-extrabold mt-1 ${isLowStock ? 'text-red-500' : 'text-slate-700 dark:text-slate-300'}`}>
                      {p.stock}
                    </span>
                  </div>

                  {/* Plus Minus rapid touch adjustments */}
                  <div className="flex items-center gap-1 bg-slate-100/50 dark:bg-slate-800/60 border border-slate-200/20 rounded-xl p-1 shrink-0">
                    <button
                      onClick={() => adjustStock(p.id, -1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 active:scale-90 cursor-pointer shadow-sm"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-[10px] font-black text-slate-400 px-1 text-center min-w-[20px] uppercase">
                      {language === 'hi' ? 'बदलाव' : 'Stock'}
                    </span>
                    <button
                      onClick={() => adjustStock(p.id, 1)}
                      className="w-7 h-7 rounded-lg bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 active:scale-90 cursor-pointer shadow-sm"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-16 flex flex-col items-center justify-center text-slate-400 gap-3 border border-dashed border-slate-200 dark:border-slate-800 rounded-3xl">
            <PackagePlus className="w-12 h-12 text-slate-300 dark:text-slate-700" />
            <p className="text-sm font-bold text-center">
              {language === 'hi' ? "इस श्रेणी में कोई सामान नहीं मिला।" : "No products found in this category."}
            </p>
          </div>
        )}
      </div>

      {/* Add Product Modal */}
      {isAddProductOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">{t('addProduct')}</h3>
              <button onClick={() => setIsAddProductOpen(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="p-6 space-y-4">
              
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('productName')} *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('category')}</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300"
                  >
                    {categories.filter(c => c !== 'All').map(cat => (
                      <option key={cat} value={cat}>
                        {t('categoriesList')[cat as any] || cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('price')} *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={newPrice}
                    onChange={(e) => setNewPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('stock')}</label>
                  <input
                    type="number"
                    min="0"
                    value={newStock}
                    onChange={(e) => setNewStock(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('lowLimit')}</label>
                  <input
                    type="number"
                    min="1"
                    value={newLowLimit}
                    onChange={(e) => setNewLowLimit(parseInt(e.target.value, 10) || 10)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('barcode')} (Optional)</label>
                <input
                  type="text"
                  value={newBarcode}
                  onChange={(e) => setNewBarcode(e.target.value)}
                  placeholder="e.g. 8901234567890"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddProductOpen(false)}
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

      {/* Barcode Scanner Modal Simulator */}
      {isScannerOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">
                {language === 'hi' ? "कैमरा बारकोड स्कैनर" : "Camera Barcode Scanner"}
              </h3>
              <button 
                onClick={() => {
                  setIsScannerOpen(false);
                  setScannerResult(null);
                  setScanMessage('');
                }} 
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-6 flex flex-col items-center">
              
              {/* Simulated Scanner Viewfinder */}
              <div className="w-64 h-64 border-4 border-amber-500 rounded-2xl relative overflow-hidden flex items-center justify-center bg-slate-950 shadow-inner">
                {/* Red Laser scanning lines */}
                <div className="absolute left-0 right-0 h-1 bg-red-500 shadow-lg shadow-red-500/50 top-1/2 -translate-y-1/2 animate-bounce"></div>
                {/* Visual Viewfinder Corners */}
                <Maximize2 className="w-8 h-8 text-amber-500 absolute top-4 left-4" />
                <Maximize2 className="w-8 h-8 text-amber-500 absolute top-4 right-4 rotate-90" />
                <Maximize2 className="w-8 h-8 text-amber-500 absolute bottom-4 left-4 -rotate-90" />
                <Maximize2 className="w-8 h-8 text-amber-500 absolute bottom-4 right-4 rotate-180" />

                <div className="text-center text-slate-500 text-xs font-semibold px-6 select-none leading-relaxed">
                  {scanMessage ? (
                    <span className="text-white font-extrabold animate-pulse block px-4 py-2 rounded-xl bg-amber-500/10 border border-amber-500/15">
                      {scanMessage}
                    </span>
                  ) : (
                    <span>
                      {language === 'hi' ? "सामान के बारकोड को कैमरे के सामने लाएं" : "Hold barcode inside the box area"}
                    </span>
                  )}
                </div>
              </div>

              {/* Scan Trigger Buttons */}
              <div className="w-full space-y-3">
                <button
                  type="button"
                  onClick={handleSimulateScan}
                  className="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs cursor-pointer shadow-lg shadow-amber-500/10 flex items-center justify-center gap-2"
                >
                  <Scan className="w-4 h-4" />
                  {language === 'hi' ? "ऑटो-स्कैन सिमुलेट करें" : "Simulate Auto-Scan"}
                </button>
              </div>

              {/* Parsed Scanned Item Details */}
              {scannerResult && (
                <div className="w-full p-4 border border-green-500/10 bg-green-500/[0.03] rounded-2xl text-xs font-semibold space-y-3">
                  <div className="flex justify-between items-center pb-2 border-b border-green-500/15">
                    <span className="text-green-600 dark:text-green-400 font-extrabold flex items-center gap-1">
                      <Check className="w-4 h-4" />
                      {language === 'hi' ? "सामान मिल गया!" : "Product Matched!"}
                    </span>
                    <span className="text-[10px] font-black uppercase text-slate-400">
                      ₹{scannerResult.price}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block mb-0.5">{t('name')}</span>
                    <span className="text-sm font-black text-slate-800 dark:text-white leading-tight">
                      {scannerResult.name}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-slate-400 block mb-0.5">{t('stock')}</span>
                      <span className="text-sm font-extrabold text-slate-800 dark:text-white leading-none">
                        {scannerResult.stock} {language === 'hi' ? "बचे हैं" : "in stock"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block mb-0.5">{t('category')}</span>
                      <span className="text-xs font-extrabold text-amber-500 uppercase leading-none">
                        {t('categoriesList')[scannerResult.category as any] || scannerResult.category}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setIsScannerOpen(false);
                      setScannerResult(null);
                      setScanMessage('');
                      // Open quick adjustment by adjusting stock by +1 or just focusing
                      adjustStock(scannerResult.id, 1);
                    }}
                    className="w-full py-2.5 rounded-xl bg-green-500 hover:bg-green-600 text-white font-extrabold text-xs cursor-pointer shadow-md flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    {language === 'hi' ? "स्टॉक में 1 जोड़ें (+)" : "Add 1 to Stock (+)"}
                  </button>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {isEditProductOpen && editingProduct && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-3xl overflow-hidden shadow-2xl border border-slate-100 dark:border-slate-800">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex justify-between items-center">
              <h3 className="font-black text-sm text-slate-800 dark:text-white uppercase tracking-wider">
                {language === 'hi' ? "सामान में बदलाव करें" : "Edit Product"}
              </h3>
              <button 
                onClick={() => {
                  setIsEditProductOpen(false);
                  setEditingProduct(null);
                }} 
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleEditProductSubmit} className="p-6 space-y-4">
              
              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('productName')} *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('category')}</label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300"
                  >
                    {categories.filter(c => c !== 'All').map(cat => (
                      <option key={cat} value={cat}>
                        {t('categoriesList')[cat as any] || cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('price')} *</label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={editPrice}
                    onChange={(e) => setEditPrice(parseFloat(e.target.value) || 0)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('stock')}</label>
                  <input
                    type="number"
                    min="0"
                    value={editStock}
                    onChange={(e) => setEditStock(parseInt(e.target.value, 10) || 0)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-400 uppercase">{t('lowLimit')}</label>
                  <input
                    type="number"
                    min="1"
                    value={editLowLimit}
                    onChange={(e) => setEditLowLimit(parseInt(e.target.value, 10) || 10)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-black focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-[10px] font-bold text-slate-400 uppercase">{t('barcode')} (Optional)</label>
                <input
                  type="text"
                  value={editBarcode}
                  onChange={(e) => setEditBarcode(e.target.value)}
                  placeholder="e.g. 8901234567890"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs font-semibold focus:outline-none text-slate-700 dark:text-slate-300 focus:border-amber-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleDeleteProduct(editingProduct.id)}
                  className="px-3.5 rounded-xl bg-red-500 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer shadow-md shadow-red-500/10 active:scale-95"
                  title="Delete Product"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsEditProductOpen(false);
                    setEditingProduct(null);
                  }}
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

    </div>
  );
};
