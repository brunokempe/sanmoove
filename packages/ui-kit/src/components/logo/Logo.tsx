import { useId } from 'react';
import {
  SYMBOL_CREASES,
  SYMBOL_SHAPES,
  TAGLINE_PATH,
  WORDMARK_SHAPES,
  type LogoShape,
} from './logo-paths.ts';

export type LogoVariant = 'symbol' | 'wordmark' | 'full';
export type LogoTone = 'brand' | 'mono';

export interface LogoProps {
  variant?: LogoVariant;
  /** `mono` pinta tudo com a cor do texto ao redor; use sobre fundos escuros. */
  tone?: LogoTone;
  /** Passe `null` quando a marca for só decorativa. */
  title?: string | null;
  className?: string;
}

const VIEW_BOXES: Record<LogoVariant, string> = {
  symbol: '1500 8 1101 797',
  wordmark: '4 1003 4092 401',
  full: '4 8 4092 1666',
};

export function Logo({
  variant = 'wordmark',
  tone = 'brand',
  title = 'SanMoove',
  className,
}: LogoProps) {
  const id = useId();
  const hasSymbol = variant !== 'wordmark';
  const hasWordmark = variant !== 'symbol';
  const accessibility = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true };

  return (
    <svg viewBox={VIEW_BOXES[variant]} className={className} {...accessibility}>
      {hasSymbol && <Shapes shapes={SYMBOL_SHAPES} idPrefix={`${id}s`} tone={tone} />}
      {hasSymbol &&
        tone === 'brand' &&
        SYMBOL_CREASES.map((shape) => <path key={shape.d} d={shape.d} fill="#fff" />)}
      {hasWordmark && <Shapes shapes={WORDMARK_SHAPES} idPrefix={`${id}w`} tone={tone} />}
      {variant === 'full' && (
        <path d={TAGLINE_PATH} fill={tone === 'mono' ? 'currentColor' : '#606062'} />
      )}
    </svg>
  );
}

function Shapes({
  shapes,
  idPrefix,
  tone,
}: {
  shapes: LogoShape[];
  idPrefix: string;
  tone: LogoTone;
}) {
  return shapes.map(({ d, gradient }, index) => {
    if (tone === 'mono' || !gradient)
      return <path key={d} d={d} fill="currentColor" fillRule="evenodd" />;
    const gradientId = `${idPrefix}${index}`;
    return (
      <g key={d}>
        <linearGradient
          id={gradientId}
          gradientUnits="userSpaceOnUse"
          x1={gradient.from[0]}
          y1={gradient.from[1]}
          x2={gradient.to[0]}
          y2={gradient.to[1]}
        >
          {gradient.stops.map(([offset, color]) => (
            <stop key={offset} offset={offset} stopColor={color} />
          ))}
        </linearGradient>
        <path d={d} fill={`url(#${gradientId})`} fillRule="evenodd" />
      </g>
    );
  });
}
