/**
 * Global Web Audio + Vibration + Browser Notification Engine for Aether Mart.
 *
 * Provides:
 * - Repeating loud ringtones for Merchant incoming orders and Rider new delivery jobs
 * - Distinct audible chimes for Customer order/delivery milestones
 * - Browser AudioContext auto-unlock on user gesture + test/mute controls
 * - Deduplication so simultaneous Socket.IO + polling triggers do not double-ring
 */

export type AlertRole = 'MERCHANT' | 'RIDER' | 'CUSTOMER';

export interface ActiveRingingAlert {
  id: string; // typically orderId
  role: 'MERCHANT' | 'RIDER';
  title: string;
  body: string;
  orderNumber?: string;
  payload?: any;
  startedAt: number;
}

const SOUND_PREF_KEY = 'aether_sound_alerts_enabled';

class SoundNotificationService {
  private audioCtx: AudioContext | null = null;
  private isAudioUnlocked = false;
  private soundEnabled: boolean;
  private activeAlerts = new Map<string, ActiveRingingAlert>();
  private ringTimers = new Map<string, number>();
  private autoStopTimers = new Map<string, number>();
  private recentTriggerTimestamps = new Map<string, number>();
  private listeners = new Set<() => void>();

  constructor() {
    let saved = 'true';
    try {
      saved = typeof window !== 'undefined' ? window.localStorage.getItem(SOUND_PREF_KEY) ?? 'true' : 'true';
    } catch {
      saved = 'true';
    }
    this.soundEnabled = saved !== 'false';
    this.setupGlobalUnlock();
  }

  private setupGlobalUnlock(): void {
    if (typeof window === 'undefined') return;

    const unlock = () => {
      this.ensureAudioContext();
      if (this.isAudioUnlocked) {
        window.removeEventListener('pointerdown', unlock, true);
        window.removeEventListener('keydown', unlock, true);
        window.removeEventListener('touchstart', unlock, true);
      }
    };

    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true, passive: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.audioCtx) {
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    if (this.audioCtx.state === 'running') {
      this.isAudioUnlocked = true;
    }
    return this.audioCtx;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitChange(): void {
    this.listeners.forEach((cb) => cb());
  }

  public getState(): {
    soundEnabled: boolean;
    audioUnlocked: boolean;
    activeAlerts: ActiveRingingAlert[];
  } {
    return {
      soundEnabled: this.soundEnabled,
      audioUnlocked: this.isAudioUnlocked,
      activeAlerts: Array.from(this.activeAlerts.values()),
    };
  }

  public isSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
    if (!enabled) {
      this.stopAllAlerts();
    } else {
      this.ensureAudioContext();
    }
    this.emitChange();
  }

  public async requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    if (Notification.permission === 'default') {
      try {
        return await Notification.requestPermission();
      } catch {
        return Notification.permission;
      }
    }
    return Notification.permission;
  }

  public unlockAndTestSound(role: AlertRole = 'CUSTOMER'): void {
    this.soundEnabled = true;
    try {
      window.localStorage.setItem(SOUND_PREF_KEY, 'true');
    } catch {
      // ignore
    }
    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().then(() => {
        this.isAudioUnlocked = true;
        this.emitChange();
      }).catch(() => {});
    } else if (ctx) {
      this.isAudioUnlocked = true;
    }
    this.requestBrowserNotificationPermission().catch(() => {});

    if (role === 'MERCHANT') {
      this.playMerchantBurst();
    } else if (role === 'RIDER') {
      this.playRiderBurst();
    } else {
      this.playCustomerChime('urgent');
    }
    this.emitChange();
  }

  private triggerNativeNotification(title: string, body: string, tag: string): void {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission === 'granted') {
      try {
        new Notification(title, {
          body,
          tag,
          icon: '/Aether_Mart_Logo-preview.png',
          requireInteraction: true,
        });
      } catch {
        // Some mobile browsers throw on Notification constructor inside non-SW contexts
      }
    }
  }

  private playTone(
    freq: number,
    startTimeOffset: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.65
  ): void {
    const ctx = this.ensureAudioContext();
    if (!ctx || !this.soundEnabled) return;

    try {
      const now = ctx.currentTime + startTimeOffset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // ignore audio graph errors when backgrounded before unlock
    }
  }

  /** Loud store incoming-order ringtone burst */
  public playMerchantBurst(): void {
    if (!this.soundEnabled) return;
    // Urgent shopkeeper dual-bell pattern
    this.playTone(880, 0.0, 0.16, 'square', 0.55);
    this.playTone(1174.66, 0.16, 0.16, 'square', 0.65);
    this.playTone(1396.91, 0.32, 0.24, 'triangle', 0.8);
    this.playTone(880, 0.62, 0.16, 'square', 0.55);
    this.playTone(1396.91, 0.78, 0.32, 'triangle', 0.85);

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([300, 120, 300, 120, 500]);
    }
  }

  /** Loud rider job-available siren burst */
  public playRiderBurst(): void {
    if (!this.soundEnabled) return;
    // Crisp high-energy rider dispatch ring
    this.playTone(987.77, 0.0, 0.14, 'sawtooth', 0.5);
    this.playTone(1318.51, 0.14, 0.14, 'sawtooth', 0.6);
    this.playTone(1567.98, 0.28, 0.22, 'triangle', 0.8);
    this.playTone(987.77, 0.56, 0.14, 'sawtooth', 0.5);
    this.playTone(1567.98, 0.70, 0.28, 'triangle', 0.85);

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.([400, 150, 400, 150, 400]);
    }
  }

  /** Clear audible chime for customer delivery milestones */
  public playCustomerChime(priority: 'chime' | 'urgent' = 'chime'): void {
    if (!this.soundEnabled) return;
    if (priority === 'urgent') {
      this.playTone(659.25, 0.0, 0.15, 'triangle', 0.6);
      this.playTone(880.0, 0.15, 0.18, 'triangle', 0.7);
      this.playTone(1046.5, 0.34, 0.32, 'triangle', 0.8);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.([220, 100, 260]);
      }
    } else {
      this.playTone(523.25, 0.0, 0.14, 'triangle', 0.5);
      this.playTone(659.25, 0.14, 0.14, 'triangle', 0.55);
      this.playTone(783.99, 0.28, 0.26, 'triangle', 0.65);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate?.([150]);
      }
    }
  }

  private wasRecentlyTriggered(key: string, cooldownMs = 8000): boolean {
    const now = Date.now();
    const last = this.recentTriggerTimestamps.get(key) || 0;
    if (now - last < cooldownMs) return true;
    this.recentTriggerTimestamps.set(key, now);
    return false;
  }

  /**
   * Starts a repeating loud alert for Merchant incoming order until acknowledged or timeout.
   */
  public startMerchantAlert(params: {
    orderId: string;
    orderNumber?: string;
    title: string;
    body: string;
    payload?: any;
  }): boolean {
    const dedupKey = `merchant:${params.orderId}`;
    if (this.activeAlerts.has(dedupKey) || this.wasRecentlyTriggered(dedupKey, 15000)) {
      return false;
    }

    const alert: ActiveRingingAlert = {
      id: dedupKey,
      role: 'MERCHANT',
      title: params.title,
      body: params.body,
      orderNumber: params.orderNumber,
      payload: params.payload,
      startedAt: Date.now(),
    };

    this.activeAlerts.set(dedupKey, alert);
    this.playMerchantBurst();
    this.triggerNativeNotification(params.title, params.body, dedupKey);

    const intervalId = window.setInterval(() => {
      if (this.activeAlerts.has(dedupKey) && this.soundEnabled) {
        this.playMerchantBurst();
      }
    }, 2200);
    this.ringTimers.set(dedupKey, intervalId);

    const stopTimeout = window.setTimeout(() => {
      this.stopRingLoopOnly(dedupKey);
    }, 60000);
    this.autoStopTimers.set(dedupKey, stopTimeout);

    this.emitChange();
    return true;
  }

  /**
   * Starts a repeating loud alert for online Rider when a new delivery job arrives.
   */
  public startRiderAlert(params: {
    orderId: string;
    orderNumber?: string;
    title: string;
    body: string;
    payload?: any;
  }): boolean {
    const dedupKey = `rider:${params.orderId}`;
    if (this.activeAlerts.has(dedupKey) || this.wasRecentlyTriggered(dedupKey, 20000)) {
      return false;
    }

    const alert: ActiveRingingAlert = {
      id: dedupKey,
      role: 'RIDER',
      title: params.title,
      body: params.body,
      orderNumber: params.orderNumber,
      payload: params.payload,
      startedAt: Date.now(),
    };

    this.activeAlerts.set(dedupKey, alert);
    this.playRiderBurst();
    this.triggerNativeNotification(params.title, params.body, dedupKey);

    const intervalId = window.setInterval(() => {
      if (this.activeAlerts.has(dedupKey) && this.soundEnabled) {
        this.playRiderBurst();
      }
    }, 2000);
    this.ringTimers.set(dedupKey, intervalId);

    const stopTimeout = window.setTimeout(() => {
      this.stopRingLoopOnly(dedupKey);
    }, 45000);
    this.autoStopTimers.set(dedupKey, stopTimeout);

    this.emitChange();
    return true;
  }

  /**
   * Triggers audible notification for a Customer order milestone.
   */
  public triggerCustomerMilestone(params: {
    orderId: string;
    milestone: string;
    title: string;
    body: string;
    soundPriority?: 'chime' | 'urgent';
  }): boolean {
    const dedupKey = `customer:${params.orderId}:${params.milestone}`;
    if (this.wasRecentlyTriggered(dedupKey, 10000)) {
      return false;
    }

    this.playCustomerChime(params.soundPriority || 'chime');
    this.triggerNativeNotification(params.title, params.body, dedupKey);
    return true;
  }

  private stopRingLoopOnly(alertId: string): void {
    const timer = this.ringTimers.get(alertId);
    if (timer !== undefined) {
      clearInterval(timer);
      this.ringTimers.delete(alertId);
    }
    const timeout = this.autoStopTimers.get(alertId);
    if (timeout !== undefined) {
      clearTimeout(timeout);
      this.autoStopTimers.delete(alertId);
    }
  }

  public stopAlert(alertIdOrOrderId: string): void {
    const candidates = [
      alertIdOrOrderId,
      `merchant:${alertIdOrOrderId}`,
      `rider:${alertIdOrOrderId}`,
    ];
    let removed = false;
    for (const key of candidates) {
      this.stopRingLoopOnly(key);
      if (this.activeAlerts.delete(key)) {
        removed = true;
      }
    }
    if (removed) {
      this.emitChange();
    }
  }

  public stopAllAlerts(role?: 'MERCHANT' | 'RIDER'): void {
    let changed = false;
    for (const [key, alert] of this.activeAlerts.entries()) {
      if (!role || alert.role === role) {
        this.stopRingLoopOnly(key);
        this.activeAlerts.delete(key);
        changed = true;
      }
    }
    if (changed) {
      this.emitChange();
    }
  }
}

export const soundNotificationService = new SoundNotificationService();
export default soundNotificationService;
