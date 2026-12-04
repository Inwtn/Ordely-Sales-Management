import { useId } from 'react';
import { messages } from '@/messages/pt-BR';

/** Símbolo da marca, o mesmo desenho de docs/brand/ordely-symbol.svg. */
export function BrandMark({ size = 22, animated = false }: { size?: number; animated?: boolean }) {
  // Vários símbolos na mesma página: cada um precisa dos próprios degradês.
  const id = useId();
  return (
    <svg
      width={size}
      height={size}
      viewBox="60 28 965 965"
      aria-hidden
      className={animated ? 'brand-mark-building shrink-0' : 'shrink-0'}
    >
      <defs>
        <linearGradient
          id={`${id}-top`}
          gradientUnits="userSpaceOnUse"
          x1="860"
          y1="70"
          x2="90"
          y2="620"
        >
          <stop offset="0" stopColor="#9A78EE" />
          <stop offset="0.5" stopColor="#8159EB" />
          <stop offset="1" stopColor="#5629E1" />
        </linearGradient>
        <linearGradient
          id={`${id}-side`}
          gradientUnits="userSpaceOnUse"
          x1="940"
          y1="225"
          x2="780"
          y2="900"
        >
          <stop offset="0" stopColor="#431FBC" />
          <stop offset="0.17" stopColor="#7246EA" />
          <stop offset="0.52" stopColor="#6437E7" />
          <stop offset="1" stopColor="#4520BF" />
        </linearGradient>
        <linearGradient
          id={`${id}-base`}
          gradientUnits="userSpaceOnUse"
          x1="100"
          y1="900"
          x2="660"
          y2="720"
        >
          <stop offset="0" stopColor="#8E67ED" />
          <stop offset="1" stopColor="#7348EA" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${id}-base)`}
        d="M62 951 L195 697 Q224 642 286 642 L634 642 Q662 642 678 626 L690 640 L530 898 L305 898 Q262 899 200 916 L80 960 Q56 970 62 951 Z"
      />
      <path
        fill={`url(#${id}-side)`}
        d="M865 220 Q940 219 980 250 Q1025 290 1025 350 L1025 552 Q1025 574 1015 595 L906 826 Q872 898 782 898 L529 898 L678 628 Q688 618 694 603 Z"
      />
      <path
        fill={`url(#${id}-top)`}
        d="M62 636 L62 446 Q62 406 82 374 L250 121 Q292 55 372 55 L742 55 Q804 55 842 98 L978 250 Q936 222 865 222 Q820 221 775 234 Q720 250 668 250 L490 250 Q456 250 434 272 Q422 285 412 302 L80 628 Q62 650 62 636 Z"
      />
    </svg>
  );
}

export function Brand() {
  return (
    <span translate="no" className="flex items-center gap-2 text-[22px] tracking-[-0.035em]">
      <BrandMark size={30} />
      <span className="font-bold">
        {messages.brand}
        <sup className="ml-0.5 text-[8px] tracking-normal">™</sup>
      </span>
    </span>
  );
}
