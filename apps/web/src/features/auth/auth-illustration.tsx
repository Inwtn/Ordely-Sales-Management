/**
 * Arte das telas de entrada, desenhada em SVG com traço de nanquim: a venda fechada no celular
 * vira o pedido, desce pelo tubo até a máquina que monta a lista de compras, as caixas saem
 * pela esteira e o dinheiro escorre até o banco. O drone que leva a entrega atravessa a divisa
 * com o formulário (AuthDrone).
 */

const INK = '#160a33';
const CREAM = '#f7efdf';
const LIME = '#c8f04a';
const PINK = '#ff5fa8';
const VIOLET = '#6c45e3';
const LILAC = '#a98bff';
const GOLD = '#ffd23f';

const ink = { stroke: INK, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;

/** Profundidade comum a todos os volumes, com a luz vindo de cima e da esquerda. */
const DX = 24;
const DY = -16;

type Tone = { front: string; top: string; side: string };

const KRAFT: Tone = { front: '#d9a066', top: '#efc48f', side: '#a8723c' };
const MACHINE: Tone = { front: '#ef5a86', top: '#ff93b2', side: '#b3315f' };
const ROOF: Tone = { front: '#3b2394', top: '#5838c0', side: '#2a176c' };

/** Volume visto de frente, com tampo e lateral direita. */
function Block({
  x,
  y,
  w,
  h,
  tone,
  d = 1,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  tone: Tone;
  d?: number;
}) {
  const dx = DX * d;
  const dy = DY * d;
  const side = `${x + w},${y} ${x + w + dx},${y + dy} ${x + w + dx},${y + h + dy} ${x + w},${y + h}`;
  return (
    <g {...ink} strokeWidth={3.5}>
      <polygon points={side} fill={tone.side} />
      <polygon points={side} fill="url(#auth-art-shade)" />
      <polygon
        points={`${x},${y} ${x + dx},${y + dy} ${x + w + dx},${y + dy} ${x + w},${y}`}
        fill={tone.top}
      />
      <rect x={x} y={y} width={w} height={h} fill={tone.front} />
    </g>
  );
}

/** Caixa de papelão com etiqueta de envio e código de barras. */
function Parcel({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const lx = x + w * 0.18;
  const ly = y + h * 0.3;
  const lw = w * 0.64;
  return (
    <g>
      <Block x={x} y={y} w={w} h={h} tone={KRAFT} d={0.9} />
      <rect x={x + w / 2 - 4} y={y} width={8} height={h * 0.3} fill="#c38a52" />
      <rect
        x={lx}
        y={ly}
        width={lw}
        height={h * 0.5}
        rx={2}
        fill="#fffaf0"
        {...ink}
        strokeWidth={2}
      />
      {[0, 3, 5, 9, 11, 14, 18, 20, 23].map((offset) => (
        <rect
          key={offset}
          x={lx + 4 + (offset / 24) * (lw - 8)}
          y={ly + h * 0.22}
          width={offset % 2 === 0 ? 2 : 1.2}
          height={h * 0.2}
          fill={INK}
        />
      ))}
      <rect x={lx + 4} y={ly + 4} width={lw * 0.5} height={3} rx={1.5} fill={INK} opacity={0.6} />
    </g>
  );
}

function Coin({ x, y, turn = 0 }: { x: number; y: number; turn?: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <ellipse rx={15} ry={15} fill="#e0a800" {...ink} strokeWidth={3} transform="translate(3 3)" />
      <ellipse rx={15} ry={15} fill={GOLD} {...ink} strokeWidth={3} />
      <text y={4.5} textAnchor="middle" fontSize={12} fontWeight={800} fill={INK}>
        R$
      </text>
    </g>
  );
}

function Note({ x, y, turn }: { x: number; y: number; turn: number }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect
        x={-26}
        y={-13}
        width={52}
        height={26}
        rx={3}
        fill="#8fdcaa"
        {...ink}
        strokeWidth={2.5}
      />
      <circle r={7} fill="none" stroke="#2f7a52" strokeWidth={2} />
      <rect x={-20} y={-8} width={8} height={3} fill="#2f7a52" />
    </g>
  );
}

function gearPath(r: number, tooth: number, teeth = 10) {
  const points: string[] = [];
  for (let n = 0; n < teeth * 2; n++) {
    const a0 = (n / (teeth * 2)) * Math.PI * 2;
    const a1 = ((n + 1) / (teeth * 2)) * Math.PI * 2;
    const radius = n % 2 === 0 ? r + tooth : r;
    points.push(
      `${(Math.cos(a0) * radius).toFixed(1)},${(Math.sin(a0) * radius).toFixed(1)}`,
      `${(Math.cos(a1) * radius).toFixed(1)},${(Math.sin(a1) * radius).toFixed(1)}`,
    );
  }
  return `M ${points.join(' L ')} Z`;
}

/** Ruído determinístico para as janelas acesas da cidade e as estrelas. */
function noise(n: number) {
  // Só operações inteiras: o servidor e o navegador chegam ao mesmo número, sem erro de hidratação.
  let h = Math.imul(Math.round(n * 1000) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Prédios ao fundo, de sobra para os lados: a arte encaixa pela altura e o resto aparece. */
const SKYLINE: [number, number, number][] = (() => {
  const list: [number, number, number][] = [];
  let x = -900;
  for (let n = 0; x < 1900; n++) {
    const w = 64 + Math.round(noise(n * 3.1) * 64);
    list.push([x, w, 450 + Math.round(noise(n * 7.7) * 250)]);
    x += w - 6;
  }
  return list;
})();

function Skyline() {
  return (
    <g>
      {SKYLINE.map(([x, w, top], b) => (
        <g key={x}>
          <rect x={x} y={top} width={w} height={1400 - top} fill="#2a1669" />
          {Array.from({ length: Math.floor((w - 12) / 18) }).flatMap((_, col) =>
            Array.from({ length: Math.floor((1300 - top) / 26) }).map((__, row) => {
              const lit = noise(b * 97 + col * 13 + row) > 0.72;
              if (!lit) return null;
              const hue = noise(b + col * 7 + row * 3);
              return (
                <rect
                  key={`${col}-${row}`}
                  x={x + 10 + col * 18}
                  y={top + 14 + row * 26}
                  width={7}
                  height={10}
                  fill={hue > 0.8 ? PINK : hue > 0.55 ? LIME : '#ffcf7a'}
                  opacity={0.55}
                />
              );
            }),
          )}
        </g>
      ))}
    </g>
  );
}

const STARS: [number, number, number][] = Array.from({ length: 90 }, (_, n) => [
  Math.round(-900 + noise(n * 1.7) * 2800),
  Math.round(-600 + noise(n * 4.3) * 1050),
  Math.round((1.2 + noise(n * 9.1) * 1.2) * 10) / 10,
]);

const TUBE = 'M 548 452 C 610 432, 650 470, 632 540';
const TAIL = 'M 0 0 C 26 8, 30 54, 16 84 C 10 98, 20 112, 34 104';

export function AuthIllustration({ label }: { label: string }) {
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox="-40 -50 1000 1260"
      preserveAspectRatio="xMidYMax meet"
      overflow="visible"
      className="absolute inset-0 h-full w-full"
      fontFamily="inherit"
    >
      <defs>
        <linearGradient
          id="auth-art-sky"
          gradientUnits="userSpaceOnUse"
          x1="0"
          y1="-300"
          x2="0"
          y2="1200"
        >
          <stop offset="0" stopColor="#24115e" />
          <stop offset="1" stopColor="#140838" />
        </linearGradient>
        <pattern id="auth-art-dots" width="9" height="9" patternUnits="userSpaceOnUse">
          <circle cx="4.5" cy="4.5" r="1.4" fill="#ffffff" opacity="0.12" />
        </pattern>
        <pattern id="auth-art-shade" width="6" height="6" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="1.3" fill={INK} opacity="0.35" />
        </pattern>
        <clipPath id="auth-art-moon">
          <circle cx="770" cy="170" r="112" />
        </clipPath>
        <clipPath id="auth-art-window">
          <circle cx="600" cy="790" r="40" />
        </clipPath>
        {/* Treme o traço como caneta na mão. */}
        <filter id="auth-art-wobble">
          <feTurbulence type="turbulence" baseFrequency="0.014" numOctaves="1" seed="7" />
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
          .auth-art-gear { transform-box: fill-box; transform-origin: center; animation: auth-art-spin 9s linear infinite; }
          .auth-art-tail { transform-box: fill-box; transform-origin: 0 0; animation: auth-art-sway 3.2s ease-in-out infinite; }
          @keyframes auth-art-spin { to { transform: rotate(360deg); } }
          @keyframes auth-art-sway { 50% { transform: rotate(7deg); } }
          @media (prefers-reduced-motion: reduce) {
            .auth-art-gear, .auth-art-tail { animation: none; }
          }
        `}</style>
      </defs>

      <rect x="-1500" y="-1600" width="4000" height="3000" fill="url(#auth-art-sky)" />
      <rect x="-1500" y="-1600" width="4000" height="3000" fill="url(#auth-art-dots)" />
      {STARS.map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={CREAM} opacity={0.85} />
      ))}

      {/* Lua com a sombra em retícula. */}
      <circle cx="770" cy="170" r="112" fill={CREAM} />
      <g clipPath="url(#auth-art-moon)">
        <circle cx="828" cy="214" r="112" fill="url(#auth-art-shade)" />
        <circle cx="730" cy="140" r="22" fill="#eadcc0" />
        <circle cx="800" cy="226" r="14" fill="#eadcc0" />
        <circle cx="810" cy="110" r="9" fill="#eadcc0" />
      </g>
      <circle cx="770" cy="170" r="112" fill="none" stroke={INK} strokeWidth={4} />

      <Skyline />
      <rect x="-1500" y="1150" width="4000" height="400" fill="#1b0e4a" />

      <g filter="url(#auth-art-wobble)">
        {/* Celular com a venda fechada na conversa. */}
        <g transform="translate(-20 40) rotate(-12)">
          <rect
            x="16"
            y="12"
            width="330"
            height="620"
            rx="46"
            fill="#2c1673"
            {...ink}
            strokeWidth={4}
          />
          <rect width="330" height="620" rx="46" fill={VIOLET} {...ink} strokeWidth={4} />
          <rect
            x="18"
            y="60"
            width="294"
            height="520"
            rx="24"
            fill="#f7f1ff"
            {...ink}
            strokeWidth={3}
          />
          <path
            d="M 18 124 L 18 84 Q 18 60 42 60 L 288 60 Q 312 60 312 84 L 312 124 Z"
            fill="#4b2bb0"
            {...ink}
            strokeWidth={3}
          />
          <rect x="135" y="26" width="60" height="12" rx="6" fill={INK} />
          <circle cx="58" cy="92" r="18" fill="#ffb4d4" {...ink} strokeWidth={2.5} />
          <path d="M 46 104 Q 58 90 70 104" fill="#ff86bd" />
          <circle cx="58" cy="88" r="7" fill="#ff86bd" />
          <text x="86" y="90" fontSize="19" fontWeight="700" fill={CREAM}>
            Camila
          </text>
          <text x="86" y="109" fontSize="15" fill="#cbbcff">
            online
          </text>

          <rect
            x="34"
            y="140"
            width="236"
            height="40"
            rx="14"
            fill="#fff"
            {...ink}
            strokeWidth={2.5}
          />
          <text x="48" y="165" fontSize="18" fontWeight="700" fill={INK}>
            tem o fone bluetooth?
          </text>

          <rect
            x="130"
            y="194"
            width="166"
            height="152"
            rx="14"
            fill="#e3f8b5"
            {...ink}
            strokeWidth={2.5}
          />
          <rect
            x="142"
            y="206"
            width="142"
            height="80"
            rx="10"
            fill="#fff"
            {...ink}
            strokeWidth={2}
          />
          <path d="M 194 266 C 194 230, 232 230, 232 266" fill="none" {...ink} strokeWidth={6} />
          <rect
            x="185"
            y="254"
            width="17"
            height="27"
            rx="7"
            fill={VIOLET}
            {...ink}
            strokeWidth={2.5}
          />
          <rect
            x="224"
            y="254"
            width="17"
            height="27"
            rx="7"
            fill={VIOLET}
            {...ink}
            strokeWidth={2.5}
          />
          <text x="142" y="308" fontSize="17" fontWeight="700" fill={INK}>
            Fone bluetooth
          </text>
          <text x="142" y="329" fontSize="17" fontWeight="700" fill="#4b2bb0">
            R$ 189,90
          </text>

          <rect
            x="34"
            y="362"
            width="172"
            height="40"
            rx="14"
            fill="#fff"
            {...ink}
            strokeWidth={2.5}
          />
          <text x="48" y="387" fontSize="18" fontWeight="700" fill={INK}>
            fecho 2 então
          </text>
          <rect
            x="176"
            y="416"
            width="120"
            height="40"
            rx="14"
            fill="#e3f8b5"
            {...ink}
            strokeWidth={2.5}
          />
          <text x="190" y="441" fontSize="18" fontWeight="700" fill={INK}>
            fechado!
          </text>
          <rect
            x="70"
            y="474"
            width="190"
            height="30"
            rx="15"
            fill="#ffd6e8"
            {...ink}
            strokeWidth={2}
          />
          <text x="165" y="494" textAnchor="middle" fontSize="15" fontWeight="700" fill={INK}>
            Pedido #125 criado
          </text>
          <rect
            x="30"
            y="528"
            width="236"
            height="36"
            rx="18"
            fill="#fff"
            {...ink}
            strokeWidth={2}
          />
          <circle cx="284" cy="546" r="15" fill={VIOLET} {...ink} strokeWidth={2} />
          <path
            d="M 278 546 L 291 546 M 286 540 L 291 546 L 286 552"
            fill="none"
            stroke="#fff"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* O pedido salta do celular para o tubo. */}
        <path
          d="M 360 470 L 392 466 M 352 492 L 380 490 M 366 514 L 388 512"
          {...ink}
          strokeWidth={3}
        />
        <g transform="translate(398 428) rotate(8)">
          <rect
            x="6"
            y="6"
            width="178"
            height="72"
            rx="10"
            fill="#b3315f"
            {...ink}
            strokeWidth={3}
          />
          <rect width="178" height="72" rx="10" fill={PINK} {...ink} strokeWidth={3} />
          <text x="14" y="30" fontSize="20" fontWeight="800" fill="#fff">
            Pedido #125
          </text>
          <text x="14" y="52" fontSize="15" fontWeight="600" fill="#fff">
            2× Fone bluetooth
          </text>
          <rect x="14" y="60" width="60" height="5" rx="2.5" fill="#fff" opacity={0.6} />
        </g>

        {/* Tubo de vidro até a máquina. */}
        <path d={TUBE} fill="none" stroke={INK} strokeWidth={50} strokeLinecap="butt" />
        <path d={TUBE} fill="none" stroke="#4a33a6" strokeWidth={42} strokeLinecap="butt" />
        <path
          d="M 556 440 C 606 424, 640 452, 636 500"
          fill="none"
          stroke="#fff"
          strokeWidth={4}
          opacity={0.5}
          strokeLinecap="round"
        />
        <ellipse
          cx="548"
          cy="452"
          rx="12"
          ry="30"
          fill="#2a176c"
          {...ink}
          strokeWidth={4}
          transform="rotate(-16 548 452)"
        />

        {/* Prédio onde a máquina fica, seguindo para a direita além do quadro. */}
        <Block x={470} y={930} w={1200} h={340} tone={ROOF} />
        {Array.from({ length: 15 }).flatMap((_, col) =>
          Array.from({ length: 3 }).map((__, row) => (
            <rect
              key={`${col}-${row}`}
              x={500 + col * 76}
              y={980 + row * 70}
              width={34}
              height={40}
              fill={noise(col * 5 + row) > 0.6 ? '#ffcf7a' : '#1b0e4a'}
              {...ink}
              strokeWidth={3}
            />
          )),
        )}
        <path d="M 470 948 L 1670 948" stroke={INK} strokeWidth={3} />

        {/* A máquina da lista de compras. */}
        <Block x={540} y={560} w={250} h={370} tone={MACHINE} />
        <rect x="612" y="528" width="34" height="30" fill="#8b86a8" {...ink} strokeWidth={3} />
        <ellipse cx="629" cy="528" rx="17" ry="6" fill="#bdb8d6" {...ink} strokeWidth={3} />
        <rect
          x="560"
          y="584"
          width="176"
          height="112"
          rx="8"
          fill="#1b0e4a"
          {...ink}
          strokeWidth={3.5}
        />
        <text x="572" y="607" fontSize="14" fontWeight="800" letterSpacing="1.2" fill={LIME}>
          LISTA DE COMPRAS
        </text>
        {[
          ['Fone bluetooth', '6 un.'],
          ['Smartwatch', '4 un.'],
          ['Controle', '2 un.'],
        ].map(([item, qty], row) => (
          <g key={item}>
            <path
              d={`M 572 ${614 + row * 26} L 726 ${614 + row * 26}`}
              stroke="#3a2a7a"
              strokeWidth={1.5}
            />
            <text x="572" y={632 + row * 26} fontSize="15" fill={CREAM}>
              {item}
            </text>
            <text
              x="726"
              y={632 + row * 26}
              textAnchor="end"
              fontSize="15"
              fontWeight="700"
              fill={CREAM}
            >
              {qty}
            </text>
          </g>
        ))}
        {[610, 660].map((cy, n) => (
          <g key={cy}>
            <circle cx="762" cy={cy} r="16" fill={CREAM} {...ink} strokeWidth={3} />
            <path d={`M 762 ${cy} L ${n ? 752 : 771} ${cy - 10}`} {...ink} strokeWidth={2.5} />
            <circle cx="762" cy={cy} r="2.5" fill={INK} />
          </g>
        ))}
        <circle cx="600" cy="790" r="48" fill="#b3315f" {...ink} strokeWidth={3.5} />
        <circle cx="600" cy="790" r="40" fill="#1b0e4a" {...ink} strokeWidth={3} />
        {[740, 756, 772, 788, 804, 820].map((y) => (
          <path key={y} d={`M 672 ${y} L 770 ${y}`} {...ink} strokeWidth={4} />
        ))}
        {[
          [552, 572],
          [778, 572],
          [552, 918],
          [778, 918],
          [552, 745],
          [778, 745],
        ].map(([cx, cy]) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r={3.5}
            fill="#ffc1d4"
            {...ink}
            strokeWidth={2}
          />
        ))}
        <rect x="560" y="860" width="76" height="16" rx="4" fill={INK} />

        {/* Esteira saindo pela lateral, com as caixas da compra. */}
        <Block x={812} y={808} w={900} h={20} tone={ROOF} d={0.6} />
        {Array.from({ length: 22 }, (_, n) => 830 + n * 40).map((cx) => (
          <circle key={cx} cx={cx} cy={818} r={5} fill="#8b86a8" {...ink} strokeWidth={2} />
        ))}
        <path
          d="M 840 828 L 840 930 M 950 828 L 950 930 M 1100 828 L 1100 930 M 1250 828 L 1250 930"
          {...ink}
          strokeWidth={6}
        />
        <Parcel x={826} y={752} w={56} h={56} />
        <Parcel x={902} y={744} w={64} h={64} />
        <Parcel x={1000} y={750} w={58} h={58} />
        <Parcel x={1090} y={740} w={68} h={68} />

        {/* Calha do dinheiro até o banco. */}
        <polygon
          points="560,862 560,890 372,980 372,952"
          fill="#b3315f"
          {...ink}
          strokeWidth={3.5}
        />
        <polygon
          points="560,862 584,846 396,936 372,952"
          fill="#ff93b2"
          {...ink}
          strokeWidth={3.5}
        />
        <Coin x={520} y={872} turn={-25} />
        <Coin x={466} y={898} turn={-25} />
        <Coin x={412} y={924} turn={-25} />
        <Note x={480} y={830} turn={-18} />
        <Note x={420} y={1010} turn={24} />

        {/* O banco. */}
        <rect x="24" y="1000" width="412" height="130" fill="#1b0e4a" {...ink} strokeWidth={3.5} />
        <circle cx="230" cy="1068" r="52" fill="#8b86a8" {...ink} strokeWidth={3.5} />
        <circle cx="230" cy="1068" r="36" fill="none" {...ink} strokeWidth={3} />
        <path d="M 230 1040 L 230 1096 M 202 1068 L 258 1068" {...ink} strokeWidth={4} />
        {[40, 120, 296, 376].map((x) => (
          <g key={x}>
            <rect x={x} y="1000" width="46" height="128" fill={CREAM} {...ink} strokeWidth={3.5} />
            <rect x={x + 24} y="1000" width="22" height="128" fill="url(#auth-art-shade)" />
            <path
              d={`M ${x + 12} 1006 L ${x + 12} 1122 M ${x + 23} 1006 L ${x + 23} 1122 M ${x + 34} 1006 L ${x + 34} 1122`}
              stroke="#cdbf9f"
              strokeWidth={2}
            />
          </g>
        ))}
        <rect x="8" y="962" width="444" height="40" fill={CREAM} {...ink} strokeWidth={3.5} />
        <text
          x="230"
          y="991"
          textAnchor="middle"
          fontSize="24"
          fontWeight="800"
          letterSpacing="8"
          fill={INK}
        >
          BANCO
        </text>
        <polygon points="0,962 230,890 460,962" fill={CREAM} {...ink} strokeWidth={3.5} />
        <polygon points="60,952 230,902 400,952" fill="none" stroke="#cdbf9f" strokeWidth={2.5} />
        <circle cx="230" cy="934" r="12" fill={GOLD} {...ink} strokeWidth={2.5} />
        <rect x="0" y="1128" width="460" height="24" fill="#e6dac3" {...ink} strokeWidth={3.5} />
        <rect x="-10" y="1152" width="480" height="60" fill="#d4c6aa" {...ink} strokeWidth={3.5} />
      </g>

      {/* Engrenagem girando atrás da janela redonda. */}
      <g clipPath="url(#auth-art-window)">
        <g transform="translate(600 790)">
          <path
            className="auth-art-gear"
            d={gearPath(24, 8)}
            fill={LIME}
            {...ink}
            strokeWidth={3}
          />
        </g>
        <circle cx="600" cy="790" r="7" fill={INK} />
        <path
          d="M 570 770 Q 585 756 604 754"
          fill="none"
          stroke="#fff"
          strokeWidth={3}
          opacity={0.5}
          strokeLinecap="round"
        />
      </g>

      {/* O gato da casa, de olho em tudo em cima da máquina. */}
      <g filter="url(#auth-art-wobble)">
        <g transform="translate(786 548)">
          <g className="auth-art-tail">
            <path d={TAIL} fill="none" stroke={INK} strokeWidth={18} strokeLinecap="round" />
            <path d={TAIL} fill="none" stroke="#f29a44" strokeWidth={10} strokeLinecap="round" />
            <path
              d="M 22 40 L 30 38 M 20 62 L 28 64 M 16 84 L 24 88"
              stroke="#b8621c"
              strokeWidth={3}
              strokeLinecap="round"
            />
          </g>
        </g>
        <path
          d="M 724 552 C 716 504, 734 482, 758 480 C 782 482, 798 504, 792 552 Z"
          fill="#f29a44"
          {...ink}
          strokeWidth={3.5}
        />
        <path
          d="M 734 506 Q 744 512 740 524 M 782 506 Q 772 512 776 524 M 752 530 Q 758 540 764 530"
          fill="none"
          stroke="#b8621c"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <path
          d="M 744 546 Q 750 538 756 546 M 762 546 Q 768 538 774 546"
          fill="none"
          {...ink}
          strokeWidth={2.5}
        />
        <path d="M 738 462 L 734 428 L 756 448 Z" fill="#f29a44" {...ink} strokeWidth={3} />
        <path d="M 780 462 L 784 428 L 762 448 Z" fill="#f29a44" {...ink} strokeWidth={3} />
        <path d="M 739 456 L 737 438 L 749 449 Z M 779 456 L 781 438 L 769 449 Z" fill="#ffb4d4" />
        <ellipse cx="759" cy="468" rx="28" ry="24" fill="#f29a44" {...ink} strokeWidth={3.5} />
        <path
          d="M 750 446 L 752 456 M 759 444 L 759 455 M 768 446 L 766 456"
          stroke="#b8621c"
          strokeWidth={3}
          strokeLinecap="round"
        />
        <path
          d="M 742 466 Q 749 459 756 466 Q 749 471 742 466 Z"
          fill={LIME}
          {...ink}
          strokeWidth={2}
        />
        <path
          d="M 762 466 Q 769 459 776 466 Q 769 471 762 466 Z"
          fill={LIME}
          {...ink}
          strokeWidth={2}
        />
        <ellipse cx="749" cy="465.5" rx="1.3" ry="3.4" fill={INK} />
        <ellipse cx="769" cy="465.5" rx="1.3" ry="3.4" fill={INK} />
        <path d="M 756 476 L 762 476 L 759 480 Z" fill={PINK} {...ink} strokeWidth={1.5} />
        <path
          d="M 759 480 Q 755 485 751 483 M 759 480 Q 763 485 767 483"
          fill="none"
          {...ink}
          strokeWidth={1.8}
        />
        <path
          d="M 740 476 L 718 472 M 740 481 L 719 484 M 778 476 L 800 472 M 778 481 L 799 484"
          stroke={CREAM}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </g>

      <rect
        x="-1000"
        y="-900"
        width="3000"
        height="2300"
        filter="url(#auth-art-grain)"
        opacity="0.16"
      />
    </svg>
  );
}

/**
 * Drone levando a entrega, sobre a divisa entre a arte e o formulário: a arte "sai" do painel.
 * Decorativo; o texto da arte já está no rótulo de AuthIllustration. Usa o padrão de sombra
 * definido em AuthIllustration, que está sempre na página quando o drone aparece.
 */
export function AuthDrone({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 280 210" aria-hidden className={className} fontFamily="inherit">
      <defs>
        <filter id="auth-drone-wobble">
          <feTurbulence type="turbulence" baseFrequency="0.014" numOctaves="1" seed="5" />
          <feDisplacementMap in="SourceGraphic" scale="5" />
        </filter>
        <style>{`
          .auth-drone { animation: auth-drone-hover 3.6s ease-in-out infinite; }
          .auth-drone-rotor { transform-box: fill-box; transform-origin: center; animation: auth-drone-blur 0.12s linear infinite alternate; }
          @keyframes auth-drone-hover { 50% { transform: translate(6px, -10px); } }
          @keyframes auth-drone-blur { to { transform: scaleX(0.55); } }
          @media (prefers-reduced-motion: reduce) {
            .auth-drone, .auth-drone-rotor { animation: none; }
          }
        `}</style>
      </defs>
      <g className="auth-drone">
        <g filter="url(#auth-drone-wobble)">
          <path
            d="M 4 70 L 62 70 M 18 96 L 70 96 M 0 122 L 58 122"
            stroke={CREAM}
            strokeWidth={4}
            strokeLinecap="round"
            opacity={0.7}
          />
          <path d="M 120 64 L 118 98 M 180 64 L 182 98" {...ink} strokeWidth={5} />
          <Parcel x={112} y={98} w={74} h={68} />
          <path d="M 96 40 L 80 28 M 204 40 L 220 28" {...ink} strokeWidth={6} />
          <rect
            x="96"
            y="34"
            width="108"
            height="32"
            rx="12"
            fill={VIOLET}
            {...ink}
            strokeWidth={3.5}
          />
          <rect x="96" y="34" width="108" height="12" rx="6" fill={LILAC} opacity={0.6} />
          <circle cx="150" cy="70" r="9" fill="#1b0e4a" {...ink} strokeWidth={3} />
          <circle cx="152" cy="68" r="3" fill={LIME} />
          <rect x="74" y="18" width="12" height="12" fill="#8b86a8" {...ink} strokeWidth={2.5} />
          <rect x="214" y="18" width="12" height="12" fill="#8b86a8" {...ink} strokeWidth={2.5} />
          <ellipse
            className="auth-drone-rotor"
            cx="80"
            cy="16"
            rx="42"
            ry="6"
            fill={LILAC}
            opacity={0.75}
            {...ink}
            strokeWidth={2.5}
          />
          <ellipse
            className="auth-drone-rotor"
            cx="220"
            cy="16"
            rx="42"
            ry="6"
            fill={LILAC}
            opacity={0.75}
            {...ink}
            strokeWidth={2.5}
          />
        </g>
      </g>
    </svg>
  );
}
