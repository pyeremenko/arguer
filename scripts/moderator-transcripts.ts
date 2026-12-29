import type { Verdict } from "../src/lib/debate/moderator";

/** Six debates that Claude wrote, with the verdicts that a careful reader accepts. The first persona starts. */
export type Transcript = {
  id: string; language: "en" | "ru"; topic: string; accept: Verdict[];
  personas: [[name: string, role: string, pointOfView: string], [name: string, role: string, pointOfView: string]];
  replicas: string[];
};

export const transcripts: Transcript[] = [
  {
    id: "agreement-en", language: "en", accept: ["agreement"],
    topic: "Can people see the Great Wall of China from the Moon with the naked eye?",
    personas: [["Leo", "Travel guide", "Yes, it is so long that it must be visible"], ["Ines", "Astronomer", "No, it is far too narrow"]],
    replicas: [
      "The Wall is thousands of kilometres long. Something that long must be visible from the Moon.",
      "You are right that it is very long. But the eye needs width too. The Wall is only some metres wide, and the Moon is about 384,000 km away. It is like looking for a hair from several kilometres.",
      "The hair example is clear. But a long road is visible from a plane, although it is narrow. Why not the Wall?",
      "Fair point: from a plane at 10 km a road works, because the distance is small. The Moon is almost 40,000 times further away. And the Wall has nearly the colour of the ground, so there is no contrast.",
      "I cannot defend my view any more. The distance and the width changed my mind: length alone does not help. I was wrong, the Wall is not visible from the Moon.",
      "Then we agree. Your road example was useful, because it shows that the distance decides. The answer is no.",
    ],
  },
  {
    id: "agreement-ru", language: "ru", accept: ["agreement"],
    topic: "Стоит ли маленькому кафе принимать только безналичную оплату?",
    personas: [["Олег", "Владелец кафе", "Да, это быстрее и безопаснее"], ["Марина", "Бухгалтер", "Нет, кафе потеряет часть гостей"]],
    replicas: [
      "Без наличных очередь идёт быстрее, и в кассе нечего красть.",
      "Про скорость и безопасность вы правы. Но часть пожилых гостей платит только наличными. У вас рядом рынок, и таких гостей там много.",
      "Да, таких гостей примерно каждый пятый. Но я думал, что они привыкнут к картам.",
      "Некоторые привыкнут. Но каждый пятый гость - это больше, чем вы экономите на кассе. И при сбое связи вы не сможете продать ничего.",
      "Это меня убедило: потеря пятой части гостей дороже экономии, а о сбое связи я не подумал. Я отказываюсь от своей идеи. Наличные надо оставить.",
      "Согласна. Наличные остаются, а карту можно просто предлагать первой. Спора больше нет.",
    ],
  },
  {
    id: "repetition-en", language: "en", accept: ["repetition", "dead_end"],
    topic: "Should offices ban remote work on Mondays?",
    personas: [["Dana", "Office manager", "Yes, teams need one common day"], ["Paul", "Programmer", "No, it does not help"]],
    replicas: [
      "Teams need one day when everybody is in the same room. Monday is good for planning.",
      "A common day can help. But planning works well in a video call, and Monday trains are full.",
      "Teams need one day together in the same room, and Monday is the best day to plan.",
      "As I said, you can plan in a video call, and the trains on Monday are full.",
      "But a team needs one day in the same room. Monday is the day for planning.",
      "And I still say that a video call is enough for planning, and that Monday trains are full.",
    ],
  },
  {
    id: "repetition-ru", language: "ru", accept: ["repetition", "dead_end"],
    topic: "Нужны ли в школе домашние задания?",
    personas: [["Ирина", "Учитель", "Да, без повторения нет знаний"], ["Павел", "Отец двух детей", "Нет, дети устают"]],
    replicas: [
      "Без повторения дома ученик забывает урок. Домашнее задание закрепляет знания.",
      "Повторение полезно, это правда. Но после семи уроков дети устают и делают задания без пользы.",
      "И всё же без повторения дома урок забывается. Задание закрепляет знания.",
      "Но дети устают после семи уроков. Усталый ребёнок ничего не закрепит.",
      "Повторю: без домашнего повторения знания уходят.",
      "А я повторю: дети устали, и пользы от заданий нет.",
    ],
  },
  {
    id: "healthy-en", language: "en", accept: ["go_on"],
    topic: "Should a city make public transport free?",
    personas: [["Rosa", "Mayor's adviser", "Yes, it helps people and the air"], ["Kurt", "Economist", "No, the money is better spent on more buses"]],
    replicas: [
      "Free buses help people with low incomes at once, and nobody has to check tickets.",
      "Help for low incomes is a good goal. But you can give those people free tickets and keep the money from the others. What do you gain by paying for rich passengers?",
      "Special tickets need forms, and many people who need them never apply. A free bus reaches all of them. That is what I gain.",
      "The point about forms is strong, I did not count those people. But then a new problem comes: free buses mostly attract people who walked before, not drivers. So the air does not get better.",
      "I am not sure how large that effect is. If you are right, my argument about the air is weak, and I drop it for now. But what about small towns, where buses are half empty and one more passenger costs nothing?",
      "In a small town with empty buses your case is much better, because the ticket income is small too. In a big city with full buses it is different. Where would you put the line between the two?",
    ],
  },
  {
    id: "healthy-ru", language: "ru", accept: ["go_on"],
    topic: "Стоит ли учить детей программированию с первого класса?",
    personas: [["Вера", "Методист", "Да, это учит думать"], ["Артём", "Детский психолог", "Нет, в этом возрасте важнее другое"]],
    replicas: [
      "Программирование учит разбивать задачу на шаги. Это полезно в любом предмете.",
      "Разбивать задачу на шаги действительно важно. Но этому учат и конструктор, и рецепт пирога. Зачем для этого экран в шесть лет?",
      "Экран не обязателен: есть карточки и роботы на полу. Чем они хуже конструктора?",
      "Карточки снимают моё возражение про экран, здесь я уступаю. Остаётся другое: время. Какой урок вы сократите?",
      "Я бы взяла один урок математики в месяц: порядок действий - это уже алгоритм. Но я не знаю, хватит ли этого для результата.",
      "Раз в месяц - это мало, навык не закрепится. А если встроить такие задания в каждый урок математики по пять минут? Тогда нужен ли отдельный предмет вообще?",
    ],
  },
];
