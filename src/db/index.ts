import Dexie, { type Table } from 'dexie';

// Interfaces for our local IndexedDB tables
export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  lowStockLimit: number;
  barcode?: string;
  image?: string; // Icon or base64
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address?: string;
  photo?: string; // base64 photo
  createdAt: string;
  pendingAmount: number;
  totalPaid: number;
  totalCredit: number;
  riskScore: number; // 0 to 100
  riskCategory: 'low' | 'medium' | 'high';
  isTemporary?: boolean;
  tempDetails?: string;
}

export interface TransactionItem {
  productName: string;
  qty: number;
  price: number;
  category: string;
}

export interface Transaction {
  id: string;
  customerId: string;
  customerName: string;
  date: string; // ISO String
  type: 'credit' | 'payment';
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  items: TransactionItem[];
  notes?: string;
}

// Inherit Dexie class for IndexedDB operations
class LuxmiShopDatabase extends Dexie {
  products!: Table<Product>;
  customers!: Table<Customer>;
  transactions!: Table<Transaction>;

  constructor() {
    super('LuxmiShopDB');
    this.version(1).stores({
      products: 'id, name, category, barcode',
      customers: 'id, name, phone, riskCategory',
      transactions: 'id, customerId, date, type',
    });
  }
}

export const db = new LuxmiShopDatabase();

// Seed data function to populate initial realistic data if database is empty
export async function seedDatabase() {
  const productCount = await db.products.count();
  if (productCount > 0) return; // Database already seeded

  // Seed default products
  const initialProducts: Product[] = [
    // Tea/Beverages
    { id: 'p1', name: 'Special Milk Tea (चाय)', category: 'Tea', price: 15, stock: 150, lowStockLimit: 20 },
    { id: 'p2', name: 'Black Tea (काली चाय)', category: 'Tea', price: 10, stock: 200, lowStockLimit: 15 },
    { id: 'p3', name: 'Sprite 250ml', category: 'Beverages', price: 20, stock: 45, lowStockLimit: 10 },
    { id: 'p4', name: 'Coca Cola 500ml', category: 'Beverages', price: 40, stock: 30, lowStockLimit: 10 },
    { id: 'p5', name: 'Mineral Water 1L', category: 'Beverages', price: 20, stock: 100, lowStockLimit: 15 },
    
    // Aluminum
    { id: 'p6', name: 'Aluminum Section 1.5 inch (per ft)', category: 'Aluminum items', price: 120, stock: 80, lowStockLimit: 15 },
    { id: 'p7', name: 'Aluminum Channel H-Section (per ft)', category: 'Aluminum items', price: 95, stock: 50, lowStockLimit: 10 },
    { id: 'p8', name: 'Aluminum Sliding Wheel Roller', category: 'Aluminum items', price: 65, stock: 120, lowStockLimit: 25 },
    
    // Hardware
    { id: 'p9', name: 'Steel Screw Box (100 pcs)', category: 'Hardware tools', price: 180, stock: 15, lowStockLimit: 5 },
    { id: 'p10', name: 'Hand Drill Machine 13mm', category: 'Hardware tools', price: 1850, stock: 3, lowStockLimit: 2 },
    { id: 'p11', name: 'Stainless Steel Hinge 4 inch', category: 'Hardware tools', price: 75, stock: 60, lowStockLimit: 15 },
    { id: 'p12', name: 'Silicon Sealant Clear Tube', category: 'Hardware tools', price: 210, stock: 24, lowStockLimit: 8 },

    // Pipes & Fibers
    { id: 'p13', name: 'PVC Water Pipe 1 inch (per m)', category: 'Pipes', price: 55, stock: 120, lowStockLimit: 20 },
    { id: 'p14', name: 'Flexible Conduit Pipe 20mm (per m)', category: 'Pipes', price: 25, stock: 250, lowStockLimit: 50 },
    { id: 'p15', name: 'Fiber Sheets Green (6x3 ft)', category: 'Glass/fiber materials', price: 450, stock: 8, lowStockLimit: 3 },
  ];

  await db.products.bulkAdd(initialProducts);

  // Seed default customers
  const initialCustomers: Customer[] = [
    {
      id: 'c1',
      name: 'Ramesh Kumar (ठेकेदार)',
      phone: '9876543210',
      address: 'Gali No. 4, Near Sector 15 Metro',
      createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(), // 30 days ago
      pendingAmount: 4850,
      totalCredit: 6850,
      totalPaid: 2000,
      riskScore: 25,
      riskCategory: 'low',
    },
    {
      id: 'c2',
      name: 'Suresh Sharma',
      phone: '9123456789',
      address: 'Shop No. 12, Main Bazar Road',
      createdAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
      pendingAmount: 6400,
      totalCredit: 9400,
      totalPaid: 3000,
      riskScore: 68, // Delayed payment, high ratio
      riskCategory: 'high',
    },
    {
      id: 'c3',
      name: 'Amit Verma (Welder)',
      phone: '9988776655',
      address: 'Industrial Area Phase 1',
      createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString(),
      pendingAmount: 450,
      totalCredit: 1250,
      totalPaid: 800,
      riskScore: 10,
      riskCategory: 'low',
    },
    {
      id: 'c4',
      name: 'Vijay Yadav (Chai Regular)',
      phone: '9456781234',
      address: 'Auto Stand Colony',
      createdAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      pendingAmount: 180,
      totalCredit: 1180,
      totalPaid: 1000,
      riskScore: 15,
      riskCategory: 'low',
    },
    {
      id: 'c5',
      name: 'Mahesh Contractor',
      phone: '9871234560',
      address: 'New Colony, Block D',
      createdAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
      pendingAmount: 12500, // Massive balance unpaid for long
      totalCredit: 17500,
      totalPaid: 5000,
      riskScore: 82, // Extremely high risk due to outstanding massive sum
      riskCategory: 'high',
    }
  ];

  await db.customers.bulkAdd(initialCustomers);

  // Seed default transactions matching the credit sums
  const initialTransactions: Transaction[] = [
    // Ramesh Kumar
    {
      id: 't1',
      customerId: 'c1',
      customerName: 'Ramesh Kumar (ठेकेदार)',
      date: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'credit',
      totalAmount: 6850,
      paidAmount: 0,
      remainingAmount: 6850,
      items: [
        { productName: 'Aluminum Section 1.5 inch (per ft)', qty: 40, price: 120, category: 'Aluminum items' },
        { productName: 'Aluminum Sliding Wheel Roller', qty: 20, price: 65, category: 'Aluminum items' },
        { productName: 'Silicon Sealant Clear Tube', qty: 3, price: 210, category: 'Hardware tools' },
        { productName: 'Special Milk Tea (चाय)', qty: 8, price: 15, category: 'Tea' }
      ],
      notes: 'Site work credit'
    },
    {
      id: 't2',
      customerId: 'c1',
      customerName: 'Ramesh Kumar (ठेकेदार)',
      date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'payment',
      totalAmount: 0,
      paidAmount: 2000,
      remainingAmount: 4850,
      items: [],
      notes: 'Partial payment cash'
    },

    // Suresh Sharma
    {
      id: 't3',
      customerId: 'c2',
      customerName: 'Suresh Sharma',
      date: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'credit',
      totalAmount: 9400,
      paidAmount: 0,
      remainingAmount: 9400,
      items: [
        { productName: 'Hand Drill Machine 13mm', qty: 1, price: 1850, category: 'Hardware tools' },
        { productName: 'Fiber Sheets Green (6x3 ft)', qty: 10, price: 450, category: 'Glass/fiber materials' },
        { productName: 'Steel Screw Box (100 pcs)', qty: 10, price: 180, category: 'Hardware tools' },
        { productName: 'Coca Cola 500ml', qty: 3, price: 40, category: 'Beverages' },
        { productName: 'Special Milk Tea (चाय)', qty: 8, price: 15, category: 'Tea' }
      ],
      notes: 'Bazar shop partition materials'
    },
    {
      id: 't4',
      customerId: 'c2',
      customerName: 'Suresh Sharma',
      date: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'payment',
      totalAmount: 0,
      paidAmount: 3000,
      remainingAmount: 6400,
      items: [],
      notes: 'Paid via GPay'
    },

    // Amit Verma
    {
      id: 't5',
      customerId: 'c3',
      customerName: 'Amit Verma (Welder)',
      date: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'credit',
      totalAmount: 1250,
      paidAmount: 0,
      remainingAmount: 1250,
      items: [
        { productName: 'Stainless Steel Hinge 4 inch', qty: 10, price: 75, category: 'Hardware tools' },
        { productName: 'Silicon Sealant Clear Tube', qty: 2, price: 210, category: 'Hardware tools' },
        { productName: 'Sprite 250ml', qty: 4, price: 20, category: 'Beverages' }
      ]
    },
    {
      id: 't6',
      customerId: 'c3',
      customerName: 'Amit Verma (Welder)',
      date: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'payment',
      totalAmount: 0,
      paidAmount: 800,
      remainingAmount: 450,
      items: [],
      notes: 'Handover cash'
    },

    // Vijay Yadav
    {
      id: 't7',
      customerId: 'c4',
      customerName: 'Vijay Yadav (Chai Regular)',
      date: new Date(Date.now() - 50 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'credit',
      totalAmount: 1180,
      paidAmount: 0,
      remainingAmount: 1180,
      items: [
        { productName: 'Special Milk Tea (चाय)', qty: 70, price: 15, category: 'Tea' },
        { productName: 'Black Tea (काली चाय)', qty: 13, price: 10, category: 'Tea' }
      ],
      notes: 'Chai ledger monthly'
    },
    {
      id: 't8',
      customerId: 'c4',
      customerName: 'Vijay Yadav (Chai Regular)',
      date: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'payment',
      totalAmount: 0,
      paidAmount: 1000,
      remainingAmount: 180,
      items: []
    },

    // Mahesh Contractor
    {
      id: 't9',
      customerId: 'c5',
      customerName: 'Mahesh Contractor',
      date: new Date(Date.now() - 85 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'credit',
      totalAmount: 17500,
      paidAmount: 0,
      remainingAmount: 17500,
      items: [
        { productName: 'Aluminum Section 1.5 inch (per ft)', qty: 100, price: 120, category: 'Aluminum items' },
        { productName: 'Fiber Sheets Green (6x3 ft)', qty: 10, price: 450, category: 'Glass/fiber materials' },
        { productName: 'Silicon Sealant Clear Tube', qty: 4, price: 210, category: 'Hardware tools' },
        { productName: 'Stainless Steel Hinge 4 inch', qty: 2, price: 75, category: 'Hardware tools' },
        { productName: 'PVC Water Pipe 1 inch (per m)', qty: 2, price: 55, category: 'Pipes' }
      ],
      notes: 'New build credit order'
    },
    {
      id: 't10',
      customerId: 'c5',
      customerName: 'Mahesh Contractor',
      date: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      type: 'payment',
      totalAmount: 0,
      paidAmount: 5000,
      remainingAmount: 12500,
      items: [],
      notes: 'Cash payment from builder advance'
    }
  ];

  await db.transactions.bulkAdd(initialTransactions);
}
