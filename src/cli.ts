#!/usr/bin/env node
import { hostMain } from '@tapisvert/tapis';
import { lamplight, type Night, NIGHTS } from './game.ts';

await hostMain(
  (v) => {
    if (!Object.hasOwn(NIGHTS, v.night as string)) throw new Error(`--night is one of ${Object.keys(NIGHTS).join(', ')}`);
    return lamplight(v.night as Night);
  },
  {
    id: 'lamplight',
    web: { title: 'Lamplight', module: new URL(import.meta.url.endsWith('.ts') ? './web.ts' : './web.js', import.meta.url) },
    extra: { night: { type: 'string', default: 'calm' } },
    extraHelp: '  --night N       calm (default), dark or moonless; the players can change it in the lobby',
  },
);
