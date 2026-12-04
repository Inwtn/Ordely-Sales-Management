/**
 * Arte do painel lateral das telas de entrada, desenhada à mão em SVG: a conversa de venda sai
 * do celular como um cupom, entra na máquina, o dinheiro cai no cofrinho e os pedidos saem
 * andando como caixas. Traço de nanquim tremido e grão de papel para não parecer gerada.
 */

const INK = '#160a33';
const CREAM = '#fff4e0';
const PINK = '#ff5fa8';
const LIME = '#c8f04a';
const ORANGE = '#ff9a3d';
const VIOLET = '#6c45e3';
const LILAC = '#a98bff';
const GOLD = '#ffd23f';

const line = { stroke: INK, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

function Star({ x, y, r = 12, fill = LIME }: { x: number; y: number; r?: number; fill?: string }) {
  const k = r * 0.28;
  return (
    <path
      d={`M ${x} ${y - r} L ${x + k} ${y - k} L ${x + r} ${y} L ${x + k} ${y + k} L ${x} ${y + r} L ${x - k} ${y + k} L ${x - r} ${y} L ${x - k} ${y - k} Z`}
      fill={fill}
      {...line}
      strokeWidth={3}
    />
  );
}

/** Caixa de pedido com pernas e olhos, andando para a direita. */
function Walker({
  x,
  y,
  size,
  fill,
  delay,
}: {
  x: number;
  y: number;
  size: number;
  fill: string;
  delay: number;
}) {
  const top = y - size * 0.9 - 26;
  return (
    <g className="auth-art-walk" style={{ animationDelay: `${delay}s` }}>
      <path
        d={`M ${x - size * 0.2} ${y - 26} L ${x - size * 0.32} ${y}`}
        {...line}
        strokeWidth={6}
      />
      <path
        d={`M ${x + size * 0.2} ${y - 26} L ${x + size * 0.34} ${y - 4}`}
        {...line}
        strokeWidth={6}
      />
      <rect
        x={x - size / 2}
        y={top}
        width={size}
        height={size * 0.9}
        rx={6}
        fill={fill}
        {...line}
        strokeWidth={5}
      />
      <rect x={x - 5} y={top} width={10} height={size * 0.9} fill={CREAM} opacity={0.7} />
      <circle
        cx={x + size * 0.08}
        cy={top + size * 0.32}
        r={7}
        fill="#fff"
        {...line}
        strokeWidth={3}
      />
      <circle
        cx={x + size * 0.3}
        cy={top + size * 0.32}
        r={7}
        fill="#fff"
        {...line}
        strokeWidth={3}
      />
      <circle cx={x + size * 0.11} cy={top + size * 0.33} r={3} fill={INK} />
      <circle cx={x + size * 0.33} cy={top + size * 0.33} r={3} fill={INK} />
      <path
        d={`M ${x + size * 0.12} ${top + size * 0.55} q 8 7 16 0`}
        fill="none"
        {...line}
        strokeWidth={3}
      />
    </g>
  );
}

function Coin({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <circle r={17} fill={GOLD} {...line} strokeWidth={4} />
      <circle r={10} fill="none" stroke="#e0a800" strokeWidth={3} />
      <text y={5} textAnchor="middle" fontSize={13} fontWeight={800} fill={INK}>
        R$
      </text>
    </g>
  );
}

/** Engrenagem de oito dentes centrada na origem. */
function gearPath(r: number, tooth: number) {
  const points: string[] = [];
  for (let n = 0; n < 16; n++) {
    const a0 = (n / 16) * Math.PI * 2;
    const a1 = ((n + 1) / 16) * Math.PI * 2;
    const radius = n % 2 === 0 ? r + tooth : r;
    points.push(
      `${(Math.cos(a0) * radius).toFixed(1)},${(Math.sin(a0) * radius).toFixed(1)}`,
      `${(Math.cos(a1) * radius).toFixed(1)},${(Math.sin(a1) * radius).toFixed(1)}`,
    );
  }
  return `M ${points.join(' L ')} Z`;
}

const TICKET = 'M 290 600 C 300 720, 430 740, 470 650 C 505 570, 580 520, 640 575';
const GROUND =
  'M 0 975 C 180 925, 360 965, 520 945 C 700 920, 840 965, 960 935 L 960 1200 L 0 1200 Z';

export function AuthIllustration({ label }: { label: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="0 0 960 1200"
      preserveAspectRatio="xMidYMid slice"
      className="absolute inset-0 h-full w-full"
      fontFamily="inherit"
    >
      <defs>
        <linearGradient id="auth-art-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2c1470" />
          <stop offset="1" stopColor="#1a0c45" />
        </linearGradient>
        <pattern id="auth-art-dots" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="1.8" fill="#ffffff" opacity="0.14" />
        </pattern>
        <clipPath id="auth-art-window">
          <circle cx="615" cy="730" r="44" />
        </clipPath>
        {/* Treme o traço como caneta na mão. */}
        <filter id="auth-art-wobble">
          <feTurbulence type="turbulence" baseFrequency="0.018" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="5" />
        </filter>
        <filter id="auth-art-grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 0.6 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <style>{`
          .auth-art-gear { transform-box: fill-box; transform-origin: center; animation: auth-art-spin 7s linear infinite; }
          .auth-art-ufo { animation: auth-art-hover 4s ease-in-out infinite; }
          .auth-art-walk { animation: auth-art-bob 0.5s ease-in-out infinite alternate; }
          @keyframes auth-art-spin { to { transform: rotate(360deg); } }
          @keyframes auth-art-hover { 50% { transform: translateY(-14px); } }
          @keyframes auth-art-bob { to { transform: translateY(-6px); } }
          @media (prefers-reduced-motion: reduce) {
            .auth-art-gear, .auth-art-ufo, .auth-art-walk { animation: none; }
          }
        `}</style>
      </defs>

      <rect width="960" height="1200" fill="url(#auth-art-sky)" />
      <rect width="960" height="1200" fill="url(#auth-art-dots)" opacity="0.5" />

      <g filter="url(#auth-art-wobble)">
        {/* Lua com uma encomenda pousada nela. */}
        <circle cx="830" cy="190" r="95" fill={CREAM} {...line} strokeWidth={6} />
        <circle cx="800" cy="215" r="20" fill="#f3d9b0" {...line} strokeWidth={3} />
        <circle cx="865" cy="245" r="12" fill="#f3d9b0" {...line} strokeWidth={3} />
        <circle cx="868" cy="160" r="9" fill="#f3d9b0" {...line} strokeWidth={3} />
        <rect
          x="790"
          y="72"
          width="40"
          height="30"
          rx="4"
          fill={ORANGE}
          {...line}
          strokeWidth={4}
          transform="rotate(-8 810 87)"
        />
        <path d="M 838 92 L 846 40" {...line} strokeWidth={4} />
        <path d="M 846 40 L 880 48 L 846 60 Z" fill={PINK} {...line} strokeWidth={3} />

        {/* Nuvem e rabiscos do céu. */}
        <path
          d="M 290 200 a 28 28 0 0 1 40 -32 a 36 36 0 0 1 64 8 a 26 26 0 0 1 14 42 Z"
          fill="#c9b8ff"
          {...line}
          strokeWidth={5}
        />
        <path
          d="M 860 470 q 12 -16 24 0 t 24 0 t 24 0"
          fill="none"
          stroke={LIME}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <path
          d="M 60 900 q 12 -16 24 0 t 24 0"
          fill="none"
          stroke={PINK}
          strokeWidth={6}
          strokeLinecap="round"
        />
        <Star x={90} y={140} r={16} />
        <Star x={460} y={70} r={11} fill={PINK} />
        <Star x={925} y={620} r={13} />
        <Star x={430} y={470} r={10} fill={CREAM} />
        <Star x={70} y={700} r={12} fill={PINK} />
        {[
          [220, 80],
          [700, 330],
          [380, 300],
          [930, 360],
          [40, 470],
          [480, 1150],
        ].map(([cx, cy]) => (
          <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={4} fill={CREAM} />
        ))}

        {/* Chão. */}
        <path d={GROUND} fill="#4b25b8" {...line} strokeWidth={6} />
        <path d={GROUND} fill="url(#auth-art-dots)" />

        {/* Celular com a conversa da venda. */}
        <g transform="translate(110 250) rotate(-10)">
          <rect width="210" height="380" rx="32" fill={VIOLET} {...line} strokeWidth={6} />
          <rect
            x="14"
            y="40"
            width="182"
            height="300"
            rx="16"
            fill={CREAM}
            {...line}
            strokeWidth={4}
          />
          <rect x="80" y="16" width="50" height="10" rx="5" fill={INK} />
          <rect
            x="26"
            y="60"
            width="122"
            height="38"
            rx="18"
            fill="#fff"
            {...line}
            strokeWidth={3}
          />
          <text x="40" y="85" fontSize="17" fontWeight="600" fill={INK}>
            tem o fone?
          </text>
          <rect
            x="66"
            y="110"
            width="118"
            height="38"
            rx="18"
            fill={LIME}
            {...line}
            strokeWidth={3}
          />
          <text x="80" y="135" fontSize="17" fontWeight="600" fill={INK}>
            tenho 2 un.
          </text>
          <rect
            x="26"
            y="160"
            width="124"
            height="38"
            rx="18"
            fill="#fff"
            {...line}
            strokeWidth={3}
          />
          <text x="40" y="185" fontSize="17" fontWeight="600" fill={INK}>
            quero os 2!
          </text>
          <rect
            x="26"
            y="216"
            width="158"
            height="96"
            rx="12"
            fill={PINK}
            {...line}
            strokeWidth={3}
          />
          <text x="40" y="246" fontSize="18" fontWeight="800" fill="#fff">
            Pedido #125
          </text>
          <rect x="40" y="262" width="112" height="9" rx="4.5" fill="#fff" opacity="0.85" />
          <rect x="40" y="282" width="76" height="9" rx="4.5" fill="#fff" opacity="0.85" />
        </g>

        {/* O cupom da conversa descendo até o funil. */}
        <path d={TICKET} fill="none" stroke={INK} strokeWidth="42" strokeLinecap="round" />
        <path d={TICKET} fill="none" stroke={CREAM} strokeWidth="32" strokeLinecap="round" />
        <path d={TICKET} fill="none" stroke="#b9a6f5" strokeWidth="3" strokeDasharray="14 10" />

        {/* A máquina. */}
        <path d="M 535 825 L 515 825" {...line} strokeWidth={6} />
        <rect
          x="540"
          y="640"
          width="240"
          height="300"
          rx="22"
          fill={PINK}
          {...line}
          strokeWidth={6}
        />
        <path d="M 540 560 L 740 560 L 690 645 L 590 645 Z" fill={LIME} {...line} strokeWidth={6} />
        <ellipse cx="640" cy="560" rx="100" ry="16" fill="#9fca24" {...line} strokeWidth={5} />
        <circle cx="615" cy="730" r="46" fill="#2a1570" {...line} strokeWidth={5} />
        <rect x="680" y="690" width="80" height="56" rx="8" fill={INK} {...line} strokeWidth={4} />
        <polyline
          points="688,735 700,722 712,730 726,708 740,716 752,700"
          fill="none"
          stroke={LIME}
          strokeWidth={4}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <circle cx="700" cy="790" r="14" fill={CREAM} {...line} strokeWidth={4} />
        <path d="M 700 790 L 708 780" {...line} strokeWidth={3} />
        <circle cx="740" cy="790" r="14" fill={CREAM} {...line} strokeWidth={4} />
        <path d="M 740 790 L 730 781" {...line} strokeWidth={3} />
        <rect x="560" y="812" width="12" height="28" rx="4" fill={INK} />
        <path
          d="M 700 940 L 700 872 Q 730 850 760 872 L 760 940 Z"
          fill={INK}
          {...line}
          strokeWidth={5}
        />
        {/* Alavanca. */}
        <path d="M 780 760 L 852 702" {...line} strokeWidth={9} />
        <circle cx="780" cy="760" r="11" fill={LILAC} {...line} strokeWidth={4} />
        <circle cx="856" cy="698" r="17" fill={LIME} {...line} strokeWidth={5} />

        {/* Gato entregador cochilando em cima da máquina. */}
        <path
          d="M 795 632 C 838 632, 845 588, 818 576"
          fill="none"
          stroke={INK}
          strokeWidth={17}
          strokeLinecap="round"
        />
        <path
          d="M 795 632 C 838 632, 845 588, 818 576"
          fill="none"
          stroke={ORANGE}
          strokeWidth={9}
          strokeLinecap="round"
        />
        <path
          d="M 735 642 C 728 592, 745 572, 765 572 C 785 572, 802 592, 795 642 Z"
          fill={ORANGE}
          {...line}
          strokeWidth={5}
        />
        <path d="M 746 544 L 743 514 L 762 532 Z" fill={ORANGE} {...line} strokeWidth={4} />
        <path d="M 784 544 L 787 514 L 768 532 Z" fill={ORANGE} {...line} strokeWidth={4} />
        <circle cx="765" cy="556" r="25" fill={ORANGE} {...line} strokeWidth={5} />
        <path d="M 752 534 C 754 520, 776 520, 778 534 Z" fill={VIOLET} {...line} strokeWidth={4} />
        <path d="M 776 534 L 794 538" {...line} strokeWidth={4} />
        <path
          d="M 750 558 q 5 -5 10 0 M 770 558 q 5 -5 10 0"
          fill="none"
          {...line}
          strokeWidth={3}
        />
        <circle cx="765" cy="567" r="3.5" fill={PINK} />
        <path
          d="M 735 566 L 720 562 M 735 572 L 721 576 M 795 566 L 810 562 M 795 572 L 809 576"
          {...line}
          strokeWidth={2}
        />
        <text x="802" y="520" fontSize="22" fontWeight="800" fill={CREAM}>
          z
        </text>
        <text x="822" y="496" fontSize="16" fontWeight="800" fill={CREAM}>
          z
        </text>

        {/* Moedas caindo no cofrinho. */}
        <path
          d="M 515 825 Q 380 760 245 920"
          fill="none"
          stroke={GOLD}
          strokeWidth={3}
          strokeDasharray="4 12"
          strokeLinecap="round"
        />
        <Coin x={470} y={792} turn={-20} />
        <Coin x={385} y={790} turn={10} />
        <Coin x={305} y={835} turn={-12} />
        <path d="M 120 992 q -26 -6 -18 -24 q 8 -14 22 -2" fill="none" {...line} strokeWidth={5} />
        <rect
          x="150"
          y="1036"
          width="22"
          height="30"
          rx="6"
          fill={PINK}
          {...line}
          strokeWidth={5}
        />
        <rect
          x="228"
          y="1036"
          width="22"
          height="30"
          rx="6"
          fill={PINK}
          {...line}
          strokeWidth={5}
        />
        <ellipse cx="200" cy="1000" rx="82" ry="58" fill={PINK} {...line} strokeWidth={6} />
        <path d="M 226 952 L 250 922 L 258 958 Z" fill={PINK} {...line} strokeWidth={4} />
        <ellipse cx="278" cy="1004" rx="18" ry="22" fill="#ff86bd" {...line} strokeWidth={4} />
        <circle cx="273" cy="1000" r="3" fill={INK} />
        <circle cx="283" cy="1008" r="3" fill={INK} />
        <circle cx="244" cy="984" r="5" fill={INK} />
        <rect x="178" y="944" width="44" height="9" rx="4.5" fill={INK} />
      </g>

      {/* Disco voador levando uma encomenda. */}
      <g className="auth-art-ufo">
        <g filter="url(#auth-art-wobble)" transform="translate(560 130)">
          <path d="M -40 20 L 40 20 L 95 215 L -95 215 Z" fill={LIME} opacity="0.22" />
          <path d="M -12 150 L -18 178 M 12 150 L 18 178" {...line} strokeWidth={5} />
          <rect
            x="-32"
            y="104"
            width="64"
            height="50"
            rx="5"
            fill={ORANGE}
            {...line}
            strokeWidth={5}
          />
          <rect x="-5" y="104" width="10" height="50" fill={CREAM} opacity="0.7" />
          <path d="M -46 -6 A 46 40 0 0 1 46 -6 Z" fill="#dff7a0" {...line} strokeWidth={5} />
          <ellipse rx="92" ry="26" fill={LILAC} {...line} strokeWidth={5} />
          {[-56, -20, 20, 56].map((x) => (
            <circle key={x} cx={x} cy={6} r={6} fill={PINK} {...line} strokeWidth={2.5} />
          ))}
        </g>
      </g>

      {/* Engrenagem girando na janela da máquina. */}
      <g clipPath="url(#auth-art-window)">
        <g transform="translate(615 730)">
          <path
            className="auth-art-gear"
            d={gearPath(30, 10)}
            fill={LIME}
            {...line}
            strokeWidth={4}
          />
        </g>
        <circle cx="615" cy="730" r="8" fill={INK} />
      </g>

      {/* Pedidos atendidos saindo da máquina por conta própria. */}
      <g filter="url(#auth-art-wobble)">
        <Walker x={655} y={1060} size={66} fill={ORANGE} delay={0} />
        <Walker x={790} y={1030} size={56} fill={LILAC} delay={0.25} />
        <Walker x={905} y={1090} size={50} fill={ORANGE} delay={0.1} />
      </g>

      <rect width="960" height="1200" filter="url(#auth-art-grain)" opacity="0.18" />
    </svg>
  );
}
