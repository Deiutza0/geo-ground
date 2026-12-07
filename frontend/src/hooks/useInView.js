import { useEffect, useRef, useState } from 'react';

/**
 * Tells when an element scrolls into view.
 *
 * Returns [ref, inView]. Put `ref` on the element to watch. With `once`
 * (default) the value stays true after the first time the element is seen,
 * so an entrance animation never plays backwards.
 *
 * Browsers without IntersectionObserver report true straight away, so the
 * content is never left hidden.
 */
export default function useInView({ threshold = 0.25, rootMargin = '0px 0px -8% 0px', once = true } = {}) {
  const ref = useRef(null);
  // Without IntersectionObserver (very old browsers) the content shows at once.
  const [inView, setInView] = useState(() => typeof IntersectionObserver === 'undefined');

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setInView(false);
        }
      },
      { threshold, rootMargin },
    );

    observer.observe(element);
    return () => observer.disconnect();
  }, [threshold, rootMargin, once]);

  return [ref, inView];
}
