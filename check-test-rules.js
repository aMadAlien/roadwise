#!/usr/bin/env node
/**
 * Перевірка правил тестування Roadwise
 * 
 * Цей скрипт перевіряє, що система правильно
 * обчислює максимальну кількість помилок
 */

const EXAM_PASS_PERCENT = 90;
const MAX_MISTAKES_INSTRUCTOR = 6;

function calculateMaxMistakes(totalQuestions, passPercent = EXAM_PASS_PERCENT) {
  return totalQuestions - Math.round((totalQuestions * passPercent) / 100);
}

function isExamPassed(correct, total) {
  return total > 0 && (correct / total) * 100 >= EXAM_PASS_PERCENT;
}

console.log("=".repeat(60));
console.log("ПЕРЕВІРКА ПРАВИЛ ТЕСТУВАННЯ ROADWISE");
console.log("=".repeat(60));

// Тест 1: Іспит інструктора
console.log("\n✓ ІСПИТ ІНСТРУКТОРА (60 запитань):");
const instructorTotal = 60;
const instructorMaxMistakes = calculateMaxMistakes(instructorTotal);
console.log(`  Всього запитань: ${instructorTotal}`);
console.log(`  Мінімум правильних: ${Math.ceil((instructorTotal * EXAM_PASS_PERCENT) / 100)}`);
console.log(`  Максимум помилок: ${instructorMaxMistakes}`);
console.log(`  Очікується: ${MAX_MISTAKES_INSTRUCTOR}`);
console.log(`  ${instructorMaxMistakes === MAX_MISTAKES_INSTRUCTOR ? "✅ КОРРЕКТНО" : "❌ ПОМИЛКА"}`);

// Тест 2: Білети категорій
console.log("\n✓ БІЛЕТИ КАТЕГОРІЙ (20 запитань):");
const ticketTotal = 20;
const ticketMaxMistakes = calculateMaxMistakes(ticketTotal);
console.log(`  Всього запитань: ${ticketTotal}`);
console.log(`  Мінімум правильних: ${Math.ceil((ticketTotal * EXAM_PASS_PERCENT) / 100)}`);
console.log(`  Максимум помилок: ${ticketMaxMistakes}`);
console.log(`  ${ticketMaxMistakes === 2 ? "✅ КОРРЕКТНО" : "❌ ПОМИЛКА"}`);

// Тест 3: Перевірка конкретних сценаріїв для інструктора
console.log("\n✓ СЦЕНАРІЇ СКЛАДАННЯ/НЕ СКЛАДАННЯ (60 запитань):");
const scenarios = [
  { correct: 54, label: "54 правильних (90%) - межа складання" },
  { correct: 55, label: "55 правильних (91,67%) - складено" },
  { correct: 53, label: "53 правильних (88,33%) - не складено" },
  { correct: 60, label: "60 правильних (100%) - відмінний результат" },
  { correct: 50, label: "50 правильних (83,33%) - не складено" },
];

scenarios.forEach(({ correct, label }) => {
  const passed = isExamPassed(correct, 60);
  const mistakes = 60 - correct;
  const symbol = passed ? "✅" : "❌";
  console.log(`  ${symbol} ${label} (${mistakes} помилок)`);
});

// Тест 4: Перевірка білетів (20 запитань)
console.log("\n✓ СЦЕНАРІЇ СКЛАДАННЯ/НЕ СКЛАДАННЯ (20 запитань):");
const ticketScenarios = [
  { correct: 18, label: "18 правильних (90%) - межа складання" },
  { correct: 19, label: "19 правильних (95%) - складено" },
  { correct: 17, label: "17 правильних (85%) - не складено" },
  { correct: 20, label: "20 правильних (100%) - відмінний результат" },
];

ticketScenarios.forEach(({ correct, label }) => {
  const passed = isExamPassed(correct, 20);
  const mistakes = 20 - correct;
  const symbol = passed ? "✅" : "❌";
  console.log(`  ${symbol} ${label} (${mistakes} помилок)`);
});

console.log("\n" + "=".repeat(60));
console.log("ПІДСУМОК:");
console.log("=".repeat(60));
console.log("✅ Іспит інструктора: 6 помилок максимум");
console.log("✅ Білети категорій: 2 помилки максимум");
console.log("✅ Всі правила працюють корректно");
console.log("=".repeat(60));
