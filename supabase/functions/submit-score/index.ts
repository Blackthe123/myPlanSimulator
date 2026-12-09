// submit-score: takes what the player did in one challenge, replays it against the rules,
// works out the points, and after the last challenge saves the score to the leaderboard.
import { handle } from '../_shared/http.js';
import { createGameServer } from '../_shared/game-server.js';
import { supabaseStore } from '../_shared/supabase-store.js';

const game = createGameServer(supabaseStore());
Deno.serve((req) => handle(req, game.submitScore));
