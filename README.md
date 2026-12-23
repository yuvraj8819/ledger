# Balance

Money, steps and food in one private app (formerly **Ledger**). It runs in the browser as an installable phone app (PWA), keeps everything on the device, and needs no account, server or build step. Inside it are three apps: **Ledger** for cash, UPI and cards, **Health** for Apple Watch steps with rewards and fines, and **Diet & food**.

The logo is three arcs around a balance point: red for money, green for steps, amber for food. The source is `icons/icon-full.svg` (full-bleed, for the iPhone home screen and Android) and `icons/icon.svg` (rounded, for the favicon). The PNGs are rendered from the full-bleed SVG.

The rename only changes what you see. Saved data keys (`ledger.v1`), backups and the web address (`/ledger/`) are unchanged, so existing data carries over.
## What it does

Opening Ledger shows a launcher with three apps, each with today's headline: **Ledger** (money), **Health** (steps, with rewards and fines) and **Diet & food** (calories, macros, water). Tapping one opens just that app, with its own tabs. The back button, or the phone's back gesture, returns to the launcher. They share one set of data on the device, so steps and food still settle into the ledger balance every night.

| App | Tabs |
|---|---|
| Ledger | Home · Ledger · Accounts · Pay · Settings |
| Health | Today (steps, the day's money) · Days (every settled day) · Setup (Apple Watch, goals & money) |
| Diet & food | Today (food, macros, water) · Meals (your meals and scanned foods) · Body (targets, weight) |


| Screen | What's there |
|---|---|
| **Home** | Total balance split into cash and bank·UPI (plus credit card due), **safe to spend today** with a 7-day spending chart, this month's spent / for others / received, people who owe you, rewind prompt, recent entries |
| **Ledger** | Today / 7 days / 30 days / month / all. Spent vs received, spending by category, money received by source, by account, and the full day-by-day list with cash, bank·card, spent, for others, received and transfer filters |
| **Accounts** | Buckets such as Savings, Personal or Goa trip, each with in / out / left. Transfers between accounts, cash ↔ bank and card bill payments. People you've paid for and what they still owe, with a one-tap "paid me back". Totals by whose money it was |
| **Health** | Today's steps (from your Apple Watch via Apple Health) and the food you've logged, the money the day will earn or cost, this month's earned / lost, and past days. Walk back through days to fix steps or meals |
| **Pay** | Pay any UPI ID or pasted `upi://` link, or a saved payee. Opens the phone's UPI app with the amount filled in, then asks whether it went through and logs it. Upcoming recurring bills |
| **Settings** | Money & bills (opening balances, monthly budget, recurring bills) · Accounts & tags (accounts, whose money, categories, people) · Rewind (off / weekly / monthly) · Privacy & lock (4-digit passcode, auto-lock, hide amounts, hidden entries) · Export & backup (CSV for Excel, JSON backup, restore) · This device (daily snapshots, demo data, erase) |

Also: a **new entry** sheet for spent, received or *for someone* (with "they'll pay me back"), with "not from my balance" and "hide this entry" options. There's a **calculator** (the button in the amount field) whose answer fills the amount, **search** by note, person, category or exact amount, undo after deleting, and light and dark themes.

### How the numbers work

- **Cash in hand / Bank · UPI**: opening balance plus received, minus spent. Cash entries move cash. UPI and debit card entries move the bank. Credit card spending doesn't touch either until you log a *card bill* transfer; until then it shows as **credit card due**.
- **Not from my balance**: counts as spending in reports, but doesn't change any balance (someone else paid).
- **Safe to spend today**: with a monthly budget, it's what's left of the budget split over the days left in the month, today included. Without a budget, it's your balance at the start of today split the same way. Spending under today's figure raises tomorrow's.
- **Accounts** are buckets inside your total. Opening balances land in the first account. Account totals equal the Home total, minus any credit card due.
- Amounts are stored as whole paise, so totals never drift.

### Health: steps and food that move money

Each finished day settles into the ledger as entries dated that day at 11:59 PM:

| The day | Ledger |
|---|---|
| 10,000+ steps | **+₹500** (received, "Fitness reward") |
| Under 10,000 steps | **−₹1,000** (spent, "Fitness penalty") |
| A cheat meal, or calories ≥ goal + 500 | **−₹1,000** |
| Missed steps *and* overate | still one **−₹1,000** |

**Cheat-meal days:** a cheat meal already costs ₹1,000, so that day's steps don't count. There's no +₹500 for them and no fine for missing them, and the Paste/Type steps buttons are hidden for that day. Days settled before 2.6.0 keep their old rules.

**Injury day:** tap **Injured** on a day in Health or Training (or **Injured today** on the Diet & food card). Steps don't count, nothing can be fined, and that day's calorie goal is 500 kcal lower. You choose whether the **+₹500** is added: it asks when you mark the day, and **Yes / No** on the day's card changes it any time, also for past days. Until you say yes, no money moves. Skip takes a day out completely instead.

**Skip a day:** open any day and tap **Skip this day** when you don't want it tracked (travel, sick). Its steps and food stop counting, any reward or fine for it comes back out of the ledger, and it no longer waits for steps. **Count this day again** undoes it.

Hitting the steps and overeating on the same day gives +₹500 and −₹1,000. All numbers are editable in Health → Goals & money. Rule changes count from today on, and settled days keep the rules they were settled with. Editing a past day's steps or meals re-settles that day. Settling runs on open, on return to the app and at midnight, and never posts a day twice.

**Steps from Apple Watch.** A website can't read Apple Health, so an iPhone Shortcut reads the day's steps and copies `2026-11-10=12034` to the clipboard, and **Paste from Health** reads it in. A daily 11:59 PM automation runs the Shortcut. The full steps are in Health → Connect Apple Watch. A `#steps=2026-11-10=12034` link also works where the link opens the installed app (Android, desktop). On iPhone the home-screen app keeps its own storage apart from Safari, which is why it pastes instead.

A day with no step count waits. So does a count taken before 11:30 PM that's under the goal, because that count isn't final yet. Nothing is fined without a final count.

### Food: targets, search, barcodes and labels

- **Body & goal** (first thing in setup): sex, age, height, weight, optional body fat, activity and goal. Ledger works out maintenance (Katch-McArdle with body fat, Mifflin-St Jeor without), a daily target, protein / carbs / fat, fibre, a sugar cap and water. Safety limits: never below your resting burn, weight loss capped at 1% of body weight a week, and under 18 at 0.5% (max 0.5 kg) with carbs held at 130 g or more and no adult BMI label. The target becomes the calorie goal for the overeating rule, and logging a new weight updates it.
- **Built-in foods** (`js/foods.js`, `js/foods_more.js`, `js/foods_menus.js` and `js/foods_pantry.js`, about 1,700): browse by group or search by name, Hindi name or dish type.
- **Veg / egg / non-veg filter**: three toggles in the food picker (Veg, Egg, Non-veg) that you can combine any way, such as veg only, veg + egg, or egg + non-veg. At least one stays on, and your choice is remembered. Each food carries the usual green, amber or red mark. Diet is worked out from the name and brand (`dietOf` in `js/foods.js`, with a few overrides), scanned products take it from Open Food Facts' ingredient analysis, and foods you add yourself have their own Diet picker. Foods with no diet set always show.
- **Official numbers** (`js/foods_official.js`): where a company publishes its own nutrition information, those figures replace my estimates and the food shows an **official** tag. So far that is 27 McDonald's India items, read from mcdonaldsindia.com. Its pages print the figures jumbled, so an item was kept only if its energy agreed with 4×protein + 4×carbs + 9×fat. Pizza Hut India's nutrition PDFs (found by search) now return 404, and Domino's, KFC, Burger King, Subway and Taco Bell India publish nothing I could reach, so those chains remain estimates. Every chain row is checked to be internally consistent (energy matches its macros), but that isn't the same as being right.
- **Ramen and instant noodles** (about 100): more Samyang, Nongshim (Shin, Neoguri, Chapagetti, Kimchi, Soon Veggie, Anseongtangmyun, Jjamppong), Ottogi Jin, Paldo, Indomie, Mie Sedaap, Maggi Cuppa Mania, Yippee, Top Ramen, Ching's, Wai Wai, Mama, Nissin, Maruchan, restaurant bowls (tonkotsu, shoyu, miso, shio, tantanmen) and ramen eggs. Diet tags for imported packs are my best guess from the flavour name, so check the pack.
- **Korean ramen and sauces**: Samyang Buldak (Original, 2X, 3X, Carbonara, Cheese, Quattro Cheese, Curry, Jjajang, Habanero Lime, Rose, Kimchi, Mala, cup) with the Carbonara and Hot Chicken sauces, and Nongshim Shin Ramyun (Original, Black, Light, Veggie, Big Bowl, Cup). These are from pack labels as I remember them and vary by market, so scan the barcode for exact numbers.
- **Snacks and munchies**: chips (Lay's, Kurkure, Bingo, Pringles, Cheetos), makhana, chikki, biscuits, chocolates, protein bars and more.
- **Menus** (added in 2.2): Haldiram's (namkeen, sweets, ready-to-eat, restaurant dishes), Faasos wraps, bowls and biryani, chaap, kebabs and casual veg starters, all the cooking oils, and much bigger Subway (Indian subs, wraps, salads), Pizza Hut (with sizes), Domino's, McDonald's and Taco Bell menus. These are estimates, not official nutrition sheets.
  - **Indian:** rice and biryani, dal, rajma, chole, kadhi (with and without pakoda), sabzi and paneer dishes, non-veg curries and kebabs, rotis and breads (jowar, bajra, makki, missi, kulcha, naan), breakfast (besan, moong and oats chilla, dosa and idli varieties, thepla, parathas, poha and upma), chaat and street food, sweets and desserts.
  - **Momos:** steamed, fried, pan-fried, kurkure, tandoori, afghani, peri peri, schezwan, chilli and jhol, in veg, chicken and paneer, plus chutney and mayo dips.
  - **WOW! Momo:** its momo formats, MoBurgs, chocolate momo, and the Wow! China noodles, rice, starters, soups and drinks. WOW! doesn't publish a complete menu with nutrition, so these are the formats its outlets list, with estimated numbers.
  - **Indo-Chinese:** chowmein and hakka noodles, fried rice, manchurian dry and gravy, chilli paneer, chilli chicken, dragon chicken, lollipop, spring rolls, chopsuey, soups, thukpa and dim sum.
  - **Vegetables and fruits** per 100 g (type grams to log any amount), nuts and seeds, juices and shakes, namkeen and packaged snacks, and cafe and fast food.
  - **Amul:** Taaza, Gold, Shakti and Slim & Trim milk, lassi, Masti chaas and dahi, mishti doi, shrikhand, Kool flavoured milks, milk powders; processed cheese slices, cubes and block, pizza cheese, mozzarella, cheddar, gouda, cheese spreads, cream cheese, paneer; butter, ghee, fresh and whipping cream, Mithai Mate; ice creams, kulfi and chocolates. Milk and processed cheese use the figures Amul publishes; the rest are typical label values. Typing "amul" in a search puts Amul's own products first.
  - **Condiments:** ketchup, soy sauce (light and dark), sriracha, schezwan, chilli and garlic sauces, peri peri, BBQ, mayonnaise (regular, eggless and light), dressings, hummus, mustard, vinegars, chutneys and raita, pickles, oils, jam, honey, spreads, sugar and sweeteners, and common spices. Mayo-based sauces are tagged egg, and oyster and Worcestershire sauce non-veg, so the diet filter hides them.
  - **Pasta and grains:** dry (raw) pasta by type per 80 g serving, including whole wheat (atta), maida, semolina, multigrain, egg, chickpea, lentil and gluten-free pasta, plus noodles, vermicelli, boiled pasta, and raw flours, rice, poha, oats and dals per 100 g.
  - **Chains:** the Indian menus of Subway, Domino's, Pizza Hut, Taco Bell, California Burrito, McDonald's, KFC, Burger King and Starbucks.
  These are estimates for typical Indian portions. Home cooking varies with oil and quantity, and chains change recipes. A test checks that every row's calories agree with its protein, carbs and fat. For anything in a packet, scan the barcode or read the label for exact numbers.
- **Advanced (saved meals):** when you log a meal you built, tick **Advanced: change ingredients** to change how much of each ingredient went in this time (− / + or type it). The calories and macros follow, the saved meal stays as it was, and editing the logged meal later brings the changed amounts back.
- **Log by servings or grams**, with protein, carbs, fat, fibre, sugar and sodium. **Meals**: build a dish from ingredients once and log it in one tap. **Quick add** takes calories alone. There's also **water** and **weight** with a 10-day average.
- **Scan a barcode** with the camera, a photo or the typed number. The lookup goes to [Open Food Facts](https://world.openfoodfacts.org), a free public database, and only the barcode number is sent. Products are saved to your foods, so a second scan works offline.
- **Read a label**: photograph the nutrition table and on-device OCR ([Tesseract.js](https://tesseract.projectnaptha.com)) fills in the numbers for you to check. Then you enter the grams you ate. Phone photos are the hard case, so the photo is straightened, its contrast stretched and (for shadows and uneven light) turned to black and white. It's then read up to six ways, including sideways, and the pass whose numbers add up wins. The check is that calories land near 4×protein + 4×carbs + 9×fat and that sugar and fibre don't exceed the carbs. It reads "per 100 g" in either column order, copes with %RDA columns, a number wrapped onto the next line, "(g)" read as "(9)", and a dropped decimal point or a stray "9" on a table that prints one decimal. If the numbers still don't add up, you're told so. It reads labels laid out as rows, as one paragraph ("Energy 512 kcal, Protein 7.2 g, …"), with several nutrients on a line, or with all the names in one block and the numbers in another. It accepts "Fats", "Fiber", "Proteins" and common misreads like "Prolein" or "Eneray". Boxed tables have their grid lines wiped out before reading, a tilted photo is straightened first, and white print on a dark pack is flipped. On 14 deliberately hard test photos (boxed, tilted, shaded, small print, coloured packs, white on dark, paragraph, wide columns, shadowed, sideways) it read 81 of 84 values correctly, and the 3 misses were flagged as not adding up. Every step has a time limit, so it can't hang. **See what the reader saw** on the result sheet shows the raw text, which helps when a label still won't read. Real photos can still fail, so always check the numbers against the label.
- The scanner and OCR libraries load from jsDelivr the first time you use them.

### Weight goal planner

Diet & food → Body → **Plan my weight goal**. It has two modes: **Reach it by a date** (below) and **When will I get there?**, which takes the calories you eat on a usual day (or your last 7 days' average), your active calories a day (Apple Watch Active Energy), optionally your resting calories (Resting Energy) and what you eat on Sundays, and estimates the date you reach your target. Both modes accept your own resting number; Balance then adds your active calories to it, the way the Watch does. In the date mode: Set the weight you have now, the weight you want, the date, how many calories a workout burns and how many days a week you do it, and optionally what you plan to eat on Sundays. It shows how much to eat each day to land on that date.

- **What you burn:** resting burn × 1.2 (a normal day without workouts) plus the average daily exercise burn. Example: 900 kcal of exercise a day on top of a 2,129 kcal normal day is 3,029 kcal burned.
- **The deficit:** a kilo of body weight is taken as 7,700 kcal. Losing 6 kg in 56 days is 825 kcal a day under your burn, so about 2,200 kcal a day to eat.
- **Sundays:** the plan counts the Sundays between now and the date. If you plan to eat 2,500 kcal on Sundays, the other days come down just enough that the whole period still adds up. A Sunday figure so big that it would push the other days under your resting burn is capped, and the plan says so.
- **Safety:** it never plans below your resting burn, never asks for more than 1% of body weight a week (0.5% under 18), and holds gain to 0.5 kg a week. If the date asks for more than that, it shows the pace that is safe and the date that reaches your target at that pace.
- **It follows you:** the plan is worked out from today and from your latest weigh-in, so each weigh-in adjusts the daily number. Ahead of plan gives you a little more, behind gives you a little less.
- **Daily calorie goal:** switched on by default. Your Today screen and the overeating rule then use the plan's number, and Sundays get their own goal. Turn it off in the plan, or edit the goal by hand in Health → Setup, and the goal goes back to the target from Body & goal.

### Goal forecast (Diet & food → Today)

Under the food card on Today:

- **Daily target, goal weight, you burn:** tap the target or the goal weight to change them. The sheet shows the date you'd reach your goal while you type. A target you set here is also the overeating limit; if a weight plan was setting it, the plan stops setting it. "You burn" is the average you typed over the last 7 days, else WHOOP's own average from your dashboard, else your weight plan's estimate, else the Body & goal estimate.
- **The graph** (the only weight chart in the app) has three lines: the **app plan** (dashed: eating your daily target every day since your starting weight), **my target** (blue: your own pace in kg a week) and **actual** (green: your weigh-ins, then dotted where your last 7 days are taking you). Above it are the three weights today and the date each one reaches your goal. Slide a finger along the graph to read any day. **So far** zooms in on what has happened, **To goal** shows the whole way.
- **My target pace** is set under Target & goal. Without one it follows your weight plan's date, or the pace on your dashboard.
- **Add calories burned:** today's total from WHOOP or your watch.

### Weight and calories in & out

Diet & food → Body starts with two cards.

- **Weight:** log today's weight, see every weigh-in, and your starting weight (tap it to set the weight and date, or use your first weigh-in), where you are now and how much you've lost, with a bar from start to target. The chart itself is on Today, under Goal forecast.
- **Calories in & out:** tap a day and type what you ate (leave it blank to use the food log) and the total calories burned that WHOOP shows. It shows that day's deficit and the kilos it's worth. The card sums the last 7 finished days into an average deficit, kg a week and a date for your target, plus totals since your start date. Nothing here is a pre-set plan: it only uses the numbers you entered.

The 7,700 figure is the usual rule of thumb, not a law. Water, salt and muscle move the scale around, so look at the trend over a week or two.

### Look, motion and sound (3.1)

Plain black with solid dark cards, set in Manrope. The first screen fits its four cards to the height of the phone, so it never scrolls.

- **One meaning per colour:** white marks what is chosen or what acts. Blue is the only accent. Green, red and the macro colours only ever mean data.
- **Solid cards:** only the bottom bar blurs, because the page scrolls under it. That keeps scrolling light on the phone.
- **Motion only answers a touch.** Buttons spring back, tabs swap with one short fade, pop-ups slide up and down, and the balance counts to its new value with a brief green or red. Nothing moves by itself. "Reduce Motion" turns it all off.
- **Redrawing:** a screen is written as a whole page of HTML, but `setHTML` in `js/app.js` changes only the parts that differ, so typed text, the keyboard and scroll positions survive every update.
- **Theme:** Settings → Theme has Dark, Light and Auto (follows the phone).
- **Sound:** short taps, a chime for money in and out, a low note for delete and a buzz for mistakes, generated in `js/sfx.js`. Turn it off in Settings → Sounds and haptics. Sounds mix with other music and follow the ring/silent switch. "Play on silent" (iPhone, off by default) plays them with the switch off, but iOS then pauses other apps' audio.
- **Fits the thumb:** the tab bar and + sit at the bottom, a long form's main button stays pinned, and rarely used options are folded away.

### Passcode, hiding and updates

- **Passcode:** the lock button at the top locks Ledger straight away, or sets a passcode if there isn't one yet. With a passcode, Ledger also locks when it's been in the background (Settings → Privacy & lock sets how long). You type it on the phone's own number keyboard (tap the dots if it doesn't open by itself), so it feels like the iPhone lock screen.
- **Hide amounts:** the eye button turns every number on screen into the same four dots, in one width and one colour, so its length doesn't show either. That covers totals, counts, dates and numbers inside sentences, in sheets, search results and messages. The digits you're typing and the passcode/calculator keys stay readable.
- **Updates:** the installed app checks for a new version whenever it comes back to the front, and reloads into it. It waits if you're in the middle of filling in a sheet, then shows "Updated to version …". The running version is at the bottom of Settings.

### Dashboard & WHOOP (optional)

Health → Setup → **Dashboard & WHOOP** connects Balance to your own private health dashboard, a separate project. Copy a code there and paste it here.

- **Steps come from WHOOP by themselves**, checked on open, on return and every 5 minutes.
- **The day changes when WHOOP says you woke up, not at midnight**, for Health, Diet & food and Training, however late that is. Money entries keep the calendar date. If WHOOP missed your sleep, an **I've slept** button appears from noon. If WHOOP falls a whole day behind (strap off, no internet), the calendar takes over.
- **Settling:** a day under the step goal is fined only once WHOOP closes it. Days before you connected, days already settled and final counts you typed don't change.
- **What's sent:** food, water, weight, training and your weekly gym plan. Never money, people or the passcode. The key is kept apart from your data, so it isn't in backups. One device can be connected at a time.

### Training (the fourth app)

- **Your week** (Plan tab): Monday chest & triceps, Tuesday back & biceps, Wednesday legs, Thursday chest & triceps (repeats Monday), Friday back & biceps (repeats Tuesday), Saturday shoulders & arms, Sunday rest. Tap a day to change its muscles and exercises, reorder them, or fill in suggestions. When two days train the same muscles, saving one can save the other too. **Reset to my split** brings the default back.
- **Did something else?** Tap **Switch** on any day in Today (past, today or coming) and tap the workout you did: one of your own, a rest day, or any muscles. Only that date changes, never the week. Sets you already ticked are kept.
- **Coming days**: move ahead with the arrows in Today. **Edit this day** changes the exercises, sets, kg and reps for that date only; **Edit every Thursday** changes the weekly plan. **Back to my plan** undoes a day's changes.
- **Today**: the day's plan, then **Start workout**. Every exercise lists its sets: weight × reps for weights, reps (+ extra kg) for bodyweight, seconds for holds, and minutes / km / kcal for cardio and yoga. Last time's numbers are filled in ready to beat; tick each set when it's done. A summary shows sets, kg lifted, time and calories (estimates: MET × body weight × time) and any new personal best (estimated 1-rep max).
- **Present / Absent** for every day. Logging sets counts as present. Training days you didn't mark count as absent, but only from the day you first opened Training. On **injury days** (set in Health, Diet & food or here) you can still train: a workout counts as present, and a day off isn't counted as absent.
- **History**: this week at a glance, this month's present / absent / injury, past workouts, and a progress chart for any exercise.
- **235 exercises** (`js/exercises.js`): chest, back, shoulders, arms, legs, core, Olympic lifts, functional training, cardio, sports, yoga and mobility. Add your own from the picker. Logic is in `js/training.js` (pure, tested).

## Run it

Any static file server works. The bundled one turns caching off so edits show up on reload:

```bash
python3 scripts/serve.py          # http://127.0.0.1:5178
python3 scripts/serve.py --lan    # reachable from a phone on the same Wi-Fi
```

**On your phone:** open https://yuvraj8819.github.io/ledger/ , then on iPhone use Safari → **Share → Add to Home Screen**; on Android use the browser menu → **Install app**. It then opens full-screen like a normal app and works offline. Installing needs HTTPS, which GitHub Pages provides.

On iPhone, Pay offers GPay, PhonePe and Paytm buttons, because iOS doesn't route a plain `upi://` link.

## Tests

Open http://127.0.0.1:5178/tests/ with the server running. The page runs 132 checks on the money, health and nutrition logic: balances, transfers, safe to spend, people owed, recurring bills, rewind, calculator, UPI links, CSV and backups, and prints a pass/fail list.

## Code map

```
index.html            page shell
css/app.css           all styles, one system; tokens at the top (dark default, [data-theme=light])
js/calc.js            pure money logic, no DOM; everything the tests cover
js/nutrition.js       targets from body & goal, scaling foods, label text and barcode results (pure, tested)
js/foods.js           built-in food list and search
js/foods_more.js      about 600 more foods: Indian, Indo-Chinese, momos, vegetables, fruits, snacks, fast food
js/foods_pantry.js    about 195 sauces, condiments, dry pasta and raw staples
js/foods_amul.js      63 Amul products: milk, dairy, cheese, paneer, butter, ghee, ice cream
js/foods_official.js  numbers from a company's own published nutrition information, which override the estimates
js/foods_menus.js     Haldiram's, Faasos, chaap and casual veg, oils, and the bigger chain menus (rows list diet only when the name doesn't say)
js/scan.js            camera barcode scanning, Open Food Facts lookup, label OCR
js/training.js        training plan, workouts, attendance, personal records (pure, tested)
js/exercises.js       exercise library and the default weekly split
js/health.js          steps + food rules: verdicts, settling into entries, step parsing (pure, tested)
js/link.js            your dashboard: the sleep-based day, WHOOP steps, what gets sent (pure half tested)
js/store.js           saved data shape, localStorage, snapshots, backups, PIN hashing, demo data
js/app.js             screens, sheets, events
js/icons.js           inline SVG icons
js/sfx.js             sound effects (Web Audio) and haptics
sw.js                 offline cache (bump VERSION when shipping changes)
manifest.webmanifest  install metadata
scripts/serve.py      no-cache dev server
tests/index.html      browser test runner
```

### Data shape (`localStorage["ledger.v1"]`)

```js
{
  settings:   { theme, hideAmounts, pinHash, lockAfter, openingCash, openingBank, monthlyBudget, rewind, showHidden, onboarded },
  accounts:   [{ id, name }],
  sources:    [{ id, name }],               // "whose money": pocket money, grandmother…
  categories: [{ id, name, icon }],
  people:     [{ id, name, vpa? }],         // vpa = UPI ID
  recurring:  [{ id, name, amount, method, accountId, categoryId, day, lastPosted, startMonth, paused? }],
  entries:    [{ id, type: 'spent'|'received'|'forSomeone'|'transfer', amount /* paise */, date: 'YYYY-MM-DD', time: 'HH:MM',
                 method: 'cash'|'upi'|'debit'|'credit', accountId, toAccountId?, kind?: 'account'|'toBank'|'toCash'|'cardBill',
                 sourceId?, categoryId?, personId?, note, offBalance?, hidden?, expectBack?, settles?, recurringId?, health?: { day, kind: 'reward'|'penalty' } }],
  health:     { enabled, startDate, stepGoal, calorieGoal, overMargin, reward, penalty /* paise */, method, accountId,
                days: { 'YYYY-MM-DD': { steps, stepsAt, stepsFrom, meals: [{ id, name, kcal, time, cheat }], rules?, skip?, injury?, injuryPay?, eatenKcal?, burn?: { total } },
                goalKg?, startWeight?: { kg, date } } }
}
```

## Privacy and limits

- The font comes from Google Fonts. It is fetched once and then kept on the phone.
- Data never leaves the device unless you export it or connect your own dashboard (food, water, weight and training only). Clearing the browser's site data deletes it, so keep a backup file. A snapshot is also kept for each of the last 10 days you made changes.
- The PIN is a privacy screen, not encryption. It's stored as a SHA-256 hash, and the data in localStorage is readable by anyone with access to the unlocked device's browser tools.
- Pay only hands off to your UPI app through a `upi://` link. It never handles PINs or bank details. On a computer there's no UPI app, so use **Just log it**.
- Not built yet: reading receipts from a photo, sync between devices, multiple currencies.
