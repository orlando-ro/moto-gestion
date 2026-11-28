import { WifiOff } from 'lucide-react';

interface OfflineBannerProps {
  online: boolean;
}

export function OfflineBanner({ online }: OfflineBannerProps) {
  if (online) return null;
  return (
    <div
      role="status"
      className="bg-amber-100 border-b border-amber-300 text-amber-950 px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Sin conexión · los cobros se guardan y se sincronizan al volver el internet</span>
    </div>
  );
}
