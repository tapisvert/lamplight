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
};

export interface Shape {
  title: string;
  strength: number;  // push it takes to drive it off
  harm: number;      // what it does to the hearth when it gets in
  friend?: boolean;  // comes in at once when seen, and warms the hearth
  text: string;      // what happens when it is seen
  copies: number;
}

export const SHAPES: { [name: string]: Shape } = {
  moth: { title: 'Moth', strength: 1, harm: 1, text: '', copies: 9 },
  fox: { title: 'Fox', strength: 2, harm: 2, text: '', copies: 7 },
  crow: { title: 'Crow', strength: 2, harm: 1, text: 'Whoever sees it discards a card.', copies: 4 },
  echo: { title: 'Echo', strength: 1, harm: 1, text: 'Another shape steps out of the woods.', copies: 3 },
  wisp: { title: 'Wisp', strength: 1, harm: 1, text: 'All shapes still in the fog change places.', copies: 3 },
  gust: { title: 'Gust', strength: 0, harm: 1, text: 'Everybody discards a card. Then it is gone.', copies: 3 },
  hound: { title: 'Hound', strength: 5, harm: 4, text: 'Choose: the hearth loses 1, or everybody discards a card.', copies: 3 },
  child: { title: 'Lost child', strength: 0, harm: 0, friend: true, text: 'One player may burn a card from hand or discard.', copies: 2 },
  baker: { title: 'Baker', strength: 0, harm: 0, friend: true, text: 'Everybody draws a card.', copies: 2 },
};
