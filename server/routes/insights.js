const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');
const { formatPKR, calculatePercentage } = require('../utils/helpers');

const prisma = new PrismaClient();

// Get all insights for user
router.get('/', auth, async (req, res) => {
  try {
    const { status, type, limit = 20 } = req.query;

    const where = { userId: req.userId };
    if (status) where.status = status;
    if (type) where.type = type;

    const insights = await prisma.insight.findMany({
      where,
      orderBy: [
        { priority: 'asc' },
        { createdAt: 'desc' }
      ],
      take: parseInt(limit)
    });

    res.json({
      success: true,
      data: {
        insights,
        unreadCount: await prisma.insight.count({
          where: { userId: req.userId, status: 'unread' }
        })
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch insights',
      error: error.message
    });
  }
});

// Generate spending insights
router.get('/spending', auth, async (req, res) => {
  try {
    const insights = [];

    // Get current month spending
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const [currentMonthTxns, lastMonthTxns] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId: req.userId,
          type: 'expense',
          date: { gte: startOfMonth }
        },
        include: { category: true }
      }),
      prisma.transaction.findMany({
        where: {
          userId: req.userId,
          type: 'expense',
          date: { gte: startOfLastMonth, lte: endOfLastMonth }
        },
        include: { category: true }
      })
    ]);

    // Group by category
    const currentByCategory = {};
    const lastByCategory = {};

    currentMonthTxns.forEach(t => {
      const cat = t.category?.name || 'Other';
      currentByCategory[cat] = (currentByCategory[cat] || 0) + parseFloat(t.amount);
    });

    lastMonthTxns.forEach(t => {
      const cat = t.category?.name || 'Other';
      lastByCategory[cat] = (lastByCategory[cat] || 0) + parseFloat(t.amount);
    });

    // Find significant increases
    for (const [category, amount] of Object.entries(currentByCategory)) {
      const lastAmount = lastByCategory[category] || 0;
      if (lastAmount > 0) {
        const increase = ((amount - lastAmount) / lastAmount) * 100;
        if (increase > 30) {
          insights.push({
            type: 'spending',
            priority: 'high',
            title: `${category} spending up ${Math.round(increase)}%`,
            content: `Your ${category} spending is PKR ${formatPKR(amount)} this month, up from PKR ${formatPKR(lastAmount)} last month.`,
            category,
            actionable: true,
            actionText: 'Review transactions'
          });
        }
      }
    }

    // Check for subscription waste
    const subscriptions = currentMonthTxns.filter(t =>
      t.category?.name === 'Subscriptions' || t.description?.toLowerCase().includes('subscription')
    );
    const uniqueSubs = [...new Set(subscriptions.map(s => s.merchant))];

    if (uniqueSubs.length >= 3) {
      const totalSubs = subscriptions.reduce((sum, s) => sum + parseFloat(s.amount), 0);
      insights.push({
        type: 'savings',
        priority: 'medium',
        title: `You have ${uniqueSubs.length} active subscriptions`,
        content: `Total: PKR ${formatPKR(totalSubs)}/month. Review if you're using all of them.`,
        actionable: true,
        actionText: 'Audit subscriptions'
      });
    }

    // Check for frequent small transactions (delivery, etc.)
    const smallFrequent = currentMonthTxns.filter(t =>
      parseFloat(t.amount) < 2000 && parseFloat(t.amount) > 500
    );
    if (smallFrequent.length > 20) {
      const total = smallFrequent.reduce((sum, t) => sum + parseFloat(t.amount), 0);
      insights.push({
        type: 'spending',
        priority: 'medium',
        title: `${smallFrequent.length} small transactions this month`,
        content: `These add up to PKR ${formatPKR(total)}. Consider consolidating purchases.`,
        actionable: true,
        actionText: 'View transactions'
      });
    }

    // Save insights to database
    for (const insight of insights) {
      await prisma.insight.create({
        data: {
          userId: req.userId,
          ...insight
        }
      });
    }

    res.json({
      success: true,
      data: {
        insights,
        summary: {
          totalCurrentMonth: currentMonthTxns.reduce((sum, t) => sum + parseFloat(t.amount), 0),
          totalLastMonth: lastMonthTxns.reduce((sum, t) => sum + parseFloat(t.amount), 0),
          transactionCount: currentMonthTxns.length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to generate spending insights',
      error: error.message
    });
  }
});

// Calculate financial health score
router.get('/score', auth, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.userId }
    });

    const monthlyIncome = parseFloat(user.monthlyIncome) + parseFloat(user.additionalIncome || 0);

    // Get data for scoring
    const now = new Date();
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);

    const [transactions, goals, bills] = await Promise.all([
      prisma.transaction.findMany({
        where: {
          userId: req.userId,
          date: { gte: threeMonthsAgo }
        }
      }),
      prisma.goal.findMany({
        where: { userId: req.userId, status: 'active' }
      }),
      prisma.bill.findMany({
        where: { userId: req.userId },
        include: { payments: { take: 6 } }
      })
    ]);

    // Calculate scores (0-100 for each category)
    const scores = {};

    // 1. Spending Habits (are they living within means?)
    const avgMonthlySpend = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0) / 3;

    const spendingRatio = avgMonthlySpend / monthlyIncome;
    scores.spendingHabits = Math.max(0, Math.min(100, Math.round((1 - spendingRatio) * 100 + 20)));

    // 2. Savings Rate
    const avgMonthlySavings = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + parseFloat(t.amount), 0) / 3 - avgMonthlySpend;

    const savingsRate = avgMonthlySavings / monthlyIncome;
    scores.savingsRate = Math.max(0, Math.min(100, Math.round(savingsRate * 500))); // 20% = 100

    // 3. Emergency Preparedness
    const emergencyGoal = goals.find(g => g.type === 'emergency');
    if (emergencyGoal) {
      const targetMonths = 6;
      const monthsCovered = parseFloat(emergencyGoal.currentAmount) / avgMonthlySpend;
      scores.emergencyPreparedness = Math.min(100, Math.round((monthsCovered / targetMonths) * 100));
    } else {
      scores.emergencyPreparedness = 0;
    }

    // 4. Goal Progress
    if (goals.length > 0) {
      const avgProgress = goals.reduce((sum, g) =>
        sum + (parseFloat(g.currentAmount) / parseFloat(g.targetAmount)), 0
      ) / goals.length;
      scores.goalProgress = Math.round(avgProgress * 100);
    } else {
      scores.goalProgress = 50; // neutral if no goals
    }

    // 5. Bill Management
    let onTimePayments = 0;
    let totalPayments = 0;
    bills.forEach(bill => {
      bill.payments.forEach(p => {
        totalPayments++;
        if (p.status === 'paid') onTimePayments++;
      });
    });
    scores.billManagement = totalPayments > 0
      ? Math.round((onTimePayments / totalPayments) * 100)
      : 100;

    // Calculate overall score (weighted average)
    const weights = {
      spendingHabits: 0.25,
      savingsRate: 0.25,
      emergencyPreparedness: 0.20,
      goalProgress: 0.15,
      billManagement: 0.15
    };

    const overallScore = Math.round(
      Object.entries(scores).reduce((sum, [key, value]) =>
        sum + value * weights[key], 0
      )
    );

    // Determine rating
    let rating = 'Poor';
    if (overallScore >= 80) rating = 'Excellent';
    else if (overallScore >= 65) rating = 'Good';
    else if (overallScore >= 50) rating = 'Fair';

    // Generate improvement suggestions
    const improvements = [];
    if (scores.emergencyPreparedness < 60) {
      improvements.push({
        action: 'Build emergency fund',
        impact: '+10 points',
        description: 'Save 6 months of expenses for emergencies'
      });
    }
    if (scores.savingsRate < 60) {
      improvements.push({
        action: 'Increase savings rate',
        impact: '+8 points',
        description: 'Aim to save at least 20% of income'
      });
    }
    if (scores.spendingHabits < 70) {
      improvements.push({
        action: 'Reduce discretionary spending',
        impact: '+5 points',
        description: 'Cut back on dining out and entertainment'
      });
    }

    res.json({
      success: true,
      data: {
        overallScore,
        rating,
        breakdown: scores,
        improvements
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to calculate financial score',
      error: error.message
    });
  }
});

// Mark insight as read/acted
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;

    const insight = await prisma.insight.update({
      where: { id: req.params.id },
      data: { status }
    });

    res.json({
      success: true,
      data: { insight }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update insight',
      error: error.message
    });
  }
});

// Dismiss insight
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.insight.update({
      where: { id: req.params.id },
      data: { status: 'dismissed' }
    });

    res.json({
      success: true,
      message: 'Insight dismissed'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to dismiss insight',
      error: error.message
    });
  }
});

module.exports = router;
