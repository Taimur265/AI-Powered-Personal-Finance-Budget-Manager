const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');
const { formatPKR, getMonthName } = require('../utils/helpers');

const prisma = new PrismaClient();

// Generate monthly report
router.post('/monthly', auth, async (req, res) => {
  try {
    const { month, year } = req.body;

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    // Get all data for the month
    const [transactions, budget, goals, bills, user] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId: req.userId,
          date: { gte: startDate, lte: endDate }
        },
        include: { category: true }
      }),
      prisma.budget.findFirst({
        where: { userId: req.userId, month, year },
        include: { items: { include: { category: true } } }
      }),
      prisma.goal.findMany({
        where: { userId: req.userId }
      }),
      prisma.bill.findMany({
        where: { userId: req.userId },
        include: {
          payments: {
            where: {
              paidDate: { gte: startDate, lte: endDate }
            }
          }
        }
      }),
      prisma.user.findUnique({ where: { id: req.userId } })
    ]);

    // Calculate totals
    const income = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const expenses = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const netSavings = income - expenses;
    const savingsRate = income > 0 ? (netSavings / income) * 100 : 0;

    // Category breakdown
    const categoryBreakdown = {};
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        const cat = t.category?.name || 'Uncategorized';
        if (!categoryBreakdown[cat]) {
          categoryBreakdown[cat] = { amount: 0, count: 0, icon: t.category?.icon };
        }
        categoryBreakdown[cat].amount += parseFloat(t.amount);
        categoryBreakdown[cat].count += 1;
      });

    // Budget vs actuals
    const budgetComparison = budget?.items.map(item => ({
      category: item.category.name,
      budgeted: parseFloat(item.budgeted),
      actual: categoryBreakdown[item.category.name]?.amount || 0,
      variance: (categoryBreakdown[item.category.name]?.amount || 0) - parseFloat(item.budgeted)
    })) || [];

    // Goal progress
    const goalSummary = goals.map(g => ({
      name: g.name,
      target: parseFloat(g.targetAmount),
      current: parseFloat(g.currentAmount),
      percentComplete: Math.round((parseFloat(g.currentAmount) / parseFloat(g.targetAmount)) * 100)
    }));

    // Bill summary
    const billsPaid = bills.filter(b => b.payments.length > 0).length;
    const totalBillAmount = bills
      .flatMap(b => b.payments)
      .reduce((sum, p) => sum + parseFloat(p.amount), 0);

    // Create report content
    const reportContent = {
      period: {
        month: getMonthName(month),
        year,
        startDate,
        endDate
      },
      summary: {
        totalIncome: income,
        totalExpenses: expenses,
        netSavings,
        savingsRate: Math.round(savingsRate),
        transactionCount: transactions.length
      },
      income: {
        total: income,
        sources: transactions
          .filter(t => t.type === 'income')
          .reduce((acc, t) => {
            const source = t.category?.name || 'Other';
            acc[source] = (acc[source] || 0) + parseFloat(t.amount);
            return acc;
          }, {})
      },
      expenses: {
        total: expenses,
        byCategory: Object.entries(categoryBreakdown)
          .map(([name, data]) => ({
            name,
            ...data,
            percentage: Math.round((data.amount / expenses) * 100)
          }))
          .sort((a, b) => b.amount - a.amount)
      },
      budgetComparison,
      goals: goalSummary,
      bills: {
        count: billsPaid,
        total: totalBillAmount
      }
    };

    // Save report
    const report = await prisma.report.create({
      data: {
        userId: req.userId,
        type: 'monthly',
        title: `${getMonthName(month)} ${year} Financial Report`,
        startDate,
        endDate,
        content: reportContent
      }
    });

    res.json({
      success: true,
      data: { report }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to generate report',
      error: error.message
    });
  }
});

// Generate Zakat calculation report
router.get('/zakat', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId }
    });

    // Get accounts for zakatable assets
    const accounts = await prisma.account.findMany({
      where: { userId: req.userId, isActive: true }
    });

    // Get goals (savings)
    const goals = await prisma.goal.findMany({
      where: { userId: req.userId }
    });

    // Calculate zakatable wealth
    const cashAndBank = accounts.reduce((sum, a) => sum + parseFloat(a.balance), 0);
    const savingsInGoals = goals.reduce((sum, g) => sum + parseFloat(g.currentAmount), 0);

    // Nisab threshold (approximate for PKR - should be updated with current gold price)
    const nisabThreshold = 125000; // ~87.48g of gold value in PKR

    const zakatableAssets = {
      cashAndBank: {
        description: 'Cash & Bank Balances',
        amount: cashAndBank,
        accounts: accounts.map(a => ({ name: a.name, amount: parseFloat(a.balance) }))
      },
      savings: {
        description: 'Savings in Goals',
        amount: savingsInGoals
      },
      // User should add these manually
      gold: { description: 'Gold & Silver', amount: 0, note: 'Add manually' },
      investments: { description: 'Investments', amount: 0, note: 'Add manually' },
      receivables: { description: 'Money Owed to You', amount: 0, note: 'Add manually' }
    };

    const totalAssets = cashAndBank + savingsInGoals;

    // Deductions (user should add debts)
    const deductions = {
      debts: { description: 'Outstanding Debts', amount: 0, note: 'Add manually' },
      bills: { description: 'Unpaid Bills', amount: 0, note: 'Add manually' }
    };

    const totalDeductions = 0;
    const netZakatableWealth = totalAssets - totalDeductions;
    const zakatDue = netZakatableWealth >= nisabThreshold ? netZakatableWealth * 0.025 : 0;

    res.json({
      success: true,
      data: {
        zakatableAssets,
        totalAssets,
        deductions,
        totalDeductions,
        netZakatableWealth,
        nisabThreshold,
        isZakatObligatory: netZakatableWealth >= nisabThreshold,
        zakatDue: Math.round(zakatDue),
        note: 'This is an estimate. Please consult a scholar for your specific situation.'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to calculate Zakat',
      error: error.message
    });
  }
});

// Get all reports
router.get('/', auth, async (req, res) => {
  try {
    const reports = await prisma.report.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        type: true,
        title: true,
        startDate: true,
        endDate: true,
        createdAt: true
      }
    });

    res.json({
      success: true,
      data: { reports }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch reports',
      error: error.message
    });
  }
});

// Get specific report
router.get('/:id', auth, async (req, res) => {
  try {
    const report = await prisma.report.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      }
    });

    if (!report) {
      return res.status(404).json({
        success: false,
        message: 'Report not found'
      });
    }

    res.json({
      success: true,
      data: { report }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch report',
      error: error.message
    });
  }
});

module.exports = router;
