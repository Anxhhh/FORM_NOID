import { useEffect, useRef, useState } from 'react';
import { createAuthOrbitScene } from '../three/AuthOrbitScene';

export default function OrbitBackground({ sceneState }) {
  const mountRef = useRef(null);
  const controllerRef = useRef(null);
  const [webglReady, setWebglReady] = useState(true);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const controller = createAuthOrbitScene(el, { reducedMotion: prefersReduced });
    if (!controller) {
      setWebglReady(false);
      return undefined;
    }

    controllerRef.current = controller;
    setWebglReady(true);

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    controllerRef.current?.updateState(sceneState);
  }, [sceneState]);

  return (
    <div className="orbit-stage" aria-hidden="true">
      <div className={`orbit-fallback ${webglReady ? 'is-dimmed' : ''}`} />
      <div className="orbit-vignette" />
      <div className="orbit-scanlines" />
      <div ref={mountRef} className="orbit-webgl-mount" />
    </div>
  );
}
