import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { CommandPalette } from '@/components/CommandPalette';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <CommandPalette />
      <main className="pl-64">
        <div className="p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
