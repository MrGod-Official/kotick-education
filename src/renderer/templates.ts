// Готовые задания и наборы домашки для учителя.
// Ученик видит desc и starter, а teacher-подсказка hint ему показывается только по кнопке.
export interface TaskDraft {
  title: string; desc: string; kind: 'java' | 'build'; starter: string; expected: string;
  pack?: string; dueAt?: number; points?: number; level?: number; hint?: string;
}

export interface HomeworkPack {
  id: string;
  title: string;
  subject: string;
  days: number;
  tasks: TaskDraft[];
}

export const PACKS: HomeworkPack[] = [
  {
    id: 'basics',
    title: 'Домашка №1: основы Java',
    subject: 'переменные, вывод, условия',
    days: 7,
    tasks: [
      {
        title: 'Привет, Minecraft!',
        desc: 'Выведи в консоль строку Hello, Minecraft! — это первая программа любого майнкрафтера.',
        kind: 'java', expected: 'Hello, Minecraft!', level: 1, points: 10,
        hint: 'Замени "..." в System.out.println на нужный текст.',
        starter: `public class Main {
    public static void main(String[] args) {
        // выведи строку Hello, Minecraft!
        System.out.println("...");
    }
}`,
      },
      {
        title: 'Карточка игрока',
        desc: 'Есть переменные name = "Steve" и level = 10. Выведи строку: Steve (уровень 10)',
        kind: 'java', expected: 'Steve (уровень 10)', level: 1, points: 10,
        hint: 'Склей переменные со скобками через +: name + " (уровень " + level + ")"',
        starter: `public class Main {
    public static void main(String[] args) {
        String name = "Steve";
        int level = 10;
        // выведи: Steve (уровень 10)
        System.out.println("...");
    }
}`,
      },
      {
        title: 'Здоровье игрока',
        desc: 'Если health меньше 10 — выведи «Нужно поесть», иначе — «Всё хорошо».',
        kind: 'java', expected: 'Нужно поесть', level: 2, points: 15,
        hint: 'if (health < 10) { System.out.println("Нужно поесть"); } else { ... }',
        starter: `public class Main {
    public static void main(String[] args) {
        int health = 6;
        // если health < 10 — выведи "Нужно поесть", иначе — "Всё хорошо"
        System.out.println("...");
    }
}`,
      },
    ],
  },
  {
    id: 'loops',
    title: 'Домашка №2: циклы',
    subject: 'for, повторение, постройка ряда',
    days: 7,
    tasks: [
      {
        title: 'Шкала опыта',
        desc: 'Выведи числа от 1 до 10 в одну строку через пробел: 1 2 3 4 5 6 7 8 9 10',
        kind: 'java', expected: '1 2 3 4 5 6 7 8 9 10', level: 1, points: 10,
        hint: 'Внутри цикла используй System.out.print(i + " ") — без перехода на новую строку.',
        starter: `public class Main {
    public static void main(String[] args) {
        // выведи числа от 1 до 10 в одну строку через пробел
        for (int i = 1; i <= 10; i++) {
            System.out.print("... ");
        }
    }
}`,
      },
      {
        title: 'Факелы вдоль дороги',
        desc: 'Напечатай 10 команд setblock с факелами в ряд: setblock x 0 0 minecraft:torch, где x от 0 до 9.',
        kind: 'build', expected: '10', level: 1, points: 10,
        hint: 'System.out.println("setblock " + x + " 0 0 minecraft:torch");',
        starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 10; x++) {
            // setblock x 0 0 minecraft:torch
            System.out.println("...");
        }
    }
}`,
      },
      {
        title: 'Лестница из досок',
        desc: 'Построй лестницу из 6 ступеней: setblock i i 0 minecraft:oak_planks, где i от 0 до 5.',
        kind: 'build', expected: '6', level: 2, points: 15,
        hint: 'Подставь i во все три координаты: "setblock " + i + " " + i + " 0 minecraft:oak_planks".',
        starter: `public class Main {
    public static void main(String[] args) {
        for (int i = 0; i < 6; i++) {
            // setblock i i 0 minecraft:oak_planks
            System.out.println("...");
        }
    }
}`,
      },
    ],
  },
  {
    id: 'methods',
    title: 'Домашка №3: методы и строки',
    subject: 'методы, параметры, склейка строк',
    days: 7,
    tasks: [
      {
        title: 'Метод и переменные',
        desc: 'Создай переменную name = "Steve" и метод buildHouse(), который печатает: Steve построил дом',
        kind: 'java', expected: 'Steve построил дом', level: 2, points: 10,
        hint: 'System.out.println(who + " построил дом");',
        starter: `public class Main {
    static void buildHouse(String who) {
        // напечатай: <who> построил дом
    }

    public static void main(String[] args) {
        String name = "Steve";
        buildHouse(name);
    }
}`,
      },
      {
        title: 'Табличка с именем',
        desc: 'Допиши метод sign(name), чтобы он печатал: Дом игрока <name>. Для Alex должно получиться: Дом игрока Alex',
        kind: 'java', expected: 'Дом игрока Alex', level: 2, points: 15,
        hint: 'System.out.println("Дом игрока " + name);',
        starter: `public class Main {
    static void sign(String name) {
        // напечатай: Дом игрока <name>
    }

    public static void main(String[] args) {
        sign("Alex");
    }
}`,
      },
      {
        title: 'Склей ник',
        desc: 'Даны части ника a = "Kot" и b = "ick". Выведи ник целиком: Kotick',
        kind: 'java', expected: 'Kotick', level: 1, points: 10,
        hint: 'Строки склеиваются знаком +: a + b.',
        starter: `public class Main {
    public static void main(String[] args) {
        String a = "Kot";
        String b = "ick";
        // выведи ник целиком
        System.out.println("...");
    }
}`,
      },
    ],
  },
  {
    id: 'building',
    title: 'Домашка №4: стройка командами',
    subject: 'вложенные циклы и setblock',
    days: 7,
    tasks: [
      {
        title: 'Фундамент 4×4',
        desc: 'Напечатай 16 команд setblock, чтобы получить площадку 4×4 из камня на высоте 0.',
        kind: 'build', expected: '16', level: 1, points: 10,
        hint: 'System.out.println("setblock " + x + " 0 " + z + " minecraft:stone");',
        starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 4; x++) {
            for (int z = 0; z < 4; z++) {
                // setblock <x> <y> <z> <блок>
                System.out.println("...");
            }
        }
    }
}`,
      },
      {
        title: 'Стена 5×3',
        desc: 'Построй стену: 5 блоков в ширину и 3 в высоту на z = 0. setblock x y 0 minecraft:stone — всего 15 команд.',
        kind: 'build', expected: '15', level: 2, points: 15,
        hint: 'Два вложенных цикла: x от 0 до 4, y от 0 до 2.',
        starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 5; x++) {
            for (int y = 0; y < 3; y++) {
                // setblock x y 0 minecraft:stone
                System.out.println("...");
            }
        }
    }
}`,
      },
      {
        title: 'Пирамида с золотой верхушкой',
        desc: 'Основание 3×3 из камня на y = 0 (9 команд) и один золотой блок сверху в центре: setblock 1 1 1 minecraft:gold_block. Всего 10 команд.',
        kind: 'build', expected: '10', level: 3, points: 20,
        hint: 'После циклов добавь одну команду: System.out.println("setblock 1 1 1 minecraft:gold_block");',
        starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 3; x++) {
            for (int z = 0; z < 3; z++) {
                // setblock x 0 z minecraft:stone
                System.out.println("...");
            }
        }
        // сверху в центре — золотой блок
    }
}`,
      },
    ],
  },
  {
    id: 'arrays',
    title: 'Домашка №5: массивы',
    subject: 'перебор массива, сумма, максимум',
    days: 10,
    tasks: [
      {
        title: 'Сумма ресурсов',
        desc: 'В массиве resources лежат запасы: {5, 3, 12, 4}. Сложи их и выведи сумму — 24.',
        kind: 'java', expected: '24', level: 2, points: 15,
        hint: 'int sum = 0; for (int r : resources) sum += r; System.out.println(sum);',
        starter: `public class Main {
    public static void main(String[] args) {
        int[] resources = {5, 3, 12, 4};
        int sum = 0;
        // сложи все элементы и выведи сумму
        System.out.println("...");
    }
}`,
      },
      {
        title: 'Координаты алмаза',
        desc: 'В массиве pos лежат координаты алмаза: {100, 64, -25}. Выведи их через пробел: 100 64 -25',
        kind: 'java', expected: '100 64 -25', level: 2, points: 15,
        hint: 'System.out.println(pos[0] + " " + pos[1] + " " + pos[2]);',
        starter: `public class Main {
    public static void main(String[] args) {
        int[] pos = {100, 64, -25};
        // выведи три координаты через пробел
        System.out.println("...");
    }
}`,
      },
      {
        title: 'Самая высокая башня',
        desc: 'В массиве heights высоты пяти башен: {7, 42, 13, 9, 21}. Найди и выведи самую высокую — 42.',
        kind: 'java', expected: '42', level: 3, points: 20,
        hint: 'Заведи int max = heights[0] и в цикле заменяй его, если элемент больше.',
        starter: `public class Main {
    public static void main(String[] args) {
        int[] heights = {7, 42, 13, 9, 21};
        // найди самый большой элемент и выведи его
        System.out.println("...");
    }
}`,
      },
    ],
  },
  {
    id: 'math',
    title: 'Домашка №6: формулы Minecraft',
    subject: 'математика: длина, площадь, скорость',
    days: 10,
    tasks: [
      {
        title: 'Длина моста по диагонали',
        desc: 'Мост идёт от (0, 0) до (12, 5). Длина диагонали: Math.sqrt(dx * dx + dz * dz) — выведи результат (13).',
        kind: 'java', expected: '13', level: 2, points: 15,
        hint: 'System.out.println(Math.sqrt(dx * dx + dz * dz));',
        starter: `public class Main {
    public static void main(String[] args) {
        int dx = 12, dz = 5;
        // длина диагонали: Math.sqrt(dx * dx + dz * dz)
        System.out.println("...");
    }
}`,
      },
      {
        title: 'Площадь участка',
        desc: 'Участок 8 на 8 блоков. Посчитай его площадь и выведи: 64',
        kind: 'java', expected: '64', level: 1, points: 10,
        hint: 'Площадь прямоугольника: width * length.',
        starter: `public class Main {
    public static void main(String[] args) {
        int width = 8, length = 8;
        // выведи площадь участка
        System.out.println("...");
    }
}`,
      },
      {
        title: 'Скорость лодки',
        desc: 'Лодка проплыла 600 блоков за 30 секунд. Выведи скорость в блоках за секунду: 20.',
        kind: 'java', expected: '20', level: 2, points: 15,
        hint: 'Скорость = distance / seconds.',
        starter: `public class Main {
    public static void main(String[] args) {
        int distance = 600, seconds = 30;
        // выведи скорость: расстояние / секунды
        System.out.println("...");
    }
}`,
      },
    ],
  },
];

const INDIVIDUAL: TaskDraft[] = [
  {
    title: 'Привет, Minecraft!',
    desc: 'Выведи в консоль строку Hello, Minecraft! — это первая программа любого майнкрафтера.',
    kind: 'java', expected: 'Hello, Minecraft!', level: 1, points: 10,
    hint: 'System.out.println("Hello, Minecraft!");',
    starter: `public class Main {
    public static void main(String[] args) {
        // выведи строку Hello, Minecraft!
        System.out.println("...");
    }
}`,
  },
  {
    title: 'Метод и переменные',
    desc: 'Создай переменную name = "Steve" и метод buildHouse(), который печатает: Steve построил дом',
    kind: 'java', expected: 'Steve построил дом', level: 2, points: 10,
    hint: 'System.out.println(who + " построил дом");',
    starter: `public class Main {
    static void buildHouse(String who) {
        // напечатай: <who> построил дом
    }

    public static void main(String[] args) {
        String name = "Steve";
        buildHouse(name);
    }
}`,
  },
  {
    title: 'Башня из 5 блоков',
    desc: 'Поставь башню из пяти блоков по вертикали: setblock 8 0 8 ... и до высоты 4.',
    kind: 'build', expected: '5', level: 1, points: 10,
    hint: 'Y меняется от 0 до 4 — пять команд setblock 8 y 8 minecraft:oak_planks.',
    starter: `public class Main {
    public static void main(String[] args) {
        for (int y = 0; y < 5; y++) {
            System.out.println("setblock 8 " + y + " 8 minecraft:oak_planks");
        }
    }
}`,
  },
  {
    title: 'Кодовый замок',
    desc: 'Если code равен 1234 — выведи «Открыто», иначе — «Закрыто».',
    kind: 'java', expected: 'Открыто', level: 2, points: 15,
    hint: 'if (code == 1234) { System.out.println("Открыто"); } else { ... }',
    starter: `public class Main {
    public static void main(String[] args) {
        int code = 1234;
        // если code равен 1234 — выведи "Открыто", иначе "Закрыто"
        System.out.println("...");
    }
}`,
  },
  {
    title: 'Котёнок мяукает',
    desc: 'Выведи «Мяу!» три раза в одну строку через пробел: Мяу! Мяу! Мяу!',
    kind: 'java', expected: 'Мяу! Мяу! Мяу!', level: 1, points: 10,
    hint: 'for (int i = 0; i < times; i++) System.out.print("Мяу! ");',
    starter: `public class Main {
    public static void main(String[] args) {
        int times = 3;
        // выведи "Мяу!" times раз в одну строку
        for (int i = 0; i < times; i++) {
            System.out.print("... ");
        }
    }
}`,
  },
  {
    title: 'Шахматный пол 8×8',
    desc: 'Напечатай 64 команды setblock, чтобы замостить площадку 8×8 на высоте 0: в шахматном порядке stone и oak_planks.',
    kind: 'build', expected: '64', level: 2, points: 15,
    hint: 'Блок зависит от чётности суммы: ((x + z) % 2 == 0) ? "minecraft:stone" : "minecraft:oak_planks".',
    starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 8; x++) {
            for (int z = 0; z < 8; z++) {
                // setblock x 0 z <блок>
                System.out.println("...");
            }
        }
    }
}`,
  },
  {
    title: 'Дом без крыши',
    desc: 'Стены по периметру участка 4×4 из дубовых брёвен на высоте 1: setblock x 1 z minecraft:oak_log — всего 12 команд (середина 2×2 остаётся пустой).',
    kind: 'build', expected: '12', level: 3, points: 20,
    hint: 'Ставь блок, только если x равен 0 или 3, либо z равен 0 или 3.',
    starter: `public class Main {
    public static void main(String[] args) {
        for (int x = 0; x < 4; x++) {
            for (int z = 0; z < 4; z++) {
                // только по краям участка 4×4
                System.out.println("...");
            }
        }
    }
}`,
  },
  {
    title: 'Пол из досок',
    desc: 'Выведи «Доска 1», «Доска 2», «Доска 3», «Доска 4» — каждую с новой строки.',
    kind: 'java', expected: 'Доска 4', level: 1, points: 10,
    hint: 'for (int i = 1; i <= 4; i++) System.out.println("Доска " + i);',
    starter: `public class Main {
    public static void main(String[] args) {
        // выведи "Доска 1" ... "Доска 4"
        System.out.println("...");
    }
}`,
  },
];

export const TEMPLATES: TaskDraft[] = INDIVIDUAL;

export const PACK_BY_ID = (id: string) => PACKS.find((p) => p.id === id);
