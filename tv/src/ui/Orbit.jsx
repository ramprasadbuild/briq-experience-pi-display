import { useEffect, useRef } from 'react';
import { createOrbit } from '../orbit/viewer.js';

/**
 * The Inventory aerial as a 360° turn (render pack `aerial.orbit`), following the tablet: the frame
 * it has turned to and the tower it has zoomed into come from the kiosk state. Not interactive —
 * the presenter turns it on the tablet, which draws the same viewer (bundled as orbit.js).
 */
export default function Orbit({ data, frame, focus, area, labels = true }) {
  const el = useRef(null);
  const orbit = useRef(null);
  useEffect(() => {
    orbit.current = createOrbit(el.current, { interactive: false, labelScale: 1.35 });
    return () => { orbit.current?.destroy(); orbit.current = null; };
  }, []);
  const framesKey = JSON.stringify([data.frames, data.sharp, data.size, data.camera]);
  const towersKey = JSON.stringify(data.towers);
  const loaded = useRef('');
  useEffect(() => {
    if (!orbit.current) return;
    if (loaded.current !== framesKey) { loaded.current = framesKey; orbit.current.setState({ frame }); orbit.current.setData(data); }
    else orbit.current.setTowers(data.towers);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [framesKey, towersKey]);
  const stateKey = JSON.stringify({ frame, focus, area, labels });
  useEffect(() => { orbit.current?.setState(JSON.parse(stateKey)); }, [stateKey]);
  return <div ref={el} className="inv-fill" />;
}
