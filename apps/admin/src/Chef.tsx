/** A friendly chef illustration for Parvathi's Kitchen, drawn inline so no image file is needed. */
export function Chef({ size = 160, title = "Parvathi's Kitchen chef" }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" role="img" aria-label={title}>
      <title>{title}</title>
      {/* warm halo */}
      <circle cx="100" cy="108" r="88" fill="#fde6cf" />
      <circle cx="100" cy="108" r="88" fill="none" stroke="#f0a43a" strokeWidth="3" strokeDasharray="2 8" strokeLinecap="round" />

      {/* chef coat */}
      <path d="M44 196 C46 160 64 144 100 144 C136 144 154 160 156 196 Z" fill="#fffdf9" stroke="#e2c9a6" strokeWidth="2" />
      <path d="M100 146 L100 196" stroke="#e2c9a6" strokeWidth="2" />
      <circle cx="90" cy="164" r="3.2" fill="#d35f13" />
      <circle cx="90" cy="182" r="3.2" fill="#d35f13" />
      <circle cx="110" cy="164" r="3.2" fill="#d35f13" />
      <circle cx="110" cy="182" r="3.2" fill="#d35f13" />

      {/* neck scarf */}
      <path d="M78 144 Q100 160 122 144 L116 156 Q100 166 84 156 Z" fill="#c2410c" />
      <path d="M100 158 L92 176 L100 172 L108 176 Z" fill="#a9470a" />

      {/* neck and face */}
      <rect x="90" y="124" width="20" height="22" rx="8" fill="#c98b5e" />
      <ellipse cx="100" cy="104" rx="34" ry="36" fill="#d99a6c" />
      {/* hair at the sides */}
      <path d="M66 96 Q66 74 82 70 L80 92 Z" fill="#2b1d14" />
      <path d="M134 96 Q134 74 118 70 L120 92 Z" fill="#2b1d14" />
      {/* ears */}
      <ellipse cx="66" cy="106" rx="6" ry="9" fill="#c98b5e" />
      <ellipse cx="134" cy="106" rx="6" ry="9" fill="#c98b5e" />
      {/* earrings */}
      <circle cx="66" cy="118" r="3" fill="#f0a43a" />
      <circle cx="134" cy="118" r="3" fill="#f0a43a" />
      {/* bindi */}
      <circle cx="100" cy="86" r="3.2" fill="#c0392b" />
      {/* eyes */}
      <path d="M82 100 Q87 95 92 100" stroke="#2b1d14" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M108 100 Q113 95 118 100" stroke="#2b1d14" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* cheeks */}
      <circle cx="80" cy="114" r="6" fill="#e8806a" opacity="0.45" />
      <circle cx="120" cy="114" r="6" fill="#e8806a" opacity="0.45" />
      {/* smile */}
      <path d="M88 118 Q100 130 112 118" stroke="#7a2e1a" strokeWidth="3.2" fill="#fff" strokeLinecap="round" strokeLinejoin="round" />

      {/* chef hat */}
      <rect x="70" y="58" width="60" height="16" rx="4" fill="#fffdf9" stroke="#e2c9a6" strokeWidth="2" />
      <path
        d="M72 60 C56 58 52 34 70 30 C72 14 92 10 100 22 C108 10 128 14 130 30 C148 34 144 58 128 60 Z"
        fill="#fffdf9"
        stroke="#e2c9a6"
        strokeWidth="2"
      />
      <path d="M86 58 L88 40 M100 58 L100 36 M114 58 L112 40" stroke="#f0dcc0" strokeWidth="2" strokeLinecap="round" />

      {/* ladle */}
      <g transform="rotate(-24 160 150)">
        <rect x="156" y="96" width="7" height="62" rx="3.5" fill="#a9470a" />
        <path d="M144 156 Q159 180 175 156 Z" fill="#9aa3ab" stroke="#6f7880" strokeWidth="2" />
      </g>
      {/* steam */}
      <path d="M170 60 q-6 -8 0 -16 q6 -8 0 -16" stroke="#f0a43a" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M182 72 q-5 -7 0 -14 q5 -7 0 -14" stroke="#f0a43a" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.55" />
    </svg>
  );
}
