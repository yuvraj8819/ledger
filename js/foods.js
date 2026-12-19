// Built-in food list. Values are per the serving shown, for typical Indian portions and the Indian
// menus of each chain. They are good estimates, not lab numbers: home cooking varies with oil and
// portion, and chains change recipes. For anything in a packet, scanning the barcode or the label is exact.
//
// Row: [name, serving label, grams (or ml), kcal, protein g, carbs g, fat g, fibre g, sugar g, sodium mg, aliases?]
// More Indian food, Indo-Chinese, momos, vegetables, fruit, snacks and fast food are in foods_more.js.
import { MORE } from './foods_more.js';
import { PANTRY } from './foods_pantry.js';
import { AMUL } from './foods_amul.js'; // Amul milk, dairy, cheese, paneer, butter, ghee, ice cream // sauces, condiments, dry pasta and raw staples
import { RESTAURANT } from './foods_restaurant.js'; // restaurant soups and cafe extras (estimates)
import { MENUS } from './foods_menus.js';
import { OFFICIAL } from './foods_official.js';

const DATA = {
  'Rice & biryani': ['Indian', [
    ['Boiled rice (white)', '1 katori', 150, 195, 4, 43, 0.4, 0.6, 0, 2, 'chawal steamed plain cooked'],
    ['Basmati rice, steamed', '1 cup', 160, 205, 4.3, 45, 0.5, 0.6, 0, 2, 'chawal'],
    ['Brown rice, cooked', '1 katori', 150, 165, 3.8, 34, 1.3, 2.7, 0.5, 5],
    ['Jeera rice', '1 katori', 150, 240, 4.2, 42, 6, 1, 0, 300],
    ['Veg pulao', '1 plate', 200, 300, 6, 48, 9, 3, 2, 450, 'pulav'],
    ['Veg fried rice', '1 plate', 250, 410, 8, 62, 14, 3, 3, 900, 'chinese'],
    ['Egg fried rice', '1 plate', 250, 430, 13, 60, 15, 2, 3, 900, 'chinese'],
    ['Chicken fried rice', '1 plate', 250, 450, 17, 58, 16, 2, 3, 950, 'chinese'],
    ['Schezwan fried rice', '1 plate', 250, 450, 8, 64, 17, 3, 5, 1150, 'chinese szechuan'],
    ['Curd rice', '1 plate', 200, 260, 7, 38, 8, 1, 4, 350, 'dahi chawal thayir sadam'],
    ['Lemon rice', '1 plate', 200, 300, 5, 48, 10, 2, 1, 400],
    ['Khichdi', '1 plate', 250, 280, 10, 45, 7, 5, 1, 450],
    ['Dal chawal', '1 plate', 350, 420, 14, 72, 8, 6, 1, 600, 'dal rice'],
    ['Rajma chawal', '1 plate', 350, 420, 14, 70, 9, 10, 3, 600, 'rajma rice'],
    ['Kadhi chawal', '1 plate', 350, 430, 11, 62, 15, 3, 6, 700, 'kadhi rice'],
    ['Veg biryani', '1 plate', 300, 450, 10, 65, 16, 5, 4, 850],
    ['Chicken biryani (home)', '1 plate', 300, 520, 25, 60, 19, 3, 3, 900],
    ['Chicken biryani (restaurant)', '1 full plate', 450, 850, 38, 95, 34, 4, 5, 1500, 'behrouz paradise'],
    ['Mutton biryani (restaurant)', '1 full plate', 450, 950, 40, 92, 45, 4, 5, 1500],
    ['Egg biryani', '1 plate', 300, 480, 18, 62, 17, 3, 3, 850],
    ['Paneer biryani', '1 plate', 300, 560, 18, 64, 25, 4, 4, 900],
  ]],
  'Dal & curries': ['Indian', [
    ['Dal (plain toor / arhar)', '1 katori', 150, 150, 8, 20, 4, 4, 1, 350, 'daal lentil'],
    ['Dal tadka (home)', '1 katori', 150, 180, 8, 20, 7, 4, 1, 400, 'daal'],
    ['Dal tadka (restaurant)', '1 bowl', 200, 300, 10, 24, 18, 5, 2, 750, 'daal dhaba'],
    ['Dal fry', '1 katori', 150, 190, 8, 21, 8, 4, 1, 420, 'daal'],
    ['Dal makhani (home)', '1 katori', 150, 230, 9, 22, 12, 6, 2, 450, 'daal'],
    ['Dal makhani (restaurant)', '1 bowl', 200, 420, 12, 28, 29, 7, 3, 800, 'daal'],
    ['Moong dal', '1 katori', 150, 140, 9, 20, 3, 4, 1, 330, 'daal'],
    ['Masoor dal', '1 katori', 150, 150, 9, 21, 3.5, 4, 1, 340, 'daal'],
    ['Chana dal', '1 katori', 150, 190, 10, 26, 5, 6, 2, 360, 'daal'],
    ['Sambar', '1 katori', 150, 120, 5, 16, 4, 4, 3, 450],
    ['Rasam', '1 katori', 150, 60, 2, 9, 2, 1, 2, 500],
    ['Rajma (home)', '1 katori', 150, 190, 9, 26, 6, 8, 2, 420, 'kidney beans'],
    ['Rajma (restaurant)', '1 bowl', 200, 320, 11, 32, 16, 9, 3, 750],
    ['Chole (home)', '1 katori', 150, 220, 9, 28, 8, 8, 4, 450, 'chana masala chickpea'],
    ['Chole (restaurant)', '1 bowl', 200, 350, 11, 34, 19, 9, 5, 800, 'chana masala'],
    ['Chole bhature', '2 bhature + chole', 400, 850, 20, 95, 43, 12, 6, 1400],
    ['Kadhi pakora', '1 katori', 200, 250, 8, 20, 15, 2, 5, 600],
    ['Aloo gobi', '1 katori', 150, 160, 4, 18, 8, 4, 4, 400, 'sabzi'],
    ['Aloo matar / aloo sabzi', '1 katori', 150, 170, 4, 22, 8, 4, 3, 400, 'sabji potato'],
    ['Bhindi masala', '1 katori', 150, 150, 3, 12, 10, 5, 4, 380, 'okra ladyfinger sabzi'],
    ['Baingan bharta', '1 katori', 150, 140, 3, 12, 9, 6, 6, 400, 'brinjal'],
    ['Mixed veg', '1 katori', 150, 140, 4, 14, 8, 5, 5, 400, 'sabzi'],
    ['Lauki / tinda sabzi', '1 katori', 150, 90, 2, 10, 5, 3, 4, 350, 'bottle gourd'],
    ['Palak paneer', '1 bowl', 200, 330, 15, 12, 25, 4, 4, 600, 'saag'],
    ['Paneer butter masala (restaurant)', '1 bowl', 200, 480, 16, 18, 38, 3, 9, 900, 'paneer makhani'],
    ['Kadai paneer', '1 bowl', 200, 400, 16, 14, 31, 4, 6, 800, 'karahi'],
    ['Matar paneer', '1 bowl', 200, 340, 14, 18, 24, 5, 6, 700, 'mutter'],
    ['Shahi paneer', '1 bowl', 200, 500, 16, 18, 40, 3, 9, 850],
    ['Paneer bhurji', '1 katori', 150, 330, 17, 8, 26, 2, 4, 500],
    ['Malai kofta', '1 bowl', 200, 520, 11, 26, 42, 4, 9, 800],
    ['Soya chilli', '1 plate', 200, 320, 22, 24, 15, 6, 8, 1000, 'soya chunks chinese'],
    ['Soya chunks curry', '1 katori', 150, 200, 17, 14, 8, 5, 3, 500, 'nutrela'],
    ['Chilli paneer (dry)', '1 plate', 200, 450, 18, 22, 32, 3, 8, 1100, 'chinese'],
    ['Veg manchurian (gravy)', '1 bowl', 200, 300, 6, 30, 17, 4, 8, 1200, 'chinese'],
    ['Gobi manchurian (dry)', '1 plate', 150, 290, 5, 32, 16, 4, 7, 900, 'chinese'],
    ['Butter chicken (restaurant)', '1 bowl', 200, 450, 30, 12, 32, 2, 7, 900, 'murgh makhani'],
    ['Chicken curry (home)', '1 bowl', 200, 300, 28, 8, 17, 2, 3, 700],
    ['Chicken tikka masala', '1 bowl', 200, 380, 30, 12, 24, 2, 6, 850],
    ['Kadai chicken', '1 bowl', 200, 340, 28, 9, 22, 2, 4, 800],
    ['Mutton curry', '1 bowl', 200, 420, 30, 8, 30, 2, 3, 750, 'mutton rogan josh'],
    ['Egg curry (2 eggs)', '1 bowl', 200, 280, 15, 10, 20, 2, 4, 650, 'anda'],
    ['Fish curry', '1 bowl', 200, 260, 25, 7, 15, 1, 3, 700],
    ['Indian thali (veg, restaurant)', '1 thali', 900, 1100, 30, 140, 45, 15, 15, 2200],
  ]],
  'Rotis & breads': ['Indian', [
    ['Roti / chapati (plain)', '1 roti', 40, 104, 3, 18, 2.5, 3, 0.5, 120, 'phulka'],
    ['Roti with ghee', '1 roti', 45, 145, 3, 18, 7, 3, 0.5, 120, 'chapati'],
    ['Phulka (small)', '1', 30, 80, 2.5, 15, 1, 2.5, 0.3, 90],
    ['Tandoori roti', '1', 60, 160, 5, 32, 1.5, 4, 1, 250],
    ['Plain naan', '1', 90, 260, 8, 45, 5, 2, 2, 420],
    ['Butter naan', '1', 90, 300, 8, 45, 10, 2, 2, 450],
    ['Garlic naan', '1', 100, 320, 9, 48, 10, 2, 2, 500],
    ['Plain paratha', '1', 80, 260, 5, 34, 12, 4, 1, 300, 'parantha'],
    ['Aloo paratha', '1', 150, 330, 7, 45, 14, 5, 2, 450, 'parantha'],
    ['Paneer paratha', '1', 150, 380, 13, 38, 19, 4, 2, 450, 'parantha'],
    ['Gobi paratha', '1', 150, 300, 7, 40, 13, 5, 2, 420, 'parantha'],
    ['Lachha paratha', '1', 90, 300, 5, 36, 15, 3, 1, 350],
    ['Amritsari kulcha', '1', 150, 420, 9, 55, 18, 3, 2, 600],
    ['Bhatura', '1', 100, 330, 7, 40, 16, 2, 2, 400],
    ['Puri', '1', 25, 100, 1.8, 11, 5.5, 0.6, 0.2, 90, 'poori'],
    ['Bread, white', '1 slice', 25, 67, 2.2, 13, 0.8, 0.6, 1.3, 120],
    ['Bread, brown', '1 slice', 25, 62, 2.5, 11.5, 0.8, 1.6, 1.4, 115],
    ['Pav', '1', 35, 95, 3, 18, 1.5, 0.7, 2, 160, 'bun'],
  ]],
  'South Indian & breakfast': ['Indian', [
    ['Plain dosa', '1', 100, 170, 4, 28, 4, 1.5, 0.5, 300],
    ['Masala dosa', '1', 220, 390, 8, 55, 15, 5, 3, 650],
    ['Idli', '1', 40, 58, 2, 12, 0.2, 0.6, 0.1, 120],
    ['Medu vada', '1', 50, 150, 5, 14, 8, 2, 0.5, 220],
    ['Uttapam', '1', 150, 250, 6, 40, 7, 3, 2, 450],
    ['Upma', '1 plate', 200, 300, 7, 42, 11, 4, 2, 550],
    ['Poha', '1 plate', 200, 270, 5, 45, 8, 2, 3, 450],
    ['Pongal', '1 plate', 200, 320, 9, 40, 13, 3, 1, 450],
    ['Bread omelette', '1', 180, 350, 16, 32, 17, 2, 3, 700],
    ['Veg sandwich (grilled)', '1', 150, 300, 9, 38, 12, 4, 5, 650],
    ['Cheese sandwich (grilled)', '1', 150, 380, 15, 32, 21, 2, 4, 800],
    ['Oats with milk', '1 bowl', 250, 280, 12, 38, 9, 4, 12, 120, 'porridge'],
    ['Cornflakes with milk', '1 bowl', 230, 260, 9, 40, 7, 1, 16, 300],
  ]],
  'Street food & snacks': ['Indian', [
    ['Samosa', '1', 80, 260, 4, 28, 15, 3, 2, 380],
    ['Kachori', '1', 70, 280, 5, 27, 17, 3, 1, 350],
    ['Pav bhaji', '2 pav + bhaji', 350, 650, 14, 80, 30, 9, 10, 1400],
    ['Vada pav', '1', 150, 300, 7, 42, 12, 4, 4, 600],
    ['Pani puri', '6 puri', 120, 210, 4, 33, 7, 4, 6, 600, 'golgappa puchka'],
    ['Bhel puri', '1 plate', 150, 280, 6, 42, 10, 4, 7, 600],
    ['Dahi puri', '6 puri', 150, 280, 7, 38, 11, 3, 8, 600],
    ['Aloo tikki chaat', '1 plate', 200, 320, 6, 42, 14, 5, 9, 700],
    ['Pakora / bhajiya', '100 g', 100, 300, 7, 26, 19, 4, 2, 450, 'pakoda'],
    ['Dhokla', '4 pieces', 120, 190, 7, 28, 5, 2, 4, 550],
    ['Veg momos (steamed)', '6 pieces', 150, 240, 7, 38, 6, 3, 2, 600, 'wow momo dumpling'],
    ['Chicken momos (steamed)', '6 pieces', 150, 290, 16, 34, 9, 2, 2, 700, 'wow momo dumpling'],
    ['Veg momos (fried)', '6 pieces', 160, 360, 7, 40, 19, 3, 2, 650],
    ['Veg spring roll', '2 pieces', 120, 320, 5, 34, 18, 3, 3, 600],
    ['Paneer tikka', '6 pieces', 200, 420, 26, 10, 30, 2, 4, 800],
    ['Chicken tikka', '6 pieces', 200, 300, 42, 6, 12, 1, 2, 900],
    ['Tandoori chicken', 'half', 300, 400, 50, 6, 19, 1, 2, 1100],
    ['Chicken 65', '1 plate', 150, 380, 28, 14, 24, 1, 2, 900],
    ['Chicken kathi roll', '1', 200, 480, 22, 50, 21, 3, 4, 900, 'frankie wrap'],
    ['Paneer kathi roll', '1', 200, 500, 18, 52, 25, 3, 4, 900, 'frankie wrap'],
    ['Egg roll', '1', 180, 420, 14, 46, 20, 2, 3, 750],
    ['Veg hakka noodles', '1 plate', 250, 420, 9, 62, 15, 4, 4, 1100, 'chowmein chinese'],
    ['Chicken hakka noodles', '1 plate', 250, 460, 20, 58, 16, 3, 4, 1150, 'chowmein chinese'],
    ['Pasta, white sauce', '1 plate', 250, 450, 14, 50, 22, 3, 6, 700, 'alfredo'],
    ['Pasta, red sauce', '1 plate', 250, 350, 11, 58, 9, 5, 9, 650, 'arrabbiata'],
    ['French fries (homemade)', '100 g', 100, 310, 3.4, 41, 15, 3.8, 0.3, 210],
    ['Pizza, 1 slice (generic)', '1 slice', 107, 285, 12, 36, 10, 2.5, 4, 640],
  ]],
  'Sweets': ['Indian', [
    ['Gulab jamun', '1', 40, 150, 2, 22, 6, 0.3, 18, 30],
    ['Rasgulla', '1', 50, 110, 2, 22, 2, 0, 20, 20, 'rosogolla'],
    ['Jalebi', '100 g', 100, 380, 3, 60, 15, 0.5, 45, 30],
    ['Kheer', '1 katori', 150, 230, 6, 32, 9, 0.5, 26, 80, 'payasam'],
    ['Gajar halwa', '1 katori', 150, 350, 6, 42, 18, 3, 34, 80],
    ['Kaju katli', '1 piece', 15, 70, 1.5, 8, 3.5, 0.3, 6, 5],
    ['Besan ladoo', '1', 40, 190, 4, 22, 10, 1.5, 14, 10, 'laddu'],
    ['Ice cream, vanilla', '1 scoop', 60, 120, 2, 14, 6.5, 0.3, 13, 45],
    ['Brownie', '1', 60, 250, 3, 32, 13, 1.5, 22, 120],
  ]],
  'Eggs, dairy & basics': ['Basics', [
    ['Egg, boiled', '1 large', 50, 78, 6.3, 0.6, 5.3, 0, 0.6, 62, 'anda'],
    ['Egg white', '1', 33, 17, 3.6, 0.2, 0.1, 0, 0.2, 55],
    ['Omelette (2 eggs)', '1', 120, 200, 13, 2, 15, 0.5, 1, 350],
    ['Egg bhurji (2 eggs)', '1 plate', 130, 230, 13, 4, 18, 1, 2, 380, 'scrambled'],
    ['Chicken breast, grilled', '100 g', 100, 165, 31, 0, 3.6, 0, 0, 74],
    ['Paneer', '100 g', 100, 265, 18, 3.6, 20, 0, 2, 20, 'cottage cheese'],
    ['Tofu', '100 g', 100, 145, 15, 3, 8.5, 2, 0.5, 10],
    ['Milk, toned', '1 glass', 250, 145, 8, 12, 7.5, 0, 12, 110, 'doodh amul taaza'],
    ['Milk, double toned', '1 glass', 250, 115, 8.5, 12, 3.8, 0, 12, 110, 'doodh'],
    ['Milk, full cream', '1 glass', 250, 210, 8, 12, 15, 0, 12, 110, 'doodh amul gold'],
    ['Curd / dahi', '1 katori', 150, 90, 5, 7, 5, 0, 7, 70, 'yogurt'],
    ['Greek yogurt, plain', '1 cup', 90, 85, 7.6, 4.8, 4, 0, 4.5, 50, 'epigamia'],
    ['Lassi, sweet', '1 glass', 250, 250, 8, 40, 7, 0, 38, 120],
    ['Chaas / buttermilk', '1 glass', 250, 60, 3, 5, 3, 0, 5, 350],
    ['Ghee', '1 tsp', 5, 45, 0, 0, 5, 0, 0, 0],
    ['Butter', '10 g', 10, 72, 0.1, 0, 8.1, 0, 0, 60, 'amul'],
    ['Cheese slice', '1 slice', 20, 62, 4, 0.3, 5, 0, 0.3, 290, 'amul'],
    ['Peanut butter', '1 tbsp', 16, 95, 4, 3, 8, 1, 1.5, 70],
    ['Whey protein', '1 scoop', 30, 120, 24, 3, 1.5, 0, 1.5, 100, 'shake on optimum muscleblaze'],
    ['Protein bar', '1 bar', 60, 230, 20, 22, 8, 5, 6, 150, 'yoga bar ritebite'],
    ['Oats (dry)', '40 g', 40, 152, 5, 27, 2.8, 4, 0.5, 2],
    ['Almonds', '10 almonds', 12, 70, 2.5, 2.6, 6, 1.5, 0.5, 0, 'badam'],
    ['Peanuts, roasted', '30 g', 30, 170, 7.5, 5, 14.5, 2.5, 1.3, 120, 'moongfali'],
    ['Sprouts salad', '1 bowl', 100, 100, 7, 15, 1, 5, 2, 150],
    ['Salad (cucumber, tomato, onion)', '1 plate', 150, 35, 1.5, 7, 0.3, 2, 4, 10],
    ['Banana', '1 medium', 118, 105, 1.3, 27, 0.4, 3.1, 14, 1, 'kela'],
    ['Apple', '1 medium', 182, 95, 0.5, 25, 0.3, 4.4, 19, 2, 'seb'],
    ['Mango', '1 cup', 165, 99, 1.4, 25, 0.6, 2.6, 23, 2, 'aam'],
    ['Orange', '1', 130, 62, 1.2, 15, 0.2, 3.1, 12, 0],
    ['Sugar', '1 tsp', 4, 16, 0, 4, 0, 0, 4, 0, 'cheeni'],
  ]],
  'Quick foods': ['Quick foods', [
    ['Maggi 2-Minute Masala Noodles', '1 pack', 70, 310, 7, 44, 12, 2, 1.5, 1100, 'maggie instant noodles'],
    ['Maggi Atta Noodles', '1 pack', 72.5, 300, 7.5, 44, 10, 4, 1.5, 1000, 'maggie'],
    ['Maggi Cuppa Mania', '1 cup', 70, 320, 6, 43, 14, 2, 2, 1200, 'maggie cup'],
    ['Yippee Noodles', '1 pack', 70, 320, 6.5, 43, 13, 2, 2, 950, 'sunfeast'],
    ['Top Ramen Curry Noodles', '1 pack', 70, 330, 6.5, 43, 14.5, 1.5, 1.5, 1100],
    ['Knorr Soupy Noodles', '1 pack', 70, 300, 6, 45, 10, 2, 2, 1200],
    ['Ching\'s Schezwan Instant Noodles', '1 pack', 60, 290, 5.5, 38, 13, 2, 2, 1000, 'chings'],
    ['Samyang Buldak noodles', '1 pack', 140, 530, 12, 85, 16, 3, 7, 1280, 'korean spicy ramen'],
    ['Nissin Cup Noodles', '1 cup', 70, 310, 6, 43, 12.5, 2, 3, 1150],
    ['MTR Ready to Eat Dal Makhani', '1 pack', 300, 360, 15, 36, 17, 9, 3, 1350],
    ['Lay\'s Classic Salted', '1 pack', 52, 279, 3.4, 27, 17.6, 1.5, 0.3, 280, 'lays chips'],
    ['Lay\'s Magic Masala', '1 pack', 52, 278, 3.5, 27.6, 17, 1.6, 1.4, 360, 'lays chips'],
    ['Kurkure Masala Munch', '1 pack', 90, 500, 5.7, 54, 30, 1.5, 2.5, 880],
    ['Bingo Mad Angles', '50 g', 50, 260, 3.5, 30, 14, 1, 2, 400],
    ['Doritos Nacho Cheese', '50 g', 50, 250, 3.5, 30, 13, 1.5, 1.5, 320],
    ['Parle-G', '4 biscuits', 25, 113, 1.7, 19, 3.5, 0.3, 6.2, 60, 'parle g biscuit'],
    ['Good Day Cashew', '4 biscuits', 36, 180, 2.4, 23, 8.6, 0.5, 9, 120, 'britannia biscuit'],
    ['Marie Gold', '4 biscuits', 25, 110, 2, 19, 3, 0.4, 5, 100, 'britannia biscuit'],
    ['Oreo', '3 biscuits', 33, 160, 1.6, 23, 7, 0.9, 13, 125, 'biscuit cookie'],
    ['Bourbon', '3 biscuits', 30, 145, 1.7, 21, 6, 0.5, 11, 70, 'britannia biscuit'],
    ['Hide & Seek', '4 biscuits', 36, 180, 2.4, 24, 8.5, 0.8, 11, 90, 'parle biscuit'],
    ['Dark Fantasy Choco Fills', '1 cookie', 12.5, 63, 0.6, 8, 3.2, 0.2, 4.5, 30, 'sunfeast'],
    ['Cadbury Dairy Milk', '1 bar', 50, 267, 3.8, 29, 15, 0.5, 28, 50, 'chocolate'],
    ['KitKat (4 finger)', '1 bar', 37, 193, 2.6, 23, 10, 0.5, 18, 20, 'chocolate'],
    ['5 Star', '1 bar', 40, 190, 1.7, 28, 8, 0.3, 22, 70, 'chocolate'],
    ['Snickers', '1 bar', 50, 245, 4.5, 31, 12, 1, 25, 120, 'chocolate'],
  ]],
  'Drinks & coffee': ['Drinks', [
    ['Chai with milk & sugar', '1 cup', 150, 100, 3, 13, 3.5, 0, 12, 40, 'tea'],
    ['Chai, no sugar', '1 cup', 150, 55, 2.5, 4, 3, 0, 4, 40, 'tea'],
    ['Black coffee', '1 cup', 200, 5, 0.3, 0, 0, 0, 0, 5, 'americano'],
    ['Coffee with milk & sugar', '1 cup', 150, 100, 3.5, 12, 4, 0, 12, 45, 'filter coffee nescafe bru'],
    ['Cold coffee (home)', '1 glass', 300, 240, 8, 35, 8, 0.5, 32, 120],
    ['Green tea', '1 cup', 200, 2, 0, 0, 0, 0, 0, 2],
    ['Bournvita with milk', '1 glass', 270, 220, 9.5, 27, 8, 0.5, 23, 150, 'horlicks boost'],
    ['Amul Kool milkshake', '1 bottle', 200, 165, 6, 26, 4.2, 0, 25, 100],
    ['Coca-Cola', '1 can', 300, 130, 0, 33, 0, 0, 33, 30, 'coke'],
    ['Coke Zero / Diet Coke', '1 can', 300, 1, 0, 0, 0, 0, 0, 30],
    ['Thums Up', '1 can', 300, 140, 0, 35, 0, 0, 35, 30],
    ['Sprite', '1 can', 300, 130, 0, 33, 0, 0, 33, 30],
    ['Maaza', '1 bottle', 250, 160, 0, 40, 0, 0, 39, 20, 'mango drink'],
    ['Frooti', '1 pack', 200, 132, 0, 33, 0, 0, 32, 15, 'mango drink'],
    ['Orange juice (packaged)', '1 glass', 200, 95, 1, 22, 0, 0, 21, 10, 'tropicana real'],
    ['Red Bull', '1 can', 250, 112, 0, 27, 0, 0, 27, 100, 'energy drink'],
    ['Monster Energy', '1 can', 350, 168, 0, 42, 0, 0, 40, 250, 'energy drink'],
    ['Sting', '1 bottle', 250, 120, 0, 30, 0, 0, 30, 40, 'energy drink'],
    ['Beer (lager)', '1 pint', 330, 145, 1.5, 12, 0, 0, 0, 15],
  ]],
  'Starbucks & cafés': ['Starbucks', [
    ['Caffè Latte (Tall)', 'Tall', 354, 180, 10, 15, 9, 0, 15, 140, 'starbucks'],
    ['Cappuccino (Tall)', 'Tall', 354, 140, 8, 11, 7, 0, 11, 105, 'starbucks'],
    ['Caffè Americano (Tall)', 'Tall', 354, 10, 1, 2, 0, 0, 0, 10, 'starbucks'],
    ['Caffè Mocha (Tall)', 'Tall', 354, 250, 9, 31, 11, 2, 25, 105, 'starbucks'],
    ['Iced Caramel Macchiato (Tall)', 'Tall', 354, 190, 7, 28, 6, 0, 26, 90, 'starbucks'],
    ['Java Chip Frappuccino (Tall)', 'Tall', 354, 310, 5, 45, 13, 1, 42, 160, 'starbucks frappe'],
    ['Caramel Frappuccino (Tall)', 'Tall', 354, 280, 3, 44, 11, 0, 43, 160, 'starbucks frappe'],
    ['Cappuccino (Café Coffee Day)', 'Regular', 250, 130, 6, 13, 6.5, 0, 12, 90, 'ccd'],
    ['Cold Coffee (Café Coffee Day)', 'Regular', 350, 300, 8, 45, 10, 0, 42, 150, 'ccd frappe'],
  ]],
  'Subway': ['Subway', [
    ['Veggie Delite Sub', '6-inch', 160, 230, 9, 43, 3, 5, 6, 400],
    ['Aloo Patty Sub', '6-inch', 200, 330, 10, 56, 7, 6, 7, 650],
    ['Corn & Peas Sub', '6-inch', 200, 300, 11, 52, 5, 7, 7, 500],
    ['Hara Bhara Kebab Sub', '6-inch', 200, 330, 11, 54, 8, 7, 7, 650],
    ['Chatpata Chana Sub', '6-inch', 200, 320, 12, 55, 6, 8, 7, 600],
    ['Mexican Patty Sub', '6-inch', 200, 340, 11, 55, 8, 7, 7, 650],
    ['Veg Shammi Sub', '6-inch', 200, 330, 11, 52, 8, 7, 6, 620],
    ['Paneer Tikka Sub', '6-inch', 210, 390, 18, 48, 14, 5, 7, 700],
    ['Chicken Tikka Sub', '6-inch', 210, 300, 21, 44, 5, 5, 6, 800],
    ['Tandoori Chicken Sub', '6-inch', 210, 310, 22, 44, 6, 5, 6, 820],
    ['Roasted Chicken Sub', '6-inch', 210, 300, 23, 43, 5, 5, 6, 650],
    ['Chicken Teriyaki Sub', '6-inch', 220, 330, 24, 49, 5, 5, 11, 850],
    ['Peri Peri Chicken Sub', '6-inch', 210, 320, 22, 45, 6, 5, 7, 850],
    ['Chicken Seekh Sub', '6-inch', 210, 360, 20, 45, 12, 5, 6, 900],
    ['Chicken Keema Sub', '6-inch', 210, 380, 22, 46, 12, 5, 6, 850],
    ['Chicken Slice Sub', '6-inch', 190, 270, 16, 44, 4, 5, 6, 800],
    ['Chicken Italiano B.M.T. Sub', '6-inch', 210, 360, 19, 44, 12, 5, 6, 1150, 'bmt'],
    ['Tuna Sub', '6-inch', 220, 450, 20, 42, 23, 5, 6, 650],
    ['Egg Mayo Sub', '6-inch', 210, 420, 16, 44, 20, 5, 6, 600],
    ['Veggie Delite Salad', '1 bowl', 250, 60, 3, 11, 1, 4, 5, 100],
    ['Roasted Chicken Salad', '1 bowl', 300, 140, 18, 10, 3, 4, 5, 380],
    ['Paneer Tikka Salad', '1 bowl', 300, 220, 12, 14, 13, 4, 6, 450],
    ['Chicken Tikka Wrap', '1 wrap', 250, 420, 25, 50, 12, 4, 5, 1100],
    ['Paneer Tikka Wrap', '1 wrap', 250, 470, 20, 54, 19, 4, 5, 1050],
    ['Veggie Delite Wrap', '1 wrap', 220, 330, 9, 54, 9, 4, 5, 750],
    ['Cheese (Subway)', '6-inch portion', 14, 40, 2, 1, 3.5, 0, 0, 200, 'add on extra'],
    ['Mint Mayonnaise (Subway)', '6-inch portion', 15, 70, 0, 2, 7, 0, 1, 110, 'sauce'],
    ['Chipotle Southwest (Subway)', '6-inch portion', 15, 70, 0, 2, 7, 0, 1, 140, 'sauce'],
    ['Mayonnaise (Subway)', '6-inch portion', 15, 110, 0, 0, 12, 0, 0, 80, 'sauce'],
    ['Sweet Onion (Subway)', '6-inch portion', 20, 40, 0, 9, 0, 0, 8, 85, 'sauce'],
    ['Barbecue (Subway)', '6-inch portion', 20, 40, 0, 10, 0, 0, 8, 200, 'sauce bbq'],
    ['Honey Mustard (Subway)', '6-inch portion', 15, 30, 0, 7, 0, 0, 6, 120, 'sauce'],
    ['Chocolate Chunk Cookie (Subway)', '1 cookie', 45, 210, 2, 30, 10, 1, 18, 140],
    ['Double Chocolate Cookie (Subway)', '1 cookie', 45, 210, 2, 29, 10, 1, 18, 150],
  ]],
  "Domino's": ["Domino's", [
    ['Margherita', 'Regular (4 slices)', 200, 520, 22, 70, 17, 3, 6, 1000, 'dominos pizza'],
    ['Double Cheese Margherita', 'Regular (4 slices)', 220, 640, 28, 70, 27, 3, 6, 1250, 'dominos pizza'],
    ['Cheese n Corn', 'Regular (4 slices)', 225, 590, 22, 82, 19, 4, 8, 1050, 'dominos pizza'],
    ['Golden Corn', 'Regular (4 slices)', 220, 560, 21, 78, 17, 4, 8, 1000, 'dominos pizza'],
    ['Fresh Veggie', 'Regular (4 slices)', 220, 550, 21, 74, 18, 4, 7, 1050, 'dominos pizza'],
    ['Farmhouse', 'Regular (4 slices)', 235, 580, 23, 76, 20, 5, 7, 1100, 'dominos pizza'],
    ['Peppy Paneer', 'Regular (4 slices)', 240, 640, 27, 75, 26, 4, 7, 1150, 'dominos pizza'],
    ['Mexican Green Wave', 'Regular (4 slices)', 235, 600, 22, 80, 21, 5, 8, 1250, 'dominos pizza'],
    ['Deluxe Veggie', 'Regular (4 slices)', 245, 610, 24, 78, 22, 5, 8, 1200, 'dominos pizza'],
    ['Veg Extravaganza', 'Regular (4 slices)', 255, 660, 26, 80, 26, 5, 8, 1300, 'dominos pizza'],
    ['Veggie Paradise', 'Regular (4 slices)', 240, 600, 23, 79, 21, 5, 8, 1200, 'dominos pizza'],
    ['Paneer Makhani', 'Regular (4 slices)', 245, 660, 26, 78, 27, 4, 9, 1250, 'dominos pizza'],
    ['Indi Tandoori Paneer', 'Regular (4 slices)', 245, 650, 27, 77, 26, 4, 8, 1300, 'dominos pizza'],
    ['Chicken Golden Delight', 'Regular (4 slices)', 240, 620, 30, 74, 22, 3, 7, 1250, 'dominos pizza'],
    ['Pepper Barbecue Chicken', 'Regular (4 slices)', 240, 610, 29, 76, 20, 3, 9, 1300, 'dominos pizza bbq'],
    ['Chicken Sausage', 'Regular (4 slices)', 235, 620, 26, 72, 24, 3, 6, 1400, 'dominos pizza'],
    ['Chicken Fiesta', 'Regular (4 slices)', 245, 620, 30, 75, 21, 4, 8, 1300, 'dominos pizza'],
    ['Indi Chicken Tikka', 'Regular (4 slices)', 250, 650, 32, 75, 23, 4, 8, 1400, 'dominos pizza'],
    ['Chicken Pepperoni', 'Regular (4 slices)', 230, 680, 30, 70, 31, 3, 6, 1600, 'dominos pizza'],
    ['Non Veg Supreme', 'Regular (4 slices)', 265, 720, 36, 76, 29, 4, 8, 1600, 'dominos pizza'],
    ['Chicken Dominator', 'Regular (4 slices)', 270, 760, 40, 74, 33, 4, 8, 1700, 'dominos pizza'],
    ['Keema Do Pyaza', 'Regular (4 slices)', 250, 640, 30, 76, 23, 4, 8, 1350, 'dominos pizza'],
    ['Cheese Burst crust (add-on)', 'Regular', 70, 240, 10, 12, 17, 0, 2, 450, 'dominos'],
    ['Garlic Breadsticks', '1 portion', 120, 400, 10, 52, 17, 2, 3, 700, 'dominos'],
    ['Stuffed Garlic Bread', '1 portion', 170, 620, 20, 72, 28, 3, 4, 1100, 'dominos'],
    ['Paneer Tikka Stuffed Garlic Bread', '1 portion', 180, 680, 24, 72, 32, 3, 5, 1200, 'dominos'],
    ['Taco Mexicana (Veg)', '1', 110, 260, 6, 28, 14, 3, 3, 500, 'dominos'],
    ['Taco Mexicana (Chicken)', '1', 115, 280, 10, 27, 15, 2, 3, 550, 'dominos'],
    ['Potato Cheese Shots', '1 portion', 100, 250, 5, 26, 14, 2, 1, 550, 'dominos'],
    ['Pasta Italiano White (Veg)', '1', 200, 430, 12, 46, 22, 3, 6, 850, 'dominos'],
    ['Pasta Italiano Red (Veg)', '1', 200, 340, 10, 52, 10, 4, 8, 850, 'dominos'],
    ['Cheesy Dip', '1 dip', 25, 70, 1, 2, 6.5, 0, 0.5, 280, 'dominos'],
    ['Choco Lava Cake', '1', 100, 320, 4, 40, 16, 1.5, 28, 180, 'dominos dessert'],
    ['Red Velvet Lava Cake', '1', 100, 330, 4, 42, 16, 1, 30, 200, 'dominos dessert'],
    ['Brownie Fantasy', '1', 100, 350, 4, 48, 17, 2, 35, 150, 'dominos dessert'],
  ]],
  'Pizza Hut': ['Pizza Hut', [
    ['Margherita (Personal Pan)', 'Personal', 230, 640, 25, 72, 28, 3, 6, 1300, 'pizzahut pizza'],
    ['Veggie Supreme (Personal Pan)', 'Personal', 270, 700, 26, 76, 32, 5, 8, 1400, 'pizzahut pizza'],
    ['Tandoori Paneer (Personal Pan)', 'Personal', 270, 700, 28, 74, 32, 4, 8, 1450, 'pizzahut pizza'],
    ['Chicken Tikka (Personal Pan)', 'Personal', 270, 720, 32, 74, 33, 4, 7, 1500, 'pizzahut pizza'],
    ['Garlic Bread (Pizza Hut)', '1 portion', 110, 330, 8, 40, 15, 2, 3, 600],
  ]],
  'Taco Bell': ['Taco Bell', [
    ['Crunchy Taco (Veg)', '1', 90, 170, 5, 20, 8, 3, 2, 330, 'tacobell'],
    ['Crunchy Taco (Chicken)', '1', 90, 180, 9, 15, 9, 2, 1, 350, 'tacobell'],
    ['Soft Taco (Veg)', '1', 110, 190, 6, 26, 7, 3, 2, 450, 'tacobell'],
    ['Chalupa (Veg)', '1', 150, 340, 9, 34, 19, 4, 3, 550, 'tacobell'],
    ['Chalupa (Chicken)', '1', 150, 350, 14, 30, 19, 3, 3, 600, 'tacobell'],
    ['Naked Chicken Taco', '1', 140, 380, 20, 15, 26, 2, 2, 900, 'tacobell'],
    ['Crunchwrap Supreme (Veg)', '1', 250, 520, 14, 68, 21, 6, 5, 1100, 'tacobell'],
    ['Crunchwrap Supreme (Chicken)', '1', 250, 530, 20, 62, 22, 5, 5, 1150, 'tacobell'],
    ['Burrito (Veg)', '1', 260, 470, 15, 70, 14, 10, 5, 1150, 'tacobell'],
    ['Burrito (Chicken)', '1', 260, 480, 22, 60, 16, 6, 4, 1200, 'tacobell'],
    ['Burrito Bowl (Veg)', '1', 320, 450, 13, 70, 13, 10, 5, 1100, 'tacobell'],
    ['Quesadilla (Veg)', '1', 180, 470, 17, 45, 24, 4, 3, 1050, 'tacobell'],
    ['Quesadilla (Chicken)', '1', 180, 500, 25, 40, 26, 3, 3, 1150, 'tacobell'],
    ['Mexican Pizza (Veg)', '1', 210, 520, 15, 50, 28, 7, 3, 900, 'tacobell'],
    ['Nachos Fries', 'Regular', 110, 320, 4, 35, 18, 3, 0, 550, 'tacobell'],
    ['Nachos with Cheese', '1', 100, 300, 4, 30, 18, 2, 2, 450, 'tacobell'],
    ['Loaded Nachos (Veg)', '1', 220, 520, 12, 56, 28, 8, 3, 1000, 'tacobell'],
    ['Cheesy Fiesta Potatoes', '1', 130, 260, 3, 28, 15, 3, 1, 650, 'tacobell'],
  ]],
  'California Burrito': ['California Burrito', [
    ['Burrito (Veg)', '1', 450, 750, 22, 105, 26, 14, 6, 1700, 'california burrito cb'],
    ['Burrito (Chicken)', '1', 470, 820, 42, 90, 30, 10, 5, 1900, 'california burrito cb'],
    ['Burrito (Paneer)', '1', 470, 880, 34, 95, 38, 11, 6, 1800, 'california burrito cb'],
    ['Burrito (Pork)', '1', 470, 860, 40, 90, 36, 10, 5, 1900, 'california burrito cb carnitas'],
    ['Burrito Bowl (Veg)', '1', 450, 600, 18, 85, 20, 14, 5, 1400, 'california burrito cb'],
    ['Burrito Bowl (Chicken)', '1', 470, 640, 38, 65, 24, 10, 5, 1500, 'california burrito cb'],
    ['Quesadilla (Veg)', '1', 250, 620, 22, 55, 34, 5, 4, 1300, 'california burrito cb'],
    ['Quesadilla (Chicken)', '1', 260, 650, 35, 48, 35, 4, 3, 1400, 'california burrito cb'],
    ['Tacos (Veg)', '3 tacos', 270, 480, 15, 60, 20, 9, 4, 1000, 'california burrito cb'],
    ['Tacos (Chicken)', '3 tacos', 280, 520, 30, 50, 22, 6, 4, 1100, 'california burrito cb'],
    ['Nachos (Veg)', '1', 350, 750, 20, 75, 40, 12, 4, 1300, 'california burrito cb'],
    ['Nachos (Chicken)', '1', 370, 800, 35, 65, 42, 9, 4, 1450, 'california burrito cb'],
    ['Mexican Salad Bowl', '1', 350, 420, 15, 40, 22, 12, 5, 900, 'california burrito cb'],
    ['Guacamole (side)', '1 side', 50, 80, 1, 4, 7, 3, 0.5, 150, 'california burrito cb'],
    ['Churros', '3 pieces', 90, 330, 4, 40, 17, 1, 15, 250, 'california burrito cb'],
  ]],
  "McDonald's": ["McDonald's", [
    ['McAloo Tikki Burger', '1', 145, 340, 8.5, 50, 11, 3, 7, 550, 'mcdonalds mcd'],
    ['McVeggie Burger', '1', 170, 400, 10, 51, 18, 4, 6, 750, 'mcdonalds mcd'],
    ['McSpicy Paneer Burger', '1', 200, 650, 20, 52, 40, 3, 6, 1100, 'mcdonalds mcd'],
    ['McChicken Burger', '1', 160, 420, 16, 44, 20, 2, 5, 800, 'mcdonalds mcd'],
    ['McSpicy Chicken Burger', '1', 180, 450, 19, 41, 23, 2, 4, 950, 'mcdonalds mcd'],
    ['Chicken Maharaja Mac', '1', 300, 690, 35, 57, 36, 3, 7, 1400, 'mcdonalds mcd'],
    ['Veg Maharaja Mac', '1', 310, 830, 22, 85, 45, 6, 9, 1550, 'mcdonalds mcd'],
    ['Filet-O-Fish', '1', 140, 350, 15, 38, 15, 2, 5, 600, 'mcdonalds mcd'],
    ['McEgg Burger', '1', 140, 290, 13, 34, 11, 2, 4, 600, 'mcdonalds mcd'],
    ['Chicken McNuggets', '6 pieces', 100, 270, 15, 16, 16, 1, 0, 500, 'mcdonalds mcd'],
    ['Fries (Small)', 'Small', 80, 230, 2.8, 30, 11, 3, 0, 160, 'mcdonalds mcd french fries'],
    ['Fries (Medium)', 'Medium', 115, 330, 4, 43, 16, 4, 0, 230, 'mcdonalds mcd french fries'],
    ['Fries (Large)', 'Large', 150, 430, 5, 56, 21, 5, 0, 300, 'mcdonalds mcd french fries'],
    ['McFlurry Oreo', 'Regular', 200, 330, 7, 50, 11, 1, 40, 200, 'mcdonalds mcd'],
    ['Soft Serve Cone', '1', 90, 150, 4, 23, 4.5, 0, 18, 80, 'mcdonalds mcd ice cream'],
    ['McCafé Cold Coffee', 'Regular', 350, 250, 7, 38, 7, 0, 36, 150, 'mcdonalds mcd'],
  ]],
  'KFC': ['KFC', [
    ['Hot & Crispy Chicken', '1 piece', 110, 290, 21, 10, 18, 1, 0, 700, 'kfc'],
    ['Original Recipe Chicken', '1 piece', 110, 250, 22, 6, 15, 0, 0, 700, 'kfc'],
    ['Zinger Burger', '1', 200, 480, 25, 45, 22, 3, 6, 1100, 'kfc'],
    ['Veg Zinger Burger', '1', 200, 440, 10, 52, 21, 4, 6, 900, 'kfc'],
    ['Popcorn Chicken', 'Regular', 90, 300, 18, 18, 17, 1, 0, 800, 'kfc'],
    ['Chicken Strips', '3 strips', 120, 350, 25, 20, 19, 1, 0, 950, 'kfc'],
    ['Hot Wings', '4 wings', 120, 320, 24, 10, 21, 0, 0, 800, 'kfc'],
    ['Rice Bowl (Chicken)', '1', 350, 520, 20, 70, 17, 3, 5, 1300, 'kfc'],
  ]],
  'Burger King': ['Burger King', [
    ['Whopper (Veg)', '1', 270, 600, 14, 60, 34, 5, 9, 1100, 'burger king bk'],
    ['Whopper (Chicken)', '1', 270, 640, 30, 52, 35, 3, 9, 1200, 'burger king bk'],
    ['Crispy Veg Burger', '1', 150, 360, 8, 46, 16, 3, 6, 700, 'burger king bk'],
    ['Crispy Chicken Burger', '1', 150, 380, 14, 42, 17, 2, 6, 800, 'burger king bk'],
    ['Fries (Medium, BK)', 'Medium', 120, 340, 4, 44, 17, 4, 0, 400, 'burger king bk'],
  ]],
};

// brand groups that are kinds of food, not companies: no brand name shown beside the food
const GENERIC = ['Condiments', 'Pasta & grains', 'Ramen & noodles', 'Korean ramen', 'Indian', 'Basics', 'Quick foods', 'Drinks', 'Momos', 'Indo-Chinese', 'Vegetables', 'Fruits', 'Dry fruits & nuts', 'Snacks', 'Fast food'];
const slug = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// ---------- veg / egg / non-veg ----------
export const DIETS = [['veg', 'Veg'], ['egg', 'Egg'], ['nonveg', 'Non-veg']];
// 'chicken' and 'mutton' also catch brand-joined names like McChicken; the shorter words need to stand alone (ham ≠ hamburger)
const NONVEG_RE = /chicken|mutton|\b(lamb|fish|prawns?|shrimp|pork|bacon|sausage|pepperoni|salami|tuna|beef|ham|crab|lobster|squid|non[- ]?veg)\b/i;
const EGG_RE = /\b(eggs?|omelettes?|omelets?)\b|mcegg/i;
const NONVEG_BRANDS = ['KFC']; // everything on the menu is meat unless it says veg
/** 'veg', 'egg' or 'nonveg' from the name and brand, unless the row says so itself. */
export function dietOf(name, brand, override) {
  if (override) return override;
  if (NONVEG_BRANDS.includes(brand) && !/\bveg\b/i.test(name)) return 'nonveg';
  if (NONVEG_RE.test(name)) return 'nonveg';
  if (EGG_RE.test(name)) return 'egg';
  return 'veg';
}
const OVERRIDES = { 'Samyang Buldak noodles': 'nonveg', 'Keema Do Pyaza': 'nonveg', 'Keema paratha': 'nonveg', 'Keema naan': 'nonveg', 'Galouti kebab': 'nonveg', 'Shami kebab': 'nonveg' };
/** Does a food pass the diet filter? Foods with no diet set (some scanned ones) always show. */
export const dietOk = (food, diets) => !diets || !food.diet || diets.includes(food.diet);

// Drinks are measured in ml. A drink word in the name isn't enough on its own: Dairy Milk, milk cake, milk powder,
// soup sticks and soup noodles are solids, so those words keep grams.
const LIQUID = /\b(milk|lassi|chaas|kool|juice|soup|shake|coconut water|lemonade|jaljeera|panna|thandai|chai|coffee|shorba|mojito|mocktail|cooler|latte|iced tea|cold brew|hot chocolate)\b/i;
const SOLID = /\b(dairy milk|silk|barfi|burfi|bikis|biscuits?|cake|powder|noodles?|croutons?|sticks?|peda|halwa|bar|chocolate bar|candy|toffee|fried|flakes|bread|rusk|cookies?|kalakand|rabri|chhena|mawa|khoa|paneer|cheese|cereal|oats)\b/i;
const unitOf = (brand, name) => (brand === 'Drinks' || brand === 'Starbucks' || (LIQUID.test(name) && !SOLID.test(name)) ? 'ml' : 'g');
const mk = (group, brand, [name, label, g, kcal, p, c, f, fib, sug, na, aliases = '', diet], extra = {}) => ({
  id: `db:${slug(brand + ' ' + name + (extra.size || ''))}`, name: extra.name || name, brand: GENERIC.includes(brand) ? '' : brand,
  group, brandGroup: brand, aliases, serving: { label: extra.label || label, g: extra.g || g }, unit: unitOf(brand, name),
  n: { kcal, p, c, f, fib, sug, na }, source: 'db', diet: dietOf(name, brand, diet || OVERRIDES[name]),
  ...official(brand, extra.name || name, extra),
});
/** Numbers from the company's own published nutrition information replace the estimates (see foods_official.js). */
function official(brand, name, extra) {
  const o = OFFICIAL[`${brand}|${name}`];
  if (!o || extra.size) return {};
  return { official: o.src, officialN: { kcal: o.kcal, p: o.p, c: o.c, f: o.f, na: o.na, ...(o.sug != null ? { sug: o.sug } : {}), ...(o.fib != null ? { fib: o.fib } : {}) } };
}
const times = (row, x) => { const r = row.slice(); for (const i of [2, 3, 4, 5, 6, 7, 8, 9]) r[i] = i === 3 || i === 9 || i === 2 ? Math.round(row[i] * x) : Math.round(row[i] * x * 10) / 10; return r; };

const ALL = {};
for (const src of [DATA, MORE, MENUS, PANTRY, AMUL, RESTAURANT]) for (const [group, [brand, rows]] of Object.entries(src)) {
  if (ALL[group]) ALL[group][1] = ALL[group][1].concat(rows); else ALL[group] = [brand, rows.slice()];
}

export const FOODS = [];
for (const [group, [brand, rows]] of Object.entries(ALL)) {
  for (const row of rows) {
    FOODS.push(mk(group, brand, row));
    // a footlong is two 6-inch subs; a medium Domino's pizza is about twice a regular, a large about 3.4×
    if (brand === 'Subway' && row[1] === '6-inch') FOODS.push(mk(group, brand, times(row, 2), { label: 'Footlong', size: ' footlong', name: row[0] }));
    if (brand === 'Pizza Hut' && row[1] === 'Personal') {
      FOODS.push(mk(group, brand, times(row, 2.2), { label: 'Medium (8 slices)', size: ' medium' }));
      FOODS.push(mk(group, brand, times(row, 3.8), { label: 'Large (8 big slices)', size: ' large' }));
    }
    if (brand === "Domino's" && row[1] === 'Regular (4 slices)') {
      FOODS.push(mk(group, brand, times(row, 2), { label: 'Medium (6 slices)', size: ' medium' }));
      FOODS.push(mk(group, brand, times(row, 3.4), { label: 'Large (8 slices)', size: ' large' }));
    }
  }
}
for (const f of FOODS) if (f.officialN) { Object.assign(f.n, f.officialN); delete f.officialN; }
export const BRAND_GROUPS = [...new Set(Object.values(ALL).map(([b]) => b))];

const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[’'`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const SYN = { shezwan: 'schezwan', sezwan: 'schezwan', szechwan: 'schezwan', szechuan: 'schezwan', schezuan: 'schezwan', shezuan: 'schezwan', maggie: 'maggi', daal: 'dal', chawal: 'rice', roti: 'roti chapati', dominos: 'dominos', mcd: 'mcdonalds', burrito: 'burrito' };

/** Ranked search over built-in foods and your own. Every word you type has to match somewhere. */
export function searchFoods(query, mine = [], { limit = 40, brandGroup = null, diets = null } = {}) {
  // plurals match their singular (buns → bun, momos → momo), and common spelling variants are mapped first
  const words = norm(query).split(' ').filter(Boolean).map((w) => SYN[w] || w).map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));
  const pool = [...mine, ...FOODS].filter((f) => dietOk(f, diets) && (!brandGroup || f.brandGroup === brandGroup || (brandGroup === 'Mine' && f.source !== 'db')));
  if (!words.length) return pool.slice(0, brandGroup ? 900 : limit);
  const scored = [];
  for (const [i, f] of pool.entries()) {
    const name = norm(f.name), hay = `${name} ${norm(f.brand)} ${norm(f.brandGroup)} ${norm(f.group)} ${norm(f.aliases)} ${norm(f.serving?.label)}`;
    let score = 0, ok = true;
    for (const w of words.join(' ').split(' ')) {
      if (name.startsWith(w)) score += 6;
      else if (new RegExp(`\\b${w}`).test(name)) score += 4;
      else if (new RegExp(`\\b${w}`).test(hay)) score += 2;
      else if (hay.includes(w)) score += 1;
      else { ok = false; break; }
    }
    if (!ok) continue;
    if (f.source !== 'db') score += 3;
    // typing a brand ("amul cheese") puts that brand's own products first
    if (f.brand && norm(f.brand).split(' ').some((b) => words.includes(b))) score += 5;
    if (f.serving?.label === 'Footlong' || /Medium|Large/.test(f.serving?.label || '')) score -= 0.5;
    scored.push([score, f, i]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[2] - b[2]).slice(0, limit).map((x) => x[1]);
}

export const foodById = (id, mine = []) => mine.find((f) => f.id === id) || FOODS.find((f) => f.id === id) || null;
