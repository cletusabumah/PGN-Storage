# PGN Storage

Stores text in the moves of legal chess games, and recovers it from the moves alone. It is a small
app that runs entirely in your browser.

**Try it: https://cletusabumah.github.io/PGN-Storage/**

The letter `A` is `01000001`. In the opening position `0100` stands for e4, and after e4 `0001` stands
for Nh6, so `A` becomes `1. e4 Nh6`.

## Install, run and test

You need [Node.js](https://nodejs.org) 22.12 or newer (version 22, 24 or 26).

```sh
git clone https://github.com/cletusabumah/PGN-Storage.git
cd PGN-Storage
npm install
```

```sh
npm run dev      # start the app, then open http://localhost:5173
npm test         # run every test once
npm run build    # type-check and build into dist/
npm run preview  # serve that build at http://localhost:4173
```

Once it is installed, nothing needs the internet. The app makes no network requests.

Every change to `main` is published to the address above, as long as the tests pass.

## Using it

- **Encode**: type or paste text, then copy or download the PGN.
- **Decode**: paste or upload a PGN to get the text back.

Both tabs replay the games. Step with Back and Forward or the ← and → keys, press Play, drag the
slider, or click any move. Each step shows the bits of the move, how many legal moves there were, and
the full mapping. The current move and its bits are highlighted in yellow. The move list also shows
which character each bit belongs to.

## How a move carries bits

Before every ply (a single move by White or Black):

1. List the n legal moves as UCI strings (`e2e4`, `e7e8q`) and sort them in descending order.
2. Keep the first M = 2^k of them, where k = floor(log2(n)).
3. Number those moves 0, M-1, 1, M-2, 2, M-3 and so on, and write each number with k bits.
4. Read the next k bits of the message and play the move with that number.

The opening position has 20 legal moves, so 16 of them are used and each carries 4 bits. Reading down
the columns:

```
h2h4 0000    g1h3 0010    e2e4 0100    c2c4 0110
h2h3 1111    g1f3 1101    e2e3 1011    c2c3 1001
g2g4 0001    f2f4 0011    d2d4 0101    b2b4 0111
g2g3 1110    f2f3 1100    d2d3 1010    b2b3 1000

unused: b1c3 b1a3 a2a4 a2a3
```

A forced move carries no bits. If the message runs out partway through a move, zeros fill the rest.
If a game ends first, the message carries on in a new game, even in the middle of a byte.

The decoder rebuilds the same mapping from the moves. It joins the bits of all games, checks that any
incomplete last byte is all zeros, drops it, and reads the rest as strict UTF-8.

## Details worth knowing

- **When a game ends.** The encoder follows chess.js: checkmate, stalemate, insufficient material,
  threefold repetition, or fifty moves without a capture or a pawn move. The decoder does not depend
  on this rule, so it also reads games that carry on after a possible draw.
- **What the PGN holds.** For each game a title such as `[Game 1]`, the moves, and the result that marks
  where the game ends. The message and its length appear nowhere but in the moves. The titles are not
  standard PGN, so some other chess programs need them removed. Standard PGN headers and files without
  titles can be decoded too.
- **What the decoder accepts.** It follows the mainline and ignores comments, variations and
  annotations. It refuses moves that are illegal, unmapped or ambiguous, move numbers that skip, and
  games that start from a custom position.
- **What it cannot always notice.** No length is stored, so a PGN that lost its last games or moves
  can sometimes decode to a shorter message without an error.
- **Empty messages.** They become one game with no moves.
- **Long messages.** Text needs about two plies per byte, and 10 KB takes several seconds.

## Where things are

```
src/codec/    encoder, decoder, mapping and PGN reading and writing, without any interface code
src/replay/   the board, the move list and the mapping on screen
src/          the two tabs
tests/        tests for all of the above
```
