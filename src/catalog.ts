import { appPath } from "./paths";
export type Product = {
  id: string;
  name: string;
  category: "steaks" | "slow";
  description: string;
  detail: string;
  price: number;
  weight: number;
  fat: number;
  tenderness: number;
  intensity: number;
  tags: string[];
  badge?: string;
  recommendedSide: string;
  doneness?: string;
  image: string;
  imagePosition?: string;
};
export const sides = [
  {
    id: "potato",
    name: "Картофель с розмарином",
    price: 250,
    description: "Хрустящая корочка, мягкая середина",
  },
  {
    id: "vegetables",
    name: "Овощи на гриле",
    price: 320,
    description: "Перец, цукини и сочные томаты",
  },
  {
    id: "salad",
    name: "Зелёный салат",
    price: 290,
    description: "Листья салата и лёгкая лимонная заправка",
  },
  {
    id: "none",
    name: "Без гарнира",
    price: 0,
    description: "Только мясо — ничего лишнего",
  },
];
export const donenessOptions = [
  {
    id: "rare",
    name: "Rare",
    label: "Слабая",
    description: "Красная тёплая середина, очень мягкое и сочное мясо.",
  },
  {
    id: "medium-rare",
    name: "Medium Rare",
    label: "Слабая с плюсом",
    description:
      "Тёплая красно-розовая середина. Сочный стейк с нежной текстурой.",
  },
  {
    id: "medium",
    name: "Medium",
    label: "Средняя",
    description:
      "Розовая середина, сбалансированная сочность и плотность. Хороший выбор для знакомства.",
  },
  {
    id: "medium-well",
    name: "Medium Well",
    label: "Почти полная",
    description: "Едва розовая середина, более плотное мясо и меньше сока.",
  },
  {
    id: "well-done",
    name: "Well Done",
    label: "Полная",
    description:
      "Полностью приготовленное мясо без розовой середины, плотная текстура.",
  },
];
export const products: Product[] = [
  {
    id: "ribeye",
    name: "Рибай",
    category: "steaks",
    description: "Сочный, мраморный, с насыщенным вкусом.",
    detail:
      "Классический стейк из рёберной части. Тонкие прожилки жира тают при приготовлении и делают мясо особенно сочным. Если любите яркий мясной вкус — начните с него.",
    price: 2490,
    weight: 350,
    fat: 5,
    tenderness: 4,
    intensity: 5,
    tags: ["Насыщенный", "Очень сочный"],
    badge: "Выбор шефа",
    recommendedSide: "potato",
    doneness: "medium",
    image: appPath("/images/ribeye.jpg"),
  },
  {
    id: "filet",
    name: "Филе-миньон",
    category: "steaks",
    description: "Самый нежный стейк с деликатным вкусом.",
    detail:
      "Постная центральная часть вырезки, которая почти не работает при движении. Нежная текстура и мягкий вкус подойдут тем, кто только знакомится со стейками.",
    price: 2790,
    weight: 250,
    fat: 1,
    tenderness: 5,
    intensity: 2,
    tags: ["Нежный", "Нежирный"],
    badge: "Для первого знакомства",
    recommendedSide: "vegetables",
    doneness: "medium-rare",
    image: appPath("/images/filet.jpg"),
  },
  {
    id: "striploin",
    name: "Стриплойн",
    category: "steaks",
    description: "Выразительный вкус и тонкая полоска жира.",
    detail:
      "Стейк из поясничной части с упругой текстурой. Полоска жира по краю добавляет аромата, а сама мякоть остаётся сравнительно постной.",
    price: 2190,
    weight: 300,
    fat: 3,
    tenderness: 3,
    intensity: 5,
    tags: ["Яркий вкус", "Упругий"],
    recommendedSide: "potato",
    doneness: "medium",
    image: appPath("/images/striploin.jpg"),
  },
  {
    id: "denver",
    name: "Денвер",
    category: "steaks",
    description: "Мягкий стейк с красивой мраморностью.",
    detail:
      "Небольшой стейк из лопаточной части. Хорошее сочетание мягкости, сочности и насыщенного вкуса — отличный способ открыть для себя новый отруб.",
    price: 1690,
    weight: 280,
    fat: 4,
    tenderness: 4,
    intensity: 4,
    tags: ["Мраморный", "Мягкий"],
    recommendedSide: "vegetables",
    doneness: "medium",
    image: appPath("/images/denver.jpg"),
  },
  {
    id: "flank",
    name: "Фланк",
    category: "steaks",
    description: "Постное мясо с глубоким говяжьим вкусом.",
    detail:
      "Тонкий стейк с заметными волокнами. Мы нарезаем его поперёк волокон, чтобы сохранить мягкость. Подойдёт любителям выраженного вкуса и более плотной текстуры.",
    price: 1490,
    weight: 280,
    fat: 2,
    tenderness: 2,
    intensity: 5,
    tags: ["Нежирный", "Яркий вкус"],
    recommendedSide: "salad",
    doneness: "medium-rare",
    image: appPath("/images/flank.jpg"),
  },
  {
    id: "beef-ribs",
    name: "Говяжьи рёбра",
    category: "slow",
    description: "Томлёные 12 часов. Мясо тает во рту.",
    detail:
      "Медленно томим рёбра при низкой температуре, пока мясо не станет легко отходить от кости. Глубокий вкус, мягкая текстура и наш перечный соус.",
    price: 1990,
    weight: 450,
    fat: 4,
    tenderness: 5,
    intensity: 5,
    tags: ["Томление 12 часов", "Нежный"],
    badge: "Медленное приготовление",
    recommendedSide: "potato",
    image: appPath("/images/beef-ribs.jpg"),
  },
  {
    id: "pork-ribs",
    name: "Свиные рёбра BBQ",
    category: "slow",
    description: "Нежные рёбра в дымной сладковатой глазури.",
    detail:
      "Готовим медленно, затем покрываем соусом BBQ и карамелизуем на огне. Мягкое мясо со сладковатой корочкой — для тех, кому нравятся дымные ароматы.",
    price: 1590,
    weight: 450,
    fat: 4,
    tenderness: 4,
    intensity: 3,
    tags: ["Дымный", "Сладковатый"],
    recommendedSide: "salad",
    image: appPath("/images/pork-ribs.jpg"),
  },
  {
    id: "brisket",
    name: "Брискет",
    category: "slow",
    description: "Говяжья грудинка с ароматом живого огня.",
    detail:
      "Коптим грудинку 14 часов. Снаружи — пряная корочка, внутри — сочные ломтики с глубоким дымным ароматом. Прожарка уже определена технологией приготовления.",
    price: 1790,
    weight: 300,
    fat: 4,
    tenderness: 5,
    intensity: 5,
    tags: ["Копчение 14 часов", "Дымный"],
    recommendedSide: "potato",
    image: appPath("/images/brisket.jpg"),
  },
];
export const money = (value: number) =>
  new Intl.NumberFormat("ru-RU").format(value) + " ₽";
