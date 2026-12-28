import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  speedY: number;
  speedX: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  alpha: number;
  isCrystal: boolean;
  rotation: number;
  rotSpeed: number;
}

function isDarkSurfaceActive(): boolean {
  if (typeof document === 'undefined') return false;
  const htmlTheme = document.documentElement.getAttribute('data-theme');
  if (document.querySelector('.admin-panel-light')) return false;
  if (
    document.querySelector('.user-panel-dark') ||
    document.querySelector('.admin-panel-dark') ||
    document.querySelector('.admin-panel-espresso') ||
    document.querySelector('.admin-panel-charcoal')
  ) {
    return true;
  }
  if (htmlTheme && htmlTheme !== 'default' && htmlTheme !== 'light') {
    return true;
  }
  return false;
}

function createFlake(width: number, height: number, randomY: boolean): Snowflake {
  const depth = Math.random(); // 0 = far, 1 = near
  const r = 1.2 + depth * 3.2;
  const isCrystal = depth > 0.84;
  return {
    x: Math.random() * width,
    y: randomY ? Math.random() * height : -10 - Math.random() * 40,
    r: isCrystal ? r + 1.2 : r,
    speedY: 0.45 + depth * 1.15,
    speedX: (Math.random() - 0.5) * 0.28,
    swayAmp: 0.25 + depth * 0.65,
    swayFreq: 0.008 + Math.random() * 0.012,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.42 + depth * 0.48,
    isCrystal,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.014,
  };
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number,
  strokeColor: string,
  lineWidth: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -radius);
    ctx.stroke();

    // Small side branches on larger crystals
    if (radius >= 4) {
      const b = radius * 0.58;
      const bl = radius * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, -b);
      ctx.lineTo(-bl * 0.8, -b - bl * 0.6);
      ctx.moveTo(0, -b);
      ctx.lineTo(bl * 0.8, -b - bl * 0.6);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function SnowfallOverlay() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (motionQuery?.matches) return;
    // Skip continuous full-screen canvas loop on phones / touch devices to prevent hanging & overheating
    const isTouchOrMobile =
      window.innerWidth < 768 ||
      window.matchMedia?.('(pointer: coarse)').matches === true;
    if (isTouchOrMobile) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let tick = 0;
    let darkCheckFrames = 0;
    let isDark = isDarkSurfaceActive();
    let flakes: Snowflake[] = [];
    let destroyed = false;
    let lastDrawTime = 0;
    let isMobile = width < 768;

    const computeFlakeCount = (w: number) => {
      if (w < 1024) return 28;
      return 48;
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      isMobile = width < 768;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = isMobile ? 0 : computeFlakeCount(width);
      if (flakes.length < targetCount) {
        while (flakes.length < targetCount) {
          const flake = createFlake(width, height, true);
          flakes.push(flake);
        }
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    const renderFrame = (timestamp: number) => {
      if (destroyed) return;
      if (lastDrawTime && timestamp - lastDrawTime < 26) {
        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }
      const rawDt = lastDrawTime ? (timestamp - lastDrawTime) / 16.667 : 1;
      const dt = Math.min(Math.max(rawDt, 0.25), 2.5);
      lastDrawTime = timestamp;

      tick += dt;
      darkCheckFrames += 1;
      if (darkCheckFrames >= 60) {
        darkCheckFrames = 0;
        isDark = isDarkSurfaceActive();
      }

      ctx.clearRect(0, 0, width, height);

      const mobileSpeedBoost = isMobile ? 1.35 : 1;
      // Fast batched draw path on mobile (minimizes canvas state changes and draw calls)
      if (isMobile) {
        const farFlakes: Snowflake[] = [];
        const nearFlakes: Snowflake[] = [];
        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.y += f.speedY * mobileSpeedBoost * dt;
          f.x += (f.speedX + Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp) * dt;

          if (f.y > height + 16) {
            const nextFlake = createFlake(width, height, false);
            nextFlake.isCrystal = false;
            flakes[i] = nextFlake;
            continue;
          }
          if (f.x < -16) f.x = width + 14;
          if (f.x > width + 16) f.x = -14;

          if (f.alpha < 0.66) farFlakes.push(f);
          else nearFlakes.push(f);
        }

        if (!isDark) {
          ctx.fillStyle = 'rgba(130, 158, 186, 0.24)';
          ctx.beginPath();
          for (let i = 0; i < flakes.length; i++) {
            const f = flakes[i];
            ctx.moveTo(f.x + f.r + 0.4, f.y + 0.4);
            ctx.arc(f.x, f.y + 0.4, f.r + 0.4, 0, Math.PI * 2);
          }
          ctx.fill();
        }

        if (farFlakes.length > 0) {
          ctx.fillStyle = isDark ? 'rgba(232, 244, 255, 0.45)' : 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          for (let i = 0; i < farFlakes.length; i++) {
            const f = farFlakes[i];
            ctx.moveTo(f.x + f.r, f.y);
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          }
          ctx.fill();
        }

        if (nearFlakes.length > 0) {
          ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.96)';
          ctx.beginPath();
          for (let i = 0; i < nearFlakes.length; i++) {
            const f = nearFlakes[i];
            ctx.moveTo(f.x + f.r, f.y);
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          }
          ctx.fill();
        }

        rafId = window.requestAnimationFrame(renderFrame);
        return;
      }

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        f.x += (f.speedX + Math.sin(tick * f.swayFreq + f.phase) * f.swayAmp) * dt;
        f.rotation += f.rotSpeed * dt;

        if (f.y > height + 16) {
          const nextFlake = createFlake(width, height, false);
          flakes[i] = nextFlake;
          continue;
        }
        if (f.x < -16) f.x = width + 14;
        if (f.x > width + 16) f.x = -14;

        if (f.isCrystal) {
          if (isDark) {
            drawCrystal(
              ctx,
              f.x,
              f.y,
              f.r,
              f.rotation,
              `rgba(240, 248, 255, ${f.alpha * 0.85})`,
              1.1
            );
          } else {
            drawCrystal(
              ctx,
              f.x,
              f.y + 0.5,
              f.r,
              f.rotation,
              `rgba(120, 148, 178, ${f.alpha * 0.5})`,
              1.4
            );
            drawCrystal(
              ctx,
              f.x,
              f.y,
              f.r,
              f.rotation,
              `rgba(255, 255, 255, ${Math.min(1, f.alpha + 0.15)})`,
              1
            );
          }
        } else if (isDark) {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.45);
          grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`);
          grad.addColorStop(0.55, `rgba(226, 240, 255, ${f.alpha * 0.55})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 1.45, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(130, 158, 186, ${f.alpha * 0.34})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y + 0.4, f.r + 0.45, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, f.alpha + 0.18)})`;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      rafId = window.requestAnimationFrame(renderFrame);
    };

    const startLoop = () => {
      if (destroyed || document.hidden) return;
      if (!rafId) {
        rafId = window.requestAnimationFrame(renderFrame);
      }
    };

    const stopLoop = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopLoop();
      } else {
        lastDrawTime = 0;
        isDark = isDarkSurfaceActive();
        startLoop();
      }
    };

    const observer = new MutationObserver(() => {
      isDark = isDarkSurfaceActive();
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class'],
    });

    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibility);

    // Start snowfall promptly after first paint without blocking initial LCP
    let idleId = 0;
    let startTimer = 0;
    const scheduleStart = () => {
      isDark = isDarkSurfaceActive();
      startLoop();
    };
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof w.requestIdleCallback === 'function') {
      idleId = w.requestIdleCallback(scheduleStart, { timeout: 350 });
    } else {
      startTimer = window.setTimeout(scheduleStart, 180);
    }

    return () => {
      destroyed = true;
      if (idleId && typeof w.cancelIdleCallback === 'function') {
        w.cancelIdleCallback(idleId);
      }
      if (startTimer) window.clearTimeout(startTimer);
      stopLoop();
      observer.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-[60] select-none"
    />
  );
}
