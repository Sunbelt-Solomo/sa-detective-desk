import { ReactNode } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from '@/components/CommandPalette';
import { BadgeNumberPrompt } from './BadgeNumberPrompt';

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  return (
    <div className="min-h-screen bg-background">
      <Sidebar />
      <CommandPalette />
      <BadgeNumberPrompt />
      {/* pt-14 on mobile for fixed header, pl-64 on desktop for sidebar */}
      <main className="pt-14 md:pt-0 md:pl-64">
        <TopBar />
        <div className="p-4 md:p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
