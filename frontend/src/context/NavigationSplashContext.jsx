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

  const triggerSplash = useCallback((text, duration = 2000) => {
    clearTimers();

    // Lock background scroll
    if (savedOverflowRef.current === null) {
      savedOverflowRef.current = document.body.style.overflow;
    }
    document.body.style.overflow = "hidden";

    setSplashState({ text, fading: false });

    // Begin ease fade away 600ms before unmount (at 1400ms for a 2000ms duration)
    const fadeTimer = setTimeout(() => {
      setSplashState((prev) => (prev ? { ...prev, fading: true } : null));
    }, Math.max(duration - 600, 1000));
    timersRef.current.push(fadeTimer);

    // Completely dismiss splash after duration (2s)
    const endTimer = setTimeout(() => {
      setSplashState(null);
      document.body.style.overflow = savedOverflowRef.current ?? "";
      savedOverflowRef.current = null;
    }, duration);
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
