const TABS = ['details', 'plan', 'dimensions', 'vaastu', 'balcony'];

/** The Explore tab the tablet has open, only while on a unit. Anything unknown shows nothing. */
export const exploreTab = (s) => (s?.level === 'unit' && TABS.includes(s.explore_tab) ? s.explore_tab : null);
