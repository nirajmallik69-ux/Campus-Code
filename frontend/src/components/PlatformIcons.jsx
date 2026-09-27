import React from "react";

export function LeetCodeIcon({ size = 16, style, className = "", ...props }) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ verticalAlign: "middle", display: "inline-block", flexShrink: 0, ...style }}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <title>LeetCode</title>
      <path
        d="M13.483 0a1.374 1.374 0 0 0-.961.438L7.116 6.226l-3.854 4.126a5.266 5.266 0 0 0-1.209 2.104 5.35 5.35 0 0 0-.125.513 5.527 5.527 0 0 0 .062 2.362 5.83 5.83 0 0 0 .349 1.017 5.938 5.938 0 0 0 1.271 1.818l4.277 4.193.039.038c2.248 2.165 5.852 2.133 8.063-.074l2.396-2.392c.54-.54.54-1.414.003-1.955a1.378 1.378 0 0 0-1.951-.003l-2.396 2.392a3.021 3.021 0 0 1-4.205.038l-.02-.019-4.276-4.193c-.652-.64-.972-1.469-.948-2.263a2.68 2.68 0 0 1 .066-.523 2.545 2.545 0 0 1 .619-1.164L9.13 8.114c1.058-1.134 3.204-1.27 4.43-.278l3.501 2.831c.593.48 1.461.387 1.94-.207a1.384 1.384 0 0 0-.207-1.943l-3.5-2.831c-.8-.647-1.766-1.045-2.774-1.202l2.015-2.158A1.384 1.384 0 0 0 13.483 0z"
        fill="#FFA116"
      />
      <path
        d="M10.617 12.815a1.38 1.38 0 0 0-1.38 1.382 1.38 1.38 0 0 0 1.38 1.382H20.79a1.38 1.38 0 0 0 1.38-1.382 1.38 1.38 0 0 0-1.38-1.382z"
        fill="#9CA3AF"
      />
    </svg>
  );
}

export function CodeforcesIcon({ size = 16, style, className = "", ...props }) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ verticalAlign: "middle", display: "inline-block", flexShrink: 0, ...style }}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <title>Codeforces</title>
      <path
        d="M4.5 7.5C5.328 7.5 6 8.172 6 9v10.5c0 .828-.672 1.5-1.5 1.5h-3C.673 21 0 20.328 0 19.5V9c0-.828.673-1.5 1.5-1.5h3z"
        fill="#ECA203"
      />
      <path
        d="M13.5 3c.828 0 1.5.672 1.5 1.5v15c0 .828-.672 1.5-1.5 1.5h-3c-.827 0-1.5-.672-1.5-1.5v-15c0-.828.673-1.5 1.5-1.5h3z"
        fill="#1F8ACB"
      />
      <path
        d="M22.5 10.5c.828 0 1.5.672 1.5 1.5v7.5c0 .828-.672 1.5-1.5 1.5h-3c-.828 0-1.5-.672-1.5-1.5V12c0-.828.672-1.5 1.5-1.5h3z"
        fill="#B81414"
      />
    </svg>
  );
}

export function HackerRankIcon({ size = 16, style, className = "", ...props }) {
  return (
    <svg
      role="img"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ verticalAlign: "middle", display: "inline-block", flexShrink: 0, ...style }}
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <title>HackerRank</title>
      <rect width="24" height="24" rx="4.5" fill="#2EC866" />
      <path
        d="M7 6h2.2v4.8h4.6V6H16v12h-2.2v-4.8H9.2V18H7V6z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export function PlatformIcon({ platform, size = 16, style, className = "", ...props }) {
  const p = (platform || "").toLowerCase();
  if (p === "leetcode" || p === "lc") return <LeetCodeIcon size={size} style={style} className={className} {...props} />;
  if (p === "codeforces" || p === "cf") return <CodeforcesIcon size={size} style={style} className={className} {...props} />;
  if (p === "hackerrank" || p === "hr") return <HackerRankIcon size={size} style={style} className={className} {...props} />;
  return null;
}
