// Generated with node scripts/export-lessons.mjs
export const practice = [
  {
    "department": "Animation & CGI",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Key poses",
    "content": "A key pose fixes an important point in a movement. Draw the start, highest point and landing of a bouncing ball. Put the first and last keys at frames 1 and 13.",
    "question": "How many frames are strictly between the two end keys?"
  },
  {
    "department": "Animation & CGI",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Ease into motion",
    "content": "Ease-in starts slowly and increases speed. Draw positions at x = 100t² for t from 0 to 1. Compare their spacing to a linear path.",
    "question": "What is x when t is 0.5?"
  },
  {
    "department": "Animation & CGI",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Render a shot",
    "content": "Multiply duration by frame rate for the number of frames, then by time per frame for render time. Estimate before choosing final settings.",
    "question": "A two-second shot at 24 fps takes 5 seconds per frame. How many seconds will it take?"
  },
  {
    "department": "Anime",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Plan a sequence",
    "content": "Sketch an original scene with three shots. A wide view establishes the setting, a close view shows a detail, and a reaction reveals its significance. Label the shots 4, 2 and 3 seconds.",
    "question": "How long is the sequence in seconds?"
  },
  {
    "department": "Anime",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Time held drawings",
    "content": "At 24 frames per second, holding each drawing for two frames uses 12 drawings per second. Draw a timing strip for one second.",
    "question": "How many unique drawings are needed for three seconds on twos?"
  },
  {
    "department": "Anime",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Stage the action",
    "content": "Use the rule of thirds to position a subject. Divide both dimensions into three equal parts. Sketch a horizon on the lower horizontal guide.",
    "question": "On a 1080 px tall image, how far down is the lower guide in pixels?"
  },
  {
    "department": "Artificial Intelligence",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Measure precision",
    "content": "Precision is the fraction of positive predictions that are correct. Examine incorrect predictions before deciding whether a system is trustworthy.",
    "question": "Of 10 positive predictions, 8 are correct. Enter precision as a whole percent without the % sign."
  },
  {
    "department": "Artificial Intelligence",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Find missed cases",
    "content": "Recall is the fraction of actual positive cases detected. Draw two boxes for detected and missed examples. Compare recall with precision before choosing a model.",
    "question": "If 12 of 16 actual positive cases are detected, enter recall as a whole percent."
  },
  {
    "department": "Artificial Intelligence",
    "path": "Foundations",
    "difficulty": "Advanced",
    "title": "Check for data leakage",
    "content": "Examples used to tune a system should stay separate from its final test set. Group near-duplicates before splitting so variants stay together. Sketch a split for five groups of four related images.",
    "question": "If one group is held out for testing, how many images remain for training?"
  },
  {
    "department": "Code Space",
    "path": "Reading code",
    "difficulty": "Beginner",
    "title": "Python · Follow the loop",
    "content": "range(n) produces whole numbers from zero up to, but excluding, n. Start a total at zero and add each number in range(4). Trace the running totals on paper.",
    "question": "What is the sum of the numbers in range(5)?"
  },
  {
    "department": "Code Space",
    "path": "Reading code",
    "difficulty": "Beginner",
    "title": "JavaScript · Index a list",
    "content": "Array positions start at zero. In [2, 4, 6], index 1 holds 4. Write down each index beside its value before combining lookups.",
    "question": "For a = [3, 6, 9], what is a[0] + a[2]?"
  },
  {
    "department": "Code Space",
    "path": "Reading code",
    "difficulty": "Beginner",
    "title": "C · Integer arithmetic",
    "content": "C divides two positive integers by discarding the fractional part. The % operator returns the remainder. For example, 11 % 4 equals 3.",
    "question": "What is 23 % 5?"
  },
  {
    "department": "Code Space",
    "path": "Reading code",
    "difficulty": "Intermediate",
    "title": "Branching in a loop",
    "content": "Trace the loop by hand. Write a row for each number and circle numbers that pass the test. The % operator gives the remainder.\n\ntotal = 0\nfor n in range(1, 7):\n    if n % 2 == 0:\n        total += n",
    "question": "What is total after the loop?"
  },
  {
    "department": "Code Space",
    "path": "Reading code",
    "difficulty": "Intermediate",
    "title": "Transform an array",
    "content": "map returns a new array with one transformed value for each input. filter keeps only values that pass its test. Trace each array in order.\n\nconst a = [1, 3, 5, 7]\nconst b = a.map(x => x * 2)\nconst c = b.filter(x => x > 6)",
    "question": "What is c.length?"
  },
  {
    "department": "Code Space",
    "path": "Reading code",
    "difficulty": "Advanced",
    "title": "Follow a function call",
    "content": "C passes this integer argument by value. Draw a separate box for each invocation. A return ends that call.\n\nint sum(int n) {\n  if (n == 0) return 0;\n  return n + sum(n - 1);\n}",
    "question": "What does sum(4) return?"
  },
  {
    "department": "Creative",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Design on a grid",
    "content": "Start with a 360 px canvas. Draw two 24 px outside margins, then divide the remaining width into three columns separated by two 12 px gaps.",
    "question": "How wide is one column in pixels?"
  },
  {
    "department": "Creative",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Scale type",
    "content": "A modular scale multiplies each type size by a fixed ratio. Try a 16 px body size and a ratio of 1.25. Draw a sample heading and test the hierarchy at phone width.",
    "question": "Two steps above 16 px, what is the size in pixels?"
  },
  {
    "department": "Creative",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Resize a composition",
    "content": "Keep the same width-to-height ratio by multiplying both dimensions by the same factor. Sketch a 3:2 poster at two sizes.",
    "question": "How tall is a 3:2 poster that is 900 pixels wide?"
  },
  {
    "department": "Game Development",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Build a game loop",
    "content": "A loop handles input, updates state and draws the scene. Speed multiplied by elapsed time gives movement. Plot positions for a character moving at 80 pixels per second.",
    "question": "How many pixels does the character move in a quarter second?"
  },
  {
    "department": "Game Development",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Check collisions",
    "content": "On a line, the length of an overlap equals the smaller right edge minus the larger left edge, clamped at zero. Draw two intervals on a ruler.",
    "question": "For intervals [2,9] and [6,12], what is the overlap length?"
  },
  {
    "department": "Game Development",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Map a tile grid",
    "content": "A row-major grid stores each row immediately after the previous row. With zero-based indexing the offset equals row times width plus column.",
    "question": "In a grid 8 tiles wide, what is the offset of row 3, column 2?"
  },
  {
    "department": "Gaming",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Frame budgets",
    "content": "A frame must finish within 1000 divided by your target frames per second, in milliseconds. List the work each frame requires and split the budget between those tasks.",
    "question": "At 50 frames per second, how many milliseconds are available per frame?"
  },
  {
    "department": "Gaming",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Compare frame times",
    "content": "An average can hide a stall. For each frame, subtract the time budget from the measured frame time. Positive differences indicate missed deadlines. Plot the slow frames on a timeline.",
    "question": "With a 20 ms budget and frame times of 14, 22, 18, 40 and 20 ms, how many frames exceed the budget?"
  },
  {
    "department": "Gaming",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Plan a route",
    "content": "Draw four rooms A, B, C and D. The paths A–B, B–D, A–C and C–D cost 2, 7, 4 and 3 seconds. Label each path and compare the two totals.",
    "question": "How many seconds does the fastest route from A to D take?"
  },
  {
    "department": "Robotics",
    "path": "Foundations",
    "difficulty": "Beginner",
    "title": "Read a sensor",
    "content": "A moving average smooths noisy sensor measurements. Add the most recent readings and divide by their count. A wider window smooths more but responds more slowly.",
    "question": "What is the mean of 12, 18 and 24?"
  },
  {
    "department": "Robotics",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Read an encoder",
    "content": "An encoder produces pulses as a shaft turns. Divide the pulses by the pulses per turn to get revolutions. Use a table to compare counts at successive times.",
    "question": "A simulated encoder produces 24 pulses per revolution. How many revolutions give 120 pulses?"
  },
  {
    "department": "Robotics",
    "path": "Foundations",
    "difficulty": "Intermediate",
    "title": "Avoid noisy switches",
    "content": "A simulated fan starts above 30 degrees and stops below 25. Values between the thresholds keep the previous state. This gap is hysteresis. Trace readings of 31, 29, 26, 24 and 27 starting with the fan off.",
    "question": "How many times does the fan change state?"
  }
];
