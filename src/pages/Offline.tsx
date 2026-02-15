import { Shield } from 'lucide-react';
import saspBadge from '@/assets/sasp-badge.png';

const Offline = () => {
  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-8 text-center">
      <img 
        src={saspBadge} 
        alt="State Case Management" 
        className="w-32 h-32 object-contain mb-8 opacity-60"
      />
      <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-3">
        System Offline
      </h1>
      <p className="text-sm sm:text-base text-muted-foreground max-w-md mb-6">
        The Case Management System is currently undergoing scheduled maintenance. 
        Please check back shortly.
      </p>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Shield className="w-4 h-4" />
        <span>CLASSIFIED SYSTEM ACCESS</span>
      </div>
      <p className="mt-8 text-[10px] sm:text-xs text-muted-foreground">
        If you believe this is an error, contact your system administrator.
      </p>
    </div>
  );
};

export default Offline;
