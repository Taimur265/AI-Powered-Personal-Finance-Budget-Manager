import React, { useState, useEffect } from 'react';
import { billService } from '../services/api';
import { toast } from 'react-toastify';
import { PlusIcon, CheckCircleIcon, ClockIcon } from '@heroicons/react/24/outline';

const formatPKR = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
  }).format(amount);
};

const billCategories = [
  'utilities',
  'phone',
  'insurance',
  'subscription',
  'loan',
  'housing',
  'education',
  'other'
];

export default function Bills() {
  const [bills, setBills] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    amount: '',
    dueDay: '',
    frequency: 'monthly',
    category: 'utilities',
    isAutoPay: false,
    reminderDays: 3
  });

  useEffect(() => {
    fetchBills();
  }, []);

  const fetchBills = async () => {
    try {
      const response = await billService.getAll();
      setBills(response.data.data.bills);
      setSummary(response.data.data.summary);
    } catch (error) {
      toast.error('Failed to load bills');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await billService.create(formData);
      toast.success('Bill added!');
      setShowModal(false);
      setFormData({
        name: '',
        amount: '',
        dueDay: '',
        frequency: 'monthly',
        category: 'utilities',
        isAutoPay: false,
        reminderDays: 3
      });
      fetchBills();
    } catch (error) {
      toast.error('Failed to add bill');
    }
  };

  const handleMarkPaid = async (bill) => {
    try {
      await billService.markPaid(bill.id, { amount: bill.amount });
      toast.success(`${bill.name} marked as paid!`);
      fetchBills();
    } catch (error) {
      toast.error('Failed to mark as paid');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'overdue': return 'text-red-600 bg-red-50';
      case 'due_soon': return 'text-yellow-600 bg-yellow-50';
      default: return 'text-gray-600 bg-gray-50';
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
        <h1 className="text-2xl font-bold text-gray-900">Bills & Payments</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Add Bill
        </button>
      </div>

      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">Monthly Bills</p>
            <p className="text-2xl font-bold">{formatPKR(summary.monthlyTotal)}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">Active Bills</p>
            <p className="text-2xl font-bold">{summary.active}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">Due Soon</p>
            <p className="text-2xl font-bold text-yellow-600">{summary.dueSoon}</p>
          </div>
          <div className="bg-white rounded-xl shadow p-4">
            <p className="text-sm text-gray-500">Overdue</p>
            <p className="text-2xl font-bold text-red-600">{summary.overdue}</p>
          </div>
        </div>
      )}

      {/* Bills List */}
      <div className="bg-white rounded-xl shadow">
        <div className="p-4 border-b">
          <h2 className="text-lg font-semibold">All Bills</h2>
        </div>
        {bills.length > 0 ? (
          <div className="divide-y">
            {bills.map((bill) => (
              <div key={bill.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                <div className="flex items-center">
                  <div className={`p-2 rounded-lg mr-4 ${getStatusColor(bill.status)}`}>
                    {bill.status === 'overdue' ? (
                      <ClockIcon className="h-5 w-5" />
                    ) : (
                      <CheckCircleIcon className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">{bill.name}</h3>
                    <p className="text-sm text-gray-500">
                      Due on {bill.dueDay}
                      {bill.dueDay === 1 ? 'st' : bill.dueDay === 2 ? 'nd' : bill.dueDay === 3 ? 'rd' : 'th'} of each month
                      {bill.isAutoPay && ' • Auto-pay'}
                    </p>
                    {bill.daysUntilDue <= 3 && bill.daysUntilDue >= 0 && (
                      <p className={`text-xs ${bill.daysUntilDue === 0 ? 'text-red-600' : 'text-yellow-600'}`}>
                        {bill.daysUntilDue === 0 ? 'Due today!' : `Due in ${bill.daysUntilDue} days`}
                      </p>
                    )}
                    {bill.daysUntilDue < 0 && (
                      <p className="text-xs text-red-600">
                        Overdue by {Math.abs(bill.daysUntilDue)} days
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <p className="font-semibold text-gray-900">{formatPKR(bill.amount)}</p>
                    <p className="text-xs text-gray-500">{bill.category}</p>
                  </div>
                  <button
                    onClick={() => handleMarkPaid(bill)}
                    className="px-3 py-1.5 text-sm bg-green-50 text-green-700 rounded-lg hover:bg-green-100"
                  >
                    Mark Paid
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12">
            <ClockIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No bills added</h3>
            <p className="text-gray-500 mb-4">
              Add your recurring bills to never miss a payment
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
            >
              Add Your First Bill
            </button>
          </div>
        )}
      </div>

      {/* Add Bill Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowModal(false)} />
            <div className="relative bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <h2 className="text-xl font-bold mb-4">Add New Bill</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Bill Name</label>
                  <input
                    type="text"
                    required
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    placeholder="e.g., K-Electric, Netflix"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Amount (PKR)</label>
                    <input
                      type="number"
                      required
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Due Day</label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="31"
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      placeholder="1-31"
                      value={formData.dueDay}
                      onChange={(e) => setFormData({ ...formData, dueDay: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Category</label>
                    <select
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    >
                      {billCategories.map(cat => (
                        <option key={cat} value={cat}>
                          {cat.charAt(0).toUpperCase() + cat.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Frequency</label>
                    <select
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.frequency}
                      onChange={(e) => setFormData({ ...formData, frequency: e.target.value })}
                    >
                      <option value="monthly">Monthly</option>
                      <option value="quarterly">Quarterly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    id="autoPay"
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                    checked={formData.isAutoPay}
                    onChange={(e) => setFormData({ ...formData, isAutoPay: e.target.checked })}
                  />
                  <label htmlFor="autoPay" className="ml-2 text-sm text-gray-700">
                    Auto-pay enabled
                  </label>
                </div>

                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                  >
                    Add Bill
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
