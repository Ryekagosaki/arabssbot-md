'use client';

import { useEffect, useRef } from 'react';
import styles from './DeepScrollStage.module.css';

const chapters = [
  {
    key: 'pair',
    no: '01',
    title: 'PAIR',
    tag: 'PAIRING CODE 8 DIGIT',
    copy: 'Masukkan nomor WhatsApp kamu, lalu tempel pairing code 8 digit di Linked Devices. Nama bot dan prefix bisa diganti dari dashboard.',
    accent: '#a3e635'
  },
  {
    key: 'launch',
    no: '02',
    title: 'LAUNCH',
    tag: 'WORKER VPS',
    copy: 'Orchestrator menyalakan worker dan memantau slot. Status berubah dari PAIRING ke CONNECTED, lalu tetap dijaga saat koneksi putus.',
    accent: '#22d3ee'
  },
  {
    key: 'command',
    no: '03',
    title: 'COMMAND',
    tag: 'MODULE AKTIF',
    copy: '499+ command terpasang: moderasi grup, downloader, games, dan AI. Cari command lewat explorer tanpa menghafal prefix.',
    accent: '#f43f5e'
  },
  {
    key: 'scale',
    no: '04',
    title: 'SCALE',
    tag: 'LANGGANAN & TRANSAKSI',
    copy: 'Pakai nomor sendiri atau sewa bot server untuk grup. Langganan dan transaksi masuk ke satu dashboard yang sama.',
    accent: '#a3e635'
  }
];

const PLANE_Z = [-800, -560, -320, -80];
const PLANE_ROT_Y = [15, -13, 11, -9];

export default function DeepScrollStage() {
  const rootRef = useRef(null);
  const stepRefs = useRef([]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const state = {
      target: 0,
      current: 0,
      active: 0,
      frame: 0,
      enabled: false,
      lastScrollY: 0
    };

    // One scroll pass: camera progress + active chapter from a fixed reading line (55% viewport).
    const readTarget = () => {
      const bounds = root.getBoundingClientRect();
      const stageHeight = bounds.height;
      const viewportHeight = window.innerHeight;
      const travel = Math.max(1, stageHeight - viewportHeight);
      const newTarget = Math.min(1, Math.max(0, -bounds.top / travel));
      state.target = newTarget;

      const readingLine = viewportHeight * 0.55;
      let active = 0;
      stepRefs.current.forEach((element, step) => {
        if (element && element.getBoundingClientRect().top <= readingLine) active = step;
      });
      state.active = active;
    };

    const paint = () => {
      root.style.setProperty('--depth', state.current.toFixed(4));
      // Tilt from scroll delta (velocity), clamped to avoid drift into empty space.
      const velocity = Math.max(-1, Math.min(1, (state.target - state.current) * 12));
      root.style.setProperty('--tilt', velocity.toFixed(4));
      root.setAttribute('data-active', String(state.active));
      stepRefs.current.forEach((element, step) => {
        if (element) element.toggleAttribute('data-active', step === state.active);
      });
    };

    const tick = () => {
      const diff = state.target - state.current;
      state.current += diff * 0.09;
      // Hard clamp to prevent numerical drift.
      state.current = Math.min(1, Math.max(0, state.current));
      if (Math.abs(diff) < 0.0005) state.current = state.target;
      paint();
      state.frame = state.current !== state.target ? window.requestAnimationFrame(tick) : 0;
    };

    const pause = () => {
      if (state.frame) window.cancelAnimationFrame(state.frame);
      state.frame = 0;
    };

    const schedule = () => {
      if (!state.enabled) return;
      readTarget();
      if (!state.frame) state.frame = window.requestAnimationFrame(tick);
    };

    const stop = () => {
      pause();
      state.enabled = false;
      state.current = 0;
      state.target = 0;
      state.active = 0;
      root.style.setProperty('--depth', '0');
      root.style.setProperty('--tilt', '0');
      root.removeAttribute('data-active');
      stepRefs.current.forEach((element) => {
        if (element) element.removeAttribute('data-active');
      });
    };

    const observer = new IntersectionObserver((entries) => {
      const intersecting = entries[0].isIntersecting;
      if (intersecting && !state.enabled) {
        state.enabled = true;
        schedule();
      } else if (!intersecting && state.enabled) {
        state.enabled = false;
        pause();
      }
    }, { rootMargin: '10% 0px' });

    const onScroll = () => {
      if (!state.enabled) return;
      schedule();
    };

    const onResize = () => {
      if (!state.enabled) return;
      readTarget();
      paint();
      if (!state.frame) state.frame = window.requestAnimationFrame(tick);
    };

    const onPreferenceChange = () => {
      pause();
      window.removeEventListener('scroll', onScroll, { passive: true });
      window.removeEventListener('resize', onResize);
      observer.disconnect();
      state.enabled = false;
      if (media.matches) {
        stop();
      } else {
        state.enabled = true;
        observer.observe(root);
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onResize);
        schedule();
      }
    };

    if (media.matches) {
      stop();
    } else {
      state.enabled = true;
      observer.observe(root);
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onResize);
      readTarget();
      paint();
      schedule();
    }

    media.addEventListener('change', onPreferenceChange);

    return () => {
      if (state.frame) window.cancelAnimationFrame(state.frame);
      window.removeEventListener('scroll', onScroll, { passive: true });
      window.removeEventListener('resize', onResize);
      observer.disconnect();
      media.removeEventListener('change', onPreferenceChange);
    };
  }, []);

  return (
    <section ref={rootRef} className={styles.journey} aria-label="Alur kerja ArabsBot" data-enter>
      <div className={styles.stage}>
        <div className={styles.camera} data-scene aria-hidden="true">
          <div className={styles.floor} />
          <div className={styles.wordmark}>
            {chapters.map(({ key, title }, index) => (
              <span key={key} data-word={index}>{title}</span>
            ))}
          </div>
          {chapters.map(({ key, accent }, index) => (
            <div
              key={key}
              className={`${styles.plane} ${styles[`plane${key.charAt(0).toUpperCase() + key.slice(1)}`]}`}
              data-plane={index}
              style={{
                '--accent': accent,
                '--plane-z': `${PLANE_Z[index]}px`,
                '--plane-rot-y': `${PLANE_ROT_Y[index]}deg`
              }}
            >
              {index === 0 && (
                <>
                  <span className={styles.planeTag}>PAIRING CODE</span>
                  <strong className={styles.pairCode}>A8K2-9P4M</strong>
                  <span className={styles.planeFoot}>8 DIGIT / LINKED DEVICES</span>
                </>
              )}
              {index === 1 && (
                <>
                  <span className={styles.planeTag}>STATUS WORKER</span>
                  <div className={styles.statusRow}><span>instance</span><b>PAIRING → CONNECTED</b></div>
                  <div className={styles.statusRow}><span>slots</span><b>20 / VPS</b></div>
                  <div className={styles.statusRow}><span>reconnect</span><b>ON</b></div>
                </>
              )}
              {index === 2 && (
                <>
                  <span className={styles.planeTag}>COMMAND MODULES</span>
                  <div className={styles.commandGrid}>
                    {['sticker', 'ytmp3', 'ai', 'tiktok', 'games', 'moderasi'].map((command) => (
                      <span key={command}>.{command}</span>
                    ))}
                  </div>
                  <span className={styles.planeFoot}>499+ TOTAL</span>
                </>
              )}
              {index === 3 && (
                <>
                  <span className={styles.planeTag}>DASHBOARD</span>
                  <div className={styles.scaleBars}><span /><span /><span /><span /><span /><span /></div>
                  <span className={styles.planeFoot}>LANGGANAN + TRANSAKSI</span>
                </>
              )}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.steps}>
        {chapters.map(({ key, no, title, tag, copy, accent }, index) => (
          <article
            key={key}
            ref={(element) => { stepRefs.current[index] = element; }}
            className={styles.step}
            style={{ '--accent': accent }}
          >
            <div className={styles.stepCard}>
              <span className={styles.stepNo}>{no} / 04 — {tag}</span>
              <h2 className={styles.stepTitle}>{title}</h2>
              <p className={styles.stepCopy}>{copy}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}