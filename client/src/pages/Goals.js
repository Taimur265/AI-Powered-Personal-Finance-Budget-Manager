import React, { useState, useEffect } from 'react';
import { goalService } from '../services/api';
import { toast } from 'react-toastify';
import { PlusIcon, TrophyIcon } from '@heroicons/react/24/outline';

const formatPKR = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
  }).format(amount);
};

const goalTypes = [
  { value: 'emergency', label: 'Emergency Fund', icon: '🛡️' },
  { value: 'savings', label: 'Savings Goal', icon: '🎯' },
  { value: 'debt', label: 'Debt Payoff', icon: '💳' },
  { value: 'investment', label: 'Investment Target', icon: '📈' },
];

export default function Goals() {
  const [goals, setGoals] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showContributeModal, setShowContributeModal] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'savings',
    targetAmount: '',
    currentAmount: '',
    monthlyContribution: '',
    targetDate: '',
    priority: 3,
    motivation: ''
  });
  const [contributeAmount, setContributeAmount] = useState('');

  useEffect(() => {
    fetchGoals();
  }, []);

  const fetchGoals = async () => {
    try {
      const response = await goalService.getAll();
      setGoals(response.data.data.goals);
      setSummary(response.data.data.summary);
    } catch (error) {
      toast.error('Failed to load goals');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await goalService.create(formData);
      toast.success('Goal created!');
      setShowModal(false);
      setFormData({
        name: '',
        type: 'savings',
        targetAmount: '',
        currentAmount: '',
        monthlyContribution: '',
        targetDate: '',
        priority: 3,
        motivation: ''
      });
      fetchGoals();
    } catch (error) {
      toast.error('Failed to create goal');
    }
  };

  const handleContribute = async (e) => {
    e.preventDefault();
    if (!selectedGoal) return;

    try {
      const response = await goalService.contribute(selectedGoal.id, {
        amount: parseFloat(contributeAmount)
      });

      // Check for milestones
      if (response.data.data.milestonesReached?.length > 0) {
        response.data.data.milestonesReached.forEach(m => {
          toast.success(`🎉 ${m.message}`, { autoClose: 5000 });
        });
      } else {
        toast.success('Contribution added!');
      }

      setShowContributeModal(false);
      setContributeAmount('');
      setSelectedGoal(null);
      fetchGoals();
    } catch (error) {
      toast.error('Failed to add contribution');
    }
  };

  const openContributeModal = (goal) => {
    setSelectedGoal(goal);
    setShowContributeModal(true);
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
        <h1 className="text-2xl font-bold text-gray-900">Financial Goals</h1>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          <PlusIcon className="h-5 w-5 mr-2" />
          Add Goal
        </button>
      </div>

      {/* Summary */}
      {summary && (
        <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-xl p-6 text-white">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-blue-100 text-sm">Total Target</p>
              <p className="text-2xl font-bold">{formatPKR(summary.totalTargetAmount)}</p>
            </div>
            <div>
              <p className="text-blue-100 text-sm">Total Saved</p>
              <p className="text-2xl font-bold">{formatPKR(summary.totalCurrentAmount)}</p>
            </div>
            <div>
              <p className="text-blue-100 text-sm">Overall Progress</p>
              <p className="text-2xl font-bold">{summary.overallProgress}%</p>
            </div>
            <div>
              <p className="text-blue-100 text-sm">On Track</p>
              <p className="text-2xl font-bold">{summary.onTrack} / {summary.totalGoals}</p>
            </div>
          </div>
        </div>
      )}

      {/* Goals List */}
      {goals.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {goals.map((goal) => (
            <div key={goal.id} className="bg-white rounded-xl shadow p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center">
                  <span className="text-2xl mr-3">
                    {goalTypes.find(t => t.value === goal.type)?.icon || '🎯'}
                  </span>
                  <div>
                    <h3 className="font-semibold text-gray-900">{goal.name}</h3>
                    <p className="text-sm text-gray-500">Priority {goal.priority}</p>
                  </div>
                </div>
                <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                  goal.onTrack ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                }`}>
                  {goal.onTrack ? 'On Track' : 'Behind'}
                </span>
              </div>

              <div className="mb-4">
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">{formatPKR(goal.currentAmount)}</span>
                  <span className="text-gray-600">{formatPKR(goal.targetAmount)}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-blue-500 h-3 rounded-full progress-bar"
                    style={{ width: `${goal.percentComplete}%` }}
                  />
                </div>
                <p className="text-center text-sm font-medium text-gray-700 mt-1">
                  {goal.percentComplete}% complete
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm mb-4">
                <div>
                  <p className="text-gray-500">Remaining</p>
                  <p className="font-semibold">{formatPKR(goal.remaining)}</p>
                </div>
                <div>
                  <p className="text-gray-500">Monthly</p>
                  <p className="font-semibold">{formatPKR(goal.monthlyContribution)}</p>
                </div>
                {goal.monthsToComplete && (
                  <>
                    <div>
                      <p className="text-gray-500">Months Left</p>
                      <p className="font-semibold">{goal.monthsToComplete}</p>
                    </div>
                    <div>
                      <p className="text-gray-500">Est. Completion</p>
                      <p className="font-semibold">
                        {new Date(goal.projectedDate).toLocaleDateString('en-PK', {
                          month: 'short',
                          year: 'numeric'
                        })}
                      </p>
                    </div>
                  </>
                )}
              </div>

              {goal.motivation && (
                <p className="text-sm text-gray-500 italic mb-4">"{goal.motivation}"</p>
              )}

              <button
                onClick={() => openContributeModal(goal)}
                className="w-full py-2 bg-primary-50 text-primary-700 rounded-lg font-medium hover:bg-primary-100"
              >
                Add Contribution
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow p-12 text-center">
          <TrophyIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">No goals yet</h3>
          <p className="text-gray-500 mb-4">
            Set financial goals to track your progress towards your dreams
          </p>
          <button
            onClick={() => setShowModal(true)}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Create Your First Goal
          </button>
        </div>
      )}

      {/* Create Goal Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowModal(false)} />
            <div className="relative bg-white rounded-xl shadow-xl max-w-md w-full p-6">
              <h2 className="text-xl font-bold mb-4">Create New Goal</h2>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Goal Name</label>
                  <input
                    type="text"
                    required
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    placeholder="e.g., Emergency Fund, Car Down Payment"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Type</label>
                  <select
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                  >
                    {goalTypes.map(type => (
                      <option key={type.value} value={type.value}>
                        {type.icon} {type.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Target Amount (PKR)</label>
                    <input
                      type="number"
                      required
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.targetAmount}
                      onChange={(e) => setFormData({ ...formData, targetAmount: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Current Amount</label>
                    <input
                      type="number"
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.currentAmount}
                      onChange={(e) => setFormData({ ...formData, currentAmount: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Monthly Contribution</label>
                    <input
                      type="number"
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.monthlyContribution}
                      onChange={(e) => setFormData({ ...formData, monthlyContribution: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700">Priority (1-5)</label>
                    <select
                      className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                      value={formData.priority}
                      onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) })}
                    >
                      {[1, 2, 3, 4, 5].map(p => (
                        <option key={p} value={p}>{p} - {p === 1 ? 'Highest' : p === 5 ? 'Lowest' : ''}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Target Date (optional)</label>
                  <input
                    type="date"
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    value={formData.targetDate}
                    onChange={(e) => setFormData({ ...formData, targetDate: e.target.value })}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700">Motivation (why this matters)</label>
                  <textarea
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    rows="2"
                    placeholder="e.g., Want to take my parents for Hajj"
                    value={formData.motivation}
                    onChange={(e) => setFormData({ ...formData, motivation: e.target.value })}
                  />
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
                    Create Goal
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Contribute Modal */}
      {showContributeModal && selectedGoal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex items-center justify-center min-h-screen px-4">
            <div className="fixed inset-0 bg-gray-500 bg-opacity-75" onClick={() => setShowContributeModal(false)} />
            <div className="relative bg-white rounded-xl shadow-xl max-w-sm w-full p-6">
              <h2 className="text-xl font-bold mb-4">Add Contribution</h2>
              <p className="text-gray-600 mb-4">
                Contributing to: <strong>{selectedGoal.name}</strong>
              </p>
              <form onSubmit={handleContribute}>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700">Amount (PKR)</label>
                  <input
                    type="number"
                    required
                    className="mt-1 block w-full px-3 py-2 border rounded-lg focus:ring-primary-500 focus:border-primary-500"
                    value={contributeAmount}
                    onChange={(e) => setContributeAmount(e.target.value)}
                  />
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShowContributeModal(false)}
                    className="flex-1 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
                  >
                    Add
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
