/* V-Taper 3.0 — Data Catalog, Regional Indian Presets, Coach Styles & Plan Engine */

const VT_THEMES = [
  { id: "mint", name: "Mint Spring", sub: "Bright & bouncy", swatch: "linear-gradient(135deg,#097257,#7ef2c9)" },
  { id: "obsidian", name: "Bold Obsidian", sub: "Dark lime & amber", swatch: "linear-gradient(135deg,#0b0d0d 45%,#a3e635 100%)" },
  { id: "sage", name: "Warm Sage", sub: "Cozy cream minimal", swatch: "linear-gradient(135deg,#faf8f4 35%,#4c785c 70%,#c96f4c 100%)" },
  { id: "glass", name: "Frosted Glass", sub: "Oceanic rings", swatch: "linear-gradient(135deg,#08181b,#2dd4bf)" }
];

const VT_COACH_STYLES = [
  { id: "bro", name: "Supportive Bro-Coach", sub: "Encouraging, honest & practical", icon: "🤝", prompt: "You are a supportive, honest gym coach who gives clear, realistic advice, celebrates PRs and streaks, and keeps explanations concise and encouraging." },
  { id: "science", name: "Strict Science Coach", sub: "Numbers, biomechanics & hypertrophy", icon: "🔬", prompt: "You are an evidence-based strength & nutrition scientist. Cite biomechanics, protein synthesis, progressive overload, and concrete macros concisely with zero fluff." },
  { id: "buddy", name: "Cute Habit Buddy", sub: "Warm, upbeat & gentle on off-days", icon: "🌱", prompt: "You are a warm, cheerful wellness buddy who celebrates tiny wins, keeps tone gentle on missed days, and uses friendly everyday language." }
];

const VT_REGIONS = [
  { id: "north", label: "North Indian", desc: "Roti, dal, paneer, chana, curd" },
  { id: "south", label: "South Indian", desc: "Idli, sambar, curd rice, sprouts" },
  { id: "west", label: "West Indian", desc: "Poha, besan chilla, bhakri, dal" },
  { id: "east", label: "East / Hostel", desc: "Sattu, chura, oats, soya, eggs" },
  { id: "hostel", label: "PG / No-Cook", desc: "Oats, milk, chana, fruit, whey" }
];

const VT_SUPPLEMENTS = [
  { id: "creatine", name: "Creatine Monohydrate", short: "Creatine", dose: "5 g daily", icon: "⚡" },
  { id: "whey", name: "Whey / Plant Protein", short: "Protein", dose: "1 scoop post-workout", icon: "🥤" },
  { id: "vitd", name: "Vitamin D3", short: "Vit D3", dose: "As prescribed", icon: "☀️" },
  { id: "b12", name: "Vitamin B12", short: "Vit B12", dose: "Check levels first", icon: "💊" },
  { id: "omega3", name: "Omega-3", short: "Omega-3", dose: "With lunch/dinner", icon: "🐟" }
];

const VT_FOODS = {
  "Rolled oats":            { m: [389, 13, 67, 7, 10],    unit: "g",  tags: ["veg", "gluten"], swaps: ["Poha (dry)", "Dalia"] },
  "Dalia":                  { m: [342, 12, 71, 1.5, 9],   unit: "g",  tags: ["veg", "gluten"], swaps: ["Rolled oats"] },
  "Poha (dry)":             { m: [358, 6.6, 77, 1.2, 2.5],unit: "g",  tags: ["veg"],           swaps: ["Rolled oats", "Idli (steamed)"] },
  "Idli (steamed)":         { m: [148, 4.5, 30, 0.4, 1.5],unit: "g",  tags: ["veg"],           swaps: ["Poha (dry)", "Besan chilla"] },
  "Sattu flour":            { m: [406, 21, 63, 6.5, 11],  unit: "g",  tags: ["veg"],           swaps: ["Roasted chana", "Whey protein"] },
  "Besan chilla":           { m: [220, 12, 30, 5.5, 5],   unit: "g",  tags: ["veg"],           swaps: ["Idli (steamed)", "Rolled oats"] },
  "Toned milk":             { m: [58, 3.2, 4.7, 3, 0],    unit: "ml", tags: ["veg", "dairy"],  swaps: ["Soy milk", "Almond milk (unsweet)"] },
  "Soy milk":               { m: [45, 3.3, 3, 2, 0.5],    unit: "ml", tags: ["veg", "soya"],   swaps: ["Toned milk"] },
  "Almond milk (unsweet)":  { m: [15, 0.6, 0.3, 1.2, 0.4],unit: "ml", tags: ["veg", "nuts"],   swaps: ["Soy milk", "Toned milk"] },
  "Curd / dahi":            { m: [60, 3.5, 4.7, 3, 0],    unit: "g",  tags: ["veg", "dairy"],  swaps: ["Greek yogurt", "Sprouts (moong)"] },
  "Greek yogurt":           { m: [73, 10, 3.6, 2, 0],     unit: "g",  tags: ["veg", "dairy"],  swaps: ["Curd / dahi"] },
  "Banana":                 { m: [89, 1.1, 23, 0.3, 2.6], unit: "g",  tags: ["veg"],           swaps: ["Guava", "Apple / papaya"] },
  "Guava":                  { m: [68, 2.6, 14, 1, 5.4],   unit: "g",  tags: ["veg"],           swaps: ["Apple / papaya", "Banana"] },
  "Apple / papaya":         { m: [52, 0.4, 13, 0.2, 2.4], unit: "g",  tags: ["veg"],           swaps: ["Guava", "Banana"] },
  "Peanuts":                { m: [567, 26, 16, 49, 8.5],  unit: "g",  tags: ["veg", "nuts"],   swaps: ["Roasted chana", "Pumpkin seeds"] },
  "Pumpkin seeds":          { m: [559, 30, 11, 49, 6],    unit: "g",  tags: ["veg"],           swaps: ["Peanuts", "Roasted chana"] },
  "Atta (whole wheat)":     { m: [340, 12, 70, 1.7, 11],  unit: "g",  tags: ["veg", "gluten"], swaps: ["Jowar / bajra flour", "Rice (raw)"] },
  "Jowar / bajra flour":    { m: [349, 10, 72, 2, 10],    unit: "g",  tags: ["veg"],           swaps: ["Atta (whole wheat)", "Rice (raw)"] },
  "Rice (raw)":             { m: [356, 7, 79, 0.5, 2.8],  unit: "g",  tags: ["veg"],           swaps: ["Atta (whole wheat)", "Jowar / bajra flour"] },
  "Dal / sambar (dry)":     { m: [348, 23, 60, 1.5, 9],   unit: "g",  tags: ["veg"],           swaps: ["Rajma / chole (dry)", "Sprouts (moong)"] },
  "Rajma / chole (dry)":    { m: [340, 22, 61, 1.4, 12],  unit: "g",  tags: ["veg"],           swaps: ["Dal / sambar (dry)", "Soya chunks (dry)"] },
  "Sprouts (moong)":        { m: [105, 8, 19, 0.4, 4.5],  unit: "g",  tags: ["veg"],           swaps: ["Roasted chana", "Curd / dahi"] },
  "Mixed vegetables":       { m: [40, 2, 7, 0.3, 3],      unit: "g",  tags: ["veg"],           swaps: ["Salad bowl"] },
  "Salad bowl":             { m: [22, 1, 4.2, 0.2, 1.6],  unit: "g",  tags: ["veg"],           swaps: ["Mixed vegetables"] },
  "Cooking oil / ghee":     { m: [900, 0, 0, 100, 0],     unit: "g",  tags: ["veg"],           swaps: [] },
  "Roasted chana":          { m: [370, 20, 58, 6, 16],    unit: "g",  tags: ["veg"],           swaps: ["Sattu flour", "Sprouts (moong)"] },
  "Soya chunks (dry)":      { m: [345, 52, 33, 0.5, 13],  unit: "g",  tags: ["veg", "soya"],   swaps: ["Paneer (low fat)", "Tofu", "Rajma / chole (dry)"] },
  "Tofu":                   { m: [120, 13, 3, 7, 1],      unit: "g",  tags: ["veg", "soya"],   swaps: ["Paneer (low fat)", "Soya chunks (dry)"] },
  "Paneer (low fat)":       { m: [175, 20, 4, 9, 0],      unit: "g",  tags: ["veg", "dairy"],  swaps: ["Tofu", "Soya chunks (dry)"] },
  "Whey protein":           { m: [385, 78, 8, 5, 0],      unit: "g",  tags: ["veg", "dairy"],  swaps: ["Plant protein", "Soya chunks (dry)"] },
  "Plant protein":          { m: [370, 74, 10, 4, 6],     unit: "g",  tags: ["veg"],           swaps: ["Whey protein"] },
  "Egg (whole)":            { m: [143, 13, 1, 10, 0],     unit: "g",  tags: ["egg"],           swaps: ["Paneer (low fat)", "Tofu"] },
  "Egg whites":             { m: [52, 11, 0.7, 0.2, 0],   unit: "g",  tags: ["egg"],           swaps: ["Greek yogurt", "Whey protein"] },
  "Chicken breast (raw)":   { m: [120, 23, 0, 2, 0],      unit: "g",  tags: ["nonveg"],        swaps: ["Soya chunks (dry)", "Paneer (low fat)"] },
  "Fish fillet (raw)":      { m: [130, 22, 0, 4.5, 0],    unit: "g",  tags: ["nonveg"],        swaps: ["Chicken breast (raw)", "Tofu"] }
};

const VT_QUICK_EXTRAS = [
  { name: "Chai (milk + sugar)", kcal: 75, p: 2, c: 11, f: 2.5, fib: 0 },
  { name: "Black coffee", kcal: 5, p: 0, c: 1, f: 0, fib: 0 },
  { name: "1 Roti (medium)", kcal: 105, p: 3.5, c: 21, f: 0.6, fib: 3 },
  { name: "1 Boiled egg", kcal: 72, p: 6.5, c: 0.5, f: 5, fib: 0 },
  { name: "1 Scoop whey", kcal: 120, p: 24, c: 2.5, f: 1.5, fib: 0 },
  { name: "1 Glass sattu sharbat", kcal: 160, p: 8, c: 26, f: 2.5, fib: 4 },
  { name: "2 Biscuits", kcal: 95, p: 1.2, c: 14, f: 4, fib: 0.5 },
  { name: "Almonds (15 g)", kcal: 87, p: 3, c: 3, f: 7.5, fib: 1.8 }
];

const VT_GOALS = [
  { id: "vtaper", label: "V-Taper & Shoulders", icon: "◆" },
  { id: "fatloss", label: "Fat Loss", icon: "↘" },
  { id: "muscle", label: "Lean Muscle Gain", icon: "↗" },
  { id: "core", label: "Core & Posture", icon: "◎" },
  { id: "stamina", label: "Steps & Stamina", icon: "⚡" }
];

const VT_EQUIPMENT = [
  { id: "bands", label: "Resistance Bands" },
  { id: "dumbbells", label: "Dumbbells" },
  { id: "gym", label: "Gym / Cables" },
  { id: "pullup", label: "Pull-up Bar" },
  { id: "bodyweight", label: "Bodyweight Only" }
];

const VT_ALLERGIES = [
  { id: "none", label: "None" },
  { id: "dairy", label: "Dairy" },
  { id: "soya", label: "Soya" },
  { id: "nuts", label: "Peanuts / Nuts" },
  { id: "gluten", label: "Gluten" }
];

const VT_EXERCISES = [
  {
    id: "lat_pulldown", name: "Lat Pulldown", category: "Back", vtaper: true,
    muscle: "Lats, upper back, biceps", img: "assets/lat_pulldown.webp", demoFrames: ["assets/demos/lat_pulldown_0.webp", "assets/demos/lat_pulldown_1.webp"],
    tempo: "2-1-3", defaultSets: 4, defaultReps: "10-15", restSec: 90,
    homeAlt: "Band Lat Pulldown", gymAlt: "Cable Lat Pulldown",
    variants: { gym: "Cable Lat Pulldown", pullup: "Pull-ups (Band-Assisted)", bands: "Band Lat Pulldown", dumbbells: "DB Pullover (Lat Focus)", bodyweight: "Doorway Towel Pulldown" },
    cues: ["Chest tall—drive elbows down toward your ribs/back pockets.", "Pause 1 second at the bottom squeezing your lats.", "Return smoothly for 3 seconds keeping tension high."],
    mistakes: "Avoid leaning far back or shrugging shoulders to your ears.", breath: "Exhale pulling down · Inhale returning up.", yt: "proper lat pulldown form"
  },
  {
    id: "lateral_raise", name: "Lateral Raise", category: "Shoulders", vtaper: true,
    muscle: "Side deltoids (width)", img: "assets/lateral_raise.webp", demoFrames: ["assets/demos/lateral_raise_0.webp", "assets/demos/lateral_raise_1.webp"],
    tempo: "2-1-3", defaultSets: 4, defaultReps: "12-20", restSec: 60,
    homeAlt: "Band Lateral Raise", gymAlt: "Cable Lateral Raise",
    variants: { dumbbells: "DB Lateral Raise", gym: "Cable Lateral Raise", bands: "Band Lateral Raise", pullup: "Backpack Lateral Raise", bodyweight: "Backpack Lateral Raise" },
    cues: ["Lead with elbows, lifting slightly forward (20–30° scapular plane).", "Stop at shoulder height—keep soft elbows.", "Lower slowly for 3 seconds."],
    mistakes: "Shrugging traps or swinging your waist for momentum.", breath: "Exhale lifting · Inhale lowering.", yt: "proper lateral raise side delts"
  },
  {
    id: "seated_row", name: "Seated Row", category: "Back", vtaper: true,
    muscle: "Mid back, rhomboids, lats", img: "assets/seated_row.webp", demoFrames: ["assets/demos/seated_row_0.webp", "assets/demos/seated_row_1.webp"],
    tempo: "2-1-2", defaultSets: 3, defaultReps: "12-15", restSec: 75,
    homeAlt: "Band Seated Row", gymAlt: "Cable Seated Row",
    variants: { gym: "Cable Seated Row", bands: "Band Seated Row", dumbbells: "Single-Arm DB Row", pullup: "Inverted Towel Row", bodyweight: "Backpack Row" },
    cues: ["Sit tall with neutral spine and soft knees.", "Pull handles to navel, driving elbows past ribs.", "Squeeze shoulder blades together for 1 second."],
    mistakes: "Rounding lower back or jerking torso back.", breath: "Exhale pulling · Inhale extending.", yt: "seated cable row form"
  },
  {
    id: "pushup", name: "Push-up", category: "Chest", vtaper: true,
    muscle: "Chest, front delts, triceps", img: "assets/pushup.webp", demoFrames: ["assets/demos/pushup_0.webp", "assets/demos/pushup_1.webp"],
    tempo: "3-1-1", defaultSets: 4, defaultReps: "8-15", restSec: 75,
    homeAlt: "Push-up (tempo)", gymAlt: "DB Bench Press",
    variants: { gym: "DB Bench Press", dumbbells: "DB Floor Press", bands: "Band Push-up", pullup: "Tempo Push-up", bodyweight: "Push-up (incline to scale)" },
    cues: ["Brace abs & glutes for a straight plank line.", "Elbows tucked ~45° from torso.", "Lower chest near floor, pause 1s, drive firmly up."],
    mistakes: "Sagging hips or flaring elbows straight out to 90°.", breath: "Inhale down · Exhale up.", yt: "perfect push up form"
  },
  {
    id: "face_pull", name: "Face Pull", category: "Shoulders", vtaper: true,
    muscle: "Rear delts, rotator cuff", img: "assets/face_pull.webp", demoFrames: ["assets/demos/face_pull_0.webp", "assets/demos/face_pull_1.webp"],
    tempo: "2-2-2", defaultSets: 3, defaultReps: "15-20", restSec: 60,
    homeAlt: "Band Face Pull", gymAlt: "Cable Face Pull",
    variants: { gym: "Cable Face Pull", bands: "Band Face Pull", dumbbells: "Prone Rear Delt Fly", pullup: "Prone Y-T Raise", bodyweight: "Prone Y-Raise" },
    cues: ["Anchor at eye height; step back for tension.", "Pull toward forehead rotating hands back behind ears.", "Hold squeeze 1–2s for 3D shoulders & posture."],
    mistakes: "Going too heavy and arching your lower back.", breath: "Exhale pulling · Inhale returning.", yt: "proper face pull form"
  },
  {
    id: "squat", name: "Squat", category: "Legs", vtaper: false,
    muscle: "Quads, glutes, core", img: "assets/squat.webp", demoFrames: ["assets/demos/squat_0.webp", "assets/demos/squat_1.webp"],
    tempo: "3-1-1", defaultSets: 4, defaultReps: "12-16", restSec: 90,
    homeAlt: "Band Front Squat", gymAlt: "Goblet / Barbell Squat",
    variants: { gym: "Goblet / Barbell Squat", dumbbells: "Goblet Squat", bands: "Band Front Squat", pullup: "Tempo Squat", bodyweight: "Bodyweight Tempo Squat" },
    cues: ["Shoulder-width stance, heels glued to floor.", "Sit hips back and down, chest proud.", "Drive knees cleanly in line with toes."],
    mistakes: "Heels lifting or knees collapsing inward.", breath: "Inhale down · Exhale standing up.", yt: "proper squat form"
  },
  {
    id: "overhead_press", name: "Overhead Press", category: "Shoulders", vtaper: true,
    muscle: "Delts, triceps", img: null, demoFrames: ["assets/demos/overhead_press_0.webp", "assets/demos/overhead_press_1.webp"],
    tempo: "2-0-2", defaultSets: 3, defaultReps: "10-15", restSec: 75,
    homeAlt: "Band Overhead Press", gymAlt: "DB Shoulder Press",
    variants: { dumbbells: "DB Overhead Press", gym: "Machine / DB Press", bands: "Band Overhead Press", pullup: "Pike Push-up", bodyweight: "Pike Push-up" },
    cues: ["Squeeze glutes and keep ribs tucked.", "Press straight overhead beside your ears.", "Lower under control to shoulder height."],
    mistakes: "Arching lower back on tough reps.", breath: "Exhale pressing · Inhale lowering.", yt: "dumbbell overhead press form"
  },
  {
    id: "rdl", name: "Romanian Deadlift", category: "Legs", vtaper: false,
    muscle: "Hamstrings, glutes", img: null, demoFrames: ["assets/demos/rdl_0.webp", "assets/demos/rdl_1.webp"],
    tempo: "3-1-1", defaultSets: 3, defaultReps: "12-15", restSec: 75,
    homeAlt: "Band RDL", gymAlt: "Dumbbell RDL",
    variants: { dumbbells: "Dumbbell RDL", gym: "Barbell / DB RDL", bands: "Band RDL", pullup: "Single-Leg Hinge", bodyweight: "Single-Leg Hip Hinge" },
    cues: ["Soft fixed knee bend; push hips straight back.", "Keep spine flat and bar/bands close to shins.", "Stand tall squeezing glutes."],
    mistakes: "Rounding lower back or bending knees too much.", breath: "Inhale hinging · Exhale standing.", yt: "romanian deadlift form"
  },
  {
    id: "lunge", name: "Reverse Lunge", category: "Legs", vtaper: false,
    muscle: "Quads, glutes", img: null, demoFrames: ["assets/demos/lunge_0.webp", "assets/demos/lunge_1.webp"],
    tempo: "2-1-1", defaultSets: 3, defaultReps: "10 each", restSec: 60,
    homeAlt: "Reverse Lunge", gymAlt: "DB Reverse Lunge",
    variants: { dumbbells: "DB Reverse Lunge", gym: "DB Reverse Lunge", bands: "Reverse Lunge", pullup: "Reverse Lunge", bodyweight: "Reverse Lunge" },
    cues: ["Step back until both knees reach ~90°.", "Push firmly through the front mid-foot.", "Keep torso tall."],
    mistakes: "Front knee caving inward.", breath: "Inhale down · Exhale up.", yt: "reverse lunge form"
  },
  {
    id: "curl", name: "Bicep Curl", category: "Back", vtaper: false,
    muscle: "Biceps, forearms", img: null, demoFrames: ["assets/demos/curl_0.webp", "assets/demos/curl_1.webp"],
    tempo: "2-1-3", defaultSets: 3, defaultReps: "12-15", restSec: 60,
    homeAlt: "Band Curl", gymAlt: "DB / Cable Curl",
    variants: { dumbbells: "Dumbbell Curl", gym: "Cable / DB Curl", bands: "Band Bicep Curl", pullup: "Chin-up Hold", bodyweight: "Backpack Curl" },
    cues: ["Pin elbows softly by your sides.", "Curl smoothly and squeeze at the top.", "Lower slowly for 3 seconds."],
    mistakes: "Swinging hips or raising elbows forward.", breath: "Exhale up · Inhale down.", yt: "bicep curl form"
  },
  {
    id: "pushdown", name: "Tricep Pushdown", category: "Chest", vtaper: false,
    muscle: "Triceps", img: null, demoFrames: ["assets/demos/pushdown_0.webp", "assets/demos/pushdown_1.webp"],
    tempo: "2-1-2", defaultSets: 3, defaultReps: "12-15", restSec: 60,
    homeAlt: "Band Pushdown", gymAlt: "Cable Pushdown",
    variants: { gym: "Cable Pushdown", bands: "Band Pushdown", dumbbells: "DB Overhead Ext.", pullup: "Bench Dip", bodyweight: "Diamond Push-up" },
    cues: ["Lock elbows at sides.", "Extend fully and squeeze triceps.", "Control back up without flaring elbows."],
    mistakes: "Turning it into a shoulder press.", breath: "Exhale down · Inhale up.", yt: "tricep pushdown form"
  },
  {
    id: "plank", name: "Core Plank", category: "Core", vtaper: false,
    muscle: "Deep abs, obliques", img: null, demoFrames: ["assets/demos/plank_0.webp", "assets/demos/plank_1.webp"],
    tempo: "Hold", defaultSets: 3, defaultReps: "35-45 s", restSec: 45,
    homeAlt: "Forearm Plank", gymAlt: "Hanging Knee Raise",
    variants: { gym: "Forearm Plank", dumbbells: "Forearm Plank", bands: "Forearm Plank", pullup: "Hanging Knee Raise", bodyweight: "Forearm Plank" },
    cues: ["Elbows stacked under shoulders.", "Tuck tailbone, tighten abs + glutes.", "Steady breathing."],
    mistakes: "Hips sagging toward floor.", breath: "Steady nasal breaths.", yt: "proper plank form"
  },
  {
    id: "dead_bug", name: "Dead Bug", category: "Core", vtaper: false,
    muscle: "Lower abs, spine control", img: null, demoFrames: ["assets/demos/dead_bug_0.webp", "assets/demos/dead_bug_1.webp"],
    tempo: "Slow", defaultSets: 3, defaultReps: "10 each", restSec: 45,
    homeAlt: "Dead Bug", gymAlt: "Dead Bug",
    variants: { gym: "Dead Bug", dumbbells: "Dead Bug", bands: "Dead Bug", pullup: "Dead Bug", bodyweight: "Dead Bug" },
    cues: ["Glue lower back flat to floor.", "Extend opposite arm & leg slowly.", "Reset before switching sides."],
    mistakes: "Letting lower back arch off floor.", breath: "Exhale extending · Inhale returning.", yt: "dead bug form"
  },
  {
    id: "brisk_walk", name: "Brisk Walk / Zone 2", category: "Cardio", vtaper: false,
    muscle: "Heart, recovery, fat loss", img: null, demoFrames: ["assets/demos/brisk_walk_0.webp", "assets/demos/brisk_walk_1.webp"],
    tempo: "Steady", defaultSets: 1, defaultReps: "35 min", restSec: 0,
    homeAlt: "Brisk Outdoor Walk", gymAlt: "Incline Treadmill Walk",
    variants: { gym: "Incline Treadmill Walk", dumbbells: "Brisk Walk", bands: "Brisk Walk", pullup: "Brisk Walk", bodyweight: "Brisk Walk" },
    cues: ["Talk test: speak short sentences comfortably.", "Posture tall, relaxed arms.", "Pairs great with your saved playlist!"],
    mistakes: "Going too fast on recovery days.", breath: "Rhythmic steady breaths.", yt: "zone 2 incline walk"
  }
];

const VT_DIET_GUIDE = {
  Vegetarian: {
    eatMore: [
      { icon: "🫘", title: "Soya chunks, tofu, sattu & rajma", sub: "Top plant protein anchors (~52 g/100 g dry soya)." },
      { icon: "🧀", title: "Low-fat paneer, Greek yogurt & curd", sub: "Slow-digesting protein for satiety & recovery." },
      { icon: "🥣", title: "Dal, sprouts & roasted chana", sub: "High fibre + steady carbs + micronutrients." },
      { icon: "🥬", title: "Sabzi, cucumber salad & guava", sub: "Big meal volume with very few calories." }
    ],
    limit: [
      { icon: "🛢️", title: "Unmeasured oil / ghee tadka", sub: "2 extra tbsp silently adds ~240 kcal." },
      { icon: "🍟", title: "Samosa, bhujia, puffs & biscuits", sub: "Low protein, easy calorie surplus." },
      { icon: "🥤", title: "Sugary chai & packaged juice", sub: "Liquid calories skip fullness signals." }
    ],
    tip: "Anchor every veg meal with 1 clear protein source (soya, low-fat paneer, Greek yogurt, dal+chana, or whey/plant scoop)."
  },
  Eggetarian: {
    eatMore: [
      { icon: "🥚", title: "Whole eggs + egg whites", sub: "Complete amino profile & B12 at great price." },
      { icon: "🫘", title: "Soya, dal, sprouts & sattu", sub: "Affordable lunch/dinner fibre + protein." },
      { icon: "🥛", title: "Curd, Greek yogurt & milk", sub: "Calcium + easy snacks." }
    ],
    limit: [
      { icon: "🛢️", title: "Extra butter in omelettes", sub: "Measure 1 tsp oil or use non-stick." },
      { icon: "🥐", title: "Bakery snacks & sweet drinks", sub: "Save carbs for around workouts." }
    ],
    tip: "2 whole eggs + 3 whites delivers ~27 g protein for ~220 kcal."
  },
  "Non-veg": {
    eatMore: [
      { icon: "🍗", title: "Chicken breast, fish & eggs", sub: "Leanest protein-per-calorie staples." },
      { icon: "🌾", title: "Oats, atta, rice & dal", sub: "Fuel hard lifting & recovery." },
      { icon: "🥦", title: "Vegetables & seasonal fruit", sub: "Digestion, potassium & fullness." }
    ],
    limit: [
      { icon: "🍔", title: "Deep-fried sides & oily gravies", sub: "Restaurant oil can double meal calories." },
      { icon: "🥤", title: "Liquid sugar & processed meats", sub: "Keep as occasional treats." }
    ],
    tip: "Hit ~35 g protein at lunch and dinner (150–170 g raw chicken/fish) and you'll breeze past targets."
  }
};

const VT_REGION_MEALS = {
  north: [
    { name: "Breakfast", time: "08:00", items: [["Rolled oats", 45], ["Toned milk", 250], ["Banana", 70], ["Peanuts", 12]] },
    { name: "Lunch", time: "13:00", items: [["Atta (whole wheat)", 65], ["Dal / sambar (dry)", 40], ["Mixed vegetables", 200], ["Cooking oil / ghee", 5], ["Curd / dahi", 180]] },
    { name: "Evening Snack", time: "17:00", items: [["Roasted chana", 40], ["Guava", 150]] },
    { name: "Dinner", time: "20:30", items: [["Soya chunks (dry)", 50], ["Rice (raw)", 35], ["Mixed vegetables", 160], ["Cooking oil / ghee", 4]] }
  ],
  south: [
    { name: "Breakfast", time: "08:00", items: [["Idli (steamed)", 180], ["Dal / sambar (dry)", 30], ["Curd / dahi", 120]] },
    { name: "Lunch", time: "13:00", items: [["Rice (raw)", 60], ["Dal / sambar (dry)", 45], ["Mixed vegetables", 200], ["Cooking oil / ghee", 5], ["Curd / dahi", 180]] },
    { name: "Evening Snack", time: "17:00", items: [["Sprouts (moong)", 120], ["Guava", 150]] },
    { name: "Dinner", time: "20:30", items: [["Soya chunks (dry)", 50], ["Idli (steamed)", 120], ["Salad bowl", 150], ["Cooking oil / ghee", 3]] }
  ],
  west: [
    { name: "Breakfast", time: "08:00", items: [["Poha (dry)", 55], ["Peanuts", 15], ["Curd / dahi", 150], ["Banana", 60]] },
    { name: "Lunch", time: "13:00", items: [["Jowar / bajra flour", 65], ["Dal / sambar (dry)", 40], ["Mixed vegetables", 200], ["Cooking oil / ghee", 5], ["Curd / dahi", 160]] },
    { name: "Evening Snack", time: "17:00", items: [["Besan chilla", 100], ["Guava", 140]] },
    { name: "Dinner", time: "20:30", items: [["Paneer (low fat)", 110], ["Jowar / bajra flour", 40], ["Mixed vegetables", 160], ["Cooking oil / ghee", 3]] }
  ],
  east: [
    { name: "Breakfast", time: "08:00", items: [["Sattu flour", 50], ["Banana", 80], ["Toned milk", 250]] },
    { name: "Lunch", time: "13:00", items: [["Rice (raw)", 65], ["Dal / sambar (dry)", 45], ["Mixed vegetables", 180], ["Cooking oil / ghee", 5], ["Curd / dahi", 150]] },
    { name: "Evening Snack", time: "17:00", items: [["Roasted chana", 40], ["Apple / papaya", 150]] },
    { name: "Dinner", time: "20:30", items: [["Soya chunks (dry)", 55], ["Atta (whole wheat)", 45], ["Mixed vegetables", 150], ["Cooking oil / ghee", 3]] }
  ],
  hostel: [
    { name: "Breakfast", time: "08:30", items: [["Rolled oats", 50], ["Toned milk", 250], ["Banana", 80]] },
    { name: "Lunch", time: "13:00", items: [["Atta (whole wheat)", 60], ["Rajma / chole (dry)", 45], ["Curd / dahi", 200], ["Salad bowl", 120]] },
    { name: "Evening Snack", time: "17:30", items: [["Whey protein", 30], ["Roasted chana", 30], ["Guava", 140]] },
    { name: "Dinner", time: "20:30", items: [["Soya chunks (dry)", 50], ["Rice (raw)", 40], ["Mixed vegetables", 150]] }
  ]
};

function findExercise(id, customList = []) {
  return [...VT_EXERCISES, ...(customList || [])].find(e => e.id === id) || null;
}

function pickVariant(ex, eqList, mode = null) {
  if (mode === "home" && ex.homeAlt) return ex.homeAlt;
  if (mode === "gym" && ex.gymAlt) return ex.gymAlt;
  const arr = Array.isArray(eqList) && eqList.length ? eqList : ["bands"];
  const priority = ["gym", "pullup", "dumbbells", "bands", "bodyweight"];
  if (ex.id === "lateral_raise" && arr.includes("dumbbells")) return ex.variants.dumbbells;
  if (ex.id === "lat_pulldown" && arr.includes("gym")) return ex.variants.gym;
  if (ex.id === "lat_pulldown" && arr.includes("pullup")) return ex.variants.pullup;
  if (ex.id === "lat_pulldown" && arr.includes("bands")) return ex.variants.bands;
  if (ex.id === "seated_row" && arr.includes("gym")) return ex.variants.gym;
  if (ex.id === "seated_row" && arr.includes("bands")) return ex.variants.bands;
  if (ex.id === "face_pull" && arr.includes("bands")) return ex.variants.bands;
  if (ex.id === "face_pull" && arr.includes("gym")) return ex.variants.gym;
  for (const p of priority) {
    if (arr.includes(p) && ex.variants?.[p]) return ex.variants[p];
  }
  return ex.name;
}

function calcBMR(p) {
  return 10 * p.kg + 6.25 * p.cm - 5 * p.age + (p.sex === "Male" ? 5 : -161);
}

function calculateTargets(p) {
  const bmr = calcBMR(p);
  const goals = Array.isArray(p.goals) ? p.goals : ["vtaper"];
  const mult = goals.includes("stamina") ? 1.5 : (Number(p.days) >= 5 ? 1.45 : 1.38);
  const maint = bmr * mult;
  const bmi = p.kg / ((p.cm / 100) ** 2);
  let kcal = maint;
  if (goals.includes("fatloss") && goals.includes("muscle")) kcal = maint - 200;
  else if (goals.includes("fatloss") && bmi >= 18.5) kcal = maint - 420;
  else if (goals.includes("muscle")) kcal = maint + 260;
  else if (goals.includes("vtaper") && bmi >= 23) kcal = maint - 250;
  const floor = Math.max(Math.round(bmr), p.sex === "Male" ? 1500 : 1200);
  kcal = Math.round(Math.max(kcal, floor) / 10) * 10;
  const refKg = Math.min(p.kg, 25 * ((p.cm / 100) ** 2));
  const protein = Math.round(refKg * (goals.includes("muscle") || goals.includes("vtaper") ? 1.7 : 1.5));
  const fat = Math.round((kcal * 0.25) / 9);
  const carbs = Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const fibre = Math.round(Math.max(25, (kcal / 1000) * 14));
  return { k: kcal, p: protein, c: carbs, f: fat, fib: fibre };
}

function swapForAllergies(food, allergies, used) {
  const has = a => allergies.includes(a);
  if (food === "Toned milk" && has("dairy")) return has("soya") ? "Almond milk (unsweet)" : "Soy milk";
  if (food === "Curd / dahi" && has("dairy")) return used.includes("Dal / sambar (dry)") ? "Sprouts (moong)" : "Dal / sambar (dry)";
  if ((food === "Paneer (low fat)" || food === "Whey protein") && has("dairy")) return food === "Whey protein" ? "Plant protein" : (has("soya") ? "Rajma / chole (dry)" : "Tofu");
  if ((food === "Soya chunks (dry)" || food === "Tofu") && has("soya")) return has("dairy") ? "Rajma / chole (dry)" : "Paneer (low fat)";
  if (food === "Peanuts" && has("nuts")) return "Pumpkin seeds";
  if (food === "Almond milk (unsweet)" && has("nuts")) return has("soya") ? "Toned milk" : "Soy milk";
  if ((food === "Rolled oats" || food === "Atta (whole wheat)") && has("gluten")) return food === "Rolled oats" ? "Poha (dry)" : "Jowar / bajra flour";
  return food;
}

function generatePlan(profile) {
  const allergies = (profile.allergies || []).filter(a => a !== "none");
  const region = profile.region || "north";
  const diet = profile.diet || "Vegetarian";
  const eq = Array.isArray(profile.equipment) && profile.equipment.length ? profile.equipment : ["bands"];
  const goals = Array.isArray(profile.goals) && profile.goals.length ? profile.goals : ["vtaper"];
  const days = Number(profile.days) || 5;
  const targets = calculateTargets(profile);

  const template = structuredClone(VT_REGION_MEALS[region] || VT_REGION_MEALS.north);
  if (diet === "Eggetarian") template[0].items.push(["Egg (whole)", 100]);
  if (diet === "Non-veg") {
    template[0].items.push(["Egg (whole)", 100]);
    template[3].items[0] = ["Chicken breast (raw)", 160];
  }

  const meals = template.map(m => {
    const used = [];
    const items = m.items.map(([f, g]) => {
      let chosen = swapForAllergies(f, allergies, used);
      if (used.includes(chosen) && chosen === "Dal / sambar (dry)") chosen = "Sprouts (moong)";
      used.push(chosen);
      let adj = g;
      if (f === "Soya chunks (dry)" && chosen === "Paneer (low fat)") adj = 120;
      if (f === "Soya chunks (dry)" && chosen === "Tofu") adj = 160;
      if (f === "Curd / dahi" && chosen === "Sprouts (moong)") adj = 100;
      return { f: chosen, q: adj };
    });
    return { name: m.name, time: m.time, items };
  });

  const baseKcal = meals.reduce((sum, m) => sum + m.items.reduce((s, it) => s + ((VT_FOODS[it.f]?.m[0] || 0) * it.q) / 100, 0), 0);
  const ratio = baseKcal > 0 ? Math.min(1.6, Math.max(0.65, targets.k / baseKcal)) : 1;
  meals.forEach(m => {
    m.items = m.items.map(it => {
      if (it.f === "Cooking oil / ghee") return it;
      const step = it.q >= 100 ? 10 : 5;
      return { f: it.f, q: Math.max(step, Math.round((it.q * ratio) / step) * step) };
    });
  });

  const boost = goals.includes("vtaper") ? 1 : 0;
  const makeEx = (id, setsOverride, superset = null) => {
    const ex = findExercise(id);
    const isBeg = profile.experience === "Beginner";
    return {
      id: ex.id,
      name: pickVariant(ex, eq),
      sets: Math.max(2, (setsOverride ?? ex.defaultSets) - (isBeg ? 1 : 0)),
      reps: ex.defaultReps,
      restSec: ex.restSec,
      tempo: ex.tempo,
      superset,
      vtaper: ex.vtaper,
      category: ex.category
    };
  };

  const workouts = {};
  if (days === 3) {
    workouts[1] = { title: "Upper Width & Back", items: [makeEx("lat_pulldown", 4), makeEx("pushup", 3), makeEx("lateral_raise", 3 + boost, "A"), makeEx("face_pull", 3, "A"), makeEx("seated_row", 3)] };
    workouts[3] = { title: "Legs & Core", items: [makeEx("squat", 4), makeEx("rdl", 3), makeEx("lunge", 3), makeEx("plank", 3)] };
    workouts[5] = { title: "Shoulders & Arms", items: [makeEx("overhead_press", 3), makeEx("lat_pulldown", 3), makeEx("lateral_raise", 4), makeEx("curl", 3, "B"), makeEx("pushdown", 3, "B")] };
  } else if (days === 4) {
    workouts[1] = { title: "Back & Biceps (Width)", items: [makeEx("lat_pulldown", 4), makeEx("seated_row", 3), makeEx("face_pull", 3, "A"), makeEx("curl", 3, "A"), makeEx("dead_bug", 3)] };
    workouts[2] = { title: "Shoulders & Chest", items: [makeEx("lateral_raise", 3 + boost), makeEx("pushup", 4), makeEx("overhead_press", 3), makeEx("pushdown", 3)] };
    workouts[4] = { title: "Legs & Core", items: [makeEx("squat", 4), makeEx("rdl", 3), makeEx("lunge", 3), makeEx("plank", 3)] };
    workouts[5] = { title: "Upper V-Taper Polish", items: [makeEx("lat_pulldown", 3), makeEx("lateral_raise", 4, "B"), makeEx("face_pull", 3, "B"), makeEx("pushup", 3), makeEx("seated_row", 3)] };
  } else {
    workouts[1] = { title: "Back & Biceps (Width)", items: [makeEx("lat_pulldown", 4), makeEx("seated_row", 3), makeEx("face_pull", 3, "A"), makeEx("curl", 3, "A"), makeEx("dead_bug", 3)] };
    workouts[2] = { title: "Legs & Core", items: [makeEx("squat", 4), makeEx("lunge", 3), makeEx("rdl", 3), makeEx("plank", 3)] };
    workouts[3] = { title: "Shoulders & Chest", items: [makeEx("lateral_raise", 3 + boost), makeEx("pushup", 4), makeEx("overhead_press", 3), makeEx("pushdown", 3)] };
    workouts[4] = { title: "Cardio & Core", items: [makeEx("brisk_walk", 1), makeEx("dead_bug", 3), makeEx("plank", 3)] };
    workouts[5] = { title: "Upper V-Taper", items: [makeEx("lat_pulldown", 3), makeEx("pushup", 3), makeEx("lateral_raise", 4, "B"), makeEx("face_pull", 3, "B"), makeEx("seated_row", 3)] };
  }

  return { meals, workouts, targets, createdAt: new Date().toISOString() };
}

function suggestLeftoverMeal(remK, remP, diet = "Vegetarian") {
  const suggestions = [];
  if (remP >= 25 && remK <= 320) {
    if (diet === "Non-veg") suggestions.push({ name: "120 g grilled chicken + cucumber salad", kcal: 195, p: 28 });
    suggestions.push({ name: "1 scoop whey/plant protein + 1 guava", kcal: 190, p: 25 });
    suggestions.push({ name: "200 g Greek yogurt + roasted chana (20 g)", kcal: 220, p: 24 });
    if (diet !== "Vegetarian") suggestions.push({ name: "4 boiled egg whites + 1 whole egg", kcal: 155, p: 20 });
  } else if (remP >= 18 && remK >= 300) {
    suggestions.push({ name: "40 g soya chunks bhurji + 1 roti", kcal: 245, p: 24 });
    suggestions.push({ name: "100 g low-fat paneer tikka + salad", kcal: 220, p: 21 });
    suggestions.push({ name: "1 glass sattu sharbat + sprouts bowl", kcal: 265, p: 16 });
  } else {
    suggestions.push({ name: "1 bowl curd + 1 seasonal fruit", kcal: 165, p: 8 });
    suggestions.push({ name: "Handful roasted chana + black coffee", kcal: 120, p: 6 });
  }
  return suggestions;
}

function createDemoState() {
  const profile = {
    name: "Aarav", age: 24, sex: "Male", cm: 176, kg: 76.0, tw: 71,
    goals: ["vtaper", "fatloss"], equipment: ["bands", "dumbbells"],
    diet: "Vegetarian", region: "north", allergies: ["none"],
    days: 5, experience: "Intermediate", coachStyle: "bro", flag: "None"
  };
  const plan = generatePlan(profile);
  const days = {};
  const today = new Date();
  const fmt = d => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

  for (let i = 20; i >= 0; i--) {
    const dt = new Date(today); dt.setDate(today.getDate() - i);
    const key = fmt(dt), dow = dt.getDay(), w = plan.workouts[dow];
    const progress = (20 - i) / 20;
    const kg = +(76.4 - progress * 2.1 + Math.sin(i * 1.1) * 0.25).toFixed(1);
    const waist = +(86.5 - progress * 2.7 + Math.cos(i * 0.9) * 0.2).toFixed(1);
    const exLogs = {};
    if (w && i > 0) {
      w.items.forEach(ex => {
        const sets = [];
        for (let s = 0; s < ex.sets; s++) {
          const bump = Math.floor(progress * 3);
          const rep = ex.reps.includes("min") ? 35 : (ex.reps.includes("s") ? 30 + bump * 5 : Math.min(20, 10 + bump + (s === 0 ? 1 : 0)));
          const load = ex.name.toLowerCase().includes("db") ? `${6 + Math.floor(progress * 2)} kg` : ex.name.toLowerCase().includes("band") ? (progress > 0.55 ? "Green" : "Red") : "BW";
          sets.push({ reps: String(rep), load, done: i % 6 !== 0 || s < 2 });
        }
        exLogs[ex.id] = sets;
      });
    }
    const mealChecks = {};
    plan.meals.forEach((_, mi) => { mealChecks[mi] = i === 0 ? mi < 2 : (i % 5 !== 0 || mi !== 2); });
    days[key] = {
      kg: i % 2 === 0 || i === 0 ? String(kg) : "",
      waist: i % 3 === 0 || i === 0 ? String(waist) : "",
      shoulder: i === 20 ? "112" : (i === 0 ? "114" : ""),
      chest: i === 20 ? "96" : (i === 0 ? "97.5" : ""),
      steps: i === 0 ? "5840" : String(Math.round(8100 + Math.sin(i * 1.7) * 1900)),
      sleep: String(+(6.9 + Math.cos(i * 1.3) * 0.6).toFixed(1)),
      water: i === 0 ? 5 : 7 + (i % 3),
      supps: i === 0 ? { creatine: true, whey: false } : { creatine: true, whey: i % 2 === 0, vitd: i % 3 === 0 },
      note: i === 0 ? "Pumped for shoulders & back width!" : "",
      mealChecks, itemChecks: {}, qtyOv: {}, swaps: {},
      extras: i === 0 ? [{ name: "Chai (milk + sugar)", kcal: 75, p: 2, c: 11, f: 2.5, fib: 0 }] : [],
      exLogs
    };
  }

  return {
    profile, plan, customFoods: {}, customExercises: [], photos: [], days,
    theme: "mint", units: "metric", workoutMode: "auto",
    music: { app: "spotify", playlistName: "Gym PR Mix", url: "", ytUrl: "" },
    reminders: { enabled: false, waterHours: 2, meals: { Breakfast: "08:30", Lunch: "13:15", "Evening Snack": "17:15", Dinner: "20:30" } },
    fasting: { active: false, startIso: null, targetHours: 16 },
    aiConfig: { backendUrl: "", geminiKey: "" },
    aiHistory: [{ role: "ai", text: "Hey Aarav! Ready to sharpen your V-Taper? Ask me to tweak meals, suggest protein swaps, or grill you for a fresh plan." }],
    sheets: { connected: false, sheetUrl: "", lastSync: null },
    startDate: fmt(new Date(today.getTime() - 20 * 864e5)),
    lastBackup: null, prev: null
  };
}
