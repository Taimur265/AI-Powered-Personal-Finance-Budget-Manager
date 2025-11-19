import React, { useState, useEffect } from 'react';
import { budgetService, categoryService } from '../services/api';
import { toast } from 'react-toastify';
import { SparklesIcon, PencilIcon } from '@heroicons/react/24/outline';

const formatPKR = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
  }).format(amount);
};

export default function Budget() {
  const [budget, setBudget] = useState(null);
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const now = new Date();
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());

  useEffect(() => {
    fetchBudget();
  }, [selectedMonth, selectedYear]);

  const fetchBudget = async () => {
    setLoading(true);
    try {
      const response = await budgetService.get(selectedYear, selectedMonth);
      setBudget(response.data.data.budget);
    } catch (error) {
      setBudget(null);
    } finally {
      setLoading(false);
    }
  };

  const generateBudget = async () => {
    setGenerating(true);
    try {
      const response = await budgetService.generate();
      setRecommendation(response.data.data.recommendation);
      toast.success('Budget recommendation generated!');
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to generate budget');
    } finally {
      setGenerating(false);
    }
  };

  const saveBudget = async () => {
    if (!recommendation) return;

    try {
      await budgetService.create({
        month: selectedMonth,
        year: selectedYear,
        totalIncome: recommendation.monthlyIncome,
        items: recommendation.budgetItems.map(item => ({
          categoryId: item.categoryId,
          budgeted: item.budgeted,
          flexibility: item.flexibility
        }))
      });
      toast.success('Budget saved!');
      setRecommendation(null);
      fetchBudget();
    } catch (error) {
      toast.error('Failed to save budget');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Budget</h1>
          <div className="flex items-center gap-2 mt-2">
            <select
              className="px-3 py-1.5 border rounded-lg text-sm"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {new Date(2000, i).toLocaleString('default', { month: 'long' })}
                </option>
              ))}
            </select>
            <select
              className="px-3 py-1.5 border rounded-lg text-sm"
              value={selectedYear}
              onChange={(e) => setSelectedYear(parseInt(e.target.value))}
            >
              {[2024, 2025, 2026].map(year => (
                <option key={year} value={year}>{year}</option>
              ))}
            </select>
          </div>
        </div>
        <button
          onClick={generateBudget}
          disabled={generating}
          className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
        >
          <SparklesIcon className="h-5 w-5 mr-2" />
          {generating ? 'Generating...' : 'AI Generate Budget'}
        </button>
      </div>

      {/* AI Recommendation */}
      {recommendation && (
        <div className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-xl p-6 border border-purple-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-purple-900">AI Budget Recommendation</h2>
            <span className="text-sm text-purple-600">Confidence: {recommendation.confidenceScore}%</span>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-lg p-4">
              <p className="text-sm text-gray-500">Needs (55%)</p>
              <p className="text-xl font-bold text-gray-900">{formatPKR(recommendation.framework.needs)}</p>
            </div>
            <div className="bg-white rounded-lg p-4">
              <p className="text-sm text-gray-500">Wants (25%)</p>
              <p className="text-xl font-bold text-gray-900">{formatPKR(recommendation.framework.wants)}</p>
            </div>
            <div className="bg-white rounded-lg p-4">
              <p className="text-sm text-gray-500">Savings (20%)</p>
              <p className="text-xl font-bold text-gray-900">{formatPKR(recommendation.framework.savings)}</p>
            </div>
          </div>

          <div className="space-y-3 mb-6">
            {recommendation.budgetItems.slice(0, 6).map((item, idx) => (
              <div key={idx} className="flex items-center justify-between bg-white rounded-lg p-3">
                <div className="flex items-center">
                  <span className="mr-2">{item.icon}</span>
                  <span className="font-medium">{item.categoryName}</span>
                  {item.notes && (
                    <span className="ml-2 text-xs text-yellow-600">{item.notes}</span>
                  )}
                </div>
                <span className="font-semibold">{formatPKR(item.budgeted)}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => setRecommendation(null)}
              className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
            >
              Dismiss
            </button>
            <button
              onClick={saveBudget}
              className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              Accept & Save Budget
            </button>
          </div>
        </div>
      )}

      {/* Current Budget */}
      {budget ? (
        <div className="space-y-6">
          {/* Summary */}
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Budget Summary</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-gray-500">Income</p>
                <p className="text-xl font-bold">{formatPKR(budget.totalIncome)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Budgeted</p>
                <p className="text-xl font-bold">{formatPKR(budget.totalBudgeted)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Spent</p>
                <p className="text-xl font-bold text-red-600">{formatPKR(budget.totalSpent)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-500">Remaining</p>
                <p className={`text-xl font-bold ${budget.remaining >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatPKR(budget.remaining)}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-sm mb-1">
                <span>{budget.percentUsed}% used</span>
                <span>{formatPKR(budget.remaining)} left</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-3">
                <div
                  className={`h-3 rounded-full ${
                    budget.percentUsed > 100 ? 'bg-red-500' :
                    budget.percentUsed > 80 ? 'bg-yellow-500' : 'bg-green-500'
                  }`}
                  style={{ width: `${Math.min(budget.percentUsed, 100)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Category Breakdown */}
          <div className="bg-white rounded-xl shadow p-6">
            <h2 className="text-lg font-semibold mb-4">Category Breakdown</h2>
            <div className="space-y-4">
              {budget.items.map((item) => (
                <div key={item.id} className="border-b pb-4 last:border-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center">
                      <span className="mr-2">{item.category?.icon || '📊'}</span>
                      <span className="font-medium">{item.category?.name}</span>
                    </div>
                    <div className="text-right">
                      <span className={`font-semibold ${item.percentUsed > 100 ? 'text-red-600' : ''}`}>
                        {formatPKR(item.spent)} / {formatPKR(item.budgeted)}
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className={`h-2 rounded-full ${
                        item.percentUsed > 100 ? 'bg-red-500' :
                        item.percentUsed > 80 ? 'bg-yellow-500' : 'bg-primary-500'
                      }`}
                      style={{ width: `${Math.min(item.percentUsed, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-gray-500 mt-1">
                    <span>{item.percentUsed}% used</span>
                    <span className={item.remaining >= 0 ? 'text-green-600' : 'text-red-600'}>
                      {item.remaining >= 0 ? `${formatPKR(item.remaining)} left` : `${formatPKR(Math.abs(item.remaining))} over`}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow p-12 text-center">
          <SparklesIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No budget for this month</h3>
          <p className="text-gray-500 mb-4">
            Create a budget to track your spending and stay on target
          </p>
          <button
            onClick={generateBudget}
            disabled={generating}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Generate AI Budget
          </button>
        </div>
      )}
    </div>
  );
}
