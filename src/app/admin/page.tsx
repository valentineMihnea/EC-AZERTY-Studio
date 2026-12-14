import React, { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { Role } from '@prisma/client';
import { getCurrentUser } from '@/lib/auth';
import { AdminDashboard } from '@/components/admin/admin-dashboard';
import { ShieldAlert } from 'lucide-react';

async function AdminPageContent() {
  await connection();
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login?redirect=/admin');
  }

  if (user.role !== Role.ADMIN) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-lg items-center justify-center px-4">
        <div className="w-full rounded-2xl border border-rose-500/30 bg-[#1a1d26] p-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <p className="font-mono text-xs font-bold uppercase tracking-widest text-rose-400">
            403 Forbidden
          </p>
          <h1 className="mt-2 text-2xl font-black text-white">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-[#9ca3af]">
            Your account does not have permission to access the AZERTY Studio administration panel.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#f59e0b] px-5 py-2.5 text-sm font-bold text-black transition hover:bg-[#d97706]"
          >
            Return to Storefront
          </Link>
        </div>
      </div>
    );
  }

  return <AdminDashboard adminName={user.name || user.email} />;
}

export default function AdminPage() {
  return (
    <main className="min-h-[calc(100vh-100px)] bg-[#0f1117] text-[#f3f4f6]">
      <Suspense
        fallback={
          <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
            <div className="h-32 animate-pulse rounded-2xl bg-[#1a1d26]" />
            <div className="h-64 animate-pulse rounded-2xl bg-[#1a1d26]" />
          </div>
        }
      >
        <AdminPageContent />
      </Suspense>
    </main>
  );
}
