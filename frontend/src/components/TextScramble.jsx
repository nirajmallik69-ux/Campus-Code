import { useEffect, useRef, useState, useCallback } from "react";

const CHAR_SET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

function getRandomChar() {
  return CHAR_SET[Math.floor(Math.random() * CHAR_SET.length)];
}

/**
 * Split-flap Text Scramble Component
 *
 * Cycles characters through random alphanumeric values before locking into
 * the real text from left-to-right with a staggered delay. While flipping,
 * each letter sits on an accent-tinted tile.
 *
 * Props:
 * - text (string): The text to scramble and display.
 * - as (string|ReactComponent): Wrapper tag (default: "span").
 * - staggerMs (number): Delay between starting each subsequent letter (default: 55ms).
 * - flipDurationMs (number): Total duration each letter flips before locking (default: 260ms).
 * - flipIntervalMs (number): Time between character change during flip (default: 35ms).
 * - triggerOnHover (boolean): Re-run animation on hover (default: true).
 */
export default function TextScramble({
  text = "",
  as: Component = "span",
  staggerMs = 55,
  flipDurationMs = 260,
  flipIntervalMs = 35,
  triggerOnHover = true,
  className = "",
  style = {},
  ...props
}) {
  const characters = Array.from(text);
  const [displayChars, setDisplayChars] = useState(characters);
  const [scramblingIndices, setScramblingIndices] = useState(() => new Set());
  const isAnimatingRef = useRef(false);
  const timeoutsRef = useRef([]);
  const intervalsRef = useRef([]);

  const clearTimers = () => {
    timeoutsRef.current.forEach(clearTimeout);
    intervalsRef.current.forEach(clearInterval);
    timeoutsRef.current = [];
    intervalsRef.current = [];
  };

  const startScramble = useCallback(() => {
    // Respect user's motion preference
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayChars(characters);
      setScramblingIndices(new Set());
      return;
    }

    if (isAnimatingRef.current) return;
    isAnimatingRef.current = true;
    clearTimers();

    const activeSet = new Set();
    const newChars = [...characters];

    characters.forEach((char, index) => {
      if (char === " ") return;

      const delay = index * staggerMs;

      // Start scrambling this character slot
      const startTimer = setTimeout(() => {
        activeSet.add(index);
        setScramblingIndices(new Set(activeSet));

        const flipInterval = setInterval(() => {
          newChars[index] = getRandomChar();
          setDisplayChars([...newChars]);
        }, flipIntervalMs);
        intervalsRef.current.push(flipInterval);

        // Lock in real character
        const lockTimer = setTimeout(() => {
          clearInterval(flipInterval);
          activeSet.delete(index);
          newChars[index] = char;
          setDisplayChars([...newChars]);
          setScramblingIndices(new Set(activeSet));

          if (activeSet.size === 0) {
            isAnimatingRef.current = false;
          }
        }, flipDurationMs);
        timeoutsRef.current.push(lockTimer);
      }, delay);
      timeoutsRef.current.push(startTimer);
    });

    // Safety fallback
    const totalTime = characters.length * staggerMs + flipDurationMs + 100;
    const safetyTimer = setTimeout(() => {
      setDisplayChars(characters);
      setScramblingIndices(new Set());
      isAnimatingRef.current = false;
    }, totalTime);
    timeoutsRef.current.push(safetyTimer);
  }, [text, staggerMs, flipDurationMs, flipIntervalMs]);

  useEffect(() => {
    startScramble();
    return () => clearTimers();
  }, [startScramble]);

  const handleMouseEnter = () => {
    if (triggerOnHover && !isAnimatingRef.current) {
      startScramble();
    }
  };

  return (
    <Component
      className={`scramble-container ${className}`}
      aria-label={text}
      onMouseEnter={handleMouseEnter}
      style={style}
      {...props}
    >
      <span aria-hidden="true" style={{ display: "inline-flex", flexWrap: "wrap", alignItems: "baseline" }}>
        {displayChars.map((char, index) => {
          const isSpace = char === " ";
          const isScrambling = scramblingIndices.has(index);

          return (
            <span
              key={index}
              className={`scramble-char ${isSpace ? "is-space" : ""} ${isScrambling ? "is-scrambling" : ""}`}
            >
              {isSpace ? "\u00A0" : char}
            </span>
          );
        })}
      </span>
    </Component>
  );
}
