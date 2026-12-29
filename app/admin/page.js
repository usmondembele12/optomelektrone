"use client";

import Link from 'next/link';
import { ArrowLeft, ExternalLink, ShieldCheck } from 'lucide-react';

export default function AdminPage() {
  return (
    <div className="h-screen bg-slate-950 flex flex-col overflow-hidden">
      {/* Top bar */}
      <header className="h-14 bg-slate-950 border-b border-slate-800 px-3 sm:px-6 flex items-center justify-between gap-2 text-white flex-shrink-0 z-20">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-1.5 sm:gap-2 text-xs font-bold text-slate-400 hover:text-white px-2.5 sm:px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 transition-colors flex-shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Do&apos;konga Qaytish</span>
          </Link>
          <div className="hidden sm:block h-4 w-[1px] bg-slate-800"></div>
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 truncate">
            <span className="font-black text-white text-xs sm:text-sm tracking-wide truncate">OPTOM elektro</span>
            <span className="text-[11px] sm:text-xs text-blue-400 font-semibold flex-shrink-0">Admin</span>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Tizim Faol
          </span>

          <a
            href="/admin.html"
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-all shadow-md shadow-blue-600/20"
          >
            <span className="hidden sm:inline">To&apos;liq ekranda ochish</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </header>

      {/* Main Admin Frame */}
      <main className="flex-1 w-full bg-slate-900 relative">
        <iframe
          src="/admin.html"
          title="OPTOM elektro Admin Panel"
          className="w-full h-full border-0"
        />
      </main>
    </div>
  );
}
