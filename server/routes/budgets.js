const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const prisma = new PrismaClient();

// Generate AI budget recommendation
router.post('/generate', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId }
    });

    const monthlyIncome = parseFloat(user.monthlyIncome) + parseFloat(user.additionalIncome || 0);

    if (monthlyIncome <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please set your monthly income first'
      });
    }

    // Get last 3 months spending
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const historicalSpending = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId: req.userId,
        type: 'expense',
        date: { gte: threeMonthsAgo }
      },
      _sum: { amount: true },
      _count: true
    });

    // Get categories
    const categories = await prisma.category.findMany({
      where: {
        userId: req.userId,
        type: 'expense',
        parentId: null
      }
    });

    // Calculate budget using 50/30/20 rule adjusted for Pakistan
    const needs = monthlyIncome * 0.55; // 55% for needs
    const wants = monthlyIncome * 0.25; // 25% for wants
    const savings = monthlyIncome * 0.20; // 20% for savings

    // Category allocations
    const budgetItems = [];
    const needsCategories = ['Housing', 'Food & Dining', 'Transportation', 'Healthcare', 'Utilities'];
    const wantsCategories = ['Entertainment', 'Shopping', 'Personal Care', 'Subscriptions'];

    // Calculate based on historical spending and recommended limits
    for (const category of categories) {
      const historical = historicalSpending.find(h => h.categoryId === category.id);
      const avgMonthlySpend = historical ? parseFloat(historical._sum.amount) / 3 : 0;

      let budgeted = avgMonthlySpend;
      let flexibility = 'moderate';

      if (needsCategories.includes(category.name)) {
        // Needs - allocate from needs pool
        if (category.name === 'Housing') {
          budgeted = Math.min(avgMonthlySpend || monthlyIncome * 0.30, monthlyIncome * 0.30);
          flexibility = 'fixed';
        } else if (category.name === 'Food & Dining') {
          budgeted = Math.min(avgMonthlySpend || monthlyIncome * 0.15, monthlyIncome * 0.15);
          flexibility = 'moderate';
        } else {
          budgeted = avgMonthlySpend || monthlyIncome * 0.05;
        }
      } else if (wantsCategories.includes(category.name)) {
        // Wants - more flexibility
        budgeted = Math.min(avgMonthlySpend || monthlyIncome * 0.05, monthlyIncome * 0.08);
        flexibility = 'high';
      } else if (category.name === 'Religious') {
        // Cultural allocation for Pakistan
        budgeted = monthlyIncome * 0.05;
        flexibility = 'moderate';
      }

      budgetItems.push({
        categoryId: category.id,
        categoryName: category.name,
        icon: category.icon,
        budgeted: Math.round(budgeted),
        historical: Math.round(avgMonthlySpend),
        flexibility,
        notes: avgMonthlySpend > budgeted ? `Consider reducing from PKR ${Math.round(avgMonthlySpend).toLocaleString()}` : null
      });
    }

    // Add savings goals section
    const savingsAllocation = {
      emergencyFund: Math.round(savings * 0.40),
      goals: Math.round(savings * 0.35),
      investments: Math.round(savings * 0.25)
    };

    const totalBudgeted = budgetItems.reduce((sum, item) => sum + item.budgeted, 0);

    res.json({
      success: true,
      data: {
        recommendation: {
          monthlyIncome,
          framework: {
            needs: Math.round(needs),
            wants: Math.round(wants),
            savings: Math.round(savings)
          },
          budgetItems,
          savingsAllocation,
          totalBudgeted,
          remaining: Math.round(monthlyIncome - totalBudgeted - savings),
          confidenceScore: historicalSpending.length > 0 ? 78 : 60
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to generate budget',
      error: error.message
    });
  }
});

// Create/update budget for a month
router.post('/', auth, async (req, res) => {
  try {
    const { month, year, totalIncome, items } = req.body;

    // Check if budget exists
    let budget = await prisma.budget.findFirst({
      where: {
        userId: req.userId,
        month: parseInt(month),
        year: parseInt(year)
      }
    });

    const totalBudgeted = items.reduce((sum, item) => sum + parseFloat(item.budgeted), 0);

    if (budget) {
      // Update existing
      budget = await prisma.budget.update({
        where: { id: budget.id },
        data: {
          totalIncome: parseFloat(totalIncome),
          totalBudgeted
        }
      });

      // Delete old items and recreate
      await prisma.budgetItem.deleteMany({
        where: { budgetId: budget.id }
      });
    } else {
      // Create new
      budget = await prisma.budget.create({
        data: {
          userId: req.userId,
          month: parseInt(month),
          year: parseInt(year),
          totalIncome: parseFloat(totalIncome),
          totalBudgeted
        }
      });
    }

    // Create budget items
    const budgetItems = await Promise.all(
      items.map(item =>
        prisma.budgetItem.create({
          data: {
            budgetId: budget.id,
            categoryId: item.categoryId,
            budgeted: parseFloat(item.budgeted),
            flexibility: item.flexibility || 'moderate',
            notes: item.notes
          }
        })
      )
    );

    res.status(201).json({
      success: true,
      message: 'Budget saved successfully',
      data: {
        budget,
        items: budgetItems
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to save budget',
      error: error.message
    });
  }
});

// Get budget for a specific month
router.get('/:year/:month', auth, async (req, res) => {
  try {
    const { year, month } = req.params;

    const budget = await prisma.budget.findFirst({
      where: {
        userId: req.userId,
        month: parseInt(month),
        year: parseInt(year)
      },
      include: {
        items: {
          include: {
            category: true
          }
        }
      }
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found for this month'
      });
    }

    // Calculate actual spending for each category
    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
    const endDate = new Date(parseInt(year), parseInt(month), 0);

    const spending = await prisma.transaction.groupBy({
      by: ['categoryId'],
      where: {
        userId: req.userId,
        type: 'expense',
        date: {
          gte: startDate,
          lte: endDate
        }
      },
      _sum: { amount: true }
    });

    // Merge budget items with actual spending
    const itemsWithActuals = budget.items.map(item => {
      const actual = spending.find(s => s.categoryId === item.categoryId);
      const spent = actual ? parseFloat(actual._sum.amount) : 0;
      return {
        ...item,
        spent,
        remaining: parseFloat(item.budgeted) - spent,
        percentUsed: parseFloat(item.budgeted) > 0
          ? Math.round((spent / parseFloat(item.budgeted)) * 100)
          : 0
      };
    });

    const totalSpent = spending.reduce((sum, s) => sum + parseFloat(s._sum.amount), 0);

    res.json({
      success: true,
      data: {
        budget: {
          ...budget,
          items: itemsWithActuals,
          totalSpent,
          remaining: parseFloat(budget.totalBudgeted) - totalSpent,
          percentUsed: Math.round((totalSpent / parseFloat(budget.totalBudgeted)) * 100)
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch budget',
      error: error.message
    });
  }
});

// Get budget vs actuals comparison
router.get('/comparison/:year/:month', auth, async (req, res) => {
  try {
    const { year, month } = req.params;

    const budget = await prisma.budget.findFirst({
      where: {
        userId: req.userId,
        month: parseInt(month),
        year: parseInt(year)
      },
      include: {
        items: {
          include: { category: true }
        }
      }
    });

    if (!budget) {
      return res.status(404).json({
        success: false,
        message: 'Budget not found'
      });
    }

    const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
    const endDate = new Date(parseInt(year), parseInt(month), 0);

    const transactions = await prisma.transaction.findMany({
      where: {
        userId: req.userId,
        type: 'expense',
        date: { gte: startDate, lte: endDate }
      },
      include: { category: true }
    });

    // Calculate comparison
    const comparison = budget.items.map(item => {
      const categoryTransactions = transactions.filter(t => t.categoryId === item.categoryId);
      const actual = categoryTransactions.reduce((sum, t) => sum + parseFloat(t.amount), 0);
      const variance = actual - parseFloat(item.budgeted);

      return {
        category: item.category.name,
        icon: item.category.icon,
        budgeted: parseFloat(item.budgeted),
        actual,
        variance,
        status: variance > 0 ? 'over' : variance < 0 ? 'under' : 'on_track',
        transactions: categoryTransactions.length
      };
    });

    res.json({
      success: true,
      data: { comparison }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to get comparison',
      error: error.message
    });
  }
});

module.exports = router;
