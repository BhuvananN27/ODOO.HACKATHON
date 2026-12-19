import { randomInt } from "node:crypto";
// School exercises. Both recall directions matter, but never repeat a pair in an attempt.
const pairs = [
  ["Red octagonal sign", "Come to a complete stop"],
  ["Inverted triangle edged in red", "Give way"],
  ["White horizontal bar on a red circle", "No entry"],
  ["White P on a blue square", "Parking area"],
  ["40 in a red ring", "Maximum speed of 40 km/h"],
  ["Slashed U-shaped arrow", "No U-turn"],
  ["Crossed-out horn", "Do not sound the horn"],
  ["Slashed left-turn arrow", "Left turn prohibited"],
  ["Slashed right-turn arrow", "Right turn prohibited"],
  ["Blue circle with a white straight arrow", "Proceed straight only"],
  [
    "Blue circle with white arrow pointing down and left",
    "Keep left of the obstacle",
  ],
  ["Triangular sign showing children", "School area ahead"],
  ["Triangle showing a car with winding tyre marks", "Slippery road"],
  ["Red-edged triangle showing a hump", "Speed hump ahead"],
  [
    "Triangular warning with parallel lines narrowing inwards",
    "Road narrows ahead",
  ],
  ["Triangle showing a spade and worker", "Roadworks"],
  ["Warning triangle with a bicycle", "Cycle crossing"],
  ["Triangle with a steam engine", "Unguarded railway crossing"],
  ["Triangle with a black plus symbol", "Crossroads ahead"],
  ["Warning triangle containing a T", "T-junction ahead"],
  ["Triangle showing a cow", "Cattle may cross"],
  ["Triangle showing rocks falling", "Risk of falling debris"],
  ["Broad white zebra stripes across the road", "Watch for pedestrians"],
  ["Red traffic light", "Wait behind the stop line"],
  ["Flashing amber light", "Proceed with caution"],
  [
    "An approaching emergency vehicle using its siren",
    "Make room for the emergency vehicle",
  ],
  ["A passenger about to ride pillion", "Fasten a suitable helmet"],
  [
    "Preparing to move into a different lane",
    "Look in mirrors and check the blind spot",
  ],
  [
    "Meeting oncoming traffic with your high beams on",
    "Dip headlights for oncoming vehicles",
  ],
  ["A learner practising with supervision", "Display learner plates"],
];
function shuffled<T>(input: T[]) {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function quiz() {
  const correct: number[] = [];
  const questions = shuffled(pairs)
    .slice(0, 15)
    .map((p) => {
      const k = randomInt(2);
      const options = shuffled([
        p,
        ...shuffled(pairs.filter((x) => x !== p)).slice(0, 2),
      ]).map((x) => x[1 - k]);
      correct.push(options.indexOf(p[1 - k]));
      return {
        text: (k ? "Which cue matches “" : "What matches “") + p[k] + "”?",
        options,
      };
    });
  return { correct, questions };
}
