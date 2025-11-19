const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const prisma = new PrismaClient();

// Get all bills
router.get('/', auth, async (req, res) => {
  try {
    const bills = await prisma.bill.findMany({
      where: { userId: req.userId },
      include: {
        payments: {
          orderBy: { paidDate: 'desc' },
          take: 3
        }
      },
      orderBy: { dueDay: 'asc' }
    });

    // Calculate upcoming bills for this month
    const today = new Date();
    const currentDay = today.getDate();

    const billsWithStatus = bills.map(bill => {
      const daysUntilDue = bill.dueDay - currentDay;
      let status = 'upcoming';

      if (daysUntilDue < 0) {
        status = 'overdue';
      } else if (daysUntilDue <= 3) {
        status = 'due_soon';
      }

      return {
        ...bill,
        daysUntilDue,
        status
      };
    });

    // Calculate monthly total
    const monthlyTotal = bills
      .filter(b => b.isActive && b.frequency === 'monthly')
      .reduce((sum, b) => sum + parseFloat(b.amount), 0);

    res.json({
      success: true,
      data: {
        bills: billsWithStatus,
        summary: {
          total: bills.length,
          active: bills.filter(b => b.isActive).length,
          monthlyTotal,
          overdue: billsWithStatus.filter(b => b.status === 'overdue').length,
          dueSoon: billsWithStatus.filter(b => b.status === 'due_soon').length
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch bills',
      error: error.message
    });
  }
});

// Get upcoming bills
router.get('/upcoming', auth, async (req, res) => {
  try {
    const { days = 7 } = req.query;

    const bills = await prisma.bill.findMany({
      where: {
        userId: req.userId,
        isActive: true
      },
      orderBy: { dueDay: 'asc' }
    });

    const today = new Date();
    const currentDay = today.getDate();
    const daysInt = parseInt(days);

    const upcoming = bills.filter(bill => {
      const daysUntilDue = bill.dueDay - currentDay;
      return daysUntilDue >= 0 && daysUntilDue <= daysInt;
    }).map(bill => ({
      ...bill,
      daysUntilDue: bill.dueDay - currentDay,
      dueDate: new Date(today.getFullYear(), today.getMonth(), bill.dueDay)
    }));

    res.json({
      success: true,
      data: { upcoming }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch upcoming bills',
      error: error.message
    });
  }
});

// Create new bill
router.post('/', auth, async (req, res) => {
  try {
    const {
      name,
      amount,
      dueDay,
      frequency,
      category,
      isAutoPay,
      reminderDays,
      notes
    } = req.body;

    const bill = await prisma.bill.create({
      data: {
        userId: req.userId,
        name,
        amount: parseFloat(amount),
        dueDay: parseInt(dueDay),
        frequency: frequency || 'monthly',
        category,
        isAutoPay: isAutoPay || false,
        reminderDays: reminderDays || 3,
        notes
      }
    });

    res.status(201).json({
      success: true,
      message: 'Bill created successfully',
      data: { bill }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create bill',
      error: error.message
    });
  }
});

// Mark bill as paid
router.post('/:id/pay', auth, async (req, res) => {
  try {
    const { amount, paidDate, notes } = req.body;

    const bill = await prisma.bill.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      }
    });

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    const today = new Date();
    const dueDate = new Date(today.getFullYear(), today.getMonth(), bill.dueDay);
    const payDate = paidDate ? new Date(paidDate) : today;

    // Determine if late
    const isLate = payDate > dueDate;
    const lateFee = isLate ? parseFloat(bill.amount) * 0.1 : null; // 10% late fee

    const payment = await prisma.billPayment.create({
      data: {
        billId: bill.id,
        amount: parseFloat(amount || bill.amount),
        paidDate: payDate,
        dueDate,
        status: isLate ? 'late' : 'paid',
        lateFee,
        notes
      }
    });

    res.json({
      success: true,
      message: isLate ? 'Bill paid (late)' : 'Bill paid on time',
      data: {
        payment,
        lateFee
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to mark bill as paid',
      error: error.message
    });
  }
});

// Get bill payment history
router.get('/:id/history', auth, async (req, res) => {
  try {
    const bill = await prisma.bill.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      },
      include: {
        payments: {
          orderBy: { paidDate: 'desc' }
        }
      }
    });

    if (!bill) {
      return res.status(404).json({
        success: false,
        message: 'Bill not found'
      });
    }

    // Calculate statistics
    const totalPaid = bill.payments.reduce((sum, p) => sum + parseFloat(p.amount), 0);
    const totalLateFees = bill.payments.reduce((sum, p) => sum + (parseFloat(p.lateFee) || 0), 0);
    const onTimePayments = bill.payments.filter(p => p.status === 'paid').length;
    const latePayments = bill.payments.filter(p => p.status === 'late').length;

    res.json({
      success: true,
      data: {
        bill,
        statistics: {
          totalPayments: bill.payments.length,
          totalPaid,
          totalLateFees,
          onTimePayments,
          latePayments,
          onTimeRate: bill.payments.length > 0
            ? Math.round((onTimePayments / bill.payments.length) * 100)
            : 100
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch payment history',
      error: error.message
    });
  }
});

// Update bill
router.put('/:id', auth, async (req, res) => {
  try {
    const { name, amount, dueDay, frequency, category, isAutoPay, reminderDays, isActive, notes } = req.body;

    const bill = await prisma.bill.update({
      where: { id: req.params.id },
      data: {
        name,
        amount: amount ? parseFloat(amount) : undefined,
        dueDay: dueDay ? parseInt(dueDay) : undefined,
        frequency,
        category,
        isAutoPay,
        reminderDays,
        isActive,
        notes
      }
    });

    res.json({
      success: true,
      message: 'Bill updated successfully',
      data: { bill }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update bill',
      error: error.message
    });
  }
});

// Delete bill
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.bill.delete({
      where: { id: req.params.id }
    });

    res.json({
      success: true,
      message: 'Bill deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete bill',
      error: error.message
    });
  }
});

module.exports = router;
