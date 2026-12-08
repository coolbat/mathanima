// Display order of the template library. Plate numbers (the order of
// TEMPLATES) never change; this only decides what a visitor sees first.
// The first group are the strongest pictures, mixed across subjects; the last
// group are the sparse early sketches.
import { TEMPLATES } from './templates.js';

// The heart and the Christmas tree are what people search for most; the tree
// sits near the top for the season and can move down in January.
export const FEATURED = Object.freeze([
  'dragon', 'heart', 'christmas-tree', 'lorenz', 'black-hole', 'mandala', 'phoenix', 'hopf', 'galaxy', 'mesh-jelly',
  'barnsley-fern', 'rossler', 'feather', 'binary-vortex', 'times-circle', 'lotus-mandala', 'anemone',
]);
const MIDDLE = [
  'seedhead', 'galaxy-collision', 'collatz', 'epicycles', 'creature-kelp', 'breather', 'jellyfish', 'celestial-engine',
  'nebula', 'supernova', 'accretion', 'nautilus', 'fern', 'aurora', 'crescent', 'lissajous', 'spirograph', 'torusknot',
  'mobius', 'harmonograph',
];
const LAST = ['heartflower', 'ginkgo', 'interference', 'shoal', 'butterfly', 'lotus', 'dandelion', 'manta'];

export const DISPLAY_ORDER = Object.freeze([...FEATURED, ...MIDDLE, ...LAST]);
const rank = new Map(DISPLAY_ORDER.map((id, index) => [id, index]));
export const FEATURED_IDS = new Set(FEATURED);

/** Templates in display order; any template not listed yet goes last. */
export const ORDERED_TEMPLATES = Object.freeze([...TEMPLATES].sort((a, b) =>
  (rank.get(a.id) ?? 1e3 + TEMPLATES.indexOf(a)) - (rank.get(b.id) ?? 1e3 + TEMPLATES.indexOf(b))));
