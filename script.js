
const video = document.getElementById("video");
const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d", { willReadFrequently: true });

const ascii = document.getElementById("ascii");
const emotionTitle = document.getElementById("emotionTitle");
const emotionDescription = document.getElementById("emotionDescription");
const emotionLabel = document.getElementById("emotion");
const cameraStatus = document.getElementById("cameraStatus");
const confidenceBar = document.getElementById("confidenceBar");
const confidenceValue = document.getElementById("confidenceValue");

const startButton = document.getElementById("startButton");
const stopButton = document.getElementById("stopButton");

const MODEL_URL =
  "https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights";

let cameraStream = null;
let running = false;
let busy = false;
let currentEmotion = "neutral";
let lastEmotionCheck = 0;

// Each emotion has its own symbols and color.
const emotions = {
  happy: {
    color: "#f4dc45",
    symbols: "@%#*+=-:. ",
    description: "Your expression is being reflected through bright, energetic symbols."
  },

  sad: {
    color: "#60a9ef",
    symbols: "≋~:;.,· ",
    description: "Your expression is being reflected through softer, flowing symbols."
  },

  angry: {
    color: "#ff6565",
    symbols: "✹X#@!+=:. ",
    description: "Your expression is being reflected through sharp, intense symbols."
  },

  surprised: {
    color: "#f5a04e",
    symbols: "◉O0*+=-:. ",
    description: "Your expression is being reflected through open, expanding symbols."
  },

  fearful: {
    color: "#bd91ef",
    symbols: "◇/\\|:;., ",
    description: "Your expression is being reflected through fragmented symbols."
  },

  disgusted: {
    color: "#8cc878",
    symbols: "⊗%#*~:;. ",
    description: "Your expression is being reflected through irregular symbols."
  },

  neutral: {
    color: "#aaaaaa",
    symbols: "█▓▒░:;,. ",
    description: "A calm, balanced reflection."
  }
};

// Load facial recognition models.
async function loadModels() {
  await Promise.all([
    faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
    faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
  ]);
}

// Turn on the webcam.
async function startCamera() {
  if (running) return;

  startButton.disabled = true;
  startButton.textContent = "LOADING MODELS...";

  try {
    if (!window.faceapi) {
      throw new Error("The face detection library could not load. Check your internet connection.");
    }

    cameraStatus.textContent = "● LOADING MODELS";

    await loadModels();

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 }
      },
      audio: false
    });

    video.srcObject = cameraStream;

    await new Promise(resolve => {
      video.onloadedmetadata = resolve;
    });

    await video.play();

    running = true;

    cameraStatus.textContent = "● CAMERA ACTIVE";
    cameraStatus.style.color = "#8cc878";

    startButton.textContent = "MIRROR ACTIVE";
    stopButton.disabled = false;

    detectEmotion();
    renderASCII();

  } catch (error) {
    console.error(error);

    cameraStatus.textContent = "● CAMERA ERROR";
    emotionTitle.textContent = "ERROR";
    emotionDescription.textContent = error.message;

    startButton.disabled = false;
    startButton.textContent = "TRY AGAIN ↗";
  }
}

// Detect facial expressions.
async function detectEmotion() {
  if (!running || busy) return;

  busy = true;

  try {
    const result = await faceapi
      .detectAllFaces(
        video,
        new faceapi.TinyFaceDetectorOptions({
          inputSize: 224,
          scoreThreshold: 0.4
        })
      )
      .withFaceExpressions();

    if (!running) return;

    if (result.length > 0) {
      const expressions = result[0].expressions;

      const detected = Object.entries(expressions)
        .sort((a, b) => b[1] - a[1])[0];

      const [name, confidence] = detected;

      currentEmotion = name;

      updateEmotion(name, confidence);
    } else {
      emotionTitle.textContent = "NO FACE";
      emotionLabel.textContent = "LOOK INTO THE MIRROR";
      emotionDescription.textContent =
        "Move into the camera frame to see your reflection.";
      confidenceBar.style.width = "0%";
      confidenceValue.textContent = "0%";
    }

  } catch (error) {
    console.error("Detection error:", error);
  } finally {
    busy = false;

    if (running) {
      setTimeout(detectEmotion, 250);
    }
  }
}

// Update the emotion display.
function updateEmotion(name, confidence) {
  const emotion = emotions[name];

  if (!emotion) return;

  const percentage = Math.round(confidence * 100);

  emotionTitle.textContent = name.toUpperCase();
  emotionLabel.textContent = name.toUpperCase();
  emotionDescription.textContent = emotion.description;

  confidenceBar.style.width = percentage + "%";
  confidenceBar.style.background = emotion.color;

  confidenceValue.textContent = percentage + "%";
}

// Convert the actual camera image into ASCII art.
function renderASCII() {
  if (!running) return;

  if (video.readyState >= 2) {
    const width = 100;
    const height = 42;

    canvas.width = width;
    canvas.height = height;

    ctx.save();

    // Mirror the camera image.
    ctx.translate(width, 0);
    ctx.scale(-1, 1);

    ctx.drawImage(video, 0, 0, width, height);

    ctx.restore();

    const imageData = ctx.getImageData(
      0, 0, width, height
    );

    const pixels = imageData.data;
    const palette = emotions[currentEmotion] || emotions.neutral;
    const symbols = palette.symbols;

    let output = "";

    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;

        const r = pixels[index];
        const g = pixels[index + 1];
        const b = pixels[index + 2];

        // Calculate brightness.
        const brightness =
          (r * 0.299 + g * 0.587 + b * 0.114);

        const symbolIndex = Math.min(
          symbols.length - 1,
          Math.floor((brightness / 255) * symbols.length)
        );

        output += symbols[symbolIndex];
      }

      output += "\n";
    }

    ascii.textContent = output;
    ascii.style.color = palette.color;
    ascii.style.textShadow = `0 0 8px ${palette.color}55`;
  }

  if (running) {
    setTimeout(renderASCII, 100);
  }
}

// Stop the camera.
function stopCamera() {
  running = false;

  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }

  video.srcObject = null;

  ascii.textContent = "YOUR REFLECTION\nWILL APPEAR HERE";

  cameraStatus.textContent = "● CAMERA OFFLINE";
  cameraStatus.style.color = "#888";

  emotionTitle.textContent = "---";
  emotionLabel.textContent = "AWAITING INPUT...";
  emotionDescription.textContent =
    "Turn on your camera to discover your reflection.";

  confidenceBar.style.width = "0%";
  confidenceValue.textContent = "0%";

  currentEmotion = "neutral";

  startButton.disabled = false;
  startButton.textContent = "START MIRROR ↗";
  stopButton.disabled = true;
}

startButton.addEventListener("click", startCamera);
stopButton.addEventListener("click", stopCamera);
