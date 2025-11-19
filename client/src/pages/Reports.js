import React, { useState, useEffect } from 'react';
import { reportService, insightService } from '../services/api';
import { toast } from 'react-toastify';
import {
  DocumentTextIcon,
  ChartBarIcon,
  LightBulbIcon,
  CalculatorIcon
} from '@heroicons/react/24/outline';

const formatPKR = (amount) => {
  return new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
  }).format(amount);
};

export default function Reports() {
  const [activeTab, setActiveTab] = useState('insights');
  const [insights, setInsights] = useState([]);
  const [score, setScore] = useState(null);
  const [reports, setReports] = useState([]);
  const [zakatData, setZakatData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'insights') {
        const [insightsRes, scoreRes] = await Promise.all([
          insightService.getSpending(),
          insightService.getScore()
        ]);
        setInsights(insightsRes.data.data.insights);
        setScore(scoreRes.data.data);
      } else if (activeTab === 'reports') {
        const response = await reportService.getAll();
        setReports(response.data.data.reports);
      } else if (activeTab === 'zakat') {
        const response = await reportService.getZakat();
        setZakatData(response.data.data);
      }
    } catch (error) {
      console.error('Failed to load data:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateMonthlyReport = async () => {
    setGenerating(true);
    try {
      const now = new Date();
      await reportService.generateMonthly(now.getMonth() + 1, now.getFullYear());
      toast.success('Report generated!');
      fetchData();
    } catch (error) {
      toast.error('Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  const getScoreColor = (score) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const tabs = [
    { id: 'insights', label: 'AI Insights', icon: LightBulbIcon },
    { id: 'reports', label: 'Reports', icon: DocumentTextIcon },
    { id: 'zakat', label: 'Zakat Calculator', icon: CalculatorIcon },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <h1 className="text-2xl font-bold text-gray-900">Reports & Insights</h1>

      {/* Tabs */}
      <div className="border-b border-gray-200">
        <nav className="flex space-x-8">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center py-4 px-1 border-b-2 font-medium text-sm ${
                activeTab === tab.id
                  ? 'border-primary-500 text-primary-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              <tab.icon className="h-5 w-5 mr-2" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
        </div>
      ) : (
        <>
          {/* Insights Tab */}
          {activeTab === 'insights' && (
            <div className="space-y-6">
              {/* Financial Health Score */}
              {score && (
                <div className="bg-white rounded-xl shadow p-6">
                  <h2 className="text-lg font-semibold mb-4">Financial Health Score</h2>
                  <div className="flex items-center justify-between mb-6">
                    <div>
                      <p className={`text-5xl font-bold ${getScoreColor(score.overallScore)}`}>
                        {score.overallScore}
                      </p>
                      <p className="text-gray-500">{score.rating}</p>
                    </div>
                    <div className="w-32 h-32">
                      <svg className="transform -rotate-90 w-32 h-32">
                        <circle
                          cx="64"
                          cy="64"
                          r="56"
                          stroke="#e5e7eb"
                          strokeWidth="8"
                          fill="transparent"
                        />
                        <circle
                          cx="64"
                          cy="64"
                          r="56"
                          stroke={score.overallScore >= 80 ? '#22c55e' : score.overallScore >= 60 ? '#eab308' : '#ef4444'}
                          strokeWidth="8"
                          fill="transparent"
                          strokeDasharray={`${score.overallScore * 3.52} 352`}
                        />
                      </svg>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                    {Object.entries(score.breakdown).map(([key, value]) => (
                      <div key={key} className="bg-gray-50 rounded-lg p-3">
                        <p className="text-xs text-gray-500 mb-1">
                          {key.replace(/([A-Z])/g, ' $1').trim()}
                        </p>
                        <p className={`text-lg font-semibold ${getScoreColor(value)}`}>
                          {value}
                        </p>
                      </div>
                    ))}
                  </div>
                  {score.improvements.length > 0 && (
                    <div className="mt-6">
                      <h3 className="font-medium mb-3">How to Improve</h3>
                      <div className="space-y-2">
                        {score.improvements.map((imp, idx) => (
                          <div key={idx} className="flex items-center justify-between bg-blue-50 rounded-lg p-3">
                            <div>
                              <p className="font-medium text-blue-900">{imp.action}</p>
                              <p className="text-sm text-blue-700">{imp.description}</p>
                            </div>
                            <span className="text-sm font-medium text-blue-600">{imp.impact}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Insights List */}
              <div className="bg-white rounded-xl shadow p-6">
                <h2 className="text-lg font-semibold mb-4">Recent Insights</h2>
                {insights.length > 0 ? (
                  <div className="space-y-4">
                    {insights.map((insight, idx) => (
                      <div
                        key={idx}
                        className={`p-4 rounded-lg border-l-4 ${
                          insight.priority === 'high'
                            ? 'border-red-500 bg-red-50'
                            : insight.priority === 'medium'
                            ? 'border-yellow-500 bg-yellow-50'
                            : 'border-blue-500 bg-blue-50'
                        }`}
                      >
                        <h3 className="font-medium">{insight.title}</h3>
                        <p className="text-sm text-gray-600 mt-1">{insight.content}</p>
                        {insight.actionable && insight.actionText && (
                          <button className="mt-2 text-sm font-medium text-primary-600 hover:text-primary-700">
                            {insight.actionText} →
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-center py-8">No insights yet. Keep tracking your expenses!</p>
                )}
              </div>
            </div>
          )}

          {/* Reports Tab */}
          {activeTab === 'reports' && (
            <div className="space-y-6">
              <div className="flex justify-end">
                <button
                  onClick={generateMonthlyReport}
                  disabled={generating}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
                >
                  {generating ? 'Generating...' : 'Generate Monthly Report'}
                </button>
              </div>

              <div className="bg-white rounded-xl shadow">
                <div className="p-4 border-b">
                  <h2 className="text-lg font-semibold">Generated Reports</h2>
                </div>
                {reports.length > 0 ? (
                  <div className="divide-y">
                    {reports.map((report) => (
                      <div key={report.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
                        <div className="flex items-center">
                          <DocumentTextIcon className="h-8 w-8 text-gray-400 mr-4" />
                          <div>
                            <h3 className="font-medium text-gray-900">{report.title}</h3>
                            <p className="text-sm text-gray-500">
                              {new Date(report.createdAt).toLocaleDateString('en-PK', {
                                day: 'numeric',
                                month: 'long',
                                year: 'numeric'
                              })}
                            </p>
                          </div>
                        </div>
                        <button className="text-primary-600 hover:text-primary-700 text-sm font-medium">
                          View
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-12">
                    <DocumentTextIcon className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-500">No reports generated yet</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Zakat Tab */}
          {activeTab === 'zakat' && zakatData && (
            <div className="bg-white rounded-xl shadow p-6">
              <div className="flex items-center mb-6">
                <span className="text-3xl mr-3">🕌</span>
                <div>
                  <h2 className="text-xl font-bold">Zakat Calculator</h2>
                  <p className="text-sm text-gray-500">Estimate your annual Zakat obligation</p>
                </div>
              </div>

              <div className="space-y-6">
                {/* Zakatable Assets */}
                <div>
                  <h3 className="font-semibold mb-3">Zakatable Assets</h3>
                  <div className="space-y-3">
                    <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                      <span>Cash & Bank Balances</span>
                      <span className="font-semibold">{formatPKR(zakatData.zakatableAssets.cashAndBank.amount)}</span>
                    </div>
                    <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                      <span>Savings in Goals</span>
                      <span className="font-semibold">{formatPKR(zakatData.zakatableAssets.savings.amount)}</span>
                    </div>
                    <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <span>Gold & Silver</span>
                        <p className="text-xs text-gray-500">Add manually</p>
                      </div>
                      <span className="font-semibold">{formatPKR(0)}</span>
                    </div>
                    <div className="flex justify-between p-3 bg-gray-50 rounded-lg">
                      <div>
                        <span>Investments</span>
                        <p className="text-xs text-gray-500">Add manually</p>
                      </div>
                      <span className="font-semibold">{formatPKR(0)}</span>
                    </div>
                  </div>
                </div>

                {/* Summary */}
                <div className="border-t pt-6">
                  <div className="flex justify-between mb-2">
                    <span>Total Assets</span>
                    <span className="font-semibold">{formatPKR(zakatData.totalAssets)}</span>
                  </div>
                  <div className="flex justify-between mb-2">
                    <span>Deductions</span>
                    <span className="font-semibold">-{formatPKR(zakatData.totalDeductions)}</span>
                  </div>
                  <div className="flex justify-between mb-2">
                    <span>Net Zakatable Wealth</span>
                    <span className="font-semibold">{formatPKR(zakatData.netZakatableWealth)}</span>
                  </div>
                  <div className="flex justify-between mb-4">
                    <span>Nisab Threshold</span>
                    <span className="font-semibold">{formatPKR(zakatData.nisabThreshold)}</span>
                  </div>
                  <div className={`p-4 rounded-lg ${zakatData.isZakatObligatory ? 'bg-green-50' : 'bg-gray-50'}`}>
                    <div className="flex justify-between items-center">
                      <div>
                        <p className="font-medium">Zakat Due (2.5%)</p>
                        <p className="text-sm text-gray-500">
                          {zakatData.isZakatObligatory ? 'Obligatory' : 'Below Nisab threshold'}
                        </p>
                      </div>
                      <p className="text-2xl font-bold text-green-600">{formatPKR(zakatData.zakatDue)}</p>
                    </div>
                  </div>
                </div>

                <p className="text-sm text-gray-500 italic">
                  {zakatData.note}
                </p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
