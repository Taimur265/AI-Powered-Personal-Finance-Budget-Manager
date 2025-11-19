const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');
const { guessCategory, bankSMSPatterns } = require('../utils/helpers');
const multer = require('multer');
const path = require('path');

const prisma = new PrismaClient();

// Configure multer for receipt uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, `receipt-${Date.now()}${path.extname(file.originalname)}`);
  }
});
const upload = multer({ storage });

// Get all transactions with filters
router.get('/', auth, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 50,
      startDate,
      endDate,
      categoryId,
      type,
      minAmount,
      maxAmount,
      search
    } = req.query;

    const where = { userId: req.userId };

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }

    if (categoryId) where.categoryId = categoryId;
    if (type) where.type = type;

    if (minAmount || maxAmount) {
      where.amount = {};
      if (minAmount) where.amount.gte = parseFloat(minAmount);
      if (maxAmount) where.amount.lte = parseFloat(maxAmount);
    }

    if (search) {
      where.OR = [
        { merchant: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } }
      ];
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [transactions, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          category: true,
          account: true
        },
        orderBy: { date: 'desc' },
        skip,
        take: parseInt(limit)
      }),
      prisma.transaction.count({ where })
    ]);

    res.json({
      success: true,
      data: {
        transactions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transactions',
      error: error.message
    });
  }
});

// Create new transaction
router.post('/', auth, async (req, res) => {
  try {
    const {
      amount,
      type,
      date,
      categoryId,
      accountId,
      merchant,
      description,
      notes,
      paymentMethod
    } = req.body;

    const transaction = await prisma.transaction.create({
      data: {
        userId: req.userId,
        amount: parseFloat(amount),
        type,
        date: new Date(date),
        categoryId,
        accountId,
        merchant,
        description,
        notes,
        paymentMethod
      },
      include: {
        category: true,
        account: true
      }
    });

    // Update account balance if linked
    if (accountId) {
      const balanceChange = type === 'income' ? parseFloat(amount) : -parseFloat(amount);
      await prisma.account.update({
        where: { id: accountId },
        data: {
          balance: { increment: balanceChange }
        }
      });
    }

    res.status(201).json({
      success: true,
      message: 'Transaction created successfully',
      data: { transaction }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create transaction',
      error: error.message
    });
  }
});

// Parse SMS and create transaction
router.post('/parse-sms', auth, async (req, res) => {
  try {
    const { smsText } = req.body;

    let parsed = null;
    let bankName = '';

    // Try each bank pattern
    for (const pattern of bankSMSPatterns) {
      const match = smsText.match(pattern.pattern);
      if (match) {
        bankName = pattern.bankName;

        // Extract data based on pattern type
        if (pattern.bankName === 'HBL' && pattern.type === 'debit') {
          parsed = {
            accountNumber: match[1],
            amount: parseFloat(match[2].replace(/,/g, '')),
            date: match[3],
            merchant: match[4],
            balance: parseFloat(match[5].replace(/,/g, '')),
            type: 'expense'
          };
        } else if (pattern.bankName === 'JazzCash') {
          parsed = {
            amount: parseFloat(match[1].replace(/,/g, '')),
            merchant: match[2],
            type: 'expense'
          };
        }
        // Add more pattern handling as needed
        break;
      }
    }

    if (!parsed) {
      return res.status(400).json({
        success: false,
        message: 'Could not parse SMS. Format not recognized.'
      });
    }

    // Guess category from merchant
    const { category, confidence } = guessCategory(parsed.merchant);

    // Find category in database
    const categoryRecord = await prisma.category.findFirst({
      where: {
        userId: req.userId,
        name: category
      }
    });

    // Create transaction
    const transaction = await prisma.transaction.create({
      data: {
        userId: req.userId,
        amount: parsed.amount,
        type: parsed.type,
        date: parsed.date ? new Date(parsed.date) : new Date(),
        merchant: parsed.merchant,
        description: `${bankName} transaction`,
        categoryId: categoryRecord?.id,
        aiCategoryConfidence: confidence,
        aiExtracted: true,
        smsSource: smsText
      },
      include: {
        category: true
      }
    });

    res.status(201).json({
      success: true,
      message: 'SMS parsed and transaction created',
      data: {
        transaction,
        parsed,
        suggestedCategory: category,
        confidence
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to parse SMS',
      error: error.message
    });
  }
});

// Upload receipt
router.post('/receipt', auth, upload.single('receipt'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No receipt image provided'
      });
    }

    // For now, just return the file path
    // In production, you'd use OCR to extract data
    res.json({
      success: true,
      message: 'Receipt uploaded successfully',
      data: {
        filePath: `/uploads/${req.file.filename}`,
        // Placeholder for OCR extraction
        extracted: {
          amount: null,
          merchant: null,
          date: null,
          items: []
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to upload receipt',
      error: error.message
    });
  }
});

// Get transaction by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const transaction = await prisma.transaction.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      },
      include: {
        category: true,
        account: true
      }
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    res.json({
      success: true,
      data: { transaction }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch transaction',
      error: error.message
    });
  }
});

// Update transaction
router.put('/:id', auth, async (req, res) => {
  try {
    const { amount, type, date, categoryId, merchant, description, notes, paymentMethod } = req.body;

    const transaction = await prisma.transaction.update({
      where: { id: req.params.id },
      data: {
        amount: amount ? parseFloat(amount) : undefined,
        type,
        date: date ? new Date(date) : undefined,
        categoryId,
        merchant,
        description,
        notes,
        paymentMethod
      },
      include: {
        category: true,
        account: true
      }
    });

    res.json({
      success: true,
      message: 'Transaction updated successfully',
      data: { transaction }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update transaction',
      error: error.message
    });
  }
});

// Delete transaction
router.delete('/:id', auth, async (req, res) => {
  try {
    const transaction = await prisma.transaction.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      }
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    await prisma.transaction.delete({
      where: { id: req.params.id }
    });

    // Update account balance if was linked
    if (transaction.accountId) {
      const balanceChange = transaction.type === 'income' ? -parseFloat(transaction.amount) : parseFloat(transaction.amount);
      await prisma.account.update({
        where: { id: transaction.accountId },
        data: {
          balance: { increment: balanceChange }
        }
      });
    }

    res.json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete transaction',
      error: error.message
    });
  }
});

// Get spending summary by category
router.get('/summary/by-category', auth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    const where = {
      userId: req.userId,
      type: 'expense'
    };

    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate);
      if (endDate) where.date.lte = new Date(endDate);
    }

    const transactions = await prisma.transaction.findMany({
      where,
      include: { category: true }
    });

    // Group by category
    const summary = {};
    let total = 0;

    transactions.forEach(t => {
      const categoryName = t.category?.name || 'Uncategorized';
      if (!summary[categoryName]) {
        summary[categoryName] = {
          name: categoryName,
          icon: t.category?.icon || '❓',
          amount: 0,
          count: 0
        };
      }
      summary[categoryName].amount += parseFloat(t.amount);
      summary[categoryName].count += 1;
      total += parseFloat(t.amount);
    });

    // Convert to array and add percentages
    const categories = Object.values(summary)
      .map(cat => ({
        ...cat,
        percentage: total > 0 ? Math.round((cat.amount / total) * 100) : 0
      }))
      .sort((a, b) => b.amount - a.amount);

    res.json({
      success: true,
      data: {
        categories,
        total
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to get spending summary',
      error: error.message
    });
  }
});

module.exports = router;
