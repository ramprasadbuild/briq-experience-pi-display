/** How long a tablet may be away (a Wi-Fi blip, a quick app switch) before the TV offers its QR again. */
export const TABLET_GONE_MS = 15_000;

/** True when no tablet is connected to this TV. A presentation arriving through the cloud room has none by design. */
export function tabletMissing(status) {
  const relay = status?.relay;
  return !!relay && relay.presenters === 0 && relay.source !== 'cloud';
}
