import { Chess } from 'npm:chess.js@1.4.0';
import { createChessHandler } from './handler.mjs';

Deno.serve(createChessHandler(Chess, name => Deno.env.get(name) ?? (name === 'GAME_ALLOWED_ORIGINS' ? 'https://ryanmilesk.github.io' : undefined)));
