import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, BellRing, X, ArrowRight } from 'lucide-react';
import {
  soundNotificationService,
  type AlertRole,
  type ActiveRingingAlert,
} from '../../core/notifications/sound-notification.service';
import { cn } from '../../utils/cn';

export function useSoundAlerts() {
  const [state, setState] = useState(() => soundNotificationService.getState());

  useEffect(() => {
    return soundNotificationService.subscribe(() => {
      setState(soundNotificationService.getState());
    });
  }, []);

  return state;
}

interface SoundAlertToggleProps {
  role: AlertRole;
  compact?: boolean;
  className?: string;
}

export const SoundAlertToggle: React.FC<SoundAlertToggleProps> = ({
  role,
  compact = false,
  className,
}) => {
  const { soundEnabled } = useSoundAlerts();

  const handleToggle = () => {
    const next = !soundEnabled;
    if (next) {
      soundNotificationService.unlockAndTestSound(role);
    } else {
      soundNotificationService.setSoundEnabled(false);
    }
  };

  const handleTest = (e: React.MouseEvent) => {
    e.stopPropagation();
    soundNotificationService.unlockAndTestSound(role);
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleToggle}
        title={soundEnabled ? 'Sound Alerts ON (Click to mute)' : 'Sound Alerts OFF (Click to enable & test)'}
        className={cn(
          'flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold transition-all cursor-pointer',
          soundEnabled
            ? 'border-brand-emerald/40 bg-brand-emerald/10 text-brand-emerald hover:bg-brand-emerald/20'
            : 'border-border-primary bg-bg-tertiary text-text-secondary hover:text-text-primary',
          className
        )}
      >
        {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        <span>{soundEnabled ? 'Sound ON' : 'Muted'}</span>
      </button>
    );
  }

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-2 p-2.5 rounded-xl border border-border-primary bg-bg-tertiary',
        className
      )}
    >
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-2 text-xs font-bold text-text-primary cursor-pointer min-w-0"
      >
        {soundEnabled ? (
          <Volume2 className="h-4 w-4 text-brand-emerald shrink-0" />
        ) : (
          <VolumeX className="h-4 w-4 text-status-error shrink-0" />
        )}
        <span className="truncate">{soundEnabled ? 'Order Sound ON' : 'Sound Muted'}</span>
      </button>
      <button
        type="button"
        onClick={handleTest}
        className="px-2 py-1 rounded-lg bg-brand-emerald text-white text-[10px] font-extrabold hover:opacity-90 cursor-pointer shrink-0"
      >
        Test Ring
      </button>
    </div>
  );
};

interface ActiveRingingBannerProps {
  role: 'MERCHANT' | 'RIDER';
  onAction: (alert: ActiveRingingAlert) => void;
  actionLabel: string;
}

export const ActiveRingingBanner: React.FC<ActiveRingingBannerProps> = ({
  role,
  onAction,
  actionLabel,
}) => {
  const { activeAlerts } = useSoundAlerts();
  const roleAlerts = activeAlerts.filter((a) => a.role === role);

  if (roleAlerts.length === 0) return null;

  const latest = roleAlerts[roleAlerts.length - 1];

  return (
    <div className="mb-4 p-3.5 rounded-2xl border-2 border-brand-emerald bg-brand-emerald/10 shadow-high flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-pulse">
      <div className="flex items-start gap-3 min-w-0">
        <div className="p-2 rounded-xl bg-brand-emerald text-white shrink-0">
          <BellRing className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold text-text-primary uppercase tracking-wide">
              {latest.title}
            </span>
            {roleAlerts.length > 1 && (
              <span className="px-1.5 py-0.5 rounded-full bg-brand-emerald text-white text-[10px] font-bold">
                +{roleAlerts.length - 1} more
              </span>
            )}
          </div>
          <p className="text-xs font-semibold text-text-secondary mt-0.5 break-words">
            {latest.body}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            soundNotificationService.stopAllAlerts(role);
            onAction(latest);
          }}
          className="px-3.5 py-2 rounded-xl bg-brand-emerald text-white text-xs font-extrabold flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => soundNotificationService.stopAllAlerts(role)}
          className="px-2.5 py-2 rounded-xl border border-border-primary bg-bg-secondary text-text-primary text-xs font-bold hover:bg-bg-tertiary flex items-center gap-1 cursor-pointer"
          title="Stop Ringing"
        >
          <X className="h-3.5 w-3.5" />
          <span>Silence</span>
        </button>
      </div>
    </div>
  );
};
