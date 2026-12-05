// The letter rain: what falls, and how often. Weights follow English letter
// frequency with vowels boosted, so real words stay findable in the stack.
import { pickWeighted } from './random.js';

const TABLE = [
  ['E', 12], ['A', 10], ['I', 9], ['O', 8], ['N', 6], ['R', 6], ['T', 6],
  ['L', 5], ['S', 5], ['U', 4], ['D', 4], ['G', 3], ['B', 2], ['C', 2],
  ['M', 2], ['P', 2], ['F', 2], ['H', 2], ['Y', 2], ['W', 2], ['K', 1],
  ['V', 1], ['J', 1], ['X', 1], ['Z', 1], ['Q', 1],
];

export const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);

/** Draw one letter from the weighted bag. */
export function drawLetter(rng) {
  return pickWeighted(rng, TABLE);
}

/** Vowels rain amber, consonants rain teal: the colour tells the player what a tile is. */
export function isVowel(letter) {
  return VOWELS.has(letter);
}
