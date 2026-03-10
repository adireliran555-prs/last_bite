'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  UtensilsCrossed,
  RefreshCw,
  Clock,
  TrendingUp,
  Wallet,
  ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';

interface BudgetStatus {
  config: {
    platform: string;
    budget_amount: number;
    reset_period: string;
  };
  status: {
    remaining: number;
    total_used: number;
    usage_percent: number;
    period_start: string;
    period_end: string;
    resets_in: {
      minutes: number;
      hours: number;
      formatted: string;
    };
  };
  recent_usage: Array<{
    id: string;
    amount: number;
    description: string;
    reported_at: string;
  }>;
}

export default function Dashboard() {
  const [userId, setUserId] = useState('');
  const [data, setData] = useState<BudgetStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchStatus = useCallback(async (uid: string) => {
    if (!uid) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/budget/status?user_id=${uid}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to fetch');
      }
      setData(await res.json());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unknown error');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem('last_bite_user_id');
    if (stored) {
      setUserId(stored);
      fetchStatus(stored);
    }
  }, [fetchStatus]);

  const handleLookup = () => {
    if (userId) {
      localStorage.setItem('last_bite_user_id', userId);
      fetchStatus(userId);
    }
  };

  const platformName = (p: string) =>
    p === 'cibus' ? 'Cibus' : p === 'tenbis' ? '10bis' : p;

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50">
      <header className="border-b border-orange-100 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-gray-400 hover:text-gray-600 transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
          </div>
          {data && (
            <button
              onClick={() => fetchStatus(userId)}
              className="flex items-center gap-2 text-gray-500 hover:text-orange-500 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          )}
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {!data && (
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 max-w-md mx-auto">
            <h2 className="text-lg font-semibold text-gray-900 mb-4">Enter your User ID</h2>
            <p className="text-gray-500 text-sm mb-4">
              Find your user ID by sending /settings to @last_bite_bot
            </p>
            <div className="flex gap-3">
              <input
                type="text"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleLookup()}
                placeholder="Your user UUID"
                className="flex-1 border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-orange-300 focus:border-orange-300"
              />
              <button
                onClick={handleLookup}
                disabled={loading || !userId}
                className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-6 py-2.5 rounded-xl font-medium hover:shadow-md transition-all disabled:opacity-50"
              >
                {loading ? 'Loading...' : 'Go'}
              </button>
            </div>
            {error && <p className="text-red-500 text-sm mt-3">{error}</p>}
          </div>
        )}

        {data && (
          <div className="space-y-6">
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                    <Wallet className="w-5 h-5 text-green-600" />
                  </div>
                  <span className="text-sm text-gray-500">Remaining</span>
                </div>
                <p className="text-3xl font-bold text-gray-900">
                  ₪{data.status.remaining.toFixed(0)}
                </p>
                <p className="text-sm text-gray-400 mt-1">
                  of ₪{data.config.budget_amount.toFixed(0)}
                </p>
              </div>

              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-orange-100 rounded-xl flex items-center justify-center">
                    <TrendingUp className="w-5 h-5 text-orange-600" />
                  </div>
                  <span className="text-sm text-gray-500">Used</span>
                </div>
                <p className="text-3xl font-bold text-gray-900">
                  ₪{data.status.total_used.toFixed(0)}
                </p>
                <div className="mt-2 bg-gray-100 rounded-full h-2">
                  <div
                    className="bg-gradient-to-r from-orange-500 to-amber-500 h-2 rounded-full transition-all"
                    style={{ width: `${Math.min(100, data.status.usage_percent)}%` }}
                  />
                </div>
              </div>

              <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                <div className="flex items-center gap-3 mb-3">
                  <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                    <Clock className="w-5 h-5 text-blue-600" />
                  </div>
                  <span className="text-sm text-gray-500">Resets In</span>
                </div>
                <p className="text-3xl font-bold text-gray-900">
                  {data.status.resets_in.formatted}
                </p>
                <p className="text-sm text-gray-400 mt-1">
                  {platformName(data.config.platform)} · {data.config.reset_period}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent Spending</h3>
              {data.recent_usage.length === 0 ? (
                <p className="text-gray-400 text-center py-8">
                  No spending recorded this period
                </p>
              ) : (
                <div className="divide-y divide-gray-50">
                  {data.recent_usage.map((usage) => (
                    <div key={usage.id} className="flex items-center justify-between py-3">
                      <div>
                        <p className="font-medium text-gray-900">
                          {usage.description || 'Food purchase'}
                        </p>
                        <p className="text-sm text-gray-400">
                          {new Date(usage.reported_at).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: '2-digit',
                            hour: '2-digit',
                            minute: '2-digit',
                            timeZone: 'Asia/Jerusalem',
                          })}
                        </p>
                      </div>
                      <span className="text-lg font-semibold text-gray-900">
                        ₪{Number(usage.amount).toFixed(0)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
