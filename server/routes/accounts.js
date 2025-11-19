const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const prisma = new PrismaClient();

// Get all accounts
router.get('/', auth, async (req, res) => {
  try {
    const accounts = await prisma.account.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'asc' }
    });

    const totalBalance = accounts.reduce((sum, a) => sum + parseFloat(a.balance), 0);

    res.json({
      success: true,
      data: {
        accounts,
        totalBalance
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch accounts',
      error: error.message
    });
  }
});

// Create new account
router.post('/', auth, async (req, res) => {
  try {
    const { name, type, accountNumber, balance } = req.body;

    const account = await prisma.account.create({
      data: {
        userId: req.userId,
        name,
        type,
        accountNumber,
        balance: parseFloat(balance || 0)
      }
    });

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: { account }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create account',
      error: error.message
    });
  }
});

// Update account
router.put('/:id', auth, async (req, res) => {
  try {
    const { name, type, accountNumber, balance, isActive } = req.body;

    const account = await prisma.account.update({
      where: { id: req.params.id },
      data: {
        name,
        type,
        accountNumber,
        balance: balance !== undefined ? parseFloat(balance) : undefined,
        isActive
      }
    });

    res.json({
      success: true,
      message: 'Account updated successfully',
      data: { account }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update account',
      error: error.message
    });
  }
});

// Delete account
router.delete('/:id', auth, async (req, res) => {
  try {
    await prisma.account.delete({
      where: { id: req.params.id }
    });

    res.json({
      success: true,
      message: 'Account deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete account',
      error: error.message
    });
  }
});

module.exports = router;
