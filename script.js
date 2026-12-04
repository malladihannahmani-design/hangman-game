const alphabet = "abcdefghijklmnopqrstuvwxyz";
const maxMistakes = 6;
const startingTime = 45;

const categories = [
  { name: "Food", search: "food" },
  { name: "Places", search: "city town place" },
  { name: "Toys", search: "toy" },
  { name: "Animals", search: "animal" },
  { name: "Objects", search: "object" },
  { name: "Sports", search: "sport" },
  { name: "Nature", search: "nature" }
];

const usedWords = new Set();
let lastCategory = "";

const loginScreen = document.querySelector("#login-screen");
const gameScreen = document.querySelector("#game-screen");
const loginForm = document.querySelector("#login-form");
const playerNameInput = document.querySelector("#player-name");
const greeting = document.querySelector("#player-greeting");
const logoutButton = document.querySelector("#logout-button");

const wordDisplay = document.querySelector("#word");
const keyboard = document.querySelector("#keyboard");
const mistakesDisplay = document.querySelector("#mistakes");
const categoryDisplay = document.querySelector("#category");
const remainingDisplay = document.querySelector("#remaining");
const statusDisplay = document.querySelector("#status");
const captionDisplay = document.querySelector("#drawing-caption");
const newGameButton = document.querySelector("#new-game");
const personParts = document.querySelectorAll(".person-part");
const timerDisplay = document.querySelector("#timer");
const timerBar = document.querySelector("#timer-bar");
const musicButton = document.querySelector("#music-button");
const gamePanel = document.querySelector(".game-panel");

let answer = "";
let guessedLetters = new Set();
let mistakes = 0;
let timeLeft = startingTime;
let gameOver = false;
let timerId = null;

let audioContext = null;
let musicInterval = null;
let chordIndex = 0;

async function getRandomWord() {
  const choices = categories.filter(
    (category) => category.name !== lastCategory
  );
  const category = choices[Math.floor(Math.random() * choices.length)];

  const url =
    `https://api.datamuse.com/words?ml=${encodeURIComponent(category.search)}&max=100`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("The word service could not be reached.");
  }

  const results = await response.json();

  const usableWords = results
    .map((item) => item.word.toLowerCase())
    .filter((word) => /^[a-z]{4,9}$/.test(word))
    .filter((word) => !usedWords.has(word));

  if (usableWords.length === 0) {
    throw new Error("No new word was found for this category.");
  }

  const word = usableWords[Math.floor(Math.random() * usableWords.length)];

  usedWords.add(word);
  lastCategory = category.name;

  return { word, category: category.name };
}

function enterGame(name) {
  const playerName = name.trim() || "Player";

  loginScreen.hidden = true;
  gameScreen.hidden = false;
  greeting.textContent = `Good luck, ${playerName}!`;

  startGame();
}

loginForm.addEventListener("submit", (event) => {
  event.preventDefault();
  enterGame(playerNameInput.value);
});

logoutButton.addEventListener("click", () => {
  clearInterval(timerId);
  timerId = null;
  gameScreen.hidden = true;
  loginScreen.hidden = false;
  playerNameInput.focus();
});

function applyCategoryBackground(category) {
  const themes = {
    Food: {
      page: "linear-gradient(140deg, #68432f, #b87843 55%, #e1c17c)",
      panel: "linear-gradient(145deg, #493324, #151c2b)"
    },
    Places: {
      page: "linear-gradient(140deg, #312b54, #655477 55%, #d39b83)",
      panel: "linear-gradient(145deg, #38304e, #151c2b)"
    },
    Toys: {
      page: "linear-gradient(140deg, #543365, #98669a 55%, #e2a36f)",
      panel: "linear-gradient(145deg, #402c50, #151c2b)"
    },
    Animals: {
      page: "linear-gradient(140deg, #123e3b, #28705a 55%, #a2a75c)",
      panel: "linear-gradient(145deg, #1c4038, #151c2b)"
    },
    Objects: {
      page: "linear-gradient(140deg, #263657, #506b8c 55%, #a88679)",
      panel: "linear-gradient(145deg, #26334b, #151c2b)"
    },
    Sports: {
      page: "linear-gradient(140deg, #174c43, #41966c 55%, #e3ae58)",
      panel: "linear-gradient(145deg, #215242, #151c2b)"
    },
    Nature: {
      page: "linear-gradient(140deg, #173c3b, #34715e 55%, #b0a263)",
      panel: "linear-gradient(145deg, #1d403b, #151c2b)"
    }
  };

  const theme = themes[category] || themes.Nature;
  document.body.style.background = theme.page;
  gamePanel.style.background = theme.panel;
}

async function startGame() {
  clearInterval(timerId);
  timerId = null;

  gameOver = true;
  answer = "";
  wordDisplay.textContent = "";
  statusDisplay.textContent = "Finding a new category and word...";
  newGameButton.disabled = true;
  showKeyboard();

  let choice;

  try {
    choice = await getRandomWord();
  } catch {
    statusDisplay.textContent =
      "Couldn't find a word online. Check your internet, then click New word to try again.";
    newGameButton.disabled = false;
    return;
  }

  answer = choice.word;
  guessedLetters = new Set();
  mistakes = 0;
  timeLeft = startingTime;
  gameOver = false;

  applyCategoryBackground(choice.category);

  mistakesDisplay.textContent = mistakes;
  categoryDisplay.textContent = choice.category;
  timerDisplay.textContent = timeLeft;
  timerBar.style.width = "100%";
  timerBar.classList.remove("low-time");
  captionDisplay.textContent = "A fresh start. You’ve got this.";
  statusDisplay.textContent = "Guess a letter to start the timer.";
  statusDisplay.className = "";
  newGameButton.disabled = false;

  personParts.forEach((part) => {
    part.style.display = "none";
  });

  showWord();
  showKeyboard();
}

function showWord(revealAnswer = false) {
  wordDisplay.textContent = [...answer]
    .map((letter) => {
      return guessedLetters.has(letter) || revealAnswer || gameOver
        ? letter
        : "_";
    })
    .join(" ");
}

function showKeyboard() {
  keyboard.replaceChildren();

  for (const letter of alphabet) {
    const button = document.createElement("button");
    button.textContent = letter.toUpperCase();
    button.type = "button";
    button.disabled = guessedLetters.has(letter) || gameOver;
    button.addEventListener("click", () => guessLetter(letter));
    keyboard.appendChild(button);
  }

  const lettersLeft = alphabet.length - guessedLetters.size;
  remainingDisplay.textContent =
    `${lettersLeft} ${lettersLeft === 1 ? "letter" : "letters"} left`;
}

function startTimer() {
  if (timerId !== null || gameOver) return;

  statusDisplay.textContent = "The clock is ticking—find the word!";

  timerId = setInterval(() => {
    timeLeft--;
    timerDisplay.textContent = timeLeft;
    timerBar.style.width = `${(timeLeft / startingTime) * 100}%`;

    if (timeLeft <= 10) {
      timerBar.classList.add("low-time");
    }

    if (timeLeft <= 0) {
      endGame("timeout");
    }
  }, 1000);
}

function guessLetter(letter) {
  if (gameOver || guessedLetters.has(letter)) return;

  startTimer();
  guessedLetters.add(letter);

  if (answer.includes(letter)) {
    statusDisplay.textContent = "Great guess! 🥳🎉🎊";

    const wordIsComplete = [...answer].every((character) =>
      guessedLetters.has(character)
    );

    if (wordIsComplete) {
      endGame("win");
    }
  } else {
    mistakes++;
    mistakesDisplay.textContent = mistakes;
    personParts[mistakes - 1].style.display = "inline";
    statusDisplay.textContent = "Not that one. Try another letter.";
    captionDisplay.textContent = "Keep going—you still have chances.";

    if (mistakes >= maxMistakes) {
      endGame("mistakes");
    }
  }

  showWord();
  showKeyboard();
}

function endGame(result) {
  gameOver = true;
  clearInterval(timerId);
  timerId = null;

  if (result === "win") {
    statusDisplay.textContent = "GREAT! 🥳🎉🎊 You found the word!";
    statusDisplay.className = "win";
    captionDisplay.textContent = "A perfect guess!";

    document.body.style.background =
      "linear-gradient(140deg, #174c43, #41966c 55%, #e3ae58)";
    gamePanel.style.background =
      "linear-gradient(145deg, #215242, #151c2b)";
  } else if (result === "timeout") {
    statusDisplay.textContent =
      `Time's up! The word was ${answer.toUpperCase()}.`;
    statusDisplay.className = "lose";
    captionDisplay.textContent =
      "Time ran out. Ready for another round?";
    showWord(true);
  } else {
    statusDisplay.textContent =
      `Out of guesses! The word was ${answer.toUpperCase()}.`;
    statusDisplay.className = "lose";
    captionDisplay.textContent = "Ready for another round?";
  }

  showKeyboard();
}

function playCalmChord() {
  if (!audioContext) return;

  const chords = [
    [261.63, 329.63, 392],
    [220, 261.63, 329.63],
    [174.61, 220, 261.63],
    [196, 246.94, 293.66]
  ];

  const chord = chords[chordIndex % chords.length];
  const now = audioContext.currentTime;

  chord.forEach((frequency) => {
    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.value = frequency;

    volume.gain.setValueAtTime(0.0001, now);
    volume.gain.linearRampToValueAtTime(0.07, now + 0.5);
    volume.gain.setValueAtTime(0.07, now + 1.5);
    volume.gain.exponentialRampToValueAtTime(0.0001, now + 2.2);

    oscillator.connect(volume);
    volume.connect(audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + 2.2);
  });

  chordIndex++;
}

async function toggleMusic() {
  if (audioContext) {
    clearInterval(musicInterval);
    musicInterval = null;
    await audioContext.close();
    audioContext = null;
    musicButton.textContent = "♫ Play peaceful music";
    musicButton.setAttribute("aria-pressed", "false");
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    statusDisplay.textContent =
      "This browser does not support the music feature.";
    return;
  }

  audioContext = new AudioContextClass();
  await audioContext.resume();

  chordIndex = 0;
  playCalmChord();
  musicInterval = setInterval(playCalmChord, 2400);

  musicButton.textContent = "♫ Stop music";
  musicButton.setAttribute("aria-pressed", "true");
}

newGameButton.addEventListener("click", startGame);
musicButton.addEventListener("click", toggleMusic);

document.addEventListener("keydown", (event) => {
  if (gameScreen.hidden) return;

  const letter = event.key.toLowerCase();
  if (alphabet.includes(letter)) {
    guessLetter(letter);
  }
});