import { PrismaClient } from "@prisma/client";

if (process.env.NODE_ENV === "production") {
  throw new Error("Refusing to seed test schools in production.");
}

const prisma = new PrismaClient();
const ownerTelegramId = 900000000000000000n;
const schools = [
  {
    suffix: "000000000000000000000001", name: "DrivePro", city: "Київ", address: "вул. Хрещатик, 22",
    shortDescription: "Практичне навчання в зручному темпі.", categories: ["B", "A"],
    theoryFormat: "MIXED", theoryPrice: 7200, practicePrice: 950, transmissions: ["Механіка", "Автомат"], individualSchedule: true
  },
  {
    suffix: "000000000000000000000002", name: "Автошкола «Форсаж»", city: "Київ", address: "просп. Перемоги, 40",
    shortDescription: "Теорія онлайн і практика в місті.", categories: ["B", "C"],
    theoryFormat: "ONLINE", theoryPrice: 6500, practicePrice: 1000, transmissions: ["Механіка"], individualSchedule: false
  },
  {
    suffix: "000000000000000000000003", name: "Premier Driving", city: "Львів", address: "вул. Зелена, 18",
    shortDescription: "Індивідуальний підхід до кожного учня.", categories: ["B", "A", "BE"],
    theoryFormat: "OFFLINE", theoryPrice: 8100, practicePrice: 1100, transmissions: ["Автомат"], individualSchedule: true
  },
  {
    suffix: "000000000000000000000004", name: "Автошкола «Драйв»", city: "Одеса", address: "вул. Дерибасівська, 12",
    shortDescription: "Навчання з досвідченими інструкторами.", categories: ["B", "C"],
    theoryFormat: "MIXED", theoryPrice: 6900, practicePrice: 900, transmissions: ["Механіка", "Автомат"], individualSchedule: true
  },
  {
    suffix: "000000000000000000000005", name: "Академія водіння", city: "Дніпро", address: "просп. Дмитра Яворницького, 55",
    shortDescription: "Сучасний автопарк і групові заняття.", categories: ["B", "A", "C"],
    theoryFormat: "OFFLINE", theoryPrice: 7500, practicePrice: 1050, transmissions: ["Механіка"], individualSchedule: false
  },
  {
    suffix: "000000000000000000000006", name: "Drive School", city: "Харків", address: "вул. Сумська, 30",
    shortDescription: "Гнучкий графік та онлайн-теорія.", categories: ["B"],
    theoryFormat: "ONLINE", theoryPrice: 5900, practicePrice: 850, transmissions: ["Автомат"], individualSchedule: true
  },
  {
    suffix: "000000000000000000000007", name: "Міська автошкола", city: "Київ", address: "вул. Антоновича, 9",
    shortDescription: "Зручні локації для практичних занять.", categories: ["B", "D"],
    theoryFormat: "MIXED", theoryPrice: 7800, practicePrice: 980, transmissions: ["Механіка"], individualSchedule: false
  },
  {
    suffix: "000000000000000000000008", name: "Впевнений старт", city: "Львів", address: "вул. Наукова, 7",
    shortDescription: "Підготовка до іспиту з першого заняття.", categories: ["B"],
    theoryFormat: "ONLINE", theoryPrice: 6200, practicePrice: 920, transmissions: ["Механіка", "Автомат"], individualSchedule: true
  }
];

try {
  for (const school of schools) {
    const data = {
      slug: `school-${school.suffix}`,
      ownerTelegramId,
      moderationStatus: "APPROVED",
      publicationStatus: "PUBLISHED",
      name: school.name,
      shortDescription: school.shortDescription,
      description: school.shortDescription,
      city: school.city,
      address: school.address,
      phone: "+380501234567",
      email: null,
      website: null,
      socialUrls: [],
      categories: school.categories,
      theoryFormat: school.theoryFormat,
      theoryPrice: school.theoryPrice,
      practicePrice: school.practicePrice,
      duration: "2–3 місяці",
      transmissions: school.transmissions,
      individualSchedule: school.individualSchedule
    };
    await prisma.drivingSchool.upsert({
      where: { slug: data.slug },
      create: data,
      update: data
    });
  }
  console.log(`Seeded ${schools.length} test driving schools.`);
} finally {
  await prisma.$disconnect();
}
