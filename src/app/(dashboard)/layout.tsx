'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/lib/cn';
import { useTheme } from 'next-themes';
import {
  LayoutDashboard, Package, Users, Ship, Truck, FileText, Receipt,
  BarChart3, Settings, Shield, LogOut, Menu, X, Sun, Moon,
  ChevronDown, Database, Anchor, Star, Upload, Search,
} from 'lucide-react';
import SearchDialog from '@/components/SearchDialog';

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/products', label: 'Products', icon: Package },
  { href: '/customers', label: 'Customers', icon: Users },
  { href: '/vessels', label: 'Vessels', icon: Ship },
  { href: '/suppliers', label: 'Suppliers', icon: Truck },
  { href: '/quotations', label: 'Quotations', icon: FileText },
  { href: '/invoices', label: 'Invoices', icon: Receipt },
  { href: '/reports', label: 'Reports', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
  { href: '/backup', label: 'Backup', icon: Database },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [mounted, setMounted] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  // Keyboard shortcut for search (Cmd+K / Ctrl+K)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setSearchOpen(prev => !prev);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    setMounted(true);
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userData));
  }, [router]);

  function handleLogout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  }

  if (!mounted || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={cn(
        "fixed top-0 left-0 z-50 h-full w-64 bg-sidebar text-sidebar-foreground transition-transform duration-300 lg:translate-x-0 flex flex-col",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#c8a84e]/20">
          <div className="relative">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#0f1b2d] to-[#1a2744] border border-[#c8a84e]/20 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-6 h-6" fill="none">
                <path d="M36 68 L50 44 L64 68" stroke="#c8a84e" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                <line x1="42" y1="52" x2="58" y2="52" stroke="#c8a84e" strokeWidth="2" strokeLinecap="round" />
                <path d="M36 68 Q33 72 38 74 Q44 75 50 71 Q56 75 62 74 Q67 72 64 68" stroke="#c8a84e" strokeWidth="2" strokeLinecap="round" />
                <circle cx="50" cy="38" r="2.5" stroke="#c8a84e" strokeWidth="1.5" />
              </svg>
            </div>
          </div>
          <div>
            <h2 className="font-heading font-bold text-sm tracking-wider">V-MARINE</h2>
            <p className="text-[10px] text-[#c8a84e] tracking-widest">SERVICES</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200",                    isActive
                      ? "bg-[#c8a84e]/15 text-[#c8a84e] border-l-2 border-[#c8a84e]"
                      : "text-gray-400 hover:bg-white/5 hover:text-gray-200 border-l-2 border-transparent"
                )}
              >
                <Icon className="w-4.5 h-4.5 flex-shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#c8a84e]/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#c8a84e] to-[#b8943f] flex items-center justify-center text-[#0f1b2d] text-xs font-bold">
                {user.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="text-xs">
                <p className="font-medium text-gray-200">{user.name}</p>
                <p className="text-[#c8a84e]/60 capitalize text-[10px]">{user.role}</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="p-2 rounded-lg hover:bg-white/5 text-gray-500 hover:text-[#c8a84e] transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
          <div className="mt-3 pt-3 border-t border-white/5">
            <p className="text-[9px] text-gray-600 text-center tracking-wider">★ RISING GROUP ★</p>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-background/80 backdrop-blur-md border-b border-border">
          <div className="flex items-center justify-between px-4 lg:px-8 h-16">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-muted text-muted-foreground"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Global Search */}
            <div className="flex-1 flex justify-center px-4">
              <button onClick={() => setSearchOpen(true)}
                className="w-full max-w-md flex items-center gap-2 px-4 py-1.5 bg-muted/50 border border-border rounded-xl text-sm text-muted-foreground hover:bg-muted transition-colors">
                <Search className="w-4 h-4" />
                <span>Search quotations, products, customers...</span>
                <span className="ml-auto text-[10px] text-muted-foreground/50 border border-border rounded px-1.5 py-0.5">⌘K</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Link href="/quotations/new"
                className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-[#c8a84e] to-[#b8943f] text-[#0f1b2d] rounded-lg text-xs font-medium hover:opacity-90 transition-opacity">
                <Upload className="w-3.5 h-3.5" /> Quick RFQ
              </Link>
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2 rounded-lg hover:bg-muted text-muted-foreground transition-colors"
                title="Toggle theme"
              >
                {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-8">
          {children}
        </main>
      </div>

      {/* Search Dialog */}
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
