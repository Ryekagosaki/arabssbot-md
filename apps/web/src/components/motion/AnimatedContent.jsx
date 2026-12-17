'use client';

import { useEffect, useRef, useState } from 'react';

export default function AnimatedContent({
  children,
  className = '',
  delay = 0,
  distance = 20,
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`animated-content ${visible ? 'is-visible' : ''} ${className}`}
      style={{
        '--ac-delay': `${delay}ms`,
        '--ac-distance': `${distance}px`,
      }}
    >
      {children}
    </div>
  );
}
