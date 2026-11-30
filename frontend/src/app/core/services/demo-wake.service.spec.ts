import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEMO_WAKE_PROBE, DEMO_WAKE_SETTINGS, DemoWakeService, DemoWakeSettings, ProbeResult } from './demo-wake.service';

const DEMO: DemoWakeSettings = { enabled: true, notifyAfterMs: 2500, pollMs: 3000, maxWaitMs: 150_000, estimateSeconds: 60 };

function setup(settings: DemoWakeSettings, probe: () => Promise<ProbeResult>): DemoWakeService {
  TestBed.configureTestingModule({
    providers: [
      { provide: DEMO_WAKE_SETTINGS, useValue: settings },
      { provide: DEMO_WAKE_PROBE, useValue: probe },
    ],
  });
  return TestBed.inject(DemoWakeService);
}

describe('DemoWakeService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    TestBed.resetTestingModule();
  });

  it('pings the backend once at startup in a demo build', () => {
    const probe = vi.fn().mockResolvedValue({ status: 200, demo: true });
    setup(DEMO, probe).ping();
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('does not ping outside a demo build', () => {
    const probe = vi.fn().mockResolvedValue({ status: 200, demo: false });
    setup({ ...DEMO, enabled: false }, probe).ping();
    expect(probe).not.toHaveBeenCalled();
  });

  it('ignores a failed startup ping', async () => {
    const probe = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    setup(DEMO, probe).ping();
    await vi.advanceTimersByTimeAsync(0);
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it('shows a countdown while the backend sleeps and becomes ready when it answers', async () => {
    let up = false;
    const probe = vi.fn(async (): Promise<ProbeResult> => (up ? { status: 200, demo: true } : { status: 502, demo: false }));
    const wake = setup(DEMO, probe);

    const ready = wake.waitUntilReady();
    await vi.advanceTimersByTimeAsync(2000);
    expect(wake.waking()).toBe(false);

    await vi.advanceTimersByTimeAsync(1000);
    expect(wake.waking()).toBe(true);
    expect(wake.secondsLeft()).toBe(60);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(wake.secondsLeft()).toBe(50);
    expect(wake.ready()).toBe(false);

    up = true;
    await vi.advanceTimersByTimeAsync(3000);
    await ready;
    expect(wake.ready()).toBe(true);
    expect(wake.waking()).toBe(false);
    expect(wake.demo()).toBe(true);
  });

  it('keeps polling after the estimate runs out and stops at the limit', async () => {
    const probe = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    const wake = setup(DEMO, probe);

    const ready = wake.waitUntilReady();
    await vi.advanceTimersByTimeAsync(70_000);
    expect(wake.secondsLeft()).toBe(0);
    expect(wake.waking()).toBe(true);

    await vi.advanceTimersByTimeAsync(90_000);
    await ready;
    expect(wake.waking()).toBe(false);
    expect(wake.ready()).toBe(true);
    expect(probe.mock.calls.length).toBeGreaterThan(40);
  });

  it('outside a demo build asks once and never shows the notice', async () => {
    const probe = vi.fn().mockResolvedValue({ status: 404, demo: false });
    const wake = setup({ ...DEMO, enabled: false }, probe);

    await wake.waitUntilReady();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(probe).toHaveBeenCalledTimes(1);
    expect(wake.waking()).toBe(false);
    expect(wake.demo()).toBe(false);
    expect(wake.ready()).toBe(true);
  });
});
