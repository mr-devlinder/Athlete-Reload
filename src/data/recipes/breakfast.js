import { recipe } from './recipe'

export const breakfastRecipes = [
  recipe('banana-oats', 'Banana cinnamon oatmeal', 'Breakfast Before', 10, 1, 'oats 0.75, milk 1, banana 1, honey 1', [
    'Simmer the oats in the milk for about 5 minutes, stirring often.',
    'Slice the banana over the top and drizzle on the honey. Add cinnamon if you like it.',
  ]),
  recipe('maple-apple-oats', 'Maple apple oats', 'Breakfast Before', 12, 1, 'gfoats 0.75, ricemilk 1.5, apple 0.5, raisins 2, maple 1', [
    'Dice the apple and put it in a pot with the oats and rice milk.',
    'Simmer for 6 to 8 minutes, until thick and the apple has softened.',
    'Stir in the raisins and maple syrup.',
  ]),
  recipe('mango-overnight-oats', 'Mango overnight oats', 'Breakfast After', 5, 1, 'gfoats 0.67, soymilk 1, soyyogurt 0.5, chia 1, mango 0.75', [
    'Stir the oats, soy milk, yogurt and chia together in a jar.',
    'Leave it in the fridge overnight, or at least 4 hours.',
    'Top with the mango just before eating.',
  ]),
  recipe('berry-parfait', 'Berry yogurt parfait', 'Breakfast After Snacks', 5, 1, 'yogurt 1, berries 1, granola 0.33, honey 1', [
    'Layer half the yogurt, berries and granola in a glass.',
    'Repeat, then finish with the honey.',
  ]),
  recipe('scrambled-toast', 'Scrambled eggs on toast', 'Breakfast After', 10, 1, 'egg 3, bread 2, spinach 1, oil 0.5', [
    'Warm the oil in a pan over medium-low heat and wilt the spinach.',
    'Beat the eggs, pour them in and fold gently until just set.',
    'Toast the bread and pile the eggs on top.',
  ]),
  recipe('breakfast-burrito', 'Egg and potato breakfast burrito', 'Breakfast Meals After', 25, 2, 'potato 2, egg 4, cheese 1.5, tortilla 2, pepper 1, salsa 4, oil 0.5', [
    'Dice the potatoes small and cook them in the oil until browned and soft, about 15 minutes.',
    'Add the chopped pepper and cook 3 minutes more.',
    'Pour in the beaten eggs and stir until set.',
    'Divide between the tortillas with the cheese and salsa, and roll them up.',
  ]),
  recipe('tofu-scramble', 'Tofu scramble with potatoes', 'Breakfast Meals After', 25, 2, 'tofu 14, potato 2, pepper 1, spinach 2, oil 1', [
    'Dice the potatoes and cook them in half the oil until tender.',
    'Push them aside, add the rest of the oil and crumble in the tofu.',
    'Add the chopped pepper, turmeric, salt and pepper, and cook 5 minutes.',
    'Fold in the spinach until it wilts.',
  ]),
  recipe('pb-banana-toast', 'Peanut butter banana toast', 'Breakfast Before Snacks', 5, 1, 'bread 2, peanutbutter 1.5, banana 1, honey 0.5', [
    'Toast the bread and spread on the peanut butter.',
    'Top with banana slices and a little honey.',
  ]),
  recipe('sunbutter-rice-cakes', 'Sunflower butter banana rice cakes', 'Breakfast Before Snacks', 5, 1, 'ricecake 3, sunbutter 1.5, banana 1, maple 0.5', [
    'Spread the sunflower butter over the rice cakes.',
    'Layer on banana slices and drizzle with maple syrup.',
  ]),
  recipe('oat-pancakes', 'Blender banana oat pancakes', 'Breakfast Before After', 20, 2, 'oats 1.5, banana 2, egg 2, milk 0.75, maple 2, oil 0.5', [
    'Blend the oats, bananas, eggs and milk until smooth, then let it sit for 5 minutes.',
    'Cook small pancakes in a lightly oiled pan, about 2 minutes a side.',
    'Serve with the maple syrup.',
  ]),
  recipe('french-toast', 'Cinnamon French toast with berries', 'Breakfast After', 20, 2, 'bread 4, egg 3, milk 0.5, berries 1.5, maple 2, oil 0.5', [
    'Whisk the eggs, milk and a pinch of cinnamon in a wide bowl.',
    'Dip each slice on both sides.',
    'Cook in a lightly oiled pan until golden, about 3 minutes a side.',
    'Top with the berries and maple syrup.',
  ]),
  recipe('bagel-jam', 'Bagel with jam and banana', 'Breakfast Before', 5, 1, 'bagel 1, jam 2, banana 1', [
    'Split and toast the bagel.',
    'Spread on the jam and eat the banana alongside or sliced on top.',
  ]),
  recipe('potato-egg-hash', 'Sweet potato and egg hash', 'Breakfast Meals After', 30, 2, 'sweetpotato 2, egg 4, pepper 1, onion 0.5, spinach 2, oil 1', [
    'Cube the sweet potatoes and cook them in the oil, covered, for 12 minutes, stirring now and then.',
    'Add the onion and pepper and cook until soft.',
    'Stir in the spinach, make four wells and crack in the eggs.',
    'Cover and cook until the whites and yolks are set.',
  ]),
  recipe('breakfast-rice', 'Coconut mango rice bowl', 'Breakfast Before', 10, 1, 'rice 1, coconutmilk 0.5, mango 1, maple 1', [
    'Warm the cooked rice with the coconut milk until creamy.',
    'Top with the mango and maple syrup.',
  ]),
  recipe('green-smoothie', 'Pineapple spinach smoothie', 'Breakfast Snacks Before', 5, 1, 'pineapple 1, banana 1, spinach 1, juice 1', [
    'Blend everything until smooth, adding a handful of ice if you want it cold.',
  ]),
  recipe('chocolate-smoothie', 'Chocolate banana shake', 'After Snacks Breakfast', 5, 1, 'milk 1.5, yogurt 0.5, banana 1, cocoa 1, honey 1, oats 0.25', [
    'Blend everything with a few ice cubes until smooth.',
  ]),
  recipe('soy-berry-smoothie', 'Berry soy smoothie', 'After Snacks Breakfast', 5, 1, 'soymilk 1.5, soyyogurt 0.5, berries 1, banana 1, gfoats 0.33', [
    'Blend everything until smooth. Add a splash of water if it is too thick.',
  ]),
  recipe('cottage-bowl', 'Cottage cheese fruit bowl', 'Breakfast Snacks After', 5, 1, 'cottage 1, pineapple 0.75, pumpkinseeds 1, honey 0.5', [
    'Spoon the cottage cheese into a bowl.',
    'Top with the pineapple, pumpkin seeds and honey.',
  ]),
  recipe('avocado-egg-toast', 'Avocado toast with an egg', 'Breakfast Meals', 12, 1, 'bread 2, avocado 0.5, egg 2, tomato 0.5', [
    'Boil or fry the eggs until set.',
    'Mash the avocado onto the toast with salt and pepper.',
    'Top with tomato slices and the eggs.',
  ]),
]
