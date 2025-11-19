const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const auth = require('../middleware/auth');

const prisma = new PrismaClient();

// Get all categories
router.get('/', auth, async (req, res) => {
  try {
    const { type } = req.query;

    const where = { userId: req.userId };
    if (type) where.type = type;

    const categories = await prisma.category.findMany({
      where,
      include: {
        children: true,
        parent: true
      },
      orderBy: { name: 'asc' }
    });

    // Organize into hierarchy
    const parentCategories = categories.filter(c => !c.parentId);
    const organized = parentCategories.map(parent => ({
      ...parent,
      children: categories.filter(c => c.parentId === parent.id)
    }));

    res.json({
      success: true,
      data: { categories: organized }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch categories',
      error: error.message
    });
  }
});

// Create custom category
router.post('/', auth, async (req, res) => {
  try {
    const { name, nameUrdu, icon, color, type, parentId } = req.body;

    const category = await prisma.category.create({
      data: {
        userId: req.userId,
        name,
        nameUrdu,
        icon,
        color,
        type,
        parentId
      }
    });

    res.status(201).json({
      success: true,
      message: 'Category created successfully',
      data: { category }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to create category',
      error: error.message
    });
  }
});

// Update category
router.put('/:id', auth, async (req, res) => {
  try {
    const { name, nameUrdu, icon, color } = req.body;

    const category = await prisma.category.update({
      where: { id: req.params.id },
      data: { name, nameUrdu, icon, color }
    });

    res.json({
      success: true,
      message: 'Category updated successfully',
      data: { category }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to update category',
      error: error.message
    });
  }
});

// Delete category (only custom ones)
router.delete('/:id', auth, async (req, res) => {
  try {
    const category = await prisma.category.findFirst({
      where: {
        id: req.params.id,
        userId: req.userId
      }
    });

    if (!category) {
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    if (category.isDefault) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete default categories'
      });
    }

    await prisma.category.delete({
      where: { id: req.params.id }
    });

    res.json({
      success: true,
      message: 'Category deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to delete category',
      error: error.message
    });
  }
});

module.exports = router;
