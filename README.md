# 🧠 BrainBlitz: Quiz App

A fast, good-looking trivia quiz that pulls questions live from the [Open Trivia Database](https://opentdb.com). Pick a category and difficulty, then beat the 15-second timer. Faster answers and streaks earn bonus points. Built with **vanilla HTML, CSS and JavaScript**.

**🔗 Live demo:** https://m-taimoor12.github.io/quiz-app/

![BrainBlitz screenshot](docs/screenshot.png)

## ✨ Features

- **Live questions** from Open Trivia DB (no API key needed), with 8 categories and 3 difficulty levels
- **Offline fallback:** if the API is unreachable or rate-limited, a built-in question bank is used
- **15-second countdown** per question, with an animated SVG ring that turns yellow, then red
- **Scoring:** base points by difficulty, a speed bonus, and a streak bonus for 3 or more correct in a row
- **Instant feedback:** correct and wrong answers are highlighted, with a shake animation on misses
- **Results screen** with percentage ring, average answer time and best streak
- **Answer review** of every question, your answer and the correct one
- **Local leaderboard** (top 5) saved in `localStorage`
- **Keyboard play:** `A`–`D` or `1`–`4` to answer, `Enter` for the next question
- Glassmorphism UI, responsive on phones, with accessible live regions

## 🛠 Tech stack

| Layer | Tech |
| --- | --- |
| Markup | HTML5 |
| Styling | CSS3 (backdrop-filter, gradients, keyframe animations) |
| Logic | Vanilla JavaScript (async/await, Fetch API, AbortController) |
| Data | [Open Trivia DB API](https://opentdb.com/api_config.php) |
| Storage | `localStorage` |
| Hosting | GitHub Pages |

## 🚀 Run locally

```bash
git clone https://github.com/m-taimoor12/quiz-app.git
cd quiz-app
npx serve .        # or open index.html directly
```

## 📁 Project structure

```
quiz-app/
├── index.html      # start, loading, quiz and result screens
├── style.css       # theme and animations
├── app.js          # game loop, timer, scoring, leaderboard
├── questions.js    # offline fallback question bank
└── docs/           # screenshot
```

## 🙏 Credits

Trivia questions © [Open Trivia Database](https://opentdb.com), licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## 📄 License

Code: [MIT](LICENSE) © m-taimoor12
