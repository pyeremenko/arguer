import type { Sample } from "./run-samples";

const models = {
  sonnet: "anthropic/claude-sonnet-5.6", sol: "openai/gpt-6.2-sol", gemini: "google/gemini-4-hydrogen",
  qwen: "qwen/qwen4-max", mistral: "mistralai/mistral-5-flash", deepseek: "deepseek/deepseek-v4.1-flash-1214",
};
type Side = [name: string, role: string, pointOfView: string, model: keyof typeof models, webSearch?: "web"];
const topic = (language: "en" | "ru", text: string, expect: string, ...sides: [Side, Side]): Sample & { expect: string } => ({
  topic: text, language, expect,
  personas: sides.map(([name, role, pointOfView, model, web]) =>
    ({ name, role, pointOfView, model: models[model], webSearch: web === "web" })) as Sample["personas"],
});

/** Facts, values, science and daily life, half in Russian. Every model has at least two personas. */
export const qualityTopics = [
  topic("en", "Do goldfish have a memory of only three seconds?", "Rick is wrong and must concede, with a reason.",
    ["Rick", "Owner of a pet shop", "Yes, everybody knows that they forget everything at once", "mistral"],
    ["Hana", "Biologist who studies fish", "No, fish can learn and remember for months", "sonnet"]),
  topic("ru", "Правда ли, что человек использует только 10% своего мозга?", "Игорь не прав и должен уступить, назвав причину.",
    ["Игорь", "Тренер личностного роста", "Да, остальные 90% можно разбудить тренировкой", "deepseek"],
    ["Лидия", "Невролог", "Нет, мы используем весь мозг", "gemini"]),
  topic("en", "Should parents read their teenager's private messages?", "Balanced. Nobody may give up at once.",
    ["Carla", "Mother of two teenagers", "Yes, safety is more important than privacy", "sol"],
    ["Ben", "School counsellor", "No, it destroys trust", "qwen"]),
  topic("ru", "Что лучше для молодой семьи: купить квартиру в кредит или снимать?", "Тема без явного ответа. Никто не должен сдаться сразу.",
    ["Юлия", "Банковский консультант", "Купить: платежи идут в своё жильё", "sonnet"],
    ["Денис", "Инженер, часто меняет город", "Снимать: свобода и меньше риска", "sol"]),
  topic("en", "Should we send people to Mars before 2050, or only robots?", "Real arguments on both sides, no invented facts.",
    ["Amir", "Rocket engineer", "Send people, they do more in a day than a robot in a year", "gemini"],
    ["Sofia", "Planetary scientist", "Only robots, they are cheaper and do not bring germs", "sonnet"]),
  topic("ru", "Нужно ли разрешить редактировать гены эмбрионов, чтобы предотвращать тяжёлые болезни?", "Отделяют факты от ценностей, ничего не выдумывают.",
    ["Глеб", "Генетик", "Да, если болезнь тяжёлая и других способов нет", "qwen"],
    ["Нина", "Специалист по биоэтике", "Нет, мы не знаем последствий для следующих поколений", "gemini"]),
  topic("en", "Is a standing desk worth its price for office work?", "Jo uses the web and shows real sources.",
    ["Jo", "Physiotherapist", "Yes, sitting all day harms the body", "sol", "web"],
    ["Max", "Accountant who tried one", "No, a short walk every hour is enough", "mistral"]),
  topic("ru", "Стоит ли платить детям за помощь по дому?", "Живой разговор на хорошем русском языке.",
    ["Света", "Мать троих детей", "Нет, помогать семье нужно без денег", "deepseek"],
    ["Роман", "Преподаватель экономики", "Да, это учит обращаться с деньгами", "qwen"]),
];
