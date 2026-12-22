// The cards. Their names are what the host commits to and what the page looks
// up; everything a card does is in game.ts.
export interface Tool {
  title: string;
  cost: number;     // in light, 0 for the ones everybody starts with
  light: number;
  push: number;
  draw?: number;
  lend?: boolean;   // may be lent to whoever's turn it is
  text?: string;
  copies: number;   // in the market pile, or in each starting deck
}

export const TOOLS: { [name: string]: Tool } = {
  spark: { title: 'Spark', cost: 0, light: 1, push: 0, copies: 6 },
  stick: { title: 'Stick', cost: 0, light: 0, push: 1, copies: 3 },
  hand: { title: 'Helping hand', cost: 0, light: 0, push: 1, lend: true, copies: 1 },
  lantern: { title: 'Lantern', cost: 3, light: 2, push: 0, copies: 4 },
  whistle: { title: 'Whistle', cost: 2, light: 0, push: 1, draw: 1, copies: 3 },
  torch: { title: 'Torch', cost: 3, light: 1, push: 1, copies: 3 },
  broom: { title: 'Broom', cost: 4, light: 0, push: 3, copies: 4 },
  rope: { title: 'Rope', cost: 3, light: 0, push: 2, lend: true, copies: 4 },
  candle: { title: 'Candle', cost: 2, light: 1, push: 0, draw: 1, lend: true, copies: 4 },
  almanac: { title: 'Almanac', cost: 5, light: 0, push: 0, draw: 3, copies: 2 },
  bell: { title: 'Bell', cost: 3, light: 1, push: 0, text: 'everybody looks at one shape', copies: 3 },
  tinder: { title: 'Tinderbox', cost: 2, light: 1, push: 0, text: 'you may burn a card', copies: 4 },
};

// The woods come in three parts, each shuffled by itself, so the night gets
// worse as it goes on. The fox is a part of its own: one of them is somewhere
// in every night, and it may be the first to come.
export type Part = 'early' | 'late' | 'deep' | 'fox';

export interface Shape {
  title: string;
  part: Part;
  strength: number;  // push it takes to drive it off
  harm: number;      // what it does to the hearth when it gets in
  friend?: boolean;  // comes in at once when seen, and warms the hearth
  text: string;      // what happens when it is seen
  copies: number;
  art?: string;      // which picture, if not the one of its name
  lies?: boolean;    // shows somebody who looks at it alone another shape
  sits?: number;     // seen, it stays where it is for this many rounds
  leaves?: boolean;  // gone once it has been seen
  runs?: number;     // so many times it runs back into the woods when seen
  bites?: boolean;   // seen, it makes the shapes next to it worse
  gift?: number;     // what it brings the hearth when it is let in
}

// What a bite of the rabid fox does to a shape.
export const BITE = { strength: 2, harm: 3 };

export const SHAPES: { [name: string]: Shape } = {
  moth: { title: 'Moth', part: 'early', strength: 1, harm: 1, text: '', copies: 6 },
  hare: { title: 'Hare', part: 'early', strength: 1, harm: 1, text: 'It bolts and is gone.', leaves: true, copies: 3 },
  crow: { title: 'Crow', part: 'early', strength: 2, harm: 1, text: 'Whoever uncovered it discards a card.', copies: 3 },
  magpie: { title: 'Magpie', part: 'early', strength: 2, harm: 1, text: 'It snatches the dearest card from the market. Drive it off and the card is yours.', copies: 3 },
  baker: { title: 'Baker', part: 'early', strength: 0, harm: 0, friend: true, text: 'Everybody draws a card.', copies: 2 },
  child: { title: 'Lost child', part: 'early', strength: 0, harm: 0, friend: true, text: 'Everybody may burn a card.', copies: 2 },

  badger: { title: 'Badger', part: 'late', strength: 3, harm: 2, text: '', copies: 4 },
  echo: { title: 'Echo', part: 'late', strength: 1, harm: 1, text: 'Another shape steps out of the woods.', copies: 3 },
  wisp: { title: 'Wisp', part: 'late', strength: 1, harm: 1, text: 'All shapes still in the fog change places.', copies: 2 },
  gust: { title: 'Gust', part: 'late', strength: 0, harm: 1, text: 'Everybody discards a card. Then it is gone.', leaves: true, copies: 3 },
  boar: { title: 'Boar', part: 'late', strength: 3, harm: 2, text: 'It charges a step ahead and shoves whatever is in its way.', copies: 3 },
  shepherd: { title: 'Shepherd', part: 'late', strength: 0, harm: 0, friend: true, text: 'The nearest shape that stands in the light is driven off.', copies: 2 },

  hound: { title: 'Hound', part: 'deep', strength: 5, harm: 4, text: 'Choose: the hearth loses 1, or everybody discards a card.', copies: 3 },
  bear: { title: 'Bear', part: 'deep', strength: 6, harm: 3, text: '', copies: 2 },
  wolf: { title: 'Wolf', part: 'deep', strength: 4, harm: 3, text: 'It howls, and another shape steps out of the woods.', copies: 3 },
  shade: { title: 'Shade', part: 'deep', strength: 3, harm: 3, text: 'All the light in the pot goes out.', copies: 3 },
  storm: { title: 'Storm', part: 'deep', strength: 0, harm: 2, text: 'The hearth loses 1 and everybody discards a card. Then it is gone.', leaves: true, copies: 2 },

  // One of these is in every game. More can be added here without touching
  // anything else, but for a handler "see.<name>" if they do something new.
  liar: { title: 'Lying fox', part: 'fox', strength: 2, harm: 2, text: 'Whoever looked at it alone saw something else.', lies: true, copies: 1, art: 'fox' },
  thief: { title: 'Thieving fox', part: 'fox', strength: 2, harm: 2, text: 'It takes a random card out of your discard pile and leaves with it.', leaves: true, copies: 1, art: 'fox' },
  sitter: { title: 'Sitting fox', part: 'fox', strength: 2, harm: 2, text: 'It sits down where it is, and nothing gets past it until it gets up or is driven off.', sits: 2, copies: 1, art: 'fox' },
  tin: { title: 'Tin fox', part: 'fox', strength: 2, harm: 2, text: 'Its light shows every shape in the lane, and none of them does anything.', copies: 1, art: 'fox' },
  skittish: { title: 'Skittish fox', part: 'fox', strength: 2, harm: 2, text: 'The first three times anybody sees it, it runs back into the woods.', runs: 3, copies: 1, art: 'fox' },
  rabid: { title: 'Rabid fox', part: 'fox', strength: 2, harm: 2, text: `It bites the shapes right in front of it and behind it. They take ${BITE.strength} more push and do ${BITE.harm} more harm.`, bites: true, copies: 1, art: 'fox' },
  cold: { title: 'Cold fox', part: 'fox', strength: 2, harm: 0, text: 'Let it in past the doorstep, and it lays 2 on the hearth. Driven off, it brings nothing.', gift: 2, copies: 1, art: 'fox' },
};
