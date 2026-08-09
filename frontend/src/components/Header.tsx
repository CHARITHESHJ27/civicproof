'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShieldCheck, Camera, CheckCircle2, ClipboardList, Activity, ArrowRightLeft, Sparkles, User as UserIcon } from './Icons';
import { useAuth } from '@/context/AuthContext';

export default function Header() {
  const pathname = usePathname();
  const { user, role, isAuthenticated, logout, switchDemoRole } = useAuth();

  const handleRoleToggle = async () => {
    if (role === 'citizen') {
      await switchDemoRole('reviewer');
    } else {
      await switchDemoRole('citizen');
    }
  };

  const navLinks = [
    { href: '/', label: 'Live Camera Capture', icon: Camera, tag: 'AI Vision' },
    { href: '/resolution', label: 'Resolution Proof', icon: CheckCircle2, tag: 'SSIM & Heatmap' },
    { href: '/reviewer', label: 'Authority Review', icon: ClipboardList, tag: 'Queue' },
    { href: '/metrics', label: 'ML Observability', icon: Activity, tag: 'mAP 85%' },
  ];

  return (
    <header className="sticky top-0 z-50 backdrop-blur-2xl bg-[#030712]/80 border-b border-white/[0.08] shadow-[0_4px_30px_rgba(0,0,0,0.5)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-4">
        {/* Brand Logo with Iridescent Glow */}
        <Link href="/" className="flex items-center gap-3.5 group no-underline">
          <div className="relative">
            <div className="absolute -inset-1 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 opacity-70 blur-md group-hover:opacity-100 transition duration-300 animate-pulse"></div>
            <div className="relative w-11 h-11 rounded-xl bg-gradient-to-tr from-[#0b1329] to-[#1e293b] border border-cyan-500/40 flex items-center justify-center shadow-inner">
              <ShieldCheck className="w-6 h-6 text-cyan-400 group-hover:scale-110 transition duration-300" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-outfit text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-cyan-400 bg-clip-text text-transparent">
                CivicProof
              </h1>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 uppercase tracking-widest flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping"></span>
                AI Vision
              </span>
            </div>
            <span className="text-[11px] text-gray-400 font-medium tracking-wide block">
              Automated Road Defect & Resolution Verification
            </span>
          </div>
        </Link>

        {/* Futuristic Floating Pill Navigation */}
        <nav className="flex items-center bg-white/[0.03] p-1 rounded-2xl border border-white/[0.08] shadow-inner backdrop-blur-md">
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 no-underline ${
                  isActive
                    ? 'bg-gradient-to-r from-cyan-500/20 via-blue-600/25 to-indigo-600/20 text-cyan-300 border border-cyan-500/40 shadow-[0_0_20px_rgba(6,182,212,0.25)]'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-cyan-400' : 'text-gray-400'}`} />
                <span>{link.label}</span>
                {isActive && (
                  <span className="hidden xl:inline-block text-[9px] px-1.5 py-0.2 rounded bg-cyan-500/30 text-cyan-200 font-mono">
                    {link.tag}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* User Session & Role Cockpit Controls */}
        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-2.5 bg-white/[0.03] border border-white/[0.08] p-1.5 pl-3 rounded-2xl">
              <div className="flex items-center gap-2">
                <div
                  className={`w-2 h-2 rounded-full ${
                    role === 'reviewer'
                      ? 'bg-amber-400 shadow-[0_0_10px_#f59e0b]'
                      : role === 'admin'
                      ? 'bg-rose-400 shadow-[0_0_10px_#f43f5e]'
                      : 'bg-cyan-400 shadow-[0_0_10px_#06b6d4]'
                  }`}
                />
                <span className="text-xs font-bold text-gray-200">
                  {user.username}
                </span>
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-md border ${
                    role === 'reviewer'
                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                      : role === 'admin'
                      ? 'bg-rose-500/10 border-rose-500/30 text-rose-300'
                      : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                  }`}
                >
                  {role}
                </span>
              </div>

              <button
                onClick={handleRoleToggle}
                title="Quickly switch between Citizen and Reviewer roles"
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-xl bg-white/5 border border-white/10 text-gray-300 hover:bg-white/10 hover:text-white transition cursor-pointer"
              >
                <ArrowRightLeft className="w-3 h-3 text-cyan-400" />
                <span className="hidden sm:inline">Switch</span>
              </button>

              <button
                onClick={logout}
                className="text-xs font-semibold px-2.5 py-1 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500/20 hover:text-rose-300 transition cursor-pointer"
              >
                Logout
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="text-xs font-semibold px-4 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-gray-200 hover:bg-white/[0.08] hover:text-white transition no-underline shadow-sm"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="glow-btn text-xs font-bold px-4 py-2 rounded-xl text-white transition no-underline flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Register as Citizen
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
