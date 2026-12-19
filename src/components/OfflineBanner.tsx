import React from 'react';
import { WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  connectionError: string | null;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  connectionError,
}) => {
  if (isOnline && !connectionError) return null;

  return (
    <div className="no-print bg-red-700 text-white px-5 py-3 flex items-center gap-3 shadow-md border-b border-red-900">
      <WifiOff className="w-6 h-6 shrink-0" />
      <div className="text-base font-semibold">
        {!isOnline
          ? 'Internet connection is DOWN. Do not close your form — your typed data is kept safely. Wait for internet before saving.'
          : `Connection issue: ${connectionError}. Your typed form data has NOT been lost.`}
      </div>
    </div>
  );
};
