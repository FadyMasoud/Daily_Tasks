import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { makeSplashAnimation } from './splashAnimation';

const MAX_MS = 4500; // never hold the app longer than this (slow network / failed load)

// Start fetching the light SVG player at once, so the animation is ready by the
// time React mounts the splash.
const playerPromise = import('lottie-web/build/player/lottie_light');

/**
 * App launch screen (like InstaPay and other banking apps): full screen in the
 * brand colour, the white logo animates (Lottie), loading dots at the bottom,
 * then the screen zooms and fades into the app.
 * Shown on every app launch (full page load) — not on navigation inside the app.
 * index.html paints the same colour before any script runs, so there's no flash.
 */
export default function SplashScreen() {
  const { t } = useTranslation();
  const [show, setShow]       = useState(true);
  const [leaving, setLeaving] = useState(false);
  const boxRef = useRef(null);

  useEffect(() => {
    let anim, done = false;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const finish = () => {
      if (done) return;
      done = true;
      setLeaving(true);
      setTimeout(() => setShow(false), 500); // exit transition length
    };
    const safety = setTimeout(finish, reduced ? 900 : MAX_MS);

    if (!reduced) {
      playerPromise.then(({ default: lottie }) => {
        if (done || !boxRef.current) return;
        anim = lottie.loadAnimation({
          container: boxRef.current,
          renderer: 'svg',
          loop: false,
          autoplay: true,
          animationData: makeSplashAnimation([1, 1, 1]), // white logo on the brand colour
        });
        anim.addEventListener('complete', () => setTimeout(finish, 350));
      }).catch(finish);
    }

    // `done = true` also stops a player that finishes loading after unmount
    // (React StrictMode mounts effects twice in development).
    return () => { done = true; clearTimeout(safety); anim?.destroy(); };
  }, []);

  if (!show) return null;

  return (
    <div
      role="status"
      aria-label={t('app_title')}
      className={`fixed inset-0 z-[300] flex flex-col items-center justify-center text-white bg-[#7B2D3E] transition-[opacity,transform] duration-500 ease-out ${
        leaving ? 'opacity-0 scale-110 pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{ backgroundImage: 'radial-gradient(circle at 50% 38%, #9a3b50 0%, #7B2D3E 45%, #5c1f2d 100%)' }}
    >
      {/* Soft decorative circles */}
      <span aria-hidden="true" className="absolute -top-24 -end-24 w-72 h-72 rounded-full bg-white/[0.05]" />
      <span aria-hidden="true" className="absolute -bottom-28 -start-20 w-80 h-80 rounded-full bg-white/[0.04]" />

      <div ref={boxRef} className="relative w-36 h-36 sm:w-44 sm:h-44" aria-hidden="true" />
      <h1 className="relative mt-5 text-3xl sm:text-4xl font-extrabold tracking-tight motion-safe:animate-tab-in">
        {t('app_title')}
      </h1>
      <p className="relative mt-1.5 text-sm sm:text-base text-white/75 motion-safe:animate-fade-in">
        {t('splash_tagline')}
      </p>

      <div className="absolute bottom-0 inset-x-0 pb-[calc(1.5rem+env(safe-area-inset-bottom))] flex flex-col items-center gap-4">
        {/* Loading dots */}
        <div className="flex gap-1.5" aria-hidden="true">
          {[0, 1, 2].map(i => (
            <span
              key={i}
              className="w-2 h-2 rounded-full bg-white/80 motion-safe:animate-dot"
              style={{ animationDelay: `${i * 160}ms` }}
            />
          ))}
        </div>
        <p className="text-[11px] text-white/60"><bdi>جميع الحقوق محفوظة</bdi> · <bdi dir="ltr">© FEQ · All Rights Reserved</bdi></p>
      </div>
    </div>
  );
}
