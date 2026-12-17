// Chess.js is injected so the same validation is exercised by local tests.
export function validateChessMove(Chess, history, player, move) {
  if (!Array.isArray(history) || history.length >= 2048 ||
      typeof move !== 'string' || !/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(move)) return null;
  const chess = new Chess();
  const parse = value => ({ from:value.slice(0,2), to:value.slice(2,4), promotion:value[4] });
  try {
    for (const entry of history) chess.move(parse(entry));
    if (chess.isGameOver() || chess.turn() !== (player === 1 ? 'w' : 'b')) return null;
    const played = chess.move(parse(move));
    const canonical = played.from + played.to + (played.promotion || '');
    if (move !== canonical) return null;
    return { move:canonical, result:chess.isCheckmate() ? player : chess.isDraw() ? 0 : null };
  } catch {
    return null;
  }
}
