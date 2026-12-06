// Root of the TV kiosk app. Subscribes to the box (box.js), folds presenter frames into the view
// state (kioskState.js), and shows the idle screen, the idle loop (the box's own images and videos,
// screens/Signage.jsx) or the presented project's chapter.
// Screens are display-only: every change comes from the tablet through the relay.
import { useEffect, useMemo, useReducer, useState } from 'react';
import { useDevice, useProject, useRelayFrames, useSignage } from './box.js';
import { buildChapters } from './chapters.js';
import { hostBridge, toHost } from './host.js';
import { initialView, viewReducer } from './kioskState.js';
import Brochure from './screens/Brochure.jsx';
import Home from './screens/Home.jsx';
import Idle, { connectPin } from './screens/Idle.jsx';
import Inventory from './screens/Inventory.jsx';
import Location from './screens/Location.jsx';
import MasterPlan from './screens/MasterPlan.jsx';
import Renders from './screens/Renders.jsx';
import Signage from './screens/Signage.jsx';
import VR from './screens/VR.jsx';
import Walkthrough from './screens/Walkthrough.jsx';
import { TABLET_GONE_MS, tabletMissing } from './tabletLink.js';
import { inkReducer } from './ink.js';
import { Empty, Loading } from './ui/Chrome.jsx';
import InkOverlay from './ui/InkOverlay.jsx';

const SCREENS = { home: Home, renders: Renders, inventory: Inventory, brochure: Brochure, vr: VR, walkthrough: Walkthrough, location: Location, masterplan: MasterPlan };

/** How long the idle screen (name, network, what's on the TV) shows before the idle loop takes over. */
const IDLE_LOOP_AFTER_MS = 30_000;

/** True once the TV has been idle (nothing presented) for IDLE_LOOP_AFTER_MS; false again the moment something is presented. */
function useIdleFor(idle, ms) {
  const [elapsed, setElapsed] = useState(false);
  useEffect(() => {
    if (!idle) { setElapsed(false); return undefined; }
    const t = setTimeout(() => setElapsed(true), ms);
    return () => clearTimeout(t);
  }, [idle, ms]);
  return idle && elapsed;
}

/** The presented project: one chapter screen at a time, remounted (`key`) when the chapter changes. */
function Kiosk({ data, kiosk, status }) {
  const chapters = useMemo(() => buildChapters(data), [data]);
  const chapter = SCREENS[kiosk.chapter] ? kiosk.chapter : 'home';
  const Screen = SCREENS[chapter];
  const meta = chapters.find((c) => c.id === chapter) ?? null;
  return (
    <div className="kiosk" key={chapter}>
      <Screen data={data} s={kiosk[chapter] ?? {}} kiosk={kiosk} chapters={chapters} meta={meta} status={status} />
    </div>
  );
}

export default function App() {
  const { status, identify, contentTick, connected } = useDevice();
  const [view, dispatch] = useReducer(viewReducer, initialView);
  const [ink, inkDispatch] = useReducer(inkReducer, []);
  useRelayFrames(dispatch, inkDispatch);
  const signage = useSignage();
  // Host bridge: the subscriptions above are in place; ask for status and the last command/state.
  useEffect(() => { if (hostBridge) toHost({ t: 'ready' }); }, []);
  const project = useProject(view.mode === 'present' ? view.slug : null, contentTick);
  // Parse the 3D site model as soon as a presentation starts, so Inventory opens on a drawn scene
  // (QA NFR-03: first frame within 2 s) instead of downloading and parsing it on open.
  const presentingSlug = view.mode === 'present' ? view.slug : null;
  useEffect(() => {
    if (!presentingSlug) return undefined;
    const t = setTimeout(() => {
      Promise.all([import('./scene3d/model.js'), import('./ui/Scene3D.jsx')])
        .then(([m, ui]) => m.preloadModel(ui.SITE_MODEL)).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [presentingSlug]);

  // The idle loop: a paired TV with screen content plays it whenever nothing is presented. An
  // unpaired TV keeps showing its pairing code.
  // The tablet left: show the QR so another one can connect. The view is kept, so if the same
  // tablet comes back its replayed state puts the presentation back where it was.
  const tabletGone = useIdleFor(view.mode === 'present' && tabletMissing(status), TABLET_GONE_MS);
  const presenting = view.mode === 'present' && !tabletGone;
  const idleLong = useIdleFor(!presenting, IDLE_LOOP_AFTER_MS);
  // A drawing never outlives the presentation it was made on.
  useEffect(() => { if (!presenting) inkDispatch({ ink: 'clear' }); }, [presenting]);
  useEffect(() => { inkDispatch({ ink: 'clear' }); }, [view.slug]);

  let body;
  if (!presenting) {
    body = idleLong && status?.claimed && signage.items.length
      ? (
        <>
          <Signage signage={signage} />
          {status.qr_data_uri ? (
            <div className="signage-qr">
              <img src={status.qr_data_uri} alt="Connect a tablet" />
              <span>Scan to connect</span>
              {connectPin(status.device_id) ? <span className="signage-pin">PIN {connectPin(status.device_id)}</span> : null}
            </div>
          ) : null}
        </>
      )
      : <Idle status={status} connected={connected} />;
  } else if (project.state === 'ready') {
    body = <Kiosk data={project.data} kiosk={view.kiosk} status={status} />;
  } else if (project.state === 'missing') {
    body = (
      <Empty title="Not on this TV yet">
        “{view.slug}” hasn’t been downloaded to this TV. Assign the project to this TV in the CRM; it will be ready after the next sync.
      </Empty>
    );
  } else if (project.state === 'error') {
    body = <Empty title="Couldn’t open this project">{project.error}</Empty>;
  } else {
    body = <Loading label="Opening experience" />;
  }

  return (
    <div className="app">
      {body}
      {presenting ? <InkOverlay strokes={ink} /> : null}
      {identify ? (
        <div className="identify">
          <div className="identify-card">
            <div className="kicker">THIS TV</div>
            <div className="identify-name">{identify.name || 'Unnamed TV'}</div>
            <div className="identify-id">Device {identify.device_id}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
