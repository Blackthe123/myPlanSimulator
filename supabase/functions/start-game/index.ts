// start-game: checks the nickname and opens a game session ({ op: 'start' }),
// then starts the server's clock for each challenge ({ op: 'begin' }).
import { handle } from '../_shared/http.js';
import { createGameServer } from '../_shared/game-server.js';
import { supabaseStore } from '../_shared/supabase-store.js';

const game = createGameServer(supabaseStore());
Deno.serve((req) => handle(req, game.startGame));
