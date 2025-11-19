import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { accountService } from '../services/api';
import { toast } from 'react-toastify';
import { UserCircleIcon, BanknotesIcon, PlusIcon } from '@heroicons/react/24/outline';

const cities = ['Karachi', 'Lahore', 'Islamabad', 'Rawalpindi', 'Faisalabad', 'Multan', 'Peshawar', 'Quetta', 'Other'];

export default function Settings() {
  const { user, updateProfile, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [accounts, setAccounts] = useState([]);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [formData, setFormData] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    city: user?.city || 'Karachi',
    familySize: user?.familySize || 1,
    monthlyIncome: user?.monthlyIncome || '',
    additionalIncome: user?.additionalIncome || ''
  });
  const [accountForm, setAccountForm] = useState({
    name: '',
    type: 'bank',
    accountNumber: '',
    balance: ''
  });

  React.useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const response = await accountService.getAll();
      setAccounts(response.data.data.accounts);
    } catch (error) {
      console.error('Failed to fetch accounts');
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await updateProfile(formData);
      toast.success('Profile updated!');
    } catch (error) {
      toast.error('Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleAddAccount = async (e) => {
    e.preventDefault();
    try {
      await accountService.create(accountForm);
      toast.success('Account added!');
      setShowAccountModal(false);
      setAccountForm({ name: '', type: 'bank', accountNumber: '', balance: '' });
      fetchAccounts();
    } catch (error) {
      toast.error('Failed to add account');
    }
  };

  const handleDeleteAccount = async (id) => {
    if (window.confirm('Delete this account?')) {
      try {
        await accountService.delete(id);
        toast.success('Account deleted');
        fetchAccounts();
      } catch (error) {
        toast.error('Failed to delete account');
      }
    }
  };

  const formatPKR = (amount) => {
    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      {/* Profile Settings */}
      <div className="bg-white rounded-xl shadow p-6">
        <div className="flex items-center mb-6">
          <UserCircleIcon className="h-8 w-8 text-gray-400 mr-3" />
          <h2 className="text-lg font-semibold">Profile Settings</h2>
        </div>

        <form onSubmit={handleProfileUpdate} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Full Name</label>
              <input
                type="text"
                className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Phone</label>
              <input
                type="tel"
                className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">City</label>
              <select
                className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
              >
                {cities.map(city => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Family Size</label>
              <input
                type="number"
                min="1"
                className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                value={formData.familySize}
                onChange={(e) => setFormData({ ...formData, familySize: parseInt(e.target.value) })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Monthly Income (PKR)</label>
              <input
                type="number"
                className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                value={formData.monthlyIncome}
                onChange={(e) => setFormData({ ...formData, monthlyIncome: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Additional Income (PKR)</label>
              <input
                type="number"
                className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                placeholder="Freelance, rental, etc."
                value={formData.additionalIncome}
                onChange={(e) => setFormData({ ...formData, additionalIncome: e.target.value })}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>

      {/* Bank Accounts */}
      <div className="bg-white rounded-xl shadow p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center">
            <BanknotesIcon className="h-8 w-8 text-gray-400 mr-3" />
            <h2 className="text-lg font-semibold">Bank Accounts</h2>
          </div>
          <button
            onClick={() => setShowAccountModal(true)}
            className="flex items-center px-3 py-1.5 text-sm bg-primary-50 text-primary-700 rounded-lg hover:bg-primary-100"
          >
            <PlusIcon className="h-4 w-4 mr-1" />
            Add Account
          </button>
        </div>

        {accounts.length > 0 ? (
          <div className="space-y-3">
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="font-medium">{account.name}</p>
                  <p className="text-sm text-gray-500">
                    {account.type.charAt(0).toUpperCase() + account.type.slice(1)}
                    {account.accountNumber && ` • ****${account.accountNumber.slice(-4)}`}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <p className="font-semibold">{formatPKR(account.balance)}</p>
                  <button
                    onClick={() => handleDeleteAccount(account.id)}
                    className="text-red-600 hover:text-red-700 text-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-gray-500 text-center py-4">No accounts added yet</p>
        )}
      </div>

      {/* Danger Zone */}
      <div className="bg-white rounded-xl shadow p-6 border border-red-200">
        <h2 className="text-lg font-semibold text-red-600 mb-4">Danger Zone</h2>
        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">Sign Out</p>
            <p className="text-sm text-gray-500">Sign out of your account</p>
          </div>
          <button
            onClick={logout}
            className="px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Add Account Modal */}
      {showAccountModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowAccountModal(false)} />
            <div className="relative bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <h2 className="text-xl font-bold mb-4">Add Account</h2>
              <form onSubmit={handleAddAccount} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Account Name</label>
                  <input
                    type="text"
                    required
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    placeholder="e.g., HBL Savings, JazzCash"
                    value={accountForm.name}
                    onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Type</label>
                  <select
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    value={accountForm.type}
                    onChange={(e) => setAccountForm({ ...accountForm, type: e.target.value })}
                  >
                    <option value="bank">Bank Account</option>
                    <option value="wallet">Digital Wallet</option>
                    <option value="cash">Cash</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Account Number (optional)</label>
                  <input
                    type="text"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    value={accountForm.accountNumber}
                    onChange={(e) => setAccountForm({ ...accountForm, accountNumber: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Current Balance (PKR)</label>
                  <input
                    type="number"
                    required
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    value={accountForm.balance}
                    onChange={(e) => setAccountForm({ ...accountForm, balance: e.target.value })}
                  />
                </div>
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => setShowAccountModal(false)}
                    className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                  >
                    Add Account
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
