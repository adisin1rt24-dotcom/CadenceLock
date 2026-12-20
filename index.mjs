
const passphrase = document.getElementById("passphrase");
const verifyInput = document.getElementById("verifyInput");
const enrollBtn = document.getElementById("enrollBtn");
const verifyBtn = document.getElementById("verifyBtn");
const tolerance = document.getElementById("tolerance");

let enrollmentSamples = [];
let enrollmentTimes = [];
let verificationTimes = [];
let profile = JSON.parse(localStorage.getItem("cadenceProfile") || "null");

function capture(input, times) {
  let previous = 0;

  input.addEventListener("keydown", (event) => {
    if (event.repeat) {
      event.preventDefault();
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      if (event.key.toLowerCase() === "v") {
        event.preventDefault();
      }
      return;
    }

    if (event.key === "Backspace") {
      if (times.length > 0) times.pop();
      previous = performance.now();
      return;
    }

    if (event.key === "Enter" || event.key.length !== 1) return;

    const now = performance.now();

    if (previous !== 0) {
      times.push(now - previous);
    }

    previous = now;
  });

  input.addEventListener("paste", (event) => {
    event.preventDefault();
  });

  input.addEventListener("input", () => {
    // Keep the timing array aligned if the text is cleared.
    if (input.value.length === 0) {
      times.length = 0;
      previous = 0;
    }
  });

  input.addEventListener("blur", () => {
    previous = 0;
  });

  return () => {
    previous = 0;
    times.length = 0;
    input.value = "";
  };
}

const clearEnrollment = capture(passphrase, enrollmentTimes);
const clearVerification = capture(verifyInput, verificationTimes);

function showBars(expected, actual) {
  const area = document.getElementById("rhythm");
  area.innerHTML = "";

  const values = actual.length ? actual : expected;

  values.forEach((value, index) => {
    const bar = document.createElement("div");
    bar.className = "bar";
    bar.style.height = Math.max(8, Math.min(80, value / 5)) + "px";
    bar.title = `Interval ${index + 1}: ${value.toFixed(0)} ms`;
    area.appendChild(bar);
  });
}

function addHistory(message) {
  const item = document.createElement("li");
  item.textContent = message;
  const history = document.getElementById("history");
  history.prepend(item);

  while (history.children.length > 5) {
    history.lastElementChild.remove();
  }
}

enrollBtn.addEventListener("click", () => {
  const phrase = passphrase.value.trim();

  if (phrase.length < 2) {
    alert("Enter a passphrase with at least 2 characters.");
    return;
  }

  if (enrollmentSamples.length > 0 &&
      enrollmentSamples[0].phrase !== phrase) {
    alert("Use the same passphrase for all 3 attempts.");
    return;
  }

  const gaps = [...enrollmentTimes];

  if (gaps.length !== phrase.length - 1) {
    alert("Type the complete passphrase naturally, then record it.");
    return;
  }

  enrollmentSamples.push({ phrase, gaps });

  clearEnrollment();

  document.getElementById("count").textContent =
    `Attempts: ${enrollmentSamples.length} / 3`;

  if (enrollmentSamples.length < 3) {
    document.getElementById("enrollStatus").textContent =
      "Good! Type the same passphrase again.";
    return;
  }

  const average = gaps.map((_, i) =>
    enrollmentSamples.reduce((sum, sample) => sum + sample.gaps[i], 0) / 3
  );

  profile = { phrase, average };

  localStorage.setItem("cadenceProfile", JSON.stringify(profile));

  document.getElementById("enrollStatus").textContent =
    "Enrollment complete! Your rhythm is saved.";

  showBars(average, []);
});

verifyBtn.addEventListener("click", () => {
  if (!profile) {
    alert("Enroll first!");
    return;
  }

  const actual = [...verificationTimes];

  if (verifyInput.value !== profile.phrase ||
      actual.length !== profile.average.length) {
    document.getElementById("result").textContent = "Access denied";
    document.getElementById("result").style.color = "var(--red)";
    clearVerification();
    return;
  }

  const scores = actual.map((value, i) => {
    const expected = profile.average[i];
    return Math.max(0, 100 - Math.abs(value - expected) /
      Math.max(expected, 1) * 100);
  });

  const similarity =
    scores.reduce((sum, score) => sum + score, 0) / scores.length;

  const threshold = 100 - Number(tolerance.value);
  const success = similarity >= threshold;

  document.getElementById("result").textContent =
    success ? "Access granted!" : "Access denied";

  document.getElementById("result").style.color =
    success ? "var(--green)" : "var(--red)";

  document.getElementById("score").textContent =
    `Similarity: ${similarity.toFixed(1)}%`;

  showBars(profile.average, actual);

  addHistory(`${success ? "Granted" : "Denied"} — ${similarity.toFixed(1)}%`);

  clearVerification();
});

tolerance.addEventListener("input", () => {
  document.getElementById("toleranceValue").textContent = tolerance.value;
});

document.getElementById("resetBtn").addEventListener("click", () => {
  localStorage.removeItem("cadenceProfile");
  profile = null;
  enrollmentSamples = [];
  clearEnrollment();
  clearVerification();

  document.getElementById("count").textContent = "Attempts: 0 / 3";
  document.getElementById("enrollStatus").textContent =
    "Type the same passphrase 3 times.";
  document.getElementById("result").textContent =
    "Waiting for verification...";
  document.getElementById("score").textContent = "Similarity: --";
  document.getElementById("rhythm").innerHTML = "";
  document.getElementById("history").innerHTML = "";
});

if (profile) {
  document.getElementById("enrollStatus").textContent =
    "Existing rhythm profile found. You can verify now.";
  showBars(profile.average, []);
}
