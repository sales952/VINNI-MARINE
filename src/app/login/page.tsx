'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Shield, Anchor } from 'lucide-react';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || 'Login failed');
        return;
      }

      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      toast.success(`Welcome, ${data.user.name}!`);
      router.push('/dashboard');
    } catch {
      toast.error('Connection error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#0f1b2d] via-[#0a111f] to-[#080e1a] p-4 relative overflow-hidden">
      {/* Decorative elements */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#c8a84e]/5 rounded-full blur-3xl" />
      <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#1a7a8a]/5 rounded-full blur-3xl" />
      
      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-10">
          {/* Logo */}
          <div className="inline-flex items-center justify-center mb-6">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#0f1b2d] to-[#1a2744] border-2 border-[#c8a84e]/30 flex items-center justify-center shadow-lg shadow-black/20">
                <svg viewBox="0 0 100 100" className="w-12 h-12" fill="none">
                  <circle cx="50" cy="50" r="38" stroke="#c8a84e" strokeWidth="1.5" opacity="0.6" />
                  <path d="M32 70 L50 40 L68 70" stroke="#c8a84e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                  <line x1="40" y1="52" x2="60" y2="52" stroke="#c8a84e" strokeWidth="2" strokeLinecap="round" />
                  <path d="M32 70 Q28 76 36 78 Q44 79 50 74 Q56 79 64 78 Q72 76 68 70" stroke="#c8a84e" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="50" cy="34" r="3" stroke="#c8a84e" strokeWidth="1.5" />
                </svg>
              </div>
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-[#c8a84e] rounded-full flex items-center justify-center text-[#0f1b2d] text-xs font-bold shadow-lg">
                ★
              </div>
            </div>
          </div>
          
          <h1 className="text-3xl font-heading font-bold text-white tracking-wide">V-MARINE</h1>
          <p className="text-[#c8a84e] font-heading text-sm tracking-widest mt-1">SERVICES</p>
          <div className="w-12 h-0.5 bg-gradient-to-r from-[#c8a84e] to-[#b8943f] mx-auto mt-3 mb-2 rounded-full" />
          <p className="text-gray-400 text-xs tracking-wider uppercase">Ship Chandlers & Marine Engineers</p>
        </div>

        <div className="bg-white/5 backdrop-blur-xl rounded-2xl p-8 shadow-2xl border border-white/10">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50 focus:border-[#c8a84e]/30 transition-all"
                placeholder="Enter username"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50 focus:border-[#c8a84e]/30 transition-all"
                placeholder="Enter password"
                required
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-gradient-to-r from-[#c8a84e] to-[#b8943f] text-[#0f1b2d] rounded-xl font-semibold hover:from-[#d8bc78] hover:to-[#c8a84e] focus:outline-none focus:ring-2 focus:ring-[#c8a84e]/50 focus:ring-offset-2 focus:ring-offset-[#0f1b2d] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-[#0f1b2d]/30 border-t-[#0f1b2d] rounded-full animate-spin" />
              ) : (
                <>
                  <Shield className="w-4 h-4" />
                  Sign In
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <span className="text-[#c8a84e]/50">✦</span>
              <span>Default: admin / admin123</span>
              <span className="text-[#c8a84e]/50">✦</span>
            </div>
          </div>
        </div>

        <div className="text-center mt-8 text-xs text-gray-600">
          <p>V-Marine Services © 2024 — RISING Group</p>
          <p className="text-gray-500/50 mt-0.5">Ship Chandlers & Marine Engineers</p>
        </div>
      </div>
    </div>
  );
}
