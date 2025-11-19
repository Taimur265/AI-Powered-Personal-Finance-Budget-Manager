const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const prisma = new PrismaClient();

// Get dashboard overview
router.get('/', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId }
    });

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    // Get current month transactions
    const currentMonthTxns = await prisma.transaction.findMany({
      where: {
        userId: req.userId,
        date: { gte: startOfMonth }
      },
      include: { category: true },
      orderBy: { date: 'desc' }
    });

    // Get last month transactions for comparison
    const lastMonthTxns = await prisma.transaction.findMany({
      where: {
        userId: req.userId,
        date: { gte: startOfLastMonth, lte: endOfLastMonth }
      }
    });

    // Calculate totals
    const currentIncome = currentMonthTxns
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const currentExpenses = currentMonthTxns
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    const lastMonthExpenses = lastMonthTxns
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0);

    // Get budget for comparison
    const budget = await prisma.budget.findFirst({
      where: {
        userId: req.userId,
        month: now.getMonth() + 1,
        year: now.getFullYear()
      }
    });

    // Get goals summary
    const goals = await prisma.goal.findMany({
      where: { userId: req.userId, status: 'active' },
      orderBy: { priority: 'asc' },
      take: 4
    });

    const goalsProgress = goals.map(g => ({
      id: g.id,
      name: g.name,
      icon: g.icon,
      current: parseFloat(g.currentAmount),
      target: parseFloat(g.targetAmount),
      percentComplete: Math.round((parseFloat(g.currentAmount) / parseFloat(g.targetAmount)) * 100)
    }));

    // Get upcoming bills
    const currentDay = now.getDate();
    const bills = await prisma.bill.findMany({
      where: {
        userId: req.userId,
        isActive: true,
        dueDay: { gte: currentDay, lte: currentDay + 7 }
      },
      orderBy: { dueDay: 'asc' },
      take: 5
    });

    // Get unread insights count
    const unreadInsights = await prisma.insight.count({
      where: { userId: req.userId, status: 'unread' }
    });

    // Get accounts total
    const accounts = await prisma.account.findMany({
      where: { userId: req.userId, isActive: true }
    });
    const totalBalance = accounts.reduce((sum, a) => sum + parseFloat(a.balance), 0);

    // Spending by category (top 5)
    const spendingByCategory = {};
    currentMonthTxns
      .filter(t => t.type === 'expense')
      .forEach(t => {
        const cat = t.category?.name || 'Other';
        if (!spendingByCategory[cat]) {
          spendingByCategory[cat] = { name: cat, icon: t.category?.icon || '❓', amount: 0 };
        }
        spendingByCategory[cat].amount += parseFloat(t.amount);
      });

    const topCategories = Object.values(spendingByCategory)
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5)
      .map(cat => ({
        ...cat,
        percentage: currentExpenses > 0 ? Math.round((cat.amount / currentExpenses) * 100) : 0
      }));

    // Recent transactions
    const recentTransactions = currentMonthTxns.slice(0, 5).map(t => ({
      id: t.id,
      amount: parseFloat(t.amount),
      type: t.type,
      merchant: t.merchant,
      category: t.category?.name,
      icon: t.category?.icon,
      date: t.date
    }));

    // Daily average spending
    const daysInMonth = now.getDate();
    const dailyAverage = currentExpenses / daysInMonth;

    res.json({
      success: true,
      data: {
        user: {
          name: user.name,
          monthlyIncome: parseFloat(user.monthlyIncome)
        },
        overview: {
          income: currentIncome,
          expenses: currentExpenses,
          netSavings: currentIncome - currentExpenses,
          dailyAverage: Math.round(dailyAverage),
          vsLastMonth: lastMonthExpenses > 0
            ? Math.round(((currentExpenses - lastMonthExpenses) / lastMonthExpenses) * 100)
            : 0,
          budgetStatus: budget ? {
            budgeted: parseFloat(budget.totalBudgeted),
            spent: currentExpenses,
            remaining: parseFloat(budget.totalBudgeted) - currentExpenses,
            percentUsed: Math.round((currentExpenses / parseFloat(budget.totalBudgeted)) * 100)
          } : null
        },
        accounts: {
          count: accounts.length,
          totalBalance
        },
        spendingByCategory: topCategories,
        goals: goalsProgress,
        upcomingBills: bills.map(b => ({
          id: b.id,
          name: b.name,
          amount: parseFloat(b.amount),
          dueDay: b.dueDay,
          daysUntilDue: b.dueDay - currentDay
        })),
        recentTransactions,
        alerts: {
          unreadInsights,
          overdueBills: 0 // Calculate if any bills are overdue
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch dashboard',
      error: error.message
    });
  }
});

module.exports = router;
