'use client';

import { UtensilsCrossed, Bell, Clock, Shield, ArrowRight } from 'lucide-react';

export default function Home() {
  const botUsername = 'last_bite_bot';

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-amber-50">
      <header className="border-b border-orange-100 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-orange-500 to-amber-500 rounded-xl flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">Last Bite</h1>
          </div>
          <a
            href={`https://t.me/${botUsername}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 bg-gradient-to-r from-orange-500 to-amber-500 text-white px-5 py-2.5 rounded-full font-medium hover:shadow-lg hover:shadow-orange-200 transition-all"
          >
            Open Bot <ArrowRight className="w-4 h-4" />
          </a>
        </div>
      </header>

      <main>
        <section className="max-w-5xl mx-auto px-6 py-20 text-center">
          <div className="inline-flex items-center gap-2 bg-orange-100 text-orange-700 px-4 py-1.5 rounded-full text-sm font-medium mb-6">
            <Bell className="w-4 h-4" />
            Never waste your food budget again
          </div>
          <h2 className="text-5xl font-bold text-gray-900 leading-tight mb-6">
            Track Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange-500 to-amber-500">Food Budget</span>
            <br />Before It Expires
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto mb-10">
            Last Bite connects to your Cibus or 10bis account and reminds you
            to use your employee food budget before the deadline. No more lost shekels.
          </p>
          <div className="flex items-center justify-center gap-4">
            <a
              href={`https://t.me/${botUsername}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 bg-[#0088cc] text-white px-8 py-3.5 rounded-full font-medium hover:bg-[#0077b5] transition-colors text-lg"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 0C5.373 0 0 5.373 0 12s5.373 12 12 12 12-5.373 12-12S18.627 0 12 0zm5.568 8.16l-1.61 7.59c-.12.54-.44.67-.89.42l-2.46-1.81-1.19 1.14c-.13.13-.24.24-.49.24l.18-2.5 4.56-4.12c.2-.18-.04-.27-.3-.1l-5.64 3.55-2.43-.76c-.53-.16-.54-.53.11-.78l9.5-3.66c.44-.16.82.1.68.78z" />
              </svg>
              Start with Telegram
            </a>
            <a
              href="/dashboard"
              className="flex items-center gap-2 border-2 border-gray-200 text-gray-700 px-8 py-3.5 rounded-full font-medium hover:border-orange-300 hover:text-orange-600 transition-colors text-lg"
            >
              View Dashboard
            </a>
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-20">
          <div className="grid md:grid-cols-3 gap-8">
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center mb-5">
                <Clock className="w-6 h-6 text-orange-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Smart Reminders</h3>
              <p className="text-gray-600">
                Get notified before your budget resets — hourly, daily, or custom schedules.
                Never miss a deadline again.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mb-5">
                <UtensilsCrossed className="w-6 h-6 text-blue-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Easy Tracking</h3>
              <p className="text-gray-600">
                Log spending with a simple message or voice note. AI understands
                natural language like &ldquo;spent 45 on shawarma&rdquo;.
              </p>
            </div>
            <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 hover:shadow-md transition-shadow">
              <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mb-5">
                <Shield className="w-6 h-6 text-green-600" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Cibus & 10bis</h3>
              <p className="text-gray-600">
                Works with all major Israeli food benefit platforms. Set your budget,
                track usage, and stay on top of expiration dates.
              </p>
            </div>
          </div>
        </section>

        <section className="max-w-5xl mx-auto px-6 pb-20">
          <div className="bg-gradient-to-r from-orange-500 to-amber-500 rounded-3xl p-10 text-white text-center">
            <h3 className="text-3xl font-bold mb-4">How It Works</h3>
            <div className="grid md:grid-cols-4 gap-6 mt-8">
              {[
                { step: '1', title: 'Start Bot', desc: 'Open @last_bite_bot on Telegram' },
                { step: '2', title: 'Setup', desc: 'Set your platform, budget & schedule' },
                { step: '3', title: 'Track', desc: 'Log spending via text or voice' },
                { step: '4', title: 'Save', desc: 'Get reminders before budget expires' },
              ].map((item) => (
                <div key={item.step} className="flex flex-col items-center">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-xl font-bold mb-3">
                    {item.step}
                  </div>
                  <h4 className="font-semibold text-lg">{item.title}</h4>
                  <p className="text-white/80 text-sm mt-1">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-gray-100 py-8 text-center text-gray-500 text-sm">
        <p>Last Bite — Don&apos;t lose your food budget</p>
      </footer>
    </div>
  );
}
