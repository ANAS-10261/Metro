interface SvgProps {
  className?: string;
}

/**
 * Nagpur Zero Mile Stone obelisk icon — iconic city landmark motif.
 */
export function ZeroMileMarkerIcon({ className = "h-6 w-6" }: SvgProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Obelisk pillar */}
      <polygon
        points="16,3 20,10 19,23 13,23 12,10"
        fill="currentColor"
        opacity="0.95"
      />
      {/* Step plinth */}
      <rect x="9" y="23" width="14" height="3" rx="1" fill="currentColor" />
      <rect x="6" y="26" width="20" height="3" rx="1" fill="currentColor" />
      {/* Zero ring emblem */}
      <circle
        cx="16"
        cy="14"
        r="2.4"
        stroke="var(--color-header-bg)"
        strokeWidth="1.8"
        fill="none"
      />
    </svg>
  );
}

/**
 * Handcrafted Warli-style geometric illustration:
 * Top/Left: crowded main road ("मुख्य रस्ता") with bumper-to-bumper cars
 * Bottom/Right: calm side lane ("गल्ली") with tidy parked cars and Warli walkers.
 */
export function WarliMainVsSideLane({ className = "w-full h-auto" }: SvgProps) {
  return (
    <svg
      viewBox="0 0 420 220"
      fill="none"
      role="img"
      aria-label="Warli-style drawing showing crowded cars on the main road versus calm parking tucked into a nearby side lane"
      className={className}
    >
      {/* Paper ground */}
      <rect
        x="4"
        y="4"
        width="412"
        height="212"
        rx="16"
        fill="var(--color-warli-ground)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />

      {/* Warli triangle border trim */}
      <path
        d="M24 20 L30 12 L36 20 L42 12 L48 20 L54 12 L60 20"
        stroke="var(--color-warli-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M360 20 L366 12 L372 20 L378 12 L384 20 L390 12 L396 20"
        stroke="var(--color-warli-accent)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Main road horizontal band */}
      <rect
        x="18"
        y="34"
        width="384"
        height="54"
        rx="8"
        fill="var(--color-bg-surface)"
        stroke="var(--color-warli-road)"
        strokeWidth="2"
      />
      <line
        x1="28"
        y1="61"
        x2="392"
        y2="61"
        stroke="var(--color-border-subtle)"
        strokeWidth="2"
        strokeDasharray="8 6"
      />

      {/* Main road label */}
      <text
        x="28"
        y="50"
        fill="var(--color-status-full-text)"
        fontSize="11"
        fontWeight="700"
      >
        मुख्य रस्ता · Crowded main road
      </text>

      {/* Crowded Warli cars on main road */}
      {[42, 126, 210, 294].map((x) => (
        <g key={x} transform={`translate(${x}, 55)`}>
          <path
            d="M4 18 L10 6 L44 6 L52 18 Z"
            fill="var(--color-warli-accent)"
            stroke="var(--color-warli-road)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <line
            x1="2"
            y1="18"
            x2="54"
            y2="18"
            stroke="var(--color-warli-road)"
            strokeWidth="2.5"
          />
          <circle cx="14" cy="21" r="4" fill="var(--color-warli-road)" />
          <circle cx="42" cy="21" r="4" fill="var(--color-warli-road)" />
          {/* Honk / stress lines */}
          <line
            x1="56"
            y1="8"
            x2="63"
            y2="4"
            stroke="var(--color-status-full-marker)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <line
            x1="57"
            y1="13"
            x2="64"
            y2="13"
            stroke="var(--color-status-full-marker)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Turn-off arrow from main road into side lane */}
      <path
        d="M210 92 L210 116 L246 116"
        stroke="var(--color-warli-stroke)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="5 4"
      />
      <polygon
        points="246,110 256,116 246,122"
        fill="var(--color-warli-stroke)"
      />

      {/* Zero Mile obelisk landmark on the corner */}
      <g transform="translate(152, 95)">
        <polygon
          points="14,2 19,11 18,26 10,26 9,11"
          fill="var(--color-warli-stroke)"
        />
        <rect x="6" y="26" width="16" height="4" fill="var(--color-warli-accent)" />
        <circle cx="14" cy="14" r="2.2" fill="var(--color-bg-surface)" />
        <text
          x="30"
          y="22"
          fill="var(--color-warli-stroke)"
          fontSize="10"
          fontWeight="700"
        >
          Zero Mile · Dharampeth
        </text>
      </g>

      {/* Side lane calm bay */}
      <rect
        x="24"
        y="132"
        width="372"
        height="68"
        rx="10"
        fill="var(--color-status-open-bg)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <text
        x="36"
        y="149"
        fill="var(--color-warli-stroke)"
        fontSize="11"
        fontWeight="700"
      >
        गल्लीत पार्किंग · Calm side-lane parking (2 min walk)
      </text>

      {/* Neatly parked Warli cars + scooter in side lane */}
      {[42, 126].map((x) => (
        <g key={x} transform={`translate(${x}, 160)`}>
          <path
            d="M4 18 L12 6 L46 6 L54 18 Z"
            fill="var(--color-warli-stroke)"
            stroke="var(--color-warli-stroke)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="21" r="4" fill="var(--color-warli-accent)" />
          <circle cx="43" cy="21" r="4" fill="var(--color-warli-accent)" />
        </g>
      ))}

      {/* Warli 2-wheeler */}
      <g transform="translate(216, 163)">
        <circle
          cx="8"
          cy="17"
          r="5"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.2"
        />
        <circle
          cx="32"
          cy="17"
          r="5"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.2"
        />
        <path
          d="M8 17 L16 8 L28 8 L32 17 M25 4 L30 8"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Two Warli figures walking peacefully with trees */}
      {[296, 332].map((x, idx) => (
        <g key={x} transform={`translate(${x}, 154)`}>
          <circle cx="10" cy="6" r="4" fill="var(--color-warli-stroke)" />
          {/* Classic Warli hourglass triangle torso */}
          <polygon
            points="4,12 16,12 10,21"
            fill="var(--color-warli-stroke)"
          />
          <polygon
            points="10,20 4,29 16,29"
            fill="var(--color-warli-stroke)"
          />
          <line
            x1="4"
            y1="14"
            x2="0"
            y2="20"
            stroke="var(--color-warli-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="16"
            y1="14"
            x2={idx === 0 ? "22" : "20"}
            y2="19"
            stroke="var(--color-warli-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="7"
            y1="29"
            x2="5"
            y2="37"
            stroke="var(--color-warli-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <line
            x1="13"
            y1="29"
            x2="16"
            y2="37"
            stroke="var(--color-warli-stroke)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      ))}

      {/* Warli shade tree */}
      <g transform="translate(364, 146)">
        <line
          x1="12"
          y1="22"
          x2="12"
          y2="45"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
        />
        <path
          d="M12 24 L4 16 M12 22 L20 15 M12 16 L6 8 M12 16 L18 8 M12 16 L12 4"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Warli illustration for empty Saved Lanes state.
 */
export function WarliSavedEmpty({ className = "mx-auto h-36 w-auto" }: SvgProps) {
  return (
    <svg
      viewBox="0 0 220 130"
      fill="none"
      role="img"
      aria-label="Warli drawing of a driver beside an empty lane bookmark signpost"
      className={className}
    >
      <rect
        x="4"
        y="4"
        width="212"
        height="122"
        rx="14"
        fill="var(--color-warli-ground)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      {/* Lane line */}
      <line
        x1="20"
        y1="102"
        x2="200"
        y2="102"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      {/* Signpost */}
      <line
        x1="145"
        y1="32"
        x2="145"
        y2="102"
        stroke="var(--color-warli-stroke)"
        strokeWidth="3"
      />
      <path
        d="M126 36 L174 36 L184 48 L174 60 L126 60 Z"
        fill="var(--color-warli-accent)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <text x="137" y="52" fill="var(--color-accent-text)" fontSize="12" fontWeight="800">
        P
      </text>
      {/* Warli figure */}
      <g transform="translate(64, 48)">
        <circle cx="16" cy="8" r="6" fill="var(--color-warli-stroke)" />
        <polygon points="7,16 25,16 16,30" fill="var(--color-warli-stroke)" />
        <polygon points="16,29 7,43 25,43" fill="var(--color-warli-stroke)" />
        <line
          x1="7"
          y1="19"
          x2="0"
          y2="29"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="25"
          y1="19"
          x2="38"
          y2="12"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="12"
          y1="43"
          x2="9"
          y2="54"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="20"
          y1="43"
          x2="24"
          y2="54"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Warli illustration for 404 Not Found page.
 */
export function WarliNotFound({ className = "mx-auto h-40 w-auto" }: SvgProps) {
  return (
    <svg
      viewBox="0 0 260 150"
      fill="none"
      role="img"
      aria-label="Warli drawing of a traveler at a confusing crossroads signpost"
      className={className}
    >
      <rect
        x="4"
        y="4"
        width="252"
        height="142"
        rx="16"
        fill="var(--color-warli-ground)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <line
        x1="24"
        y1="122"
        x2="236"
        y2="122"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      {/* Crossroads pole with two opposing arrows */}
      <line
        x1="175"
        y1="26"
        x2="175"
        y2="122"
        stroke="var(--color-warli-stroke)"
        strokeWidth="3"
      />
      <path
        d="M175 36 L222 36 L232 46 L222 56 L175 56 Z"
        fill="var(--color-warli-accent)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <path
        d="M175 64 L132 64 L122 74 L132 84 L175 84 Z"
        fill="var(--color-bg-surface)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <text x="192" y="50" fill="var(--color-accent-text)" fontSize="11" fontWeight="800">
        404
      </text>
      <text x="144" y="78" fill="var(--color-warli-stroke)" fontSize="11" fontWeight="800">
        ?
      </text>
      {/* Warli figure looking up */}
      <g transform="translate(56, 62)">
        <circle cx="16" cy="8" r="6" fill="var(--color-warli-stroke)" />
        <polygon points="7,16 25,16 16,32" fill="var(--color-warli-stroke)" />
        <polygon points="16,31 7,47 25,47" fill="var(--color-warli-stroke)" />
        <line
          x1="7"
          y1="20"
          x2="1"
          y2="32"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="25"
          y1="20"
          x2="34"
          y2="11"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="12"
          y1="47"
          x2="9"
          y2="60"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <line
          x1="20"
          y1="47"
          x2="24"
          y2="60"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Warli illustration for Offline page.
 */
export function WarliOffline({ className = "mx-auto h-40 w-auto" }: SvgProps) {
  return (
    <svg
      viewBox="0 0 260 150"
      fill="none"
      role="img"
      aria-label="Warli drawing showing a disconnected signal tower beside a lane"
      className={className}
    >
      <rect
        x="4"
        y="4"
        width="252"
        height="142"
        rx="16"
        fill="var(--color-warli-ground)"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <line
        x1="24"
        y1="122"
        x2="236"
        y2="122"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      {/* Signal tower with slash */}
      <polygon
        points="186,44 204,122 168,122"
        fill="none"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <line
        x1="176"
        y1="88"
        x2="196"
        y2="88"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
      />
      <circle cx="186" cy="40" r="4" fill="var(--color-warli-accent)" />
      <path
        d="M168 34 A22 22 0 0 1 204 34"
        stroke="var(--color-warli-stroke)"
        strokeWidth="2"
        strokeDasharray="4 4"
      />
      {/* Diagonal disconnect slash */}
      <line
        x1="160"
        y1="26"
        x2="212"
        y2="66"
        stroke="var(--color-status-full-marker)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      {/* Warli car stopped cleanly */}
      <g transform="translate(44, 88)">
        <path
          d="M6 22 L16 6 L60 6 L72 22 Z"
          fill="var(--color-warli-stroke)"
          stroke="var(--color-warli-stroke)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="27" r="6" fill="var(--color-warli-accent)" />
        <circle cx="58" cy="27" r="6" fill="var(--color-warli-accent)" />
      </g>
    </svg>
  );
}
