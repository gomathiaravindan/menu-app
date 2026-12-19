/**
 * Illustration for Parvathi's Kitchen: a cartoon South Indian lady chef in a silk saree and apron,
 * flipping a dosa on a tawa, with chutneys and sambar on the counter. Drawn inline (no image file),
 * with gentle CSS animation that switches off for people who prefer reduced motion.
 */
/** Gentle movement: blinking, a slight head tilt, the dosa flipping, steam and a swaying garland. */
const ANIMATION = `
.cs .cs-head { transform-origin: 124px 104px; animation: cs-tilt 5s ease-in-out infinite; }
.cs .cs-eye { transform-box: fill-box; transform-origin: center; animation: cs-blink 4.6s infinite; }
.cs .cs-flip { transform-origin: 246px 84px; animation: cs-flip 1.8s ease-in-out infinite; }
.cs .cs-wave { transform-origin: 70px 96px; animation: cs-wave 2.6s ease-in-out infinite; }
.cs .cs-garland { transform-origin: 150px 10px; animation: cs-sway 6s ease-in-out infinite; }
.cs .cs-steam { animation: cs-steam 2.4s ease-out infinite; opacity: 0; }
.cs .cs-steam-2 { animation-delay: 0.8s; }
.cs .cs-steam-3 { animation-delay: 1.6s; }
@keyframes cs-tilt { 0%, 100% { transform: rotate(-2deg); } 50% { transform: rotate(2deg); } }
@keyframes cs-blink { 0%, 93%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
@keyframes cs-flip { 0%, 100% { transform: translateY(6px) rotate(4deg); } 50% { transform: translateY(-7px) rotate(-8deg); } }
@keyframes cs-wave { 0%, 100% { transform: rotate(-6deg); } 50% { transform: rotate(6deg); } }
@keyframes cs-sway { 0%, 100% { transform: rotate(-0.8deg); } 50% { transform: rotate(0.8deg); } }
@keyframes cs-steam { 0% { opacity: 0; transform: translateY(4px); } 30% { opacity: 0.9; } 100% { opacity: 0; transform: translateY(-12px); } }
@media (prefers-reduced-motion: reduce) {
  .cs * { animation: none !important; }
  .cs .cs-steam { opacity: 0.8; }
}
`;

export function ChefScene({ width = 300, title = "Parvathi's Kitchen" }: { width?: number; title?: string }) {
  return (
    <svg className="cs" width={width} height={(width * 220) / 300} viewBox="0 0 300 220" role="img" aria-label={title}>
      <title>{title}</title>
      <style>{ANIMATION}</style>
      <defs>
        <radialGradient id="cs-skin" cx="45%" cy="40%" r="70%">
          <stop offset="0" stopColor="#e7ae84" />
          <stop offset="1" stopColor="#c9865a" />
        </radialGradient>
        <radialGradient id="cs-glow" cx="45%" cy="40%" r="65%">
          <stop offset="0" stopColor="#fff6e6" />
          <stop offset="1" stopColor="#fbd5ae" />
        </radialGradient>
        <linearGradient id="cs-saree" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b0246a" />
          <stop offset="1" stopColor="#7d1550" />
        </linearGradient>
        <radialGradient id="cs-dosa" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#f7cf6b" />
          <stop offset="0.7" stopColor="#e5a23a" />
          <stop offset="1" stopColor="#b9701f" />
        </radialGradient>
        <linearGradient id="cs-tawa" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#55585e" />
          <stop offset="1" stopColor="#2b2d31" />
        </linearGradient>
      </defs>

      {/* Backdrop: warm arch with a marigold and mango-leaf toran */}
      <path d="M34 30 Q34 6 64 6 L236 6 Q266 6 266 30 L266 166 L34 166 Z" fill="url(#cs-glow)" />
      <g className="cs-garland">
      <path d="M50 14 Q150 40 250 14" stroke="#3f7d3a" strokeWidth="3" fill="none" />
      {Array.from({ length: 11 }, (_, i) => {
        const t = (i + 0.5) / 11;
        const x = 50 + 200 * t;
        const y = 14 + 52 * t * (1 - t);
        return i % 2 ? (
          <path key={i} d={`M${x} ${y} q-5 8 0 16 q5 -8 0 -16`} fill="#3f7d3a" />
        ) : (
          <circle key={i} cx={x} cy={y + 6} r="5" fill="#f0a43a" stroke="#d9822b" strokeWidth="1.5" />
        );
      })}
      </g>

      {/* ---- Chef ---- */}
      {/* long braid over the shoulder, with jasmine */}
      <path d="M92 92 Q80 120 88 152" stroke="#2b1d14" strokeWidth="11" fill="none" strokeLinecap="round" />
      {[100, 112, 124, 136].map((y) => (
        <path key={y} d={`M84 ${y} l8 5`} stroke="#1a110b" strokeWidth="2" />
      ))}
      <circle cx="88" cy="154" r="5" fill="#fffdf9" />
      <circle cx="94" cy="158" r="4" fill="#fffdf9" />

      {/* body: silk saree with a gold temple border, white apron */}
      <path d="M78 176 C78 132 96 112 124 110 C152 112 170 132 170 176 Z" fill="url(#cs-saree)" />
      <path d="M90 124 Q120 150 162 128" stroke="#f2b01e" strokeWidth="7" fill="none" />
      <path d="M90 124 Q120 150 162 128" stroke="#c97f0a" strokeWidth="1.5" strokeDasharray="3 3" fill="none" />
      <path d="M104 118 L144 118 L150 176 L98 176 Z" fill="#fffdf9" />
      <path d="M104 118 Q124 128 144 118" stroke="#e2c9a6" strokeWidth="2" fill="none" />
      <path d="M110 150 H138" stroke="#f0a43a" strokeWidth="3" strokeLinecap="round" />
      <text x="124" y="166" textAnchor="middle" fontSize="9" fontWeight="700" fill="#c2410c" fontFamily="Georgia, serif">
        PK
      </text>

      {/* neck */}
      <rect x="116" y="96" width="16" height="20" rx="7" fill="#b97a4f" />
      {/* gold necklace */}
      <path d="M112 112 Q124 124 136 112" stroke="#f2b01e" strokeWidth="3" fill="none" />
      <circle cx="124" cy="119" r="3" fill="#c0392b" stroke="#f2b01e" strokeWidth="1.5" />

      {/* ---- Head (gently tilts) ---- */}
      <g className="cs-head">
        {/* hair falling behind the face */}
        <path d="M88 80 Q82 30 124 30 Q166 30 160 80 Q160 96 154 104 Q146 110 140 100 L108 100 Q102 110 94 104 Q88 96 88 80 Z" fill="#2b1d14" />
        {/* jasmine gajra tucked behind */}
        {[
          [158, 50],
          [162, 58],
          [163, 66],
          [162, 74],
          [159, 82],
        ].map(([x, y]) => (
          <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" fill="#fffdf9" stroke="#efe6d6" strokeWidth="0.8" />
        ))}
        {/* jhumka earrings */}
        <g fill="#f2b01e">
          <circle cx="96" cy="80" r="2" />
          <path d="M91.5 82 Q96 79 100.5 82 L99.5 88 H92.5 Z" />
          <circle cx="94" cy="90" r="1.1" />
          <circle cx="96" cy="90.5" r="1.1" />
          <circle cx="98" cy="90" r="1.1" />
          <circle cx="152" cy="80" r="2" />
          <path d="M147.5 82 Q152 79 156.5 82 L155.5 88 H148.5 Z" />
          <circle cx="150" cy="90" r="1.1" />
          <circle cx="152" cy="90.5" r="1.1" />
          <circle cx="154" cy="90" r="1.1" />
        </g>
        {/* face: soft oval with a gentle chin */}
        <path d="M95 66 Q95 40 124 40 Q153 40 153 66 Q153 92 124 102 Q95 92 95 66 Z" fill="url(#cs-skin)" />
        {/* front hair with a centre parting and framing locks */}
        <path d="M124 35 Q96 35 92 72 Q99 49 122 46 Z" fill="#2b1d14" />
        <path d="M124 35 Q152 35 156 72 Q149 49 126 46 Z" fill="#2b1d14" />
        <path d="M95 62 Q91 80 97 96" stroke="#2b1d14" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M153 62 Q157 80 151 96" stroke="#2b1d14" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <path d="M103 42 Q111 37.5 119 38.5" stroke="#6b4a33" strokeWidth="1.8" fill="none" strokeLinecap="round" />
        {/* maang tikka on the parting, small bindi */}
        <path d="M124 35 V45" stroke="#f2b01e" strokeWidth="1.2" />
        <circle cx="124" cy="47.5" r="2.6" fill="#c0392b" stroke="#f2b01e" strokeWidth="1.3" />
        <circle cx="124" cy="58.5" r="1.7" fill="#c0392b" />
        {/* soft arched brows, set high */}
        <path d="M102 56 Q110 51.5 118 54.5" stroke="#3a2618" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        <path d="M130 54.5 Q138 51.5 146 56" stroke="#3a2618" strokeWidth="1.4" fill="none" strokeLinecap="round" />
        {/* big almond eyes with kajal and a small wing (they blink) */}
        <g className="cs-eye">
          <path d="M101.5 67 Q110.5 57 120 66 Q111 75 101.5 67 Z" fill="#fff" />
          <circle cx="111" cy="66.6" r="4.6" fill="#5a3218" />
          <circle cx="111" cy="66.6" r="2.2" fill="#1a0f08" />
          <circle cx="112.8" cy="64.8" r="1.4" fill="#fff" />
          <circle cx="109.6" cy="68.4" r="0.7" fill="#fff" opacity="0.8" />
          <path d="M97.8 64.4 L101 67 Q110.5 56.5 120.5 65.8" stroke="#1a0f08" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M102.5 68.6 Q111 73.4 119 67.6" stroke="#6b4530" strokeWidth="0.7" fill="none" />
        </g>
        <g className="cs-eye">
          <path d="M146.5 67 Q137.5 57 128 66 Q137 75 146.5 67 Z" fill="#fff" />
          <circle cx="137" cy="66.6" r="4.6" fill="#5a3218" />
          <circle cx="137" cy="66.6" r="2.2" fill="#1a0f08" />
          <circle cx="138.8" cy="64.8" r="1.4" fill="#fff" />
          <circle cx="135.6" cy="68.4" r="0.7" fill="#fff" opacity="0.8" />
          <path d="M150.2 64.4 L147 67 Q137.5 56.5 127.5 65.8" stroke="#1a0f08" strokeWidth="1.9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M145.5 68.6 Q137 73.4 129 67.6" stroke="#6b4530" strokeWidth="0.7" fill="none" />
        </g>
        {/* small nose with a gold stud */}
        <path d="M124 72 Q122.2 77.5 124.6 78.8" stroke="#a86b42" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <circle cx="121.6" cy="78" r="1.2" fill="#f2b01e" />
        {/* blush */}
        <ellipse cx="105" cy="80" rx="5.5" ry="3.2" fill="#ef8a7a" opacity="0.4" />
        <ellipse cx="143" cy="80" rx="5.5" ry="3.2" fill="#ef8a7a" opacity="0.4" />
        {/* rosy lips in a warm smile */}
        <path d="M114 84.5 Q124 96 134 84.5 Q124 87.6 114 84.5 Z" fill="#c4475f" />
        <path d="M116.5 85.6 Q124 88.6 131.5 85.6 Q124 90 116.5 85.6 Z" fill="#fff" />
        <path d="M114 84.5 Q119 82.6 124 84 Q129 82.6 134 84.5" stroke="#a8344b" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        <path d="M120.5 92.4 Q124 93.6 127.5 92.4" stroke="#ec9aa9" strokeWidth="1" fill="none" strokeLinecap="round" />

        {/* small tilted chef's hat */}
        <g transform="translate(0 4) rotate(-8 124 30) scale(0.88) translate(14 0)">
          <rect x="104" y="30" width="40" height="9" rx="3" fill="#fffdf9" stroke="#e2c9a6" strokeWidth="1.5" />
          <path
            d="M106 32 C94 31 92 14 105 12 C106 1 120 -2 124 6 C128 -2 142 1 143 12 C156 14 154 31 142 32 Z"
            fill="#fffdf9"
            stroke="#e2c9a6"
            strokeWidth="1.5"
          />
        </g>
      </g>


      {/* left arm raised, holding a spatula */}
      <path d="M90 134 Q70 120 70 98" stroke="#7d1550" strokeWidth="13" fill="none" strokeLinecap="round" />
      <g className="cs-wave">
        <path d="M70 90 L66 60" stroke="#7a4a1c" strokeWidth="4" strokeLinecap="round" />
        <rect x="57" y="44" width="16" height="18" rx="3" fill="#9aa3ab" stroke="#6f7880" strokeWidth="1.5" transform="rotate(-8 65 53)" />
        <circle cx="70" cy="94" r="7" fill="#d39466" />
      </g>

      {/* right arm stretched out, holding the dosa tawa */}
      <path d="M160 136 Q178 132 190 124" stroke="#7d1550" strokeWidth="13" fill="none" strokeLinecap="round" />
      <circle cx="193" cy="122" r="7" fill="#d39466" />
      <rect x="194" y="118" width="22" height="7" rx="3.5" fill="#3a2414" transform="rotate(-6 194 121)" />
      {/* tawa */}
      <ellipse cx="248" cy="118" rx="38" ry="11" fill="url(#cs-tawa)" />
      <ellipse cx="248" cy="115" rx="34" ry="8" fill="#3d4045" />
      {/* dosa on the tawa, lacy and golden */}
      <ellipse cx="248" cy="114" rx="29" ry="6" fill="url(#cs-dosa)" />
      <path d="M226 114 q22 -5 44 0" stroke="#b9701f" strokeWidth="1" fill="none" opacity="0.6" />
      {/* a second dosa flipping in the air */}
      <g className="cs-flip">
      <g transform="rotate(-18 246 74)">
        <ellipse cx="246" cy="74" rx="26" ry="9" fill="url(#cs-dosa)" />
        <circle cx="238" cy="72" r="2" fill="#b9701f" opacity="0.6" />
        <circle cx="252" cy="76" r="2.4" fill="#b9701f" opacity="0.6" />
        <circle cx="258" cy="71" r="1.6" fill="#b9701f" opacity="0.6" />
      </g>
      </g>
      <path d="M222 92 q-4 -8 2 -14 M272 96 q6 -6 2 -14" stroke="#f0a43a" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* steam */}
      <path className="cs-steam" d="M234 104 q-5 -7 0 -12" stroke="#fffdf9" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path className="cs-steam cs-steam-2" d="M248 106 q-5 -7 0 -12" stroke="#fffdf9" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path className="cs-steam cs-steam-3" d="M262 104 q-5 -7 0 -12" stroke="#fffdf9" strokeWidth="3" fill="none" strokeLinecap="round" />

      {/* ---- Counter ---- */}
      <rect x="14" y="172" width="272" height="13" rx="4" fill="#a8661c" />
      <rect x="14" y="185" width="272" height="28" rx="4" fill="#c98b5e" />
      <path d="M26 199 H274" stroke="#b97a4f" strokeWidth="2" strokeDasharray="10 8" />

      {/* banana leaf with a folded dosa */}
      <path d="M18 172 Q36 146 92 156 Q70 176 18 172 Z" fill="#3f7d3a" />
      <path d="M22 170 Q54 158 88 157" stroke="#6aa85f" strokeWidth="2" fill="none" />
      <path d="M30 166 L74 152 L70 166 Z" fill="url(#cs-dosa)" stroke="#b9701f" strokeWidth="1" />

      {/* chutneys and sambar */}
      <path d="M176 172 Q176 160 190 160 Q204 160 204 172 Z" fill="#c9852f" />
      <ellipse cx="190" cy="161" rx="13" ry="3.5" fill="#f4efe2" />
      <path d="M208 172 Q208 161 220 161 Q232 161 232 172 Z" fill="#c9852f" />
      <ellipse cx="220" cy="162" rx="11" ry="3" fill="#c0392b" />
      <path d="M236 172 Q236 161 248 161 Q260 161 260 172 Z" fill="#c9852f" />
      <ellipse cx="248" cy="162" rx="11" ry="3" fill="#5f9e4a" />
      <path d="M262 172 Q262 158 276 158 Q290 158 290 172 Z" fill="#7c3a5e" />
      <ellipse cx="276" cy="159" rx="13" ry="3.5" fill="#d9822b" />
    </svg>
  );
}
