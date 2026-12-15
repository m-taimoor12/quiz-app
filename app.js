"use strict";

const TIME_PER_QUESTION = 15;
const BASE_POINTS = { easy: 100, medium: 150, hard: 200 };
const LB_KEY = "brainblitz.leaderboard.v1";
const NAME_KEY = "brainblitz.name";

const $ = (s) => document.querySelector(s);
const screens = ["startScreen", "loadingScreen", "quizScreen", "resultScreen"];

const game = {
  questions: [],
  index: 0,
  score: 0,
  correct: 0,
  streak: 0,
  bestStreak: 0,
  answers: [], // { chosen, correct, time }
  timerId: null,
  startedAt: 0,
  locked: false,
  settings: null,
};

/* ---------- helpers ---------- */
function show(id) {
  screens.forEach((s) => $("#" + s).classList.toggle("active", s === id));
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- questions ---------- */
async function fetchQuestions({ amount, category, difficulty }) {
  const params = new URLSearchParams({ amount, type: "multiple", encode: "url3986" });
  if (category !== "any") params.set("category", category);
  if (difficulty !== "any") params.set("difficulty", difficulty);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://opentdb.com/api.php?${params}`, { signal: controller.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    if (data.response_code !== 0 || !data.results.length) throw new Error("API code " + data.response_code);
    const dec = decodeURIComponent;
    return data.results.map((q) => ({
      category: dec(q.category),
      difficulty: q.difficulty,
      question: dec(q.question),
      correct: dec(q.correct_answer),
      incorrect: q.incorrect_answers.map(dec),
    }));
  } finally {
    clearTimeout(timeout);
  }
}

function fallbackQuestions({ amount, category, difficulty }) {
  const bank = window.FALLBACK_QUESTIONS;
  const matches = bank.filter(
    (q) => (category === "any" || q.categoryId === category) && (difficulty === "any" || q.difficulty === difficulty)
  );
  // matching questions first; if there are too few, top up from the rest of the bank
  const rest = bank.filter((q) => !matches.includes(q));
  return [...shuffle(matches), ...shuffle(rest)].slice(0, amount);
}

/* ---------- game flow ---------- */
async function startGame(settings) {
  game.settings = settings;
  show("loadingScreen");
  let questions;
  try {
    questions = await fetchQuestions(settings);
  } catch (err) {
    console.warn("Open Trivia DB unavailable, using offline questions:", err.message);
    questions = fallbackQuestions(settings);
  }
  Object.assign(game, {
    questions: questions.map((q) => ({ ...q, options: shuffle([q.correct, ...q.incorrect]) })),
    index: 0, score: 0, correct: 0, streak: 0, bestStreak: 0, answers: [], locked: false,
  });
  show("quizScreen");
  renderQuestion();
}

function renderQuestion() {
  const q = game.questions[game.index];
  const total = game.questions.length;
  $("#qCounter").textContent = `${game.index + 1} / ${total}`;
  $("#qCategory").textContent = `${q.category} · ${q.difficulty}`;
  $("#score").textContent = `${game.score} pts`;
  $("#progressBar").style.width = `${(game.index / total) * 100}%`;
  $("#question").textContent = q.question;
  $("#feedback").textContent = "";
  $("#feedback").className = "feedback";
  $("#nextBtn").disabled = true;
  $("#nextBtn").textContent = game.index === total - 1 ? "See results" : "Next →";

  $("#answers").innerHTML = q.options
    .map(
      (opt, i) =>
        `<button class="answer" data-i="${i}"><span class="key">${"ABCD"[i]}</span><span>${escapeHtml(opt)}</span></button>`
    )
    .join("");

  game.locked = false;
  startTimer();
}

function startTimer() {
  clearInterval(game.timerId);
  game.startedAt = performance.now();
  const ring = $("#timerRing");
  const circ = 2 * Math.PI * 20;
  ring.style.strokeDasharray = circ;
  const tick = () => {
    const elapsed = (performance.now() - game.startedAt) / 1000;
    const left = Math.max(0, TIME_PER_QUESTION - elapsed);
    $("#timerText").textContent = Math.ceil(left);
    ring.style.strokeDashoffset = circ * (1 - left / TIME_PER_QUESTION);
    const timer = ring.closest(".timer");
    timer.classList.toggle("warn", left <= 8 && left > 4);
    timer.classList.toggle("danger", left <= 4);
    if (left <= 0) choose(-1);
  };
  tick();
  game.timerId = setInterval(tick, 250);
}

function choose(i) {
  if (game.locked) return;
  game.locked = true;
  clearInterval(game.timerId);

  const q = game.questions[game.index];
  const time = Math.min(TIME_PER_QUESTION, (performance.now() - game.startedAt) / 1000);
  const chosen = i >= 0 ? q.options[i] : null;
  const isCorrect = chosen === q.correct;

  document.querySelectorAll(".answer").forEach((btn, idx) => {
    btn.disabled = true;
    const opt = q.options[idx];
    if (opt === q.correct) btn.classList.add("correct");
    else if (idx === i) btn.classList.add("wrong");
    else btn.classList.add("dim");
  });

  const fb = $("#feedback");
  if (isCorrect) {
    game.correct++;
    game.streak++;
    game.bestStreak = Math.max(game.bestStreak, game.streak);
    const base = BASE_POINTS[q.difficulty] || 100;
    const speedBonus = Math.round(((TIME_PER_QUESTION - time) / TIME_PER_QUESTION) * 50);
    const streakBonus = game.streak >= 3 ? 25 : 0;
    const gained = base + speedBonus + streakBonus;
    game.score += gained;
    fb.textContent = `✔ Correct! +${gained}${streakBonus ? " 🔥 streak" : ""}`;
    fb.className = "feedback good";
  } else {
    game.streak = 0;
    fb.textContent = chosen === null ? "⏰ Time's up!" : "✘ Not quite";
    fb.className = "feedback bad";
  }
  $("#score").textContent = `${game.score} pts`;
  game.answers.push({ chosen, correct: isCorrect, time });
  $("#nextBtn").disabled = false;
  $("#nextBtn").focus();
}

function next() {
  if (!game.locked) return;
  if (game.index < game.questions.length - 1) {
    game.index++;
    renderQuestion();
  } else {
    finish();
  }
}

function finish() {
  $("#progressBar").style.width = "100%";
  const total = game.questions.length;
  const pct = Math.round((game.correct / total) * 100);
  const avg = game.answers.reduce((s, a) => s + a.time, 0) / total;

  const [emoji, title] =
    pct === 100 ? ["🏆", "Perfect score!"] :
    pct >= 70 ? ["🎉", "Great job!"] :
    pct >= 40 ? ["👍", "Not bad!"] : ["📚", "Keep practising!"];
  $("#resultEmoji").textContent = emoji;
  $("#resultTitle").textContent = title;
  $("#resultPct").textContent = `${pct}%`;
  $("#resultCorrect").textContent = `${game.correct} / ${total} correct`;
  $("#resultScore").textContent = game.score;
  $("#resultTime").textContent = `${avg.toFixed(1)}s`;
  $("#resultStreak").textContent = game.bestStreak;

  const ring = $("#resultRing");
  const circ = 2 * Math.PI * 52;
  ring.style.strokeDasharray = circ;
  ring.style.strokeDashoffset = circ;
  ring.style.stroke = pct >= 70 ? "var(--green)" : pct >= 40 ? "var(--yellow)" : "var(--red)";
  requestAnimationFrame(() => requestAnimationFrame(() => (ring.style.strokeDashoffset = circ * (1 - pct / 100))));

  $("#review").innerHTML = game.questions
    .map((q, i) => {
      const a = game.answers[i];
      return `<li><div class="q">${escapeHtml(q.question)}</div>
        <div class="${a.correct ? "ok" : "no"}">${a.correct ? "✔" : "✘"} Your answer: ${escapeHtml(a.chosen ?? "— (no answer)")}</div>
        ${a.correct ? "" : `<div class="ok">Correct: ${escapeHtml(q.correct)}</div>`}
        <small>${a.time.toFixed(1)}s</small></li>`;
    })
    .join("");
  $("#review").classList.add("hidden");
  $("#toggleReview").textContent = "Review answers";

  saveScore({ name: game.settings.name, score: game.score, pct, total, date: Date.now() });
  show("resultScreen");
}

/* ---------- leaderboard ---------- */
function getScores() {
  try { return JSON.parse(localStorage.getItem(LB_KEY)) || []; } catch { return []; }
}
function saveScore(entry) {
  const scores = [...getScores(), entry].sort((a, b) => b.score - a.score).slice(0, 5);
  localStorage.setItem(LB_KEY, JSON.stringify(scores));
  renderLeaderboard();
}
function renderLeaderboard() {
  const scores = getScores();
  $("#noScores").classList.toggle("hidden", scores.length > 0);
  $("#leaderboard").innerHTML = scores
    .map(
      (s) => `<li><span>${escapeHtml(s.name)}</span>
        <span class="lb-meta">${s.pct}% · ${s.total} Qs · ${new Date(s.date).toLocaleDateString()}</span>
        <span class="lb-score">${s.score}</span></li>`
    )
    .join("");
}

/* ---------- events ---------- */
$("#setupForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#playerName").value.trim() || "Player";
  localStorage.setItem(NAME_KEY, name);
  startGame({
    name,
    amount: Number($("#amount").value),
    category: $("#category").value,
    difficulty: $("#difficulty").value,
  });
});

$("#answers").addEventListener("click", (e) => {
  const btn = e.target.closest(".answer");
  if (btn) choose(Number(btn.dataset.i));
});
$("#nextBtn").addEventListener("click", next);
$("#playAgain").addEventListener("click", () => startGame(game.settings));
$("#homeBtn").addEventListener("click", () => show("startScreen"));
$("#toggleReview").addEventListener("click", () => {
  const hidden = $("#review").classList.toggle("hidden");
  $("#toggleReview").textContent = hidden ? "Review answers" : "Hide review";
});

document.addEventListener("keydown", (e) => {
  if (!$("#quizScreen").classList.contains("active")) return;
  const map = { a: 0, b: 1, c: 2, d: 3, 1: 0, 2: 1, 3: 2, 4: 3 };
  const k = e.key.toLowerCase();
  if (k in map && !game.locked) choose(map[k]);
  else if (e.key === "Enter" && game.locked && document.activeElement !== $("#nextBtn")) next();
});

$("#playerName").value = localStorage.getItem(NAME_KEY) || "";
renderLeaderboard();
