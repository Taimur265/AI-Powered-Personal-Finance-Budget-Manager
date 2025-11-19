import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardService } from '../services/api';
import { toast } from 'react-toastify';
import {
  ArrowUpIcon,
  ArrowDownIcon,
  BanknotesIcon,
  ChartBarIcon,
  FlagIcon,
  BellAlertIcon,
} from '@heroicons/react/24/outline';

// Format PKR currency
const formatPKR = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const response = await dashboardService.get();
      setData(response.data.data);
    } catch (error) {
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Failed to load dashboard data</p>
      </div>
    );
  }

  const { user, overview, accounts, spendingByCategory, goals, upcomingBills, recentTransactions, alerts } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Welcome back, {user.name.split(' ')[0]}!
          </h1>
          <p className="text-gray-600">Here's your financial overview</p>
        </div>
        {alerts.unreadInsights > 0 && (
          <Link
            to="/reports"
            className="flex items-center px-3 py-2 bg-yellow-100 text-yellow-800 rounded-lg text-sm"
          >
            <BellAlertIcon className="h-4 w-4 mr-2" />
            {alerts.unreadInsights} new insights
          </Link>
        )}
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Income</p>
              <p className="text-2xl font-bold text-gray-900">{formatPKR(overview.income)}</p>
            </div>
            <div className="p-3 bg-green-100 rounded-lg">
              <ArrowUpIcon className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Expenses</p>
              <p className="text-2xl font-bold text-gray-900">{formatPKR(overview.expenses)}</p>
            </div>
            <div className="p-3 bg-red-100 rounded-lg">
              <ArrowDownIcon className="h-6 w-6 text-red-600" />
            </div>
          </div>
          {overview.vsLastMonth !== 0 && (
            <p className={`text-xs mt-2 ${overview.vsLastMonth > 0 ? 'text-red-600' : 'text-green-600'}`}>
              {overview.vsLastMonth > 0 ? '+' : ''}{overview.vsLastMonth}% vs last month
            </p>
          )}
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Net Savings</p>
              <p className={`text-2xl font-bold ${overview.netSavings >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                {formatPKR(overview.netSavings)}
              </p>
            </div>
            <div className="p-3 bg-primary-100 rounded-lg">
              <BanknotesIcon className="h-6 w-6 text-primary-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Balance</p>
              <p className="text-2xl font-bold text-gray-900">{formatPKR(accounts.totalBalance)}</p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <ChartBarIcon className="h-6 w-6 text-blue-600" />
            </div>
          </div>
          <p className="text-xs text-gray-500 mt-2">{accounts.count} accounts</p>
        </div>
      </div>

      {/* Budget Status */}
      {overview.budgetStatus && (
        <div className="bg-white rounded-xl shadow p-6">
          <h3 className="text-lg font-semibold mb-4">Budget Status</h3>
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-gray-600">
              {formatPKR(overview.budgetStatus.spent)} of {formatPKR(overview.budgetStatus.budgeted)}
            </span>
            <span className={`text-sm font-medium ${
              overview.budgetStatus.percentUsed > 100 ? 'text-red-600' :
              overview.budgetStatus.percentUsed > 80 ? 'text-yellow-600' : 'text-green-600'
            }`}>
              {overview.budgetStatus.percentUsed}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-3">
            <div
              className={`h-3 rounded-full progress-bar ${
                overview.budgetStatus.percentUsed > 100 ? 'bg-red-500' :
                overview.budgetStatus.percentUsed > 80 ? 'bg-yellow-500' : 'bg-green-500'
              }`}
              style={{ width: `${Math.min(overview.budgetStatus.percentUsed, 100)}%` }}
            />
          </div>
          <p className="text-sm text-gray-500 mt-2">
            {overview.budgetStatus.remaining >= 0
              ? `${formatPKR(overview.budgetStatus.remaining)} remaining`
              : `${formatPKR(Math.abs(overview.budgetStatus.remaining))} over budget`
            }
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Spending by Category */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Spending by Category</h3>
            <Link to="/transactions" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-4">
            {spendingByCategory.length > 0 ? (
              spendingByCategory.map((cat, index) => (
                <div key={index}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center">
                      <span className="mr-2">{cat.icon}</span>
                      <span className="text-sm font-medium">{cat.name}</span>
                    </div>
                    <span className="text-sm text-gray-600">{formatPKR(cat.amount)}</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="bg-primary-500 h-2 rounded-full progress-bar"
                      style={{ width: `${cat.percentage}%` }}
                    />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-sm">No spending data yet</p>
            )}
          </div>
        </div>

        {/* Goals Progress */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Goals Progress</h3>
            <Link to="/goals" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-4">
            {goals.length > 0 ? (
              goals.map((goal) => (
                <div key={goal.id}>
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center">
                      <span className="mr-2">{goal.icon || '🎯'}</span>
                      <span className="text-sm font-medium">{goal.name}</span>
                    </div>
                    <span className="text-sm text-gray-600">{goal.percentComplete}%</span>
                  </div>
                  <div className="w-full bg-gray-100 rounded-full h-2">
                    <div
                      className="bg-blue-500 h-2 rounded-full progress-bar"
                      style={{ width: `${goal.percentComplete}%` }}
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {formatPKR(goal.current)} / {formatPKR(goal.target)}
                  </p>
                </div>
              ))
            ) : (
              <div className="text-center py-4">
                <FlagIcon className="h-8 w-8 text-gray-300 mx-auto mb-2" />
                <p className="text-gray-500 text-sm">No goals set yet</p>
                <Link to="/goals" className="text-primary-600 text-sm hover:text-primary-700">
                  Create a goal
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Recent Transactions</h3>
            <Link to="/transactions" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {recentTransactions.length > 0 ? (
              recentTransactions.map((txn) => (
                <div key={txn.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div className="flex items-center">
                    <span className="text-lg mr-3">{txn.icon || '💳'}</span>
                    <div>
                      <p className="text-sm font-medium">{txn.merchant || txn.category || 'Transaction'}</p>
                      <p className="text-xs text-gray-500">
                        {new Date(txn.date).toLocaleDateString('en-PK', { day: 'numeric', month: 'short' })}
                      </p>
                    </div>
                  </div>
                  <span className={`text-sm font-medium ${txn.type === 'income' ? 'text-green-600' : 'text-gray-900'}`}>
                    {txn.type === 'income' ? '+' : '-'}{formatPKR(txn.amount)}
                  </span>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-sm">No transactions yet</p>
            )}
          </div>
        </div>

        {/* Upcoming Bills */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Upcoming Bills</h3>
            <Link to="/bills" className="text-sm text-primary-600 hover:text-primary-700">
              View all
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingBills.length > 0 ? (
              upcomingBills.map((bill) => (
                <div key={bill.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
                  <div>
                    <p className="text-sm font-medium">{bill.name}</p>
                    <p className={`text-xs ${
                      bill.daysUntilDue <= 1 ? 'text-red-600' :
                      bill.daysUntilDue <= 3 ? 'text-yellow-600' : 'text-gray-500'
                    }`}>
                      {bill.daysUntilDue === 0 ? 'Due today' :
                       bill.daysUntilDue === 1 ? 'Due tomorrow' :
                       `Due in ${bill.daysUntilDue} days`}
                    </p>
                  </div>
                  <span className="text-sm font-medium">{formatPKR(bill.amount)}</span>
                </div>
              ))
            ) : (
              <p className="text-gray-500 text-sm">No upcoming bills</p>
            )}
          </div>
        </div>
      </div>

      {/* Daily Average */}
      <div className="bg-gradient-to-r from-primary-500 to-primary-600 rounded-xl shadow p-6 text-white">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-primary-100">Daily Average Spending</p>
            <p className="text-3xl font-bold">{formatPKR(overview.dailyAverage)}</p>
          </div>
          <div className="text-right">
            <p className="text-primary-100">This Month</p>
            <p className="text-lg font-semibold">
              {new Date().toLocaleDateString('en-PK', { month: 'long', year: 'numeric' })}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
