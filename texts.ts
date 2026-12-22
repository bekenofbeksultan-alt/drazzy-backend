import type { Feedback, Lang, Topic } from "./shared/protocol.ts";
// Fallback prompts: 25 themes, 15 twists, 10 hints per language.
// Themes and twists go from simple to wild, difficulty picks a window.
type Pack = {
  theme: Record<Topic, string[]>;
  twist: string[];
  hint: string[];
  feedback: Feedback["parts"];
};
export const texts: Record<Lang, Pack> = {
  ru: {
    theme: {
      future: [
        "Школьный рюкзак 2100 года",
        "Транспорт, которому не нужны дороги",
        "Мир, в котором люди научились управлять временем",
        "Музей вещей, которые ещё не изобрели",
        "Последняя кнопка на Земле",
      ],
      nature: [
        "Дерево, на котором растут не листья",
        "Кит, который носит на спине остров",
        "Сад, который цветёт только ночью",
        "Животное, которое питается воспоминаниями",
        "Нарисуй звук тишины в лесу",
      ],
      city: [
        "Город над облаками",
        "Дом, в котором хочется жить",
        "Улица, где все здания разговаривают",
        "Город, который каждую ночь переезжает",
        "Город, построенный внутри одной минуты",
      ],
      absurd: [
        "Почта на Луне",
        "Чайник, который мечтает стать кораблём",
        "Счастье, нарисованное тремя цветами",
        "Одиночество, но без людей на рисунке",
        "Понедельник в виде живого существа",
      ],
      kazakhstan: [
        "Юрта для путешествия в космос",
        "Казахстан через 100 лет",
        "Барс, который охраняет горы Алматы",
        "Степь, где ветер можно увидеть",
        "Мелодия домбры, ставшая пейзажем",
      ],
    },
    twist: [
      "Пошёл дождь. Покажи, кто успел спрятаться.",
      "Появился крошечный гость. Нарисуй его убежище.",
      "Наступила ночь. Найди источник света.",
      "Всё замёрзло. Кому-то это на руку.",
      "Кто-то оставил здесь подарок. Для кого он?",
      "Исчезла гравитация. Что удержалось на месте?",
      "Всё ушло под воду, и жизнь должна продолжаться.",
      "Все предметы стали живыми. Кто из них главный?",
      "Время остановилось для всех, кроме одного.",
      "Всё стало в сто раз меньше. Что теперь рядом?",
      "Земля разделилась на летающие острова. Соедини их.",
      "Тени зажили своей жизнью. Чем они заняты?",
      "Пропал один цвет, и его нужно чем-то заменить.",
      "Верх и низ поменялись местами. Как к этому привыкли?",
      "Рисунок оказался чьим-то сном. Впусти спящего в кадр.",
    ],
    hint: [
      "Какая деталь покажет размер этого мира?",
      "Где здесь прячется источник света?",
      "Кто здесь был за минуту до этого?",
      "Что находится сразу за краем листа?",
      "А что, если самое важное будет очень маленьким?",
      "Какой звук ты бы услышал в этом месте?",
      "Что здесь кажется обычным, но работает иначе?",
      "Кому в этой сцене весело, а кому нет?",
      "Какая форма повторяется и что будет, если её нарушить?",
      "Если бы здесь была дверь, куда бы она вела?",
    ],
    feedback: {
      interesting:
        "Найди место, куда взгляд попадает первым. Ты так и задумывал или рисунок решил сам?",
      adapted:
        "Сравни первую линию и последнюю. Что изменилось в смысле рисунка, когда поменялись условия?",
      improve:
        "Выбери одну деталь и сделай её вдвое крупнее. Посмотри, что изменится в истории.",
      next: "Нарисуй то же место через сто лет",
    },
  },
  kk: {
    theme: {
      future: [
        "2100 жылғы мектеп сөмкесі",
        "Жол керек етпейтін көлік",
        "Адамдар уақытты басқаруды үйренген әлем",
        "Әлі ойлап табылмаған заттар мұражайы",
        "Жер бетіндегі соңғы түйме",
      ],
      nature: [
        "Жапырақтың орнына басқа нәрсе өсетін ағаш",
        "Арқасында арал көтерген кит",
        "Тек түнде гүлдейтін бақ",
        "Естеліктермен қоректенетін жануар",
        "Ормандағы тыныштықтың дыбысын сал",
      ],
      city: [
        "Бұлт үстіндегі қала",
        "Тұрғың келетін үй",
        "Ғимараттары сөйлесетін көше",
        "Әр түнде көшіп жүретін қала",
        "Бір минуттың ішінде салынған қала",
      ],
      absurd: [
        "Айдағы пошта",
        "Кеме болуды армандайтын шәйнек",
        "Үш түспен салынған бақыт",
        "Жалғыздық, бірақ суретте адам жоқ",
        "Тірі жан кейпіндегі дүйсенбі",
      ],
      kazakhstan: [
        "Ғарышқа сапарға арналған киіз үй",
        "100 жылдан кейінгі Қазақстан",
        "Алматы тауларын күзететін барыс",
        "Желін көзбен көруге болатын дала",
        "Пейзажға айналған домбыра әуені",
      ],
    },
    twist: [
      "Жаңбыр жауды. Кім жасырынып үлгерді?",
      "Кішкентай қонақ келді. Оның баспанасын сал.",
      "Түн болды. Жарық көзін тап.",
      "Бәрі қатып қалды. Біреуге бұл ұнайды.",
      "Біреу осында сыйлық қалдырды. Ол кімге?",
      "Тартылыс күші жоғалды. Не орнында қалды?",
      "Бәрі су астында қалды, бірақ өмір жалғасуы керек.",
      "Барлық зат тірілді. Олардың бастығы кім?",
      "Уақыт бір адамнан басқаның бәріне тоқтады.",
      "Бәрі жүз есе кішірейді. Енді қасында не тұр?",
      "Жер ұшатын аралдарға бөлінді. Оларды жалғастыр.",
      "Көлеңкелер өз бетімен өмір сүре бастады. Олар не істеп жүр?",
      "Бір түс жоғалды, оны бірдеңемен алмастыру керек.",
      "Аспан мен жер орын ауыстырды. Бұған қалай үйренді?",
      "Сурет біреудің түсі екен. Ұйықтап жатқан адамды кадрға кіргіз.",
    ],
    hint: [
      "Бұл әлемнің өлшемін қай бөлшек көрсетеді?",
      "Жарық көзі қайда жасырынып тұр?",
      "Бір минут бұрын мұнда кім болды?",
      "Парақтың шетінен әрі не бар?",
      "Ең маңызды нәрсе өте кішкентай болса ше?",
      "Бұл жерде қандай дыбыс естілер еді?",
      "Не қарапайым көрінеді, бірақ басқаша жұмыс істейді?",
      "Бұл көріністе кім көңілді, кім көңілсіз?",
      "Қай пішін қайталанады және оны бұзса не болады?",
      "Мұнда есік болса, ол қайда апарар еді?",
    ],
    feedback: {
      interesting:
        "Көз ең бірінші түсетін жерді тап. Солай ойладың ба, әлде сурет өзі шешті ме?",
      adapted:
        "Бірінші сызық пен соңғысын салыстыр. Шарт өзгергенде суреттің мағынасы қалай өзгерді?",
      improve:
        "Бір бөлшекті таңдап, екі есе үлкейтіп көр. Оқиға қалай өзгереді?",
      next: "Осы жерді жүз жылдан кейін сал",
    },
  },
  en: {
    theme: {
      future: [
        "A school backpack from the year 2100",
        "Transport that needs no roads",
        "A world where people learned to control time",
        "A museum of things not yet invented",
        "The last button on Earth",
      ],
      nature: [
        "A tree that grows anything but leaves",
        "A whale carrying an island",
        "A garden that blooms only at night",
        "An animal that feeds on memories",
        "Draw the sound of silence in a forest",
      ],
      city: [
        "A city above the clouds",
        "A house you would love to live in",
        "A street where the buildings talk",
        "A city that moves every night",
        "A city built inside a single minute",
      ],
      absurd: [
        "The post office on the Moon",
        "A kettle that dreams of being a ship",
        "Happiness in only three colours",
        "Loneliness, with no people in the picture",
        "Monday as a living creature",
      ],
      kazakhstan: [
        "A yurt for travelling through space",
        "Kazakhstan in 100 years",
        "A snow leopard guarding the Almaty mountains",
        "A steppe where you can see the wind",
        "A dombra melody turned into a landscape",
      ],
    },
    twist: [
      "It started raining. Show who found shelter.",
      "A tiny guest has arrived. Draw their hideout.",
      "Night has fallen. Find the source of light.",
      "Everything froze. Someone is happy about it.",
      "Somebody left a gift here. Who is it for?",
      "Gravity is gone. What stayed in place?",
      "It is all under water now, and life must go on.",
      "Every object came alive. Which one is in charge?",
      "Time stopped for everyone but one.",
      "Everything shrank a hundred times. What is nearby now?",
      "The land split into flying islands. Connect them.",
      "The shadows have a life of their own. What are they up to?",
      "One colour has vanished. Replace it with something.",
      "Up and down swapped places. How did they get used to it?",
      "This picture is somebody's dream. Let the sleeper in.",
    ],
    hint: [
      "Which detail would show how big this world is?",
      "Where is the light hiding?",
      "Who was here a minute ago?",
      "What is just past the edge of the page?",
      "What if the most important thing were tiny?",
      "What sound would you hear in this place?",
      "What looks ordinary here but works differently?",
      "Who in this scene is having fun, and who is not?",
      "Which shape repeats, and what if you broke it?",
      "If there were a door here, where would it lead?",
    ],
    feedback: {
      interesting:
        "Find the spot your eye lands on first. Did you plan that, or did the drawing decide?",
      adapted:
        "Compare the first line with the last. How did the meaning shift when the rules changed?",
      improve:
        "Pick one detail and make it twice as big. See what happens to the story.",
      next: "Draw the same place a hundred years later",
    },
  },
};
/** 25 quests: topics take turns, each lap is a step stranger. */
export function quest(n: number, lang: Lang) {
  const all = Object.values(texts[lang].theme);
  const i = (n - 1) % 25;
  return all[i % 5][Math.floor(i / 5)];
}
export const day = () => new Date().toISOString().slice(0, 10);
export const daily = (lang: Lang) =>
  quest(((Math.floor(Date.now() / 86400000) * 7) % 25) + 1, lang);

/** Shown as the theme of a room where everybody has an idea of their own. */
export const ideaTheme: Record<Lang, string> = {
  ru: "Наши идеи",
  kk: "Біздің идеялар",
  en: "Our ideas",
};
/** Fallback prompts for players' own ideas. The card asks, it does not pretend to have looked. */
export const ideas: Record<
  Lang,
  {
    question: string[];
    twist: string[];
    card: (idea: string, twist?: string) => Feedback["parts"];
  }
> = {
  ru: {
    question: [
      "Кто первым скажет тебе за это спасибо?",
      "Что человек увидит в первую секунду?",
      "Какую одну деталь нельзя убрать?",
      "Как люди обходятся без этого сейчас?",
      "Что должно почувствоваться, когда это заработает?",
      "Где это появится в первый раз?",
    ],
    twist: [
      "Денег нет совсем. Покажи, как это работает из того, что под рукой.",
      "Пришло в сто раз больше людей, чем ждали. Что меняется?",
      "Этим хочет пользоваться человек, который не видит. Помоги ему.",
      "Электричество отключили на неделю. Идея должна жить.",
      "Место уменьшилось до одного квадратного метра. Что останется?",
      "Первый посетитель ушёл через минуту. Что его задержит?",
      "Это переезжает в степь, за сто километров от города.",
    ],
    card: (idea, twist) => ({
      interesting: `«${idea}». Допиши одной фразой: для кого это и что у него изменится?`,
      adapted: twist
        ? `Условие было таким: «${twist}» Что из нового на рисунке стоит оставить, даже если условие исчезнет?`
        : "Сравни первую линию и последнюю. Что в идее стало яснее?",
      improve:
        "Покажи рисунок трём людям и ничего не объясняй. Запиши, что они поняли сами.",
      next: "Расскажи идею одному человеку за 30 секунд",
    }),
  },
  kk: {
    question: [
      "Бұл үшін саған ең бірінші кім рақмет айтады?",
      "Адам алғашқы секундта не көреді?",
      "Қай бөлшекті алып тастауға болмайды?",
      "Адамдар қазір бұлсыз қалай күн көріп жүр?",
      "Бұл іске қосылғанда қандай сезім пайда болуы керек?",
      "Бұл ең алғаш қай жерде пайда болады?",
    ],
    twist: [
      "Ақша мүлде жоқ. Қолда бар нәрсемен қалай жұмыс істейтінін көрсет.",
      "Күткеннен жүз есе көп адам келді. Не өзгереді?",
      "Мұны көзі көрмейтін адам қолданғысы келеді. Оған көмектес.",
      "Жарық бір аптаға өшті. Идея өмір сүре беруі керек.",
      "Орын бір шаршы метрге дейін кішірейді. Не қалады?",
      "Алғашқы келуші бір минуттан кейін кетіп қалды. Оны не ұстап қалады?",
      "Бұл қаладан жүз шақырым жердегі далаға көшеді.",
    ],
    card: (idea, twist) => ({
      interesting: `«${idea}». Бір сөйлеммен толықтыр: бұл кімге арналған және оның өмірінде не өзгереді?`,
      adapted: twist
        ? `Шарт мынадай болды: «${twist}» Шарт жоғалса да, суреттегі қай жаңалықты қалдырған жөн?`
        : "Бірінші сызық пен соңғысын салыстыр. Идеяда не айқындалды?",
      improve:
        "Суретті үш адамға көрсет, ештеңе түсіндірме. Олардың өздері не түсінгенін жазып ал.",
      next: "Идеяңды бір адамға 30 секундта айтып бер",
    }),
  },
  en: {
    question: [
      "Who will be the first to thank you for this?",
      "What does a person see in the first second?",
      "Which one detail can never be removed?",
      "How do people manage without it now?",
      "What should it feel like once it works?",
      "Where will it appear for the first time?",
    ],
    twist: [
      "There is no money at all. Show how it works with what is at hand.",
      "A hundred times more people came than expected. What changes?",
      "Somebody who cannot see wants to use it. Help them.",
      "The power is out for a week. The idea has to live on.",
      "The space shrank to one square metre. What stays?",
      "The first visitor left after a minute. What would keep them?",
      "It moves to the steppe, a hundred kilometres from the city.",
    ],
    card: (idea, twist) => ({
      interesting: `“${idea}”. Finish it in one sentence: who is it for, and what changes for them?`,
      adapted: twist
        ? `The condition was: “${twist}” Which new part of the drawing is worth keeping even without it?`
        : "Compare the first line with the last. What became clearer?",
      improve:
        "Show the drawing to three people and explain nothing. Write down what they understood.",
      next: "Tell one person the idea in 30 seconds",
    }),
  },
};
