<template>
  <svg viewBox="0 0 320 206" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="page" x2="1" y2="1">
        <stop stop-color="white"/><stop offset="1" stop-color="#f5f7ff"/>
      </linearGradient>
      <linearGradient id="pointer" x2=".8" y2="1">
        <stop stop-color="#9387ff"/><stop offset="1" stop-color="#4835d7"/>
      </linearGradient>
      <linearGradient id="curve" x2="0" y2="1">
        <stop stop-color="#9b8aff" stop-opacity=".45"/><stop offset="1" stop-color="#9b8aff" stop-opacity="0"/>
      </linearGradient>
      <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.2" fill="#8780e7" opacity=".34"/></pattern>
      <pattern id="grid" width="13" height="13" patternUnits="userSpaceOnUse"><path d="M13 0H0V13" stroke="#dddff9"/></pattern>
    </defs>
    <rect x="28" y="16" width="274" height="174" fill="url(#dots)"/>
    <g transform="rotate(10 167 100)">
      <rect x="96" y="43" width="158" height="121" rx="13" fill="#978af6" opacity=".31"/>
      <rect x="96" y="40" width="158" height="121" rx="13" fill="#c6c4ff" stroke="#a5a1fa"/>
    </g>
    <g transform="rotate(-8 160 100)">
      <rect x="78" y="39" width="164" height="130" rx="14" fill="#7770d9" opacity=".2"/>
      <rect x="78" y="34" width="164" height="130" rx="14" fill="url(#page)" stroke="#b8bbf7" stroke-width="1.6"/>
      <rect x="93" y="70" width="134" height="78" rx="5" fill="url(#grid)"/>
      <text x="96" y="60" font-size="17" font-family="Cambria, Georgia, serif" font-style="italic" font-weight="bold" fill="#4a4396">y = x² − 4</text>
      <path d="M180 49h40m-40 8h27" stroke="#d6d9f6" stroke-width="4" stroke-linecap="round"/>
      <path d="M99 112h122m-61 31V74" stroke="#abaee0" stroke-width="1.3"/>
      <path d="M115 78Q160 191 205 78V146H115Z" fill="url(#curve)"/>
      <path d="M115 78Q160 191 205 78" stroke="#7463ed" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="131.8" cy="112" r="4.2" fill="#7064ea" stroke="white" stroke-width="1.5"/>
      <circle cx="188.2" cy="112" r="4.2" fill="#7064ea" stroke="white" stroke-width="1.5"/>
    </g>
    <g stroke="#6856ed" stroke-width="3.7" stroke-linecap="round">
      <path d="M60 55V34Q60 24 70 24H90M229 24H250Q260 24 260 34V55M60 144V165Q60 175 70 175H90M260 144V165Q260 175 250 175H229"/>
    </g>
    <path d="M215 127L266 152L245 158L258 181L245 188L232 164L218 181Z" fill="url(#pointer)" stroke="white" stroke-width="3.6" stroke-linejoin="round"/>
    <path d="M279 58Q281 76 296 77Q281 79 279 95Q276 79 261 77Q276 75 279 58" fill="#8e80fc"/>
    <path d="M42 89Q44 102 56 104Q44 106 42 119Q40 106 28 104Q40 102 42 89" fill="#25b9b1"/>
    <path d="M299 42v16m-8-8h16M33 144v10m-5-5h10" stroke="#a196fe" stroke-width="3" stroke-linecap="round"/>
  </svg>
</template>
