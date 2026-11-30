import { Injectable, InjectionToken, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

/**
 * Portfolio demo: the API runs on a free host that sleeps when idle and needs about a minute to
 * boot. Demo builds ping it as soon as the app loads and the login waits for it with a countdown.
 */
export interface DemoWakeSettings {
  /** Demo build (`--configuration production,demo`). Other builds ask once and never wait. */
  enabled: boolean;
  /** No answer after this long: show the wake notice. */
  notifyAfterMs: number;
  /** Pause between probes while the backend is down or booting. */
  pollMs: number;
  /** Give up waiting after this long and let the login try anyway. */
  maxWaitMs: number;
  /** Countdown shown to the visitor; a typical cold start. */
  estimateSeconds: number;
}

export interface ProbeResult {
  /** HTTP status; 0 or 5xx means the backend is not up yet. */
  status: number;
  /** The backend reports demo mode (`GET /auth/config`). */
  demo: boolean;
}

export const DEMO_WAKE_SETTINGS = new InjectionToken<DemoWakeSettings>('DEMO_WAKE_SETTINGS', {
  providedIn: 'root',
  factory: () => ({
    enabled: environment.demo === true,
    notifyAfterMs: 2500,
    pollMs: 3000,
    maxWaitMs: 150_000,
    estimateSeconds: 60,
  }),
});

/**
 * Cheap public request to the API. Plain fetch on purpose: it must not go through the HTTP
 * interceptors, which would show an error toast for every failed attempt while the API boots.
 */
export const DEMO_WAKE_PROBE = new InjectionToken<() => Promise<ProbeResult>>('DEMO_WAKE_PROBE', {
  providedIn: 'root',
  factory: () => async () => {
    const response = await fetch(`${environment.apiUrl}/auth/config`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const body = response.ok ? await response.json().catch(() => null) : null;
    return { status: response.status, demo: body?.data?.demo === true };
  },
});

const isUp = (r: ProbeResult) => r.status > 0 && r.status < 500;

@Injectable({ providedIn: 'root' })
export class DemoWakeService {
  private readonly settings = inject(DEMO_WAKE_SETTINGS);
  private readonly probe = inject(DEMO_WAKE_PROBE);

  /** The backend has not answered for a while: show the wake notice. */
  readonly waking = signal(false);
  /** Estimated seconds until the backend is up (counts down to 0, then stays there). */
  readonly secondsLeft = signal(0);
  /** The backend runs as the portfolio demo (one-click sign-in available). */
  readonly demo = signal(false);
  /** Waiting is over: the backend answered, or the limit passed. */
  readonly ready = signal(false);

  private waiting?: Promise<void>;

  /** App startup: start booting a sleeping demo backend while the visitor reads the page. */
  ping(): void {
    if (!this.settings.enabled) return;
    this.probe().catch(() => undefined);
  }

  /** Login: resolves once the backend answers (shared by every caller). */
  waitUntilReady(): Promise<void> {
    this.waiting ??= this.settings.enabled ? this.pollUntilUp() : this.askOnce();
    return this.waiting;
  }

  private async askOnce(): Promise<void> {
    try {
      const result = await this.probe();
      this.demo.set(result.demo);
    } catch {
      // Without an answer the login simply has no demo buttons.
    }
    this.ready.set(true);
  }

  private async pollUntilUp(): Promise<void> {
    const started = Date.now();
    let countdown: ReturnType<typeof setInterval> | undefined;
    const notice = setTimeout(() => {
      this.secondsLeft.set(this.settings.estimateSeconds);
      this.waking.set(true);
      countdown = setInterval(() => this.secondsLeft.update((s) => Math.max(0, s - 1)), 1000);
    }, this.settings.notifyAfterMs);

    try {
      for (;;) {
        try {
          const result = await this.probe();
          if (isUp(result)) {
            this.demo.set(result.demo);
            return;
          }
        } catch {
          // Network error: the host is still starting.
        }
        if (Date.now() - started >= this.settings.maxWaitMs) return;
        await new Promise((resolve) => setTimeout(resolve, this.settings.pollMs));
      }
    } finally {
      clearTimeout(notice);
      clearInterval(countdown);
      this.waking.set(false);
      this.ready.set(true);
    }
  }
}
