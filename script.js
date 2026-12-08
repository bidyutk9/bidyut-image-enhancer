
/* =====================================================
   BIDYUT IMAGE ENHANCER
   Local Image Processing Engine
   Created by Bidyut Kalita
   BIDYUTSCREATIONS
   ===================================================== */

"use strict";

// -----------------------------------------------------
// ELEMENTS
// -----------------------------------------------------

const $ = (id) => document.getElementById(id);

const imageInput = $("imageInput");
const uploadPanel = $("uploadPanel");
const editor = $("editor");

const originalPreview = $("originalPreview");
const resultCanvas = $("resultCanvas");
const resultContext = resultCanvas.getContext("2d", {
  willReadFrequently: true
});

const imageDetails = $("imageDetails");
const statusMessage = $("statusMessage");

const brightness = $("brightness");
const contrast = $("contrast");
const saturation = $("saturation");
const sharpness = $("sharpness");

const brightnessValue = $("brightnessValue");
const contrastValue = $("contrastValue");
const saturationValue = $("saturationValue");
const sharpnessValue = $("sharpnessValue");

const upscaleSelect = $("upscaleSelect");
const formatSelect = $("formatSelect");

const enhanceButton = $("enhanceButton");
const resetButton = $("resetButton");
const removeImageButton = $("removeImage");
const upscaleButton = $("upscaleButton");
const restoreButton = $("restoreButton");
const aiEnhanceButton = $("aiEnhanceButton");
const downloadButton = $("downloadButton");
const themeToggle = $("themeToggle");

// -----------------------------------------------------
// APPLICATION STATE
// -----------------------------------------------------

let sourceImage = null;
let originalObjectURL = null;

let currentScale = 1;
let isProcessing = false;

const MAX_OUTPUT_PIXELS = 40000000;
const MAX_FILE_SIZE = 20 * 1024 * 1024;

// -----------------------------------------------------
// STATUS MESSAGE
// -----------------------------------------------------

function showStatus(message, type = "success") {
  statusMessage.textContent = message;

  statusMessage.style.color =
    type === "error" ? "#ef4444" :
    type === "warning" ? "#f59e0b" :
    "var(--success)";
}

// -----------------------------------------------------
// FILE VALIDATION
// -----------------------------------------------------

function validateImage(file) {
  if (!file) return false;

  const supportedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!supportedTypes.includes(file.type)) {
    showStatus(
      "Please upload a PNG, JPG or WebP image.",
      "error"
    );
    return false;
  }

  if (file.size > MAX_FILE_SIZE) {
    showStatus(
      "Image is too large. Maximum file size is 20 MB.",
      "error"
    );
    return false;
  }

  return true;
}

// -----------------------------------------------------
// IMAGE UPLOAD
// -----------------------------------------------------

imageInput.addEventListener("change", (event) => {
  const file = event.target.files[0];

  if (file) {
    loadImage(file);
  }

  imageInput.value = "";
});

function loadImage(file) {
  if (!validateImage(file)) return;

  const objectURL = URL.createObjectURL(file);
  const image = new Image();

  image.onload = () => {

    if (originalObjectURL) {
      URL.revokeObjectURL(originalObjectURL);
    }

    originalObjectURL = objectURL;
    sourceImage = image;

    currentScale = 1;

    originalPreview.src = originalObjectURL;

    uploadPanel.hidden = true;
    editor.hidden = false;

    resetSettings(false);
    updateImageDetails(file);

    renderImage();

    showStatus("Image uploaded successfully.");

  };

  image.onerror = () => {
    URL.revokeObjectURL(objectURL);

    showStatus(
      "Unable to open this image. Please try another file.",
      "error"
    );
  };

  image.src = objectURL;
}

// -----------------------------------------------------
// IMAGE INFORMATION
// -----------------------------------------------------

function updateImageDetails(file) {
  if (!sourceImage) return;

  const width = sourceImage.naturalWidth;
  const height = sourceImage.naturalHeight;

  const size = (file.size / (1024 * 1024)).toFixed(2);

  imageDetails.textContent =
    `Original dimensions: ${width} × ${height} pixels | ` +
    `File size: ${size} MB | ` +
    `Format: ${file.type.split("/")[1].toUpperCase()}`;
}

// -----------------------------------------------------
// CURRENT SETTINGS
// -----------------------------------------------------

function getSettings() {
  return {
    brightness: Number(brightness.value),
    contrast: Number(contrast.value),
    saturation: Number(saturation.value),
    sharpness: Number(sharpness.value)
  };
}

// -----------------------------------------------------
// UPDATE CONTROL LABELS
// -----------------------------------------------------

function updateControlLabels() {
  brightnessValue.textContent = brightness.value + "%";
  contrastValue.textContent = contrast.value + "%";
  saturationValue.textContent = saturation.value + "%";
  sharpnessValue.textContent = sharpness.value;
}

// -----------------------------------------------------
// OUTPUT DIMENSIONS
// -----------------------------------------------------

function getOutputDimensions(scale) {
  const width = Math.round(sourceImage.naturalWidth * scale);
  const height = Math.round(sourceImage.naturalHeight * scale);

  if (width * height > MAX_OUTPUT_PIXELS) {
    throw new Error(
      "The output image is too large for this device. Try a smaller image or lower upscale factor."
    );
  }

  return { width, height };
}

// -----------------------------------------------------
// MAIN IMAGE RENDERING
// -----------------------------------------------------

function renderImage() {
  if (!sourceImage) return;

  try {
    const dimensions = getOutputDimensions(currentScale);

    const { width, height } = dimensions;
    const settings = getSettings();

    resultCanvas.width = width;
    resultCanvas.height = height;

    resultContext.clearRect(0, 0, width, height);

    resultContext.imageSmoothingEnabled = true;
    resultContext.imageSmoothingQuality = "high";

    resultContext.filter =
      `brightness(${settings.brightness}%) ` +
      `contrast(${settings.contrast}%) ` +
      `saturate(${settings.saturation}%)`;

    resultContext.drawImage(
      sourceImage,
      0,
      0,
      width,
      height
    );

    resultContext.filter = "none";

    if (settings.sharpness > 0) {
      applySharpening(settings.sharpness);
    }

    updateImageDetailsAfterProcessing(width, height);

  } catch (error) {
    showStatus(error.message, "error");
  }
}

// -----------------------------------------------------
// SHARPNESS FILTER
// -----------------------------------------------------

function applySharpening(amount) {
  const width = resultCanvas.width;
  const height = resultCanvas.height;

  const imageData = resultContext.getImageData(
    0, 0, width, height
  );

  const pixels = imageData.data;
  const original = new Uint8ClampedArray(pixels);

  const strength = Math.min(amount / 100, 0.8);

  // Sharpening kernel:
  //   0  -1   0
  //  -1   5  -1
  //   0  -1   0

  for (let y = 1; y < height - 1; y++) {

    for (let x = 1; x < width - 1; x++) {

      const i = (y * width + x) * 4;

      const up = ((y - 1) * width + x) * 4;
      const down = ((y + 1) * width + x) * 4;
      const left = (y * width + x - 1) * 4;
      const right = (y * width + x + 1) * 4;

      for (let c = 0; c < 3; c++) {

        const center = original[i + c];

        const sharpened =
          center * 5 -
          original[up + c] -
          original[down + c] -
          original[left + c] -
          original[right + c];

        pixels[i + c] =
          center + (sharpened - center) * strength;
      }
    }
  }

  resultContext.putImageData(imageData, 0, 0);
}

// -----------------------------------------------------
// IMAGE DIMENSION INFORMATION
// -----------------------------------------------------

function updateImageDetailsAfterProcessing(width, height) {
  const originalWidth = sourceImage.naturalWidth;
  const originalHeight = sourceImage.naturalHeight;

  imageDetails.textContent =
    `Original: ${originalWidth} × ${originalHeight} pixels | ` +
    `Current output: ${width} × ${height} pixels | ` +
    `Upscale: ${currentScale}×`;
}

// -----------------------------------------------------
// LIVE ADJUSTMENTS
// -----------------------------------------------------

[
  brightness,
  contrast,
  saturation,
  sharpness
].forEach((control) => {

  control.addEventListener("input", () => {

    updateControlLabels();

    if (sourceImage) {
      renderImage();
    }

  });

});

// -----------------------------------------------------
// ENHANCE IMAGE
// -----------------------------------------------------

enhanceButton.addEventListener("click", () => {
  if (!sourceImage) return;

  renderImage();

  showStatus(
    "Image enhancement applied successfully."
  );
});

// -----------------------------------------------------
// RESET SETTINGS
// -----------------------------------------------------

function resetSettings(showMessage = true) {

  brightness.value = 100;
  contrast.value = 100;
  saturation.value = 100;
  sharpness.value = 0;

  currentScale = 1;
  upscaleSelect.value = "1";

  updateControlLabels();

  if (sourceImage) {
    renderImage();
  }

  if (showMessage) {
    showStatus("Image settings have been reset.");
  }
}

resetButton.addEventListener("click", () => {
  resetSettings(true);
});

// -----------------------------------------------------
// UPSCALE IMAGE
// -----------------------------------------------------

upscaleButton.addEventListener("click", () => {

  if (!sourceImage) return;

  const scale = Number(upscaleSelect.value);

  try {
    getOutputDimensions(scale);

    currentScale = scale;

    renderImage();

    showStatus(
      `Image resized to ${scale}× successfully.`
    );

  } catch (error) {
    showStatus(error.message, "error");
  }

});

// -----------------------------------------------------
// OLD PHOTO RESTORATION - LOCAL PRESET
// -----------------------------------------------------

restoreButton.addEventListener("click", () => {

  if (!sourceImage) return;

  // This is a basic local correction preset.
  // Advanced AI restoration will be connected later.

  brightness.value = 104;
  contrast.value = 108;
  saturation.value = 115;
  sharpness.value = 35;

  updateControlLabels();
  renderImage();

  showStatus(
    "Local photo correction applied. Advanced AI restoration will be added separately.",
    "warning"
  );

});

// -----------------------------------------------------
// AI CLOUD ENHANCEMENT PLACEHOLDER
// -----------------------------------------------------

aiEnhanceButton.addEventListener("click", () => {

  if (!sourceImage) return;

  showStatus(
    "AI processing is not configured yet. We will connect the secure cloud backend in a later step.",
    "warning"
  );

});

// -----------------------------------------------------
// DOWNLOAD IMAGE
// -----------------------------------------------------

downloadButton.addEventListener("click", () => {

  if (!sourceImage) {
    showStatus("Please upload an image first.", "error");
    return;
  }

  if (isProcessing) return;

  isProcessing = true;
  downloadButton.disabled = true;
  downloadButton.textContent = "Preparing download...";

  const mimeType = formatSelect.value;

  // JPEG does not support transparency.
  if (mimeType === "image/jpeg") {

    const temporaryCanvas = document.createElement("canvas");

    temporaryCanvas.width = resultCanvas.width;
    temporaryCanvas.height = resultCanvas.height;

    const temporaryContext = temporaryCanvas.getContext("2d");

    temporaryContext.fillStyle = "#ffffff";

    temporaryContext.fillRect(
      0,
      0,
      temporaryCanvas.width,
      temporaryCanvas.height
    );

    temporaryContext.drawImage(resultCanvas, 0, 0);

    exportCanvas(temporaryCanvas, mimeType);

  } else {

    exportCanvas(resultCanvas, mimeType);

  }

});

function exportCanvas(canvas, mimeType) {

  canvas.toBlob((blob) => {

    isProcessing = false;

    downloadButton.disabled = false;
    downloadButton.textContent = "Download Image";

    if (!blob) {
      showStatus(
        "Unable to export this image.",
        "error"
      );
      return;
    }

    const extension = {
      "image/png": "png",
      "image/jpeg": "jpg",
      "image/webp": "webp"
    }[mimeType];

    const downloadURL = URL.createObjectURL(blob);

    const link = document.createElement("a");

    link.href = downloadURL;
    link.download = `bidyut-enhanced-image.${extension}`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => {
      URL.revokeObjectURL(downloadURL);
    }, 1000);

    showStatus(
      `Image downloaded successfully as ${extension.toUpperCase()}.`
    );

  }, mimeType, 0.95);

}

// -----------------------------------------------------
// REMOVE IMAGE
// -----------------------------------------------------

removeImageButton.addEventListener("click", () => {

  if (originalObjectURL) {
    URL.revokeObjectURL(originalObjectURL);
  }

  originalObjectURL = null;
  sourceImage = null;
  currentScale = 1;

  originalPreview.removeAttribute("src");

  resultCanvas.width = 0;
  resultCanvas.height = 0;

  editor.hidden = true;
  uploadPanel.hidden = false;

  resetSettings(false);

  imageDetails.textContent =
    "Image details will appear here.";

  showStatus("Image removed successfully.");

});

// -----------------------------------------------------
// DRAG AND DROP UPLOAD
// -----------------------------------------------------

uploadPanel.addEventListener("dragover", (event) => {

  event.preventDefault();

  uploadPanel.classList.add("drag-over");

});

uploadPanel.addEventListener("dragleave", () => {

  uploadPanel.classList.remove("drag-over");

});

uploadPanel.addEventListener("drop", (event) => {

  event.preventDefault();

  uploadPanel.classList.remove("drag-over");

  const file = event.dataTransfer.files[0];

  if (file) {
    loadImage(file);
  }

});

// -----------------------------------------------------
// DARK / LIGHT THEME
// -----------------------------------------------------

themeToggle.addEventListener("click", () => {

  document.body.classList.toggle("light-theme");

  const isLight =
    document.body.classList.contains("light-theme");

  themeToggle.textContent = isLight ? "☾" : "☀";

  themeToggle.title =
    isLight ? "Switch to dark theme" : "Switch to light theme";

});

// -----------------------------------------------------
// INITIALIZE
// -----------------------------------------------------

updateControlLabels();

console.log(
  "BIDYUT IMAGE ENHANCER initialized successfully."
);
