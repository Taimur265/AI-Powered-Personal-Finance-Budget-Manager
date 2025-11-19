const { Decimal } = require('@prisma/client/runtime/library');

// Format PKR currency
const formatPKR = (amount) => {
  const num = parseFloat(amount);
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(num);
};

// Pakistani number format (1,00,000)
const formatNumber = (num) => {
  const number = parseFloat(num);
  return number.toLocaleString('en-IN');
};

// Calculate percentage
const calculatePercentage = (part, total) => {
  if (total === 0) return 0;
  return Math.round((part / total) * 100);
};

// Get month name
const getMonthName = (month) => {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return months[month - 1];
};

// Calculate months between dates
const monthsBetween = (date1, date2) => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return (d2.getFullYear() - d1.getFullYear()) * 12 + (d2.getMonth() - d1.getMonth());
};

// Default expense categories
const defaultCategories = [
  { name: 'Housing', nameUrdu: 'رہائش', icon: '🏠', type: 'expense', children: ['Rent', 'Utilities', 'Maintenance'] },
  { name: 'Food & Dining', nameUrdu: 'کھانا', icon: '🍕', type: 'expense', children: ['Groceries', 'Restaurants', 'Delivery'] },
  { name: 'Transportation', nameUrdu: 'نقل و حمل', icon: '🚗', type: 'expense', children: ['Fuel', 'Uber/Careem', 'Maintenance', 'Public Transport'] },
  { name: 'Shopping', nameUrdu: 'خریداری', icon: '🛒', type: 'expense', children: ['Clothing', 'Electronics', 'Household'] },
  { name: 'Healthcare', nameUrdu: 'صحت', icon: '💊', type: 'expense', children: ['Doctor', 'Medicine', 'Insurance'] },
  { name: 'Education', nameUrdu: 'تعلیم', icon: '🎓', type: 'expense', children: ['Tuition', 'Books', 'Courses'] },
  { name: 'Entertainment', nameUrdu: 'تفریح', icon: '🎬', type: 'expense', children: ['Movies', 'Subscriptions', 'Hobbies'] },
  { name: 'Family', nameUrdu: 'خاندان', icon: '👨‍👩‍👧', type: 'expense', children: ['Kids', 'Parents', 'Gifts'] },
  { name: 'Business', nameUrdu: 'کاروبار', icon: '💼', type: 'expense', children: ['Work Expenses', 'Tools'] },
  { name: 'Religious', nameUrdu: 'مذہبی', icon: '🕌', type: 'expense', children: ['Zakat', 'Charity', 'Eid Expenses', 'Qurbani'] },
  { name: 'Financial', nameUrdu: 'مالی', icon: '💰', type: 'expense', children: ['Loan Payments', 'Insurance Premiums'] },
  { name: 'Personal Care', nameUrdu: 'ذاتی نگہداشت', icon: '✨', type: 'expense', children: ['Salon', 'Gym', 'Wellness'] },
  { name: 'Gifts & Donations', nameUrdu: 'تحائف', icon: '🎁', type: 'expense', children: [] },
  { name: 'Subscriptions', nameUrdu: 'سبسکرپشنز', icon: '📱', type: 'expense', children: ['Netflix', 'Spotify', 'Apps'] },
  { name: 'Other', nameUrdu: 'دیگر', icon: '❓', type: 'expense', children: [] },
  { name: 'Salary', nameUrdu: 'تنخواہ', icon: '💵', type: 'income', children: [] },
  { name: 'Freelance', nameUrdu: 'فری لانس', icon: '💻', type: 'income', children: [] },
  { name: 'Investment Returns', nameUrdu: 'سرمایہ کاری', icon: '📈', type: 'income', children: [] },
  { name: 'Rental Income', nameUrdu: 'کرایہ آمدن', icon: '🏘️', type: 'income', children: [] },
  { name: 'Other Income', nameUrdu: 'دیگر آمدن', icon: '💲', type: 'income', children: [] }
];

// Pakistani bank SMS patterns
const bankSMSPatterns = [
  {
    bankName: 'HBL',
    pattern: /A\/C (\d+) has been debited by PKR ([\d,]+\.?\d*) on (\d{2}-\w{3}-\d{2}) at (.+?)\. Avl Bal: PKR ([\d,]+\.?\d*)/i,
    type: 'debit'
  },
  {
    bankName: 'HBL',
    pattern: /A\/C (\d+) has been credited by PKR ([\d,]+\.?\d*) on (\d{2}-\w{3}-\d{2})/i,
    type: 'credit'
  },
  {
    bankName: 'UBL',
    pattern: /Your UBL A\/C \*\*(\d+) debited PKR ([\d,]+\.?\d*) on (\d{2}\/\d{2}\/\d{2})/i,
    type: 'debit'
  },
  {
    bankName: 'MCB',
    pattern: /MCB: PKR ([\d,]+\.?\d*) debited from A\/c (\d+) on (\d{2}-\d{2}-\d{4})/i,
    type: 'debit'
  },
  {
    bankName: 'Meezan',
    pattern: /Your Meezan Bank A\/c (\d+) debited by Rs\.([\d,]+\.?\d*) on (\d{2}\/\d{2}\/\d{4})/i,
    type: 'debit'
  },
  {
    bankName: 'JazzCash',
    pattern: /JazzCash: Rs\.([\d,]+\.?\d*) sent to (.+?) from your wallet/i,
    type: 'debit'
  },
  {
    bankName: 'EasyPaisa',
    pattern: /EasyPaisa: You have sent Rs\.([\d,]+\.?\d*) to (.+?)\./i,
    type: 'debit'
  }
];

// Merchant category mapping
const merchantCategories = {
  // Groceries
  'carrefour': 'Groceries',
  'metro': 'Groceries',
  'imtiaz': 'Groceries',
  'alfatah': 'Groceries',
  'chase up': 'Groceries',

  // Fuel
  'shell': 'Fuel',
  'pso': 'Fuel',
  'total': 'Fuel',
  'attock': 'Fuel',

  // Dining
  'mcdonald': 'Restaurants',
  'kfc': 'Restaurants',
  'pizza hut': 'Restaurants',
  'domino': 'Restaurants',
  'foodpanda': 'Delivery',
  'careem now': 'Delivery',

  // Transportation
  'careem': 'Uber/Careem',
  'uber': 'Uber/Careem',
  'indriver': 'Uber/Careem',

  // Shopping
  'khaadi': 'Clothing',
  'gul ahmed': 'Clothing',
  'bonanza': 'Clothing',
  'daraz': 'Shopping',

  // Entertainment
  'netflix': 'Subscriptions',
  'spotify': 'Subscriptions',
  'youtube': 'Subscriptions',
  'cinepax': 'Movies',
  'nueplex': 'Movies',

  // Utilities
  'k-electric': 'Utilities',
  'kelectric': 'Utilities',
  'sui gas': 'Utilities',
  'ptcl': 'Utilities'
};

// Guess category from merchant name
const guessCategory = (merchant) => {
  if (!merchant) return { category: 'Other', confidence: 0.5 };

  const lowerMerchant = merchant.toLowerCase();

  for (const [key, category] of Object.entries(merchantCategories)) {
    if (lowerMerchant.includes(key)) {
      return { category, confidence: 0.9 };
    }
  }

  return { category: 'Other', confidence: 0.5 };
};

module.exports = {
  formatPKR,
  formatNumber,
  calculatePercentage,
  getMonthName,
  monthsBetween,
  defaultCategories,
  bankSMSPatterns,
  merchantCategories,
  guessCategory
};
