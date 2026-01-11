import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { useGlobalSearch } from '@/hooks/useGlobalSearch';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  useGlobalSearch();

  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <main className="pl-64">
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
