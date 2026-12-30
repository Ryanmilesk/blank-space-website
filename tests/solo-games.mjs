import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomSource,shuffled,lines,lineResult,lineMove,lineBot,answers,wordMarks,wordBot,wordResult,signalRound,colourStart,colourLegal,colourMove,colourBot,emojiPuzzles,normalizeAnswer} from '../solo-rules.mjs';
const {dictionary}=await import('data:text/javascript,'+encodeURIComponent(fs.readFileSync('solo-words.js','utf8')));
assert.equal(dictionary.size,8636);for(const a of answers)assert(dictionary.has(a));assert(!dictionary.has('zzzzz'));assert(!dictionary.has('four'));assert(dictionary.has('hello'));
assert.deepEqual(Array.from({length:20},randomSource(51)),Array.from({length:20},randomSource(51)));
for(const size of [3,4])for(const line of lines(size)){const b=Array(size*size).fill(0);line.forEach(i=>b[i]=2);assert.equal(lineResult(b,size),2);assert.equal(lineMove(b,size,1,0),null);}
assert.equal(lineMove(Array(9).fill(0),3,1,-1),null);assert.equal(lineMove([1,...Array(8).fill(0)],3,2,0),null);
// Exhaustive human choices against the careful three-in-a-row bot: it must never lose.
let endings=0;
function human(b){for(let i=0;i<9;i++){if(b[i])continue;const next=lineMove(b,3,1,i),r=lineResult(next,3);assert.notEqual(r,1);if(r!==null){endings++;continue;}const j=lineBot(next,3,2,randomSource(4)),after=lineMove(next,3,2,j);assert(after);if(lineResult(after,3)===null)human(after);else endings++;}}
human(Array(9).fill(0));assert(endings>100);
assert.equal(lineBot([2,2,2,0,1,0,1,0,0,0,0,0,0,0,0,0],4,2,randomSource(5)),3);
assert.equal(lineBot([1,1,1,0,2,0,2,0,0,0,0,0,0,0,0,0],4,2,randomSource(5)),3);
for(let seed=1;seed<=150;seed++){let b=Array(16).fill(0),seat=1,turns=0;while(lineResult(b,4)===null){const i=lineBot(b,4,seat,randomSource(seed+turns),seat===1);assert(!b[i]);b=lineMove(b,4,seat,i);seat=seat%3+1;assert(++turns<=16);}}
assert.equal(wordMarks('apple','allee'),'GY--G');assert.equal(wordMarks('civic','vivid'),'-GGG-');assert.equal(wordResult([{guess:'apple',marks:'GGGGG'}],[{guess:'apple',marks:'GGGGG'}]),0);assert.equal(wordResult([],[]),null);
for(const answer of answers){const history=[],rng=randomSource(7);for(let i=0;i<6;i++){const guess=wordBot(history,rng);assert(dictionary.has(guess));assert(!history.some(r=>r.guess===guess));history.push({guess,marks:wordMarks(answer,guess)});if(guess===answer)break;}assert(history.length<=6);}
for(const n of [0,100,2.5,NaN])assert.equal(signalRound(n,randomSource(1)),null);
const r=signalRound(50,()=>.5);assert.deepEqual(r,{target:50,picks:[50,50,50],winners:[0,1,2]});
assert.deepEqual(signalRound(1,randomSource(4)).picks.slice(1),signalRound(99,randomSource(4)).picks.slice(1));
const fixed=()=>.4;
let s=colourStart(randomSource(1));assert.equal(s.hands.length,3);assert(s.hands.every(h=>h.length===5));assert.equal(s.pile.length,62);assert.equal(colourMove(s,1,-1,'coral',fixed),null);assert.equal(colourMove(s,0,999,'coral',fixed),null);
function setup(hand){return {...colourStart(randomSource(1)),hands:[hand,['mint:leaf','coral:wave'],['violet:leaf','coral:leaf']]};}
s=setup(['mint:leaf','coral:reverse']);assert.equal(colourMove(s,0,0,'coral',fixed),null);let n=colourMove(s,0,1,'coral',fixed);assert.equal(n.direction,-1);assert.equal(n.turn,2);assert.equal(s.hands[0].length,2);
s=setup(['coral:surge','coral:leaf']);n=colourMove(s,0,0,'coral',fixed);assert.equal(n.hands[1].length,4);assert.equal(n.turn,1);
s.shield[1]=true;n=colourMove(s,0,0,'coral',fixed);assert.equal(n.hands[1].length,2);assert.equal(n.shield[1],false);
s=setup(['wild:shift','gold:wave']);assert.equal(colourMove(s,0,0,'invalid',fixed),null);n=colourMove(s,0,0,'gold',fixed);assert.equal(n.colour,'gold');
s=setup(['coral:leaf']);n=colourMove(s,0,0,'coral',fixed);assert.deepEqual(n.winners,[0]);assert.equal(colourMove(n,n.turn,-1,'coral',fixed),null);
s=setup(['mint:leaf']);s.step=119;n=colourMove(s,0,-1,'coral',fixed);assert.deepEqual(n.winners,[0,1,2]);
s=setup(['mint:leaf']);s.pile=[];n=colourMove(s,0,-1,'coral',fixed);assert.equal(n.hands[0].length,2);assert(n.pile.length>0);
// 300 complete seeded games: validate every computer move, one turn per action, finite result.
const results=new Set();
for(let seed=0;seed<300;seed++){const rng=randomSource(seed);let g=colourStart(rng);while(g.winners===null){const actor=g.turn,move=colourBot(g.hands[actor],g.colour,g.rune);if(move.index>=0)assert(colourLegal(g.hands[actor][move.index],g.colour,g.rune));const old=g.step;g=colourMove(g,actor,move.index,move.colour,rng);assert(g);assert.equal(g.step,old+1);assert(g.step<=120);}g.winners.forEach(i=>results.add(i));}
assert.deepEqual([...results].sort(),[0,1,2]);
assert.equal(emojiPuzzles.length,12);for(const [clue,accepted,hint] of emojiPuzzles){assert(clue&&hint&&accepted.length);assert.equal(normalizeAnswer(accepted[0].toUpperCase()+'!!'),normalizeAnswer(accepted[0]));}
assert.deepEqual(shuffled([1,2,3],randomSource(8)).sort(),[1,2,3]);
console.log('Local rules passed: exhaustive unbeatable careful Three; legal 3-seat Fourline; all dictionary answers and word feedback/no repeats; seeded independent signal/ties; 300 complete card matches with reverse/surge/shield/wild/draw/win/tie/120-turn limits; 12 normalized emoji puzzles. No backend/provider.');
