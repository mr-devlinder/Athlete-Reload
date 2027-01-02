import { recipe } from './recipe'

export const mealRecipes = [
  recipe('chicken-pasta', 'Chicken tomato pasta', 'Meals Before After', 25, 2, 'pasta 4, chicken 10, marinara 1.5, spinach 2, oil 0.5', [
    'Cut the chicken into bite-size pieces and cook in the oil until no pink remains and it reaches 165°F.',
    'Add the tomato sauce and spinach and simmer for 5 minutes.',
    'Toss with the hot pasta.',
  ]),
  recipe('chicken-rice-bowl', 'Chicken and broccoli rice bowl', 'Meals Before After', 25, 2, 'rice 3, chicken 10, broccoli 2, carrot 2, tamari 2, maple 1, oil 0.5', [
    'Slice the chicken and cook it in the oil until it reaches 165°F.',
    'Add the broccoli, sliced carrots and a splash of water, cover and steam for 5 minutes.',
    'Stir in the tamari and maple syrup and serve over the rice.',
  ]),
  recipe('turkey-taco-bowl', 'Turkey taco rice bowl', 'Meals After', 25, 2, 'rice 2, turkey 10, blackbeans 1, corn 1, tomato 2, avocado 0.5, salsa 4', [
    'Brown the turkey with chili powder, cumin and salt until it reaches 165°F.',
    'Warm the beans and corn.',
    'Build bowls with the rice, turkey, beans, corn, chopped tomato, avocado and salsa.',
  ]),
  recipe('beef-bolognese', 'Beef bolognese', 'Meals After', 35, 3, 'pasta 5, beef 12, marinara 2, onion 1, carrot 2, oil 0.5', [
    'Soften the chopped onion and grated carrot in the oil.',
    'Add the beef and brown it all the way through, to 160°F.',
    'Pour in the sauce and simmer for 15 minutes.',
    'Serve over the pasta.',
  ]),
  recipe('beef-potato-skillet', 'Beef and potato skillet', 'Meals After', 35, 3, 'potato 4, beef 12, pepper 2, onion 1, canned 1, oil 1', [
    'Cube the potatoes and microwave them for 6 minutes to get a head start.',
    'Brown the beef to 160°F with the onion, then set aside.',
    'Crisp the potatoes in the oil, add the peppers and tomatoes, and return the beef.',
  ]),
  recipe('turkey-wrap', 'Turkey avocado wrap', 'Meals Before After', 8, 1, 'tortilla 1, deliturkey 4, avocado 0.33, spinach 1, tomato 0.5', [
    'Spread the mashed avocado over the tortilla.',
    'Layer on the turkey, spinach and tomato, roll tightly and cut in half.',
  ]),
  recipe('chicken-pita', 'Chicken hummus pita', 'Meals After', 20, 2, 'pita 2, chicken 8, hummus 4, cucumber 1, tomato 1, oil 0.5', [
    'Season the chicken with paprika and cumin and cook it in the oil to 165°F.',
    'Slice it and stuff the pitas with hummus, cucumber, tomato and chicken.',
  ]),
  recipe('chicken-soup', 'Chicken noodle soup', 'Meals Before', 35, 3, 'chicken 12, ricenoodles 3, carrot 3, onion 1, peas 1, broth 5, oil 0.5', [
    'Soften the onion and carrots in the oil.',
    'Add the broth and whole chicken and simmer 20 minutes, until the chicken reaches 165°F.',
    'Shred the chicken, return it with the peas and noodles, and heat through.',
  ]),
  recipe('salmon-rice', 'Maple soy salmon with rice', 'Meals After', 25, 2, 'salmon 10, rice 2.5, broccoli 2, tamari 2, maple 1.5, sesameseeds 2', [
    'Heat the oven to 400°F.',
    'Put the salmon on a lined tray, brush with tamari and maple, and add the broccoli around it.',
    'Bake 12 to 15 minutes, until the fish reaches 145°F and flakes.',
    'Serve over the rice with sesame seeds.',
  ]),
  recipe('tuna-pasta', 'Tuna and pea pasta salad', 'Meals Before After', 20, 2, 'pasta 3, tuna 2, peas 1, cucumber 1, yogurt 0.5, oil 0.5', [
    'Cook and cool the pasta.',
    'Mix the yogurt and oil with lemon, salt and pepper.',
    'Fold in the pasta, drained tuna, peas and cucumber.',
  ]),
  recipe('tuna-sandwich', 'Lemony tuna sandwich', 'Meals After', 10, 1, 'bread 2, tuna 1, avocado 0.33, cucumber 0.5, apple 1', [
    'Mash the drained tuna with the avocado and a squeeze of lemon.',
    'Fill the bread with it and the cucumber, and eat the apple on the side.',
  ]),
  recipe('cod-tacos', 'Crispy pan cod tacos', 'Meals After', 25, 2, 'cod 10, corntortilla 6, avocado 0.5, corn 1, salsa 6, oil 1', [
    'Pat the cod dry, season with chili powder and salt, and sear in the oil until it flakes and reaches 145°F.',
    'Warm the tortillas in a dry pan.',
    'Fill with the fish, corn, sliced avocado and salsa.',
  ]),
  recipe('shrimp-noodles', 'Garlic shrimp noodles', 'Meals Before After', 20, 2, 'shrimp 10, ricenoodles 3, pepper 1, zucchini 1, tamari 2, maple 1, oil 1', [
    'Soak or boil the noodles as the packet says.',
    'Cook the shrimp in the oil with minced garlic until pink and opaque, then set aside.',
    'Stir-fry the sliced pepper and zucchini, then toss everything with the tamari and maple.',
  ]),
  recipe('lentil-soup', 'Red lentil tomato soup', 'Meals After', 35, 4, 'redlentils 1.5, canned 2, broth 5, carrot 3, onion 1, oil 2', [
    'Soften the onion and carrots in the oil with cumin and paprika.',
    'Add the rinsed lentils, tomatoes and broth.',
    'Simmer 20 to 25 minutes until the lentils collapse, and season to taste.',
  ]),
  recipe('bean-burrito-bowl', 'Black bean burrito bowl', 'Meals After Before', 15, 2, 'rice 2.5, blackbeans 1.5, corn 1, tomato 2, avocado 0.5, salsa 4', [
    'Warm the beans with cumin and a splash of water.',
    'Divide the rice between bowls and top with beans, corn, chopped tomato, avocado and salsa.',
    'Squeeze lime over the top.',
  ]),
  recipe('tofu-stir-fry', 'Sticky tofu stir-fry', 'Meals After Before', 30, 2, 'tofu 14, rice 2.5, broccoli 2, pepper 1, tamari 2, maple 1.5, oil 1', [
    'Press the tofu dry, cube it and brown it in the oil.',
    'Add the broccoli and pepper with a splash of water and cook until crisp-tender.',
    'Pour in the tamari and maple syrup, toss until glossy and serve over the rice.',
  ]),
  recipe('chickpea-curry', 'Coconut chickpea curry', 'Meals After', 30, 3, 'chickpeas 2, coconutmilk 1, canned 1.5, onion 1, spinach 3, rice 3, oil 1', [
    'Cook the onion in the oil until soft, then stir in curry powder for a minute.',
    'Add the tomatoes, coconut milk and chickpeas and simmer 15 minutes.',
    'Stir in the spinach and serve over the rice.',
  ]),
  recipe('veggie-marinara', 'Vegetable marinara pasta', 'Meals Before', 20, 2, 'gfpasta 4, marinara 2, zucchini 1, mushrooms 2, oil 0.5', [
    'Cook the sliced mushrooms and zucchini in the oil until browned.',
    'Add the sauce and simmer for a few minutes.',
    'Toss with the hot pasta.',
  ]),
  recipe('white-bean-pasta', 'White bean and spinach pasta', 'Meals After Before', 20, 2, 'pasta 4, whitebeans 1.5, spinach 3, canned 1, oil 1', [
    'Warm sliced garlic in the oil, then add the tomatoes and beans.',
    'Simmer 8 minutes, mashing a few beans to thicken it.',
    'Stir in the spinach and pasta.',
  ]),
  recipe('loaded-potato', 'Loaded potato with beans and cheese', 'Meals Before After', 12, 1, 'potato 2, blackbeans 0.75, cheese 1, salsa 3, yogurt 0.25', [
    'Prick the potatoes and microwave 7 to 9 minutes, turning once, until soft.',
    'Split them and add the warmed beans, cheese, salsa and a spoonful of yogurt.',
  ]),
  recipe('lentil-sweet-potato', 'Lentil-stuffed sweet potato', 'Meals After', 15, 2, 'sweetpotato 2, lentils 1.5, spinach 2, feta 1.5, oil 0.5', [
    'Microwave the sweet potatoes 8 minutes, until soft.',
    'Warm the lentils in the oil with the spinach and a pinch of cumin.',
    'Split the potatoes, spoon in the lentils and crumble the feta over.',
  ]),
  recipe('caprese-panini', 'Tomato mozzarella toastie', 'Meals', 12, 1, 'bread 2, mozzarella 2, tomato 0.5, spinach 0.5, oil 0.5', [
    'Fill the bread with the mozzarella, tomato and spinach.',
    'Brush the outside with oil and press in a hot pan until golden on both sides.',
  ]),
  recipe('quinoa-salad', 'Chickpea quinoa salad', 'Meals After', 20, 2, 'quinoa 2, chickpeas 1, cucumber 1.5, tomato 2, oil 1.5', [
    'Cook and cool the quinoa if you have not already.',
    'Toss with the chickpeas, chopped cucumber and tomato, oil, lemon and salt.',
  ]),
  recipe('edamame-noodles', 'Peanut edamame noodles', 'Meals After', 15, 2, 'ricenoodles 3, edamame 1.5, carrot 2, cucumber 1, peanutbutter 3, tamari 1.5, maple 1', [
    'Cook the noodles and edamame, then rinse the noodles under cold water.',
    'Whisk the peanut butter, tamari, maple and a little hot water into a sauce.',
    'Toss everything with the shredded carrot and cucumber.',
  ]),
  recipe('mushroom-fried-rice', 'Egg fried rice', 'Meals Before After', 15, 2, 'rice 3, egg 3, peas 1, carrot 1, mushrooms 1, tamari 1.5, oil 1', [
    'Cook the chopped carrot and mushrooms in the oil.',
    'Add the cold rice and peas and fry until hot.',
    'Push aside, scramble the eggs until set, and mix in the tamari.',
  ]),
  recipe('bean-quesadilla', 'Bean and corn quesadilla', 'Meals Before Snacks', 12, 2, 'tortilla 2, blackbeans 0.75, corn 0.5, cheese 2, salsa 4', [
    'Mash the beans lightly and spread them over half of each tortilla.',
    'Add corn and cheese, fold over and toast in a dry pan until crisp.',
    'Cut into wedges and serve with salsa.',
  ]),
]
