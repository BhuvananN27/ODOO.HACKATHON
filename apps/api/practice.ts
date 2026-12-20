import { randomInt } from "node:crypto";

export type PracticeCategory =
  | "Mandatory Sign"
  | "Cautionary Sign"
  | "Informatory Sign"
  | "Traffic Rules (MV Act)";

export type PracticeQuestion = {
  text: string;
  options: string[];
  answer: number;
  category: PracticeCategory;
  sign?: string;
};

// Authentic Indian Motor Vehicles Act (MV Act 1988 / CMVR 1989), IRC:67 Traffic Signs,
// and Sarathi Parivahan Learner's Licence (LL) Mock Test question bank.
const BANK: PracticeQuestion[] = [
  {
    category: "Mandatory Sign",
    sign: "stop",
    text: "What does this octagonal red traffic sign mean?",
    options: [
      "Come to a complete stop behind the stop line",
      "Slow down and sound the horn",
      "Parking prohibited ahead",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "give-way",
    text: "What does this inverted red-bordered triangular sign indicate?",
    options: [
      "Give way to traffic on the main road",
      "Steep descent ahead",
      "Road narrows ahead",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "no-entry",
    text: "Identify this mandatory sign (white horizontal bar in a red circle):",
    options: [
      "No Entry — vehicles are prohibited from entering",
      "One-way traffic ahead",
      "Dead end road",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "no-uturn",
    text: "What does this sign instruct the driver?",
    options: [
      "U-turn is prohibited",
      "Sharp bend to the right",
      "Roundabout ahead",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "no-horn",
    text: "Where you see this sign, what must you do?",
    options: [
      "Do not sound the horn (Silence Zone)",
      "Sound horn continuously at crossings",
      "Switch off engine immediately",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "no-left",
    text: "What does this mandatory sign mean?",
    options: [
      "Left turn prohibited",
      "Keep left",
      "Sharp left curve ahead",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "no-right",
    text: "What does this mandatory sign mean?",
    options: [
      "Right turn prohibited",
      "Keep right",
      "Overtaking allowed from right",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "speed-40",
    text: "What does this circular sign with '40' indicate?",
    options: [
      "Maximum speed limit is 40 km/h",
      "Minimum speed required is 40 km/h",
      "Distance to next town is 40 km",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "compulsory-straight",
    text: "What does a blue circle with a white upward arrow mean?",
    options: [
      "Compulsory straight ahead only",
      "One-way parking",
      "Highway begins ahead",
    ],
    answer: 0,
  },
  {
    category: "Mandatory Sign",
    sign: "compulsory-keep-left",
    text: "What does this blue circular sign instruct?",
    options: [
      "Compulsory keep left",
      "Left turn prohibited",
      "Diversion to the right",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "school-ahead",
    text: "What does this triangular warning sign indicate?",
    options: [
      "School ahead — slow down and watch for children",
      "Pedestrian crossing prohibited",
      "Playground parking only",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "speed-breaker",
    text: "What does this cautionary sign warn you about?",
    options: [
      "Speed breaker / hump ahead",
      "Slippery road surface",
      "Uneven bridge",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "narrow-road",
    text: "Identify this red-bordered triangular sign:",
    options: [
      "Road narrows ahead",
      "Dual carriageway ends",
      "Expressway entry",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "slippery-road",
    text: "What hazard does this warning sign show?",
    options: [
      "Slippery road ahead — avoid sudden braking",
      "Loose gravel on shoulder",
      "Car wash service ahead",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "men-at-work",
    text: "What does this triangular sign indicate?",
    options: [
      "Men at work (roadworks ahead)",
      "Pedestrian zone",
      "Farm crossing",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "pedestrian-crossing",
    text: "What does this warning sign alert you to?",
    options: [
      "Pedestrian crossing ahead",
      "School zone closed",
      "Footpath only",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "railway-unguarded",
    text: "What does this sign with a train engine mean?",
    options: [
      "Unguarded railway level crossing ahead",
      "Metro station parking",
      "Tramway stop",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "crossroads",
    text: "What does this triangular sign with a '+' symbol mean?",
    options: [
      "Crossroads (intersection) ahead",
      "Hospital nearby",
      "First-aid post",
    ],
    answer: 0,
  },
  {
    category: "Cautionary Sign",
    sign: "t-junction",
    text: "What does this cautionary sign represent?",
    options: [
      "T-junction ahead",
      "No through road",
      "Toll plaza ahead",
    ],
    answer: 0,
  },
  {
    category: "Informatory Sign",
    sign: "parking",
    text: "What does this blue square sign with a white 'P' mean?",
    options: [
      "Designated parking area",
      "Pedestrian crossing",
      "Police station ahead",
    ],
    answer: 0,
  },
  {
    category: "Informatory Sign",
    sign: "hospital",
    text: "What does this blue rectangular sign with a bed and '+' indicate?",
    options: [
      "Hospital ahead — avoid unnecessary honking",
      "Rest house / hotel",
      "Ambulance parking only",
    ],
    answer: 0,
  },
  {
    category: "Informatory Sign",
    sign: "petrol-pump",
    text: "What does this informatory sign indicate?",
    options: [
      "Petrol / fuel pump ahead",
      "Vehicle repair garage",
      "EV charging prohibited",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "Under the Motor Vehicles Act, what is the validity of a Learner's Licence (LL) in India?",
    options: [
      "6 months from the date of issue",
      "30 days from the date of issue",
      "1 year from the date of issue",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "How many days must a Learner's Licence holder wait before appearing for the permanent Driving Licence test at the RTO?",
    options: [
      "At least 30 days",
      "At least 7 days",
      "At least 90 days",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "What is the minimum age in India to obtain a Driving Licence for a geared car or motorcycle?",
    options: ["18 years", "16 years", "21 years"],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "What is the permissible Blood Alcohol Concentration (BAC) limit for drivers under Section 185 of the MV Act?",
    options: [
      "30 mg per 100 ml of blood",
      "80 mg per 100 ml of blood",
      "100 mg per 100 ml of blood",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "Which side should you overtake another moving vehicle on Indian roads?",
    options: [
      "From the right side of that vehicle",
      "From the left side of that vehicle",
      "From whichever side is wider",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "When an ambulance or fire engine approaches with its siren on, what must you do?",
    options: [
      "Pull to the left side and give free passage immediately",
      "Speed up to stay ahead of it",
      "Stop in the middle of the lane",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "Which documents are mandatory to carry (physical or DigiLocker/mParivahan) while driving?",
    options: [
      "Driving Licence, RC, valid Insurance, and PUC certificate",
      "Only Driving Licence and Aadhaar card",
      "Only RC and Toll receipt",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "What do red-bordered circular traffic signs generally represent in India?",
    options: [
      "Mandatory / regulatory orders (violation is an offence)",
      "Cautionary warnings only",
      "General route information",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "What is the colour scheme of the number plate for a private (non-transport) petrol/diesel car in India?",
    options: [
      "Black letters on a white background",
      "Black letters on a yellow background",
      "White letters on a green background",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "When approaching a pedestrian zebra crossing with people waiting to cross, you must:",
    options: [
      "Stop behind the stop line and yield to pedestrians",
      "Honk so pedestrians wait for you",
      "Accelerate to clear the crossing quickly",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "While driving at night and meeting oncoming traffic, you should:",
    options: [
      "Dip your headlights to low beam",
      "Keep high beam on for better visibility",
      "Switch off headlights completely",
    ],
    answer: 0,
  },
  {
    category: "Traffic Rules (MV Act)",
    text: "What is the national emergency helpline number in India for road accidents and police assistance?",
    options: ["112 (and 108 for ambulance)", "100 only", "1912"],
    answer: 0,
  },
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
  const questions = shuffled(BANK)
    .slice(0, 15)
    .map((item) => {
      const correctText = item.options[item.answer];
      const options = shuffled(item.options);
      correct.push(options.indexOf(correctText));
      return {
        text: item.text,
        options,
        category: item.category,
        ...(item.sign ? { sign: item.sign } : {}),
      };
    });
  return { correct, questions };
}
