export default function AnimatedCryingEmoji({ size = 68 }) {
  return (
    <div className="animated-crying-emoji" style={{ width: size, height: size }} aria-hidden="true">
      <svg
        viewBox="0 0 72 72"
        width={size}
        height={size}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="crying-emoji-svg"
      >
        <defs>
          {
            // Face Radial Gradient
          }
          <radialGradient id="cryingFaceGrad" cx="35%" cy="30%" r="65%">
            <stop offset="0%" stopColor="#FFF176" />
            <stop offset="55%" stopColor="#FFCA28" />
            <stop offset="100%" stopColor="#F57C00" />
          </radialGradient>

          {
            // Left Tear Gradient
          }
          <linearGradient id="cryingTearLeft" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.95" />
          </linearGradient>

          {
            // Right Tear Gradient
          }
          <linearGradient id="cryingTearRight" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#0284C7" stopOpacity="0.95" />
          </linearGradient>

          {
            // Tear Glow Filter
          }
          <filter id="cryingTearGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.5" floodColor="#0284C7" floodOpacity="0.45" />
          </filter>
        </defs>

        {
          // Yellow Face Base
        }
        <circle cx="36" cy="36" r="32" fill="url(#cryingFaceGrad)" />
        <circle cx="36" cy="36" r="31.5" stroke="#E65100" strokeWidth="1" opacity="0.35" />

        {
          // Eyebrows: Sad angled upward toward the center
        }
        <path
          d="M18 22.5 C21 19, 27 21, 29.5 24.5"
          stroke="#5D4037"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M54 22.5 C51 19, 45 21, 42.5 24.5"
          stroke="#5D4037"
          strokeWidth="2.8"
          strokeLinecap="round"
        />

        {
          // Crying Closed Eyes: curved lines pinched shut in grief
        }
        <path
          d="M17.5 30.5 C21 27.5, 26.5 27.5, 30 30.5"
          stroke="#3E2723"
          strokeWidth="3.2"
          strokeLinecap="round"
        />
        <path
          d="M42 30.5 C45.5 27.5, 51 27.5, 54.5 30.5"
          stroke="#3E2723"
          strokeWidth="3.2"
          strokeLinecap="round"
        />

        {
          // Blush Cheeks
        }
        <ellipse cx="18" cy="39" rx="4.5" ry="2.6" fill="#EF4444" opacity="0.3" />
        <ellipse cx="54" cy="39" rx="4.5" ry="2.6" fill="#EF4444" opacity="0.3" />

        {
          // Crying Open Mouth
        }
        <g className="crying-mouth">
          {
            // Mouth Cavity
          }
          <path
            d="M26 43.5 C26 39.5, 46 39.5, 46 43.5 C46 54, 26 54, 26 43.5 Z"
            fill="#4A0E17"
          />
          {
            // Tongue
          }
          <path
            d="M29.5 49 C33 46, 39 46, 42.5 49 C41.5 53, 30.5 53, 29.5 49 Z"
            fill="#FB7185"
          />
        </g>

        {
          // Left Tear Stream
        }
        <g className="tear-stream-left" filter="url(#cryingTearGlow)">
          <path
            d="M22 32 C20 40, 20 50, 21 66"
            stroke="url(#cryingTearLeft)"
            strokeWidth="4.5"
            strokeLinecap="round"
            className="tear-river"
          />
          <circle cx="21" cy="56" r="3.2" fill="#38BDF8" className="falling-drop drop-1" />
        </g>

        {
          // Right Tear Stream
        }
        <g className="tear-stream-right" filter="url(#cryingTearGlow)">
          <path
            d="M50 32 C52 40, 52 50, 51 66"
            stroke="url(#cryingTearRight)"
            strokeWidth="4.5"
            strokeLinecap="round"
            className="tear-river"
          />
          <circle cx="51" cy="56" r="3.2" fill="#38BDF8" className="falling-drop drop-2" />
        </g>
      </svg>
    </div>
  );
}
