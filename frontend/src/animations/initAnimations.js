/**
 * Data Attribute Animation Initializer (Opt-in Vanilla JS / Data-Attribute API)
 *
 * Allows elements with data attributes:
 * - [data-wipe="marker"] or [data-wipe="bar"]
 * - [data-stagger]
 * - [data-fade]
 * to animate automatically using IntersectionObserver without needing React components.
 */

export function initDataAnimations() {
  if (typeof window === "undefined" || typeof IntersectionObserver === "undefined") {
    return () => {};
  }

  // Check prefers-reduced-motion
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll("[data-wipe]").forEach((el) => el.classList.add("is-wiped"));
    document.querySelectorAll("[data-stagger]").forEach((el) => el.classList.add("is-revealed"));
    document.querySelectorAll("[data-fade]").forEach((el) => el.classList.add("is-active"));
    return () => {};
  }

  const observerOptions = {
    threshold: 0.15,
    rootMargin: "0px 0px -30px 0px"
  };

  // 1. Highlight Wipe
  const wipeObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const variant = el.getAttribute("data-wipe") || "marker";
        el.classList.add(variant === "bar" ? "highlight-wipe-bar" : "highlight-wipe-marker");
        el.classList.add("is-wiped");
        wipeObserver.unobserve(el);
      }
    });
  }, observerOptions);

  document.querySelectorAll("[data-wipe]").forEach((el) => wipeObserver.observe(el));

  // 2. Stagger Grid
  const staggerObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        el.classList.add("stagger-grid", "is-revealed");
        Array.from(el.children).forEach((child, index) => {
          child.classList.add("stagger-item");
          child.style.setProperty("--stagger-i", index);
        });
        staggerObserver.unobserve(el);
      }
    });
  }, observerOptions);

  document.querySelectorAll("[data-stagger]").forEach((el) => staggerObserver.observe(el));

  // 3. Section Fade
  const fadeObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      entry.target.classList.toggle("is-active", entry.isIntersecting);
    });
  }, { threshold: 0.1 });

  document.querySelectorAll("[data-fade]").forEach((el) => {
    el.classList.add("section-fade");
    fadeObserver.observe(el);
  });

  return () => {
    wipeObserver.disconnect();
    staggerObserver.disconnect();
    fadeObserver.disconnect();
  };
}
