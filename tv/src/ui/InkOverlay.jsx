import { memo } from 'react';
import { inkPoints } from '../ink.js';

const Stroke = memo(function Stroke({ stroke }) {
  return (
    <polyline
      points={inkPoints(stroke.p)}
      fill="none"
      stroke={stroke.c}
      strokeWidth={`${stroke.w / 10}vh`}
      strokeLinecap="round"
      strokeLinejoin="round"
      vectorEffect="non-scaling-stroke"
    />
  );
});

/** The tablet's drawing, over whatever the TV is showing. Display only. */
export default function InkOverlay({ strokes }) {
  if (!strokes.length) return null;
  return (
    <svg className="ink-overlay" viewBox="0 0 10000 10000" preserveAspectRatio="none" aria-hidden="true">
      {strokes.map((s) => <Stroke key={s.id} stroke={s} />)}
    </svg>
  );
}
