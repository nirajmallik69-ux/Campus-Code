import { createContext, useContext, useState, useCallback, useRef } from "react";

const NavigationSplashContext = createContext(null);

export function NavigationSplashProvider({ children }) {
  const [splashState, setSplashState] = useState(null); // { text, fading: boolean }
  const timersRef = useRef([]);
  const savedOverflowRef = useRef(null);

  const clearTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
  };

  const triggerSplash = useCallback((text) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    clearTimers();

    // Lock background scroll
    if (savedOverflowRef.current === null) {
      savedOverflowRef.current = document.body.style.overflow;
    }
    document.body.style.overflow = "hidden";

    setSplashState({ text, fading: false });

    const fadeTimer = setTimeout(() => {
      setSplashState((prev) => (prev ? { ...prev, fading: true } : null));
    }, 450);
    timersRef.current.push(fadeTimer);

    const endTimer = setTimeout(() => {
      setSplashState(null);
      document.body.style.overflow = savedOverflowRef.current ?? "";
      savedOverflowRef.current = null;
    }, 700);
    timersRef.current.push(endTimer);
  }, []);

  return (
    <NavigationSplashContext.Provider value={{ triggerSplash, splashState }}>
      {children}
    </NavigationSplashContext.Provider>
  );
}

export function useNavigationSplash() {
  const ctx = useContext(NavigationSplashContext);
  return ctx;
}
