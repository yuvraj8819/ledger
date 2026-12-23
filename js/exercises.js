// Exercise library for the Training app. No DOM, no storage.
//
// Row: [name, muscle, type, equipment, aliases?, met?]
//   muscle    chest | back | shoulders | biceps | triceps | forearms | quads | hamstrings | glutes | calves | core | full | cardio
//   type      weights (kg × reps) | bodyweight (reps, extra kg optional) | timed (seconds held) |
//             cardio (minutes, km, kcal) | functional (reps or time, kg optional) | mobility (minutes)
//   met       energy cost for the calorie estimate (Compendium of Physical Activities, rounded). Weights default to 5.
//
// Calories from a workout are estimates: MET × body weight (kg) × hours.

const W = 'weights', B = 'bodyweight', T = 'timed', C = 'cardio', F = 'functional', M = 'mobility';

const ROWS = [
  // ---------------- chest
  ['Barbell Bench Press', 'chest', W, 'barbell', 'flat bench bb'],
  ['Incline Barbell Bench Press', 'chest', W, 'barbell', 'incline bench bb'],
  ['Decline Barbell Bench Press', 'chest', W, 'barbell', 'decline bench'],
  ['Dumbbell Bench Press', 'chest', W, 'dumbbell', 'db flat press'],
  ['Incline Dumbbell Press', 'chest', W, 'dumbbell', 'db incline press'],
  ['Decline Dumbbell Press', 'chest', W, 'dumbbell', 'db decline'],
  ['Dumbbell Fly', 'chest', W, 'dumbbell', 'flyes flys'],
  ['Incline Dumbbell Fly', 'chest', W, 'dumbbell', 'flyes flys'],
  ['Machine Chest Press', 'chest', W, 'machine', 'seated chest press'],
  ['Incline Machine Press', 'chest', W, 'machine', 'incline chest press'],
  ['Hammer Strength Chest Press', 'chest', W, 'machine', 'plate loaded'],
  ['Pec Deck', 'chest', W, 'machine', 'machine fly butterfly'],
  ['Cable Crossover (high to low)', 'chest', W, 'cable', 'cable fly'],
  ['Low to High Cable Fly', 'chest', W, 'cable', 'upper chest cable fly'],
  ['Single-Arm Cable Press', 'chest', W, 'cable', ''],
  ['Smith Machine Bench Press', 'chest', W, 'smith', ''],
  ['Smith Machine Incline Press', 'chest', W, 'smith', ''],
  ['Landmine Press', 'chest', W, 'barbell', ''],
  ['Floor Press', 'chest', W, 'barbell', ''],
  ['Dumbbell Pullover', 'chest', W, 'dumbbell', 'pull over'],
  ['Svend Press', 'chest', W, 'plate', 'plate press'],
  ['Push-Up', 'chest', B, 'bodyweight', 'pushup press up'],
  ['Incline Push-Up', 'chest', B, 'bodyweight', 'pushup'],
  ['Decline Push-Up', 'chest', B, 'bodyweight', 'pushup'],
  ['Weighted Push-Up', 'chest', B, 'bodyweight', 'pushup'],
  ['Archer Push-Up', 'chest', B, 'bodyweight', 'pushup'],
  ['Chest Dips', 'chest', B, 'bodyweight', 'dip'],
  // ---------------- back
  ['Deadlift', 'back', W, 'barbell', 'conventional deadlift dl'],
  ['Rack Pull', 'back', W, 'barbell', 'block pull'],
  ['Pull-Up', 'back', B, 'bodyweight', 'pullup wide grip'],
  ['Weighted Pull-Up', 'back', B, 'bodyweight', 'pullup'],
  ['Chin-Up', 'back', B, 'bodyweight', 'chinup underhand'],
  ['Assisted Pull-Up', 'back', W, 'machine', 'pullup machine'],
  ['Lat Pulldown', 'back', W, 'cable', 'wide grip pulldown lats'],
  ['Close-Grip Lat Pulldown', 'back', W, 'cable', 'v bar pulldown'],
  ['Reverse-Grip Lat Pulldown', 'back', W, 'cable', 'underhand pulldown'],
  ['Single-Arm Lat Pulldown', 'back', W, 'cable', ''],
  ['Straight-Arm Pulldown', 'back', W, 'cable', 'lat prayer pullover'],
  ['Seated Cable Row', 'back', W, 'cable', 'low row'],
  ['Single-Arm Cable Row', 'back', W, 'cable', ''],
  ['Barbell Row', 'back', W, 'barbell', 'bent over row'],
  ['Pendlay Row', 'back', W, 'barbell', ''],
  ['One-Arm Dumbbell Row', 'back', W, 'dumbbell', 'db row kroc'],
  ['Chest-Supported Dumbbell Row', 'back', W, 'dumbbell', 'incline row'],
  ['T-Bar Row', 'back', W, 'barbell', 'tbar'],
  ['Seated Machine Row', 'back', W, 'machine', 'hammer strength row'],
  ['Seal Row', 'back', W, 'barbell', ''],
  ['Meadows Row', 'back', W, 'barbell', 'landmine row'],
  ['Inverted Row', 'back', B, 'bodyweight', 'australian pull up'],
  ['Lat Pullover Machine', 'back', W, 'machine', ''],
  ['Back Extension', 'back', B, 'bodyweight', 'hyperextension lower back'],
  ['Barbell Shrug', 'back', W, 'barbell', 'traps shrugs'],
  ['Dumbbell Shrug', 'back', W, 'dumbbell', 'traps shrugs'],
  ['Superman', 'back', B, 'bodyweight', 'lower back'],
  // ---------------- shoulders
  ['Overhead Press', 'shoulders', W, 'barbell', 'ohp military press standing press'],
  ['Seated Dumbbell Shoulder Press', 'shoulders', W, 'dumbbell', 'db shoulder press'],
  ['Arnold Press', 'shoulders', W, 'dumbbell', ''],
  ['Machine Shoulder Press', 'shoulders', W, 'machine', ''],
  ['Smith Machine Shoulder Press', 'shoulders', W, 'smith', ''],
  ['Push Press', 'shoulders', W, 'barbell', ''],
  ['Landmine Shoulder Press', 'shoulders', W, 'barbell', ''],
  ['Lateral Raise', 'shoulders', W, 'dumbbell', 'side raise side delts'],
  ['Cable Lateral Raise', 'shoulders', W, 'cable', 'side raise'],
  ['Machine Lateral Raise', 'shoulders', W, 'machine', 'side raise'],
  ['Front Raise', 'shoulders', W, 'dumbbell', 'front delts'],
  ['Plate Front Raise', 'shoulders', W, 'plate', ''],
  ['Rear Delt Fly', 'shoulders', W, 'dumbbell', 'reverse fly rear delts'],
  ['Reverse Pec Deck', 'shoulders', W, 'machine', 'rear delt machine'],
  ['Face Pull', 'shoulders', W, 'cable', 'rear delts'],
  ['Upright Row', 'shoulders', W, 'barbell', ''],
  ['Y-Raise', 'shoulders', W, 'dumbbell', ''],
  ['Pike Push-Up', 'shoulders', B, 'bodyweight', 'pushup'],
  ['Handstand Push-Up', 'shoulders', B, 'bodyweight', 'hspu'],
  // ---------------- biceps
  ['Barbell Curl', 'biceps', W, 'barbell', 'bicep curl'],
  ['EZ-Bar Curl', 'biceps', W, 'barbell', 'ez bar bicep curl'],
  ['Dumbbell Curl', 'biceps', W, 'dumbbell', 'bicep curl alternating'],
  ['Hammer Curl', 'biceps', W, 'dumbbell', 'neutral grip'],
  ['Incline Dumbbell Curl', 'biceps', W, 'dumbbell', ''],
  ['Preacher Curl', 'biceps', W, 'barbell', 'scott curl ez'],
  ['Machine Preacher Curl', 'biceps', W, 'machine', ''],
  ['Concentration Curl', 'biceps', W, 'dumbbell', ''],
  ['Cable Curl', 'biceps', W, 'cable', ''],
  ['Rope Hammer Curl', 'biceps', W, 'cable', ''],
  ['Bayesian Cable Curl', 'biceps', W, 'cable', ''],
  ['Spider Curl', 'biceps', W, 'dumbbell', ''],
  ['Zottman Curl', 'biceps', W, 'dumbbell', ''],
  ['21s (Barbell Curl)', 'biceps', W, 'barbell', 'twenty ones'],
  // ---------------- triceps
  ['Close-Grip Bench Press', 'triceps', W, 'barbell', 'cgbp'],
  ['Triceps Pushdown (Rope)', 'triceps', W, 'cable', 'rope pushdown tricep'],
  ['Triceps Pushdown (Bar)', 'triceps', W, 'cable', 'straight bar v bar tricep'],
  ['Single-Arm Cable Pushdown', 'triceps', W, 'cable', 'tricep'],
  ['Overhead Cable Extension', 'triceps', W, 'cable', 'tricep'],
  ['Overhead Dumbbell Extension', 'triceps', W, 'dumbbell', 'tricep french press'],
  ['Skull Crusher (EZ Bar)', 'triceps', W, 'barbell', 'lying tricep extension'],
  ['Dumbbell Skull Crusher', 'triceps', W, 'dumbbell', 'tricep'],
  ['JM Press', 'triceps', W, 'barbell', ''],
  ['Dumbbell Kickback', 'triceps', W, 'dumbbell', 'tricep'],
  ['Cable Kickback', 'triceps', W, 'cable', 'tricep'],
  ['Machine Dip', 'triceps', W, 'machine', 'tricep dip machine'],
  ['Triceps Dips', 'triceps', B, 'bodyweight', 'parallel bar dip'],
  ['Bench Dips', 'triceps', B, 'bodyweight', ''],
  ['Diamond Push-Up', 'triceps', B, 'bodyweight', 'close pushup'],
  // ---------------- forearms
  ['Wrist Curl', 'forearms', W, 'dumbbell', 'forearm'],
  ['Reverse Wrist Curl', 'forearms', W, 'dumbbell', 'forearm'],
  ['Reverse Curl', 'forearms', W, 'barbell', 'forearm'],
  ['Plate Pinch', 'forearms', T, 'plate', 'grip'],
  ['Dead Hang', 'forearms', T, 'bodyweight', 'grip bar hang'],
  // ---------------- legs: quads
  ['Back Squat', 'quads', W, 'barbell', 'squat barbell squat'],
  ['Front Squat', 'quads', W, 'barbell', 'squat'],
  ['Goblet Squat', 'quads', W, 'dumbbell', 'squat kettlebell'],
  ['Hack Squat', 'quads', W, 'machine', 'squat'],
  ['Leg Press', 'quads', W, 'machine', ''],
  ['Smith Machine Squat', 'quads', W, 'smith', 'squat'],
  ['Belt Squat', 'quads', W, 'machine', 'squat'],
  ['Box Squat', 'quads', W, 'barbell', 'squat'],
  ['Bulgarian Split Squat', 'quads', W, 'dumbbell', 'split squat rfess'],
  ['Walking Lunge', 'quads', W, 'dumbbell', 'lunges'],
  ['Reverse Lunge', 'quads', W, 'dumbbell', 'lunges'],
  ['Step-Up', 'quads', W, 'dumbbell', 'box step up'],
  ['Leg Extension', 'quads', W, 'machine', 'quad extension'],
  ['Sissy Squat', 'quads', B, 'bodyweight', 'squat'],
  ['Pistol Squat', 'quads', B, 'bodyweight', 'single leg squat'],
  ['Bodyweight Squat', 'quads', B, 'bodyweight', 'air squat'],
  ['Wall Sit', 'quads', T, 'bodyweight', ''],
  // ---------------- legs: hamstrings
  ['Romanian Deadlift', 'hamstrings', W, 'barbell', 'rdl'],
  ['Dumbbell Romanian Deadlift', 'hamstrings', W, 'dumbbell', 'rdl db'],
  ['Stiff-Leg Deadlift', 'hamstrings', W, 'barbell', 'sldl'],
  ['Lying Leg Curl', 'hamstrings', W, 'machine', 'hamstring curl'],
  ['Seated Leg Curl', 'hamstrings', W, 'machine', 'hamstring curl'],
  ['Standing Leg Curl', 'hamstrings', W, 'machine', 'hamstring curl'],
  ['Nordic Curl', 'hamstrings', B, 'bodyweight', 'nordic hamstring'],
  ['Good Morning', 'hamstrings', W, 'barbell', ''],
  ['Glute-Ham Raise', 'hamstrings', B, 'bodyweight', 'ghr'],
  // ---------------- legs: glutes
  ['Barbell Hip Thrust', 'glutes', W, 'barbell', 'hip thrust'],
  ['Machine Hip Thrust', 'glutes', W, 'machine', 'hip thrust'],
  ['Glute Bridge', 'glutes', B, 'bodyweight', ''],
  ['Cable Glute Kickback', 'glutes', W, 'cable', 'kickback'],
  ['Hip Abduction Machine', 'glutes', W, 'machine', 'abductor'],
  ['Hip Adduction Machine', 'glutes', W, 'machine', 'adductor inner thigh'],
  ['Sumo Deadlift', 'glutes', W, 'barbell', 'deadlift'],
  ['Single-Leg Romanian Deadlift', 'glutes', W, 'dumbbell', 'rdl'],
  // ---------------- legs: calves
  ['Standing Calf Raise', 'calves', W, 'machine', 'calf raise'],
  ['Seated Calf Raise', 'calves', W, 'machine', 'calf raise'],
  ['Leg Press Calf Raise', 'calves', W, 'machine', 'calf raise'],
  ['Smith Machine Calf Raise', 'calves', W, 'smith', 'calf raise'],
  ['Single-Leg Calf Raise', 'calves', B, 'bodyweight', 'calf raise'],
  // ---------------- core
  ['Plank', 'core', T, 'bodyweight', 'abs'],
  ['Side Plank', 'core', T, 'bodyweight', 'abs obliques'],
  ['Hollow Hold', 'core', T, 'bodyweight', 'abs'],
  ['Crunch', 'core', B, 'bodyweight', 'abs'],
  ['Cable Crunch', 'core', W, 'cable', 'abs'],
  ['Machine Crunch', 'core', W, 'machine', 'abs'],
  ['Sit-Up', 'core', B, 'bodyweight', 'abs situp'],
  ['Decline Sit-Up', 'core', B, 'bodyweight', 'abs'],
  ['Hanging Leg Raise', 'core', B, 'bodyweight', 'abs'],
  ['Hanging Knee Raise', 'core', B, 'bodyweight', 'abs'],
  ['Lying Leg Raise', 'core', B, 'bodyweight', 'abs'],
  ['Toes-to-Bar', 'core', B, 'bodyweight', 'abs'],
  ['Ab Wheel Rollout', 'core', B, 'other', 'abs roller'],
  ['Russian Twist', 'core', B, 'bodyweight', 'abs obliques'],
  ['Bicycle Crunch', 'core', B, 'bodyweight', 'abs'],
  ['V-Up', 'core', B, 'bodyweight', 'abs'],
  ['Dead Bug', 'core', B, 'bodyweight', 'abs'],
  ['Bird Dog', 'core', B, 'bodyweight', 'abs lower back'],
  ['Pallof Press', 'core', W, 'cable', 'anti rotation'],
  ['Cable Woodchopper', 'core', W, 'cable', 'wood chop obliques'],
  ['Dragon Flag', 'core', B, 'bodyweight', 'abs'],
  // ---------------- functional and Olympic
  ['Power Clean', 'full', W, 'barbell', 'olympic clean'],
  ['Hang Clean', 'full', W, 'barbell', 'olympic clean'],
  ['Clean and Jerk', 'full', W, 'barbell', 'olympic'],
  ['Snatch', 'full', W, 'barbell', 'olympic'],
  ['Clean and Press', 'full', W, 'barbell', ''],
  ['Thruster', 'full', F, 'barbell', 'squat press'],
  ['Kettlebell Swing', 'full', F, 'kettlebell', 'kb swing', 9.8],
  ['Kettlebell Snatch', 'full', F, 'kettlebell', 'kb', 9.8],
  ['Turkish Get-Up', 'full', F, 'kettlebell', 'tgu', 6],
  ['Burpees', 'full', F, 'bodyweight', 'burpee', 8],
  ['Box Jumps', 'quads', F, 'other', 'plyometric', 8],
  ['Jump Squat', 'quads', F, 'bodyweight', 'squat jump plyometric', 8],
  ['Skater Jumps', 'full', F, 'bodyweight', 'plyometric', 8],
  ['Mountain Climbers', 'core', F, 'bodyweight', 'abs', 8],
  ['Jumping Jacks', 'full', F, 'bodyweight', 'star jumps', 7.7],
  ['High Knees', 'full', F, 'bodyweight', '', 8],
  ['Bear Crawl', 'full', F, 'bodyweight', '', 8],
  ['Battle Ropes', 'full', F, 'other', 'rope waves', 10.3],
  ['Sled Push', 'full', F, 'other', 'prowler', 8],
  ['Sled Pull', 'full', F, 'other', '', 8],
  ["Farmer's Carry", 'forearms', F, 'dumbbell', 'farmer walk carry grip', 6],
  ['Suitcase Carry', 'core', F, 'dumbbell', 'carry', 6],
  ['Wall Balls', 'full', F, 'other', 'wall ball medicine ball', 8],
  ['Medicine Ball Slam', 'full', F, 'other', 'med ball slam', 8],
  ['Tire Flip', 'full', F, 'other', 'tyre flip', 8],
  ['Sandbag Carry', 'full', F, 'other', '', 7],
  ['Man Makers', 'full', F, 'dumbbell', '', 8],
  ['Devil Press', 'full', F, 'dumbbell', '', 8],
  ['Circuit Training', 'full', F, 'other', 'hiit circuit', 8],
  ['CrossFit WOD', 'full', F, 'other', 'crossfit workout', 9],
  // ---------------- cardio
  ['Treadmill Walk', 'cardio', C, 'machine', 'walking treadmill', 3.5],
  ['Incline Treadmill Walk', 'cardio', C, 'machine', '12 3 30 incline walk', 6],
  ['Brisk Walk', 'cardio', C, 'none', 'walking', 4.3],
  ['Outdoor Walk', 'cardio', C, 'none', 'walking', 3.5],
  ['Jogging', 'cardio', C, 'none', 'jog run', 7],
  ['Running (outdoor)', 'cardio', C, 'none', 'run', 9.8],
  ['Treadmill Run', 'cardio', C, 'machine', 'run', 9],
  ['Sprints / Intervals', 'cardio', C, 'none', 'sprint hiit run', 12],
  ['Cycling (outdoor)', 'cardio', C, 'none', 'bike cycle', 8],
  ['Stationary Bike', 'cardio', C, 'machine', 'cycle exercise bike', 6.8],
  ['Spin Class', 'cardio', C, 'machine', 'spinning cycle', 8.5],
  ['Elliptical', 'cardio', C, 'machine', 'cross trainer', 5],
  ['Rowing Machine', 'cardio', C, 'machine', 'rower erg', 7],
  ['Stair Climber', 'cardio', C, 'machine', 'stairmaster stepmill stairs', 9],
  ['Stair Climbing', 'cardio', C, 'none', 'stairs', 8],
  ['Swimming (laps)', 'cardio', C, 'none', 'swim', 8],
  ['Jump Rope', 'cardio', C, 'other', 'skipping rope', 11],
  ['HIIT Class', 'cardio', C, 'none', 'hiit', 8],
  ['Zumba', 'cardio', C, 'none', 'dance', 6.5],
  ['Dance Workout', 'cardio', C, 'none', 'dance', 6.5],
  ['Aerobics', 'cardio', C, 'none', '', 7],
  ['Hiking', 'cardio', C, 'none', 'trek', 6],
  ['Boxing (bag work)', 'cardio', C, 'other', 'punching bag', 7.8],
  ['Kickboxing', 'cardio', C, 'none', '', 10],
  ['Martial Arts', 'cardio', C, 'none', 'karate taekwondo', 10],
  ['Badminton', 'cardio', C, 'none', 'sport', 5.5],
  ['Football', 'cardio', C, 'none', 'soccer sport', 8],
  ['Cricket', 'cardio', C, 'none', 'sport', 5],
  ['Basketball', 'cardio', C, 'none', 'sport', 6.5],
  ['Tennis', 'cardio', C, 'none', 'sport', 7.3],
  ['Table Tennis', 'cardio', C, 'none', 'ping pong sport', 4],
  ['Volleyball', 'cardio', C, 'none', 'sport', 4],
  // ---------------- mobility and yoga
  ['Yoga', 'full', M, 'none', 'hatha', 2.5],
  ['Power Yoga', 'full', M, 'none', 'vinyasa', 4],
  ['Surya Namaskar', 'full', M, 'none', 'sun salutation yoga', 3.8],
  ['Pilates', 'core', M, 'none', '', 3],
  ['Stretching', 'full', M, 'none', 'mobility flexibility', 2.3],
  ['Foam Rolling', 'full', M, 'other', 'mobility recovery', 2],
];

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const EXERCISES = ROWS.map(([name, muscle, type, equip, aliases = '', met]) => ({
  id: `ex:${slug(name)}`, name, muscle, type, equip, aliases,
  met: met ?? (type === W || type === B ? 5 : type === T ? 3.8 : 4),
}));
const byId = new Map(EXERCISES.map((e) => [e.id, e]));
export const exerciseById = (id, custom = []) => custom.find((e) => e.id === id) || byId.get(id) || null;

// Muscle groups a plan day can focus on, and the muscles each covers.
export const GROUPS = {
  chest: { label: 'Chest', muscles: ['chest'] },
  back: { label: 'Back', muscles: ['back'] },
  shoulders: { label: 'Shoulders', muscles: ['shoulders'] },
  biceps: { label: 'Biceps', muscles: ['biceps'] },
  triceps: { label: 'Triceps', muscles: ['triceps'] },
  arms: { label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  legs: { label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
  core: { label: 'Core', muscles: ['core'] },
  full: { label: 'Full body', muscles: ['full', 'chest', 'back', 'quads', 'shoulders'] },
  cardio: { label: 'Cardio', muscles: ['cardio'] },
};
export const MUSCLE_LABEL = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
  quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves', core: 'Core', full: 'Full body', cardio: 'Cardio' };
export const TYPE_LABEL = { weights: 'Weights', bodyweight: 'Bodyweight', timed: 'Hold', cardio: 'Cardio', functional: 'Functional', mobility: 'Yoga & mobility' };

const id = (n) => `ex:${slug(n)}`;
/** What Thursday and Friday had built in before 2.11, when they didn't repeat Monday and Tuesday. */
const OLD_SECOND = {
  4: ['Incline Barbell Bench Press', 'Dumbbell Bench Press', 'Pec Deck', 'Low to High Cable Fly', 'Close-Grip Bench Press', 'Overhead Dumbbell Extension', 'Triceps Pushdown (Bar)'],
  5: ['Pull-Up', 'T-Bar Row', 'Chest-Supported Dumbbell Row', 'Close-Grip Lat Pulldown', 'Face Pull', 'Preacher Curl', 'Cable Curl', 'Concentration Curl'],
};
/** Gives Thursday your Monday exercises and Friday your Tuesday ones, unless you've already changed that day yourself or the muscles differ. */
export function repeatWeek(plan) {
  const out = { ...plan };
  for (const [from, to] of [[1, 4], [2, 5]]) {
    const a = plan[from], b = plan[to];
    if (a?.exercises?.length && b && [...a.focus].sort().join() === [...b.focus].sort().join() && b.exercises.join() === OLD_SECOND[to].map(id).join()) out[to] = { focus: [...a.focus], exercises: [...a.exercises] };
  }
  return out;
}

/**
 * The default week, as asked: Monday chest & triceps, Tuesday back & biceps, Wednesday legs, Thursday chest & triceps,
 * Friday back & biceps, Saturday shoulders & arms, Sunday rest. Thursday repeats Monday's exercises and Friday
 * repeats Tuesday's. Keys are JS weekdays (0 = Sunday).
 */
export function defaultPlan() {
  return repeatWeek({
    1: { focus: ['chest', 'triceps'], exercises: ['Barbell Bench Press', 'Incline Dumbbell Press', 'Machine Chest Press', 'Cable Crossover (high to low)', 'Triceps Pushdown (Rope)', 'Overhead Cable Extension', 'Skull Crusher (EZ Bar)'].map(id) },
    2: { focus: ['back', 'biceps'], exercises: ['Lat Pulldown', 'Barbell Row', 'Seated Cable Row', 'One-Arm Dumbbell Row', 'Straight-Arm Pulldown', 'Barbell Curl', 'Incline Dumbbell Curl', 'Hammer Curl'].map(id) },
    3: { focus: ['legs'], exercises: ['Back Squat', 'Leg Press', 'Romanian Deadlift', 'Leg Extension', 'Lying Leg Curl', 'Standing Calf Raise'].map(id) },
    4: { focus: ['chest', 'triceps'], exercises: OLD_SECOND[4].map(id) },
    5: { focus: ['back', 'biceps'], exercises: OLD_SECOND[5].map(id) },
    6: { focus: ['shoulders', 'arms'], exercises: ['Seated Dumbbell Shoulder Press', 'Lateral Raise', 'Rear Delt Fly', 'Dumbbell Shrug', 'EZ-Bar Curl', 'Hammer Curl', 'Triceps Pushdown (Rope)', 'Overhead Dumbbell Extension'].map(id) },
    0: { focus: [], exercises: [] }, // rest
  });
}

/** Exercises to start from for some muscle groups: the library's first few for each muscle. */
export function suggestFor(focus) {
  const out = [];
  for (const m of new Set(focus.flatMap((k) => GROUPS[k]?.muscles || []))) for (const e of EXERCISES.filter((x) => x.muscle === m && (x.type === 'weights' || m === 'cardio')).slice(0, m === 'cardio' ? 2 : 3)) out.push(e.id);
  return [...new Set(out)];
}

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, ' ').trim();
/** Search the library (and your own exercises) by name, alias, muscle, type or equipment. Every word must match. */
export function searchExercises(query, { custom = [], muscles = null, type = null, limit = 80 } = {}) {
  const words = norm(query).split(' ').filter(Boolean).map((w) => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w));
  const pool = [...custom, ...EXERCISES].filter((e) => (!muscles || muscles.includes(e.muscle)) && (!type || e.type === type));
  if (!words.length) return pool.slice(0, limit);
  const out = [];
  for (const [i, e] of pool.entries()) {
    const name = norm(e.name), hay = `${name} ${norm(e.aliases)} ${e.muscle} ${norm(MUSCLE_LABEL[e.muscle])} ${e.type} ${e.equip}`;
    let score = 0, ok = true;
    for (const w of words) {
      if (name.startsWith(w)) score += 6; else if (new RegExp(`\\b${w}`).test(name)) score += 4; else if (hay.includes(w)) score += 1;
      else { ok = false; break; }
    }
    if (ok) out.push([score, i, e]);
  }
  return out.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, limit).map((x) => x[2]);
}
