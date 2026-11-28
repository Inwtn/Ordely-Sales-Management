import {
  Bricolage_Grotesque,
  Instrument_Sans,
  JetBrains_Mono,
  Newsreader,
  Schibsted_Grotesk,
} from 'next/font/google';
import type { ReactNode } from 'react';
import './directions.css';

const schibsted = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-schibsted' });
const jetbrains = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jetbrains' });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage' });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader' });
const instrument = Instrument_Sans({ subsets: ['latin'], variable: '--font-instrument' });

export default function DirectionsLayout({ children }: { children: ReactNode }) {
  const fonts = [schibsted, jetbrains, bricolage, newsreader, instrument];
  return <div className={fonts.map((font) => font.variable).join(' ')}>{children}</div>;
}
