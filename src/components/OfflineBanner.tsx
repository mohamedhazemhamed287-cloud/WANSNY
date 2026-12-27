import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineBanner: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      dir="rtl"
      className="fixed bottom-20 left-4 z-40 flex items-center gap-2 rounded-2xl bg-[#263329] px-4 py-2.5 text-xs font-medium text-white shadow-lg md:bottom-5"
    >
      <WifiOff className="h-4 w-4 text-[#F58220]" />
      <span>أنت الآن غير متصل بالإنترنت — قد تتوقف المحادثة الصوتية مؤقتاً.</span>
    </div>
  );
};
