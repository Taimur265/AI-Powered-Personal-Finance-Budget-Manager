const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');
const { monthsBetween } = require('../utils/helpers');

const prisma = new PrismaClient();

// Get all goals
router.get('/', auth, async (req, res) => {
  try {
    const goals = await prisma.goal.findMany({
      where: { userId: req.userId },
      include: {
        contributions: {
          orderBy: { date: 'desc' },
          take: 5
        },
        milestones: true
      },
      orderBy: { priority: 'asc' }
    });

    // Calculate projections for each goal
    const goalsWithProjections = goals.map(goal => {
      const remaining = parseFloat(goal.targetAmount) - parseFloat(goal.currentAmount);
      const monthlyContribution = parseFloat(goal.monthlyContribution);

      let monthsToComplete = null;
      let projectedDate = null;
      let onTrack = true;

      if (monthlyContribution > 0) {
        monthsToComplete = Math.ceil(remaining / monthlyContribution);
        projectedDate = new Date();
        projectedDate.setMonth(projectedDate.getMonth() + monthsToComplete);

        if (goal.targetDate) {
          const targetMonths = monthsBetween(new Date(), new Date(goal.targetDate));
          onTrack = monthsToComplete <= targetMonths;
        }
      }

      const percentComplete = Math.round(
        (parseFloat(goal.currentAmount) / parseFloat(goal.targetAmount)) * 100
      );

      return {
        ...goal,
        remaining,
        percentComplete,
        monthsToComplete,
        projectedDate,
        onTrack
      };
    });

    // Calculate totals
    const totalTargetAmount = goals.reduce((sum, g) => sum + parseFloat(g.targetAmount), 0);
    const totalCurrentAmount = goals.reduce((sum, g) => sum + parseFloat(g.currentAmount), 0);
    const overallProgress = totalTargetAmount > 0
      ? Math.round((totalCurrentAmount / totalTargetAmount) * 100)
      : 0;

    res.json({
      success: true,
      data: {
        goals: goalsWithProjections,
        summary: {
          totalGoals: goals.length,
          totalTargetAmount,
          totalCurrentAmount,
          overallProgress,
          onTrack: goalsWithProjections.filter(g => g.onTrack).length,
          behind: goalsWithProjections.filter(g => !g.onTrack).length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch goals',
      error: error.message
    });
  }
});

// Create new goal
router.post('/', auth, async (req, res) => {
  try {
    const {
      name,
      type,
      targetAmount,
      currentAmount,
      monthlyContribution,
      targetDate,
      priority,
      motivation,
      icon,
      color
    } = req.body;

    const goal = await prisma.goal.create({
      data: {
        userId: req.userId,
        name,
        type,
        targetAmount: parseFloat(targetAmount),
        currentAmount: parseFloat(currentAmount || 0),
        monthlyContribution: parseFloat(monthlyContribution || 0),
        targetDate: targetDate ? new Date(targetDate) : null,
        priority: priority || 3,
        motivation,
        icon,
        color
      }
    });

    // Create milestones
    const milestones = [25, 50, 75, 100].map(percentage => ({
      goalId: goal.id,
      percentage,
      reached: false,
      message: `${percentage}% of ${name} achieved!`
    }));

    await prisma.goalMilestone.createMany({ data: milestones });

    // Check if any milestones are already reached
    const percentComplete = Math.round(
      (parseFloat(goal.currentAmount) / parseFloat(goal.targetAmount)) * 100
    );

    if (percentComplete >= 25) {
      await prisma.goalMilestone.updateMany({
        where: {
          goalId: goal.id,
          percentage: { lte: percentComplete }
        },
        data: {
          reached: true,
          reachedAt: new Date()
        }
      });
    }

    const goalWithMilestones = await prisma.goal.findUnique({
      where: { id: goal.id },
      include: { milestones: true }
    });

    res.status(201).json({
      success: true,
      message: 'Goal created successfully',
      data: { goal: goalWithMilestones }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create goal',
      error: error.message
    });
  }
});

// Add contribution to goal
router.post('/:id/contribute', auth, async (req, res) => {
  try {
    const { amount, notes } = req.body;

    const goal = await prisma.goal.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      },
      include: { milestones: true }
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found'
      });
    }

    // Create contribution record
    await prisma.goalContribution.create({
      data: {
        goalId: goal.id,
        amount: parseFloat(amount),
        notes
      }
    });

    // Update goal current amount
    const newAmount = parseFloat(goal.currentAmount) + parseFloat(amount);
    const updatedGoal = await prisma.goal.update({
      where: { id: goal.id },
      data: { currentAmount: newAmount }
    });

    // Check for milestone achievements
    const percentComplete = Math.round(
      (newAmount / parseFloat(goal.targetAmount)) * 100
    );

    const newlyReached = [];
    for (const milestone of goal.milestones) {
      if (!milestone.reached && percentComplete >= milestone.percentage) {
        await prisma.goalMilestone.update({
          where: { id: milestone.id },
          data: {
            reached: true,
            reachedAt: new Date()
          }
        });
        newlyReached.push(milestone);
      }
    }

    // Check if goal is completed
    if (newAmount >= parseFloat(goal.targetAmount)) {
      await prisma.goal.update({
        where: { id: goal.id },
        data: { status: 'completed' }
      });
    }

    res.json({
      success: true,
      message: 'Contribution added successfully',
      data: {
        goal: updatedGoal,
        newAmount,
        percentComplete,
        milestonesReached: newlyReached.map(m => ({
          percentage: m.percentage,
          message: m.message
        }))
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to add contribution',
      error: error.message
    });
  }
});

// Get goal projections/analysis
router.get('/:id/projections', auth, async (req, res) => {
  try {
    const goal = await prisma.goal.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      },
      include: {
        contributions: {
          orderBy: { date: 'desc' }
        }
      }
    });

    if (!goal) {
      return res.status(404).json({
        success: false,
        message: 'Goal not found'
      });
    }

    const remaining = parseFloat(goal.targetAmount) - parseFloat(goal.currentAmount);
    const monthlyContribution = parseFloat(goal.monthlyContribution);

    // Current projection
    let currentProjection = null;
    if (monthlyContribution > 0) {
      const monthsNeeded = Math.ceil(remaining / monthlyContribution);
      const projectedDate = new Date();
      projectedDate.setMonth(projectedDate.getMonth() + monthsNeeded);
      currentProjection = { monthsNeeded, projectedDate };
    }

    // If there's a target date, calculate required contribution
    let requiredContribution = null;
    let shortfall = null;
    if (goal.targetDate) {
      const monthsUntilTarget = monthsBetween(new Date(), new Date(goal.targetDate));
      if (monthsUntilTarget > 0) {
        requiredContribution = Math.ceil(remaining / monthsUntilTarget);
        shortfall = requiredContribution - monthlyContribution;
      }
    }

    // Scenarios
    const scenarios = [];

    // Scenario 1: Increase by 50%
    if (monthlyContribution > 0) {
      const increased = monthlyContribution * 1.5;
      const monthsAt150 = Math.ceil(remaining / increased);
      scenarios.push({
        name: 'Increase contribution by 50%',
        newContribution: Math.round(increased),
        monthsToComplete: monthsAt150,
        timesSaved: currentProjection ? currentProjection.monthsNeeded - monthsAt150 : 0
      });
    }

    // Scenario 2: Meet target date
    if (requiredContribution && shortfall > 0) {
      scenarios.push({
        name: 'Meet target date',
        newContribution: requiredContribution,
        additionalNeeded: shortfall,
        monthsToComplete: monthsBetween(new Date(), new Date(goal.targetDate))
      });
    }

    res.json({
      success: true,
      data: {
        goal,
        remaining,
        percentComplete: Math.round((parseFloat(goal.currentAmount) / parseFloat(goal.targetAmount)) * 100),
        currentProjection,
        requiredContribution,
        shortfall: shortfall > 0 ? shortfall : null,
        scenarios,
        recentContributions: goal.contributions.slice(0, 10)
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to get projections',
      error: error.message
    });
  }
});

// Update goal
router.put('/:id', auth, async (req, res) => {
  try {
    const {
      name,
      targetAmount,
      monthlyContribution,
      targetDate,
      priority,
      motivation,
      status
    } = req.body;

    const goal = await prisma.goal.update({
      where: { id: req.params.id },
      data: {
        name,
        targetAmount: targetAmount ? parseFloat(targetAmount) : undefined,
        monthlyContribution: monthlyContribution ? parseFloat(monthlyContribution) : undefined,
        targetDate: targetDate ? new Date(targetDate) : undefined,
        priority,
        motivation,
        status
      },
      include: { milestones: true }
    });

    res.json({
      success: true,
      message: 'Goal updated successfully',
      data: { goal }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update goal',
      error: error.message
    });
  }
});

// Delete goal
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.goal.delete({
      where: { id: req.params.id }
    });

    res.json({
      success: true,
      message: 'Goal deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete goal',
      error: error.message
    });
  }
});

module.exports = router;
