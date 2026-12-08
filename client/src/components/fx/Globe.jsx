import { useEffect, useRef } from 'react';
import createGlobe from 'cobe';

// cobe (by Shu Ding, the WebGL globe used on vercel.com). Centered on India, with
// complaint "pulses" in Lucknow wards and arcs from other cities into the hub.
const HUB = [26.8467, 80.9462];
const CITIES = [
  [28.6139, 77.209], // Delhi
  [19.076, 72.8777], // Mumbai
  [12.9716, 77.5946], // Bengaluru
  [22.5726, 88.3639], // Kolkata
  [13.0827, 80.2707], // Chennai
  [17.385, 78.4867], // Hyderabad
  [25.3176, 82.9739], // Varanasi
  [26.9124, 75.7873], // Jaipur
  [23.0225, 72.5714], // Ahmedabad
];
const toAngles = (lat, lng) => [Math.PI - ((lng * Math.PI) / 180 - Math.PI / 2), (lat * Math.PI) / 180];

export default function Globe({ className = '', wards = [] }) {
  const canvasRef = useRef(null);
  const pointer = useRef(null);
  const drag = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const [phi0, theta0] = toAngles(HUB[0], HUB[1]);
    let phi = phi0 - 0.6;
    let width = canvas.offsetWidth;
    const onResize = () => (width = canvas.offsetWidth);
    window.addEventListener('resize', onResize);

    const markers = [
      { location: HUB, size: 0.09, color: [0.98, 0.45, 0.35] },
      ...CITIES.map((c) => ({ location: c, size: 0.035 })),
      ...wards.map((w) => ({ location: [w.lat, w.lng], size: 0.02 + Math.min(w.total || 1, 15) * 0.004, color: [0.98, 0.62, 0.2] })),
    ];
    const globe = createGlobe(canvas, {
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
      width: width * 2,
      height: width * 2,
      phi,
      theta: theta0 * 0.55,
      dark: 1,
      diffuse: 1.4,
      mapSamples: 16000,
      mapBrightness: 5,
      baseColor: [0.12, 0.3, 0.3],
      markerColor: [0.37, 0.92, 0.83],
      glowColor: [0.1, 0.45, 0.42],
      markers,
      arcs: CITIES.map((c) => ({ from: c, to: HUB })),
      arcColor: [0.37, 0.92, 0.83],
      arcWidth: 0.6,
      arcHeight: 0.25,
      mapBaseBrightness: 0.05,
    });
    // cobe v2 has no internal loop (onRender is never called), so drive it with update().
    let raf = 0;
    const tick = () => {
      if (pointer.current === null) {
        // Slow spin that keeps swinging back toward India so the story stays on screen.
        const target = phi0 + Math.sin(Date.now() / 6000) * 0.5;
        phi += 0.0025 + (target - phi) * 0.004;
      }
      globe.update({ phi: phi + drag.current, width: width * 2, height: width * 2 });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    requestAnimationFrame(() => (canvas.style.opacity = '1'));
    return () => {
      cancelAnimationFrame(raf);
      globe.destroy();
      window.removeEventListener('resize', onResize);
    };
  }, [wards]);

  return (
    <div className={`relative aspect-square w-full ${className}`}>
      <canvas
        ref={canvasRef}
        className="h-full w-full cursor-grab opacity-0 transition-opacity duration-1000 [contain:layout_paint_size] active:cursor-grabbing"
        onPointerDown={(e) => {
          pointer.current = e.clientX - drag.current * 200;
        }}
        onPointerUp={() => (pointer.current = null)}
        onPointerOut={() => (pointer.current = null)}
        onPointerMove={(e) => {
          if (pointer.current !== null) drag.current = (e.clientX - pointer.current) / 200;
        }}
      />
    </div>
  );
}
