import express from "express";
import multer from "multer";
import fs from "fs";
import { fileURLToPath } from "url";
import { GoogleGenerativeAI } from "@google/generative-ai";
import fetch from "node-fetch";
import cloudinary from "../config/cloudinary.js";
import { supportedLanguages } from "../data/authorityData.js";
import { INFERENCE_CONFIG } from "../config/inferenceConfig.js";
import {
  runYoloInference,
  checkYoloServiceHealth,
  checkLocalModelsAvailable,
} from "../utils/yoloInference.js";
import {
  generateDeterministicLetter,
  getTemplateType,
  TEMPLATE_TYPES,
} from "../utils/complaintTemplates.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const router = express.Router();
const upload = multer({ limits: { fileSize: 25 * 1024 * 1024 } });

// ===================================================
// GOOGLE GEMINI CLIENT CONFIGURATION
// ===================================================
const getGeminiApiKey = () => (process.env.GEMINI_API_KEY || "").trim();
const getGenAI = () => new GoogleGenerativeAI(getGeminiApiKey());

const PRIMARY_GEMINI_MODEL = (process.env.GEMINI_MODEL || "gemini-2.5-flash").trim();
const GEMINI_MODEL_CANDIDATES = Array.from(
  new Set([PRIMARY_GEMINI_MODEL, "gemini-2.5-flash-lite"])
);

const safetySettings = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
];

const jsonModelConfig = {
  model: PRIMARY_GEMINI_MODEL,
  generationConfig: {
    temperature: 0.1,
    maxOutputTokens: 2048,
    responseMimeType: "application/json",
  },
  safetySettings,
};

const textModelConfig = {
  model: PRIMARY_GEMINI_MODEL,
  generationConfig: {
    temperature: 0.2,
    maxOutputTokens: 4096,
  },
  safetySettings,
};

const getVisionModel = (modelName = PRIMARY_GEMINI_MODEL) =>
  getGenAI().getGenerativeModel({ ...jsonModelConfig, model: modelName });

const getTranslationModel = (modelName = PRIMARY_GEMINI_MODEL) =>
  getGenAI().getGenerativeModel({ ...textModelConfig, model: modelName });

let visionModel, translationModel;
try {
  if (getGeminiApiKey()) {
    visionModel = getVisionModel();
    translationModel = getTranslationModel();
    console.log("✅ Gemini models initialized (JSON Vision + Text Translation)");
  } else {
    console.warn("⚠️ GEMINI_API_KEY is empty at startup");
  }
} catch (err) {
  console.error("❌ Failed to initialize Gemini models:", err.message);
}

/**
 * Downloads image from URL and converts to base64 buffer for Gemini
 */
async function fetchImageBase64(imageUrl) {
  if (typeof imageUrl === "string" && imageUrl.startsWith("data:")) {
    const match = imageUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      return {
        mimeType: match[1] || "image/jpeg",
        base64Image: match[2],
      };
    }
  }
  if (imageUrl.startsWith("file://") || fs.existsSync(imageUrl)) {
    const filePath = imageUrl.startsWith("file://") ? fileURLToPath(imageUrl) : imageUrl;
    const buffer = await fs.promises.readFile(filePath);
    return {
      base64Image: buffer.toString("base64"),
      mimeType: "image/jpeg",
    };
  }
  // Optimize Cloudinary URLs to 800px limit for 10x faster download latency
  const downloadUrl = (imageUrl && imageUrl.includes("res.cloudinary.com") && imageUrl.includes("/upload/"))
    ? imageUrl.replace("/upload/", "/upload/w_800,c_limit,q_80/")
    : imageUrl;

  const imgResponse = await fetch(downloadUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
  });
  if (!imgResponse.ok) {
    throw new Error(`Failed to fetch image (${imgResponse.status} ${imgResponse.statusText})`);
  }
  const arrayBuffer = await imgResponse.arrayBuffer();
  const base64Image = Buffer.from(arrayBuffer).toString("base64");
  const mimeType = imgResponse.headers.get("content-type") || "image/jpeg";
  return { base64Image, mimeType };
}

/**
 * Gets base64 image data directly from memory buffer when available, avoiding network round-trip.
 */
async function getImageBase64Data(imageUrl, imageBuffer, mimeTypeHint = "image/jpeg") {
  if (imageBuffer && Buffer.isBuffer(imageBuffer)) {
    return {
      base64Image: imageBuffer.toString("base64"),
      mimeType: mimeTypeHint || "image/jpeg",
    };
  }
  if (imageUrl) {
    return await fetchImageBase64(imageUrl);
  }
  throw new Error("No image source (buffer or URL) provided for Gemini Vision.");
}

/**
 * Safe caller for Gemini Vision with retry and automatic lite-model failover
 */
async function callGeminiVision(base64Image, mimeType, promptText) {
  if (!getGeminiApiKey()) {
    throw new Error("GEMINI_API_KEY is not configured (503).");
  }

  let lastError;
  for (let mIdx = 0; mIdx < GEMINI_MODEL_CANDIDATES.length; mIdx++) {
    const modelName = GEMINI_MODEL_CANDIDATES[mIdx];
    const model = getVisionModel(modelName);
    const maxAttempts = mIdx === 0 ? 2 : 1;

    for (let i = 0; i < maxAttempts; i++) {
      try {
        const result = await model.generateContent({
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: mimeType,
                    data: base64Image,
                  },
                },
                {
                  text: promptText,
                },
              ],
            },
          ],
        });

        const response = await result.response;
        const rawText = response.text();
        const cleaned = rawText.replace(/```json/g, "").replace(/```/g, "").trim();
        const jsonStart = cleaned.indexOf("{");
        const jsonEnd = cleaned.lastIndexOf("}") + 1;
        return JSON.parse(cleaned.substring(jsonStart, jsonEnd));
      } catch (err) {
        lastError = err;
        const msg = err.message || "";
        const isRetryable =
          msg.includes("429") ||
          msg.includes("quota") ||
          msg.includes("rate") ||
          msg.includes("503") ||
          msg.includes("Service Unavailable") ||
          msg.includes("high demand") ||
          msg.includes("temporarily") ||
          msg.includes("overloaded") ||
          msg.includes("500") ||
          msg.includes("404") ||
          msg.includes("Please retry");

        if (isRetryable && i + 1 < maxAttempts) {
          const delay = 1200;
          console.log(`⏳ Gemini transient issue (${modelName}: ${msg.slice(0, 60)}). Retrying...`);
          await sleep(delay);
        } else if (isRetryable && mIdx + 1 < GEMINI_MODEL_CANDIDATES.length) {
          console.log(`🔄 Switching Gemini Vision to fallback model ${GEMINI_MODEL_CANDIDATES[mIdx + 1]}...`);
          break;
        } else {
          throw err;
        }
      }
    }
  }
  throw lastError || new Error("Failed to receive valid response from Gemini.");
}

/**
 * Helper to normalize problem type to match Android / Web schemas
 */
function normalizeProblemType(rawType) {
  if (!rawType || rawType === "None") return "Other";
  const t = rawType.toLowerCase();
  if (t.includes("pothole") || t.includes("road")) return "Pothole";
  if (t.includes("garbage") || t.includes("waste")) return "Garbage Dump";
  if (t.includes("light") || t.includes("streetlight")) return "Streetlight Fault";
  if (t.includes("drain") || t.includes("flood") || t.includes("sewer")) return "Broken Drainage";
  if (t.includes("water")) return "Water Leakage";
  if (t.includes("tree")) return "Fallen Tree";
  return "Other";
}

/**
 * Deterministic severity calculator for YOLO detections
 */
function calculateYoloSeverity(detectionCount, maxConfidence) {
  if (detectionCount >= 3 || maxConfidence >= 0.65) return "High";
  if (detectionCount >= 2 || maxConfidence >= 0.38) return "Medium";
  return "Low";
}

/**
 * Rigorous Gemini Vision analysis & validation for civic infrastructure.
 * Accurately verifies whether an image is a real public municipal issue or non-civic content.
 */
async function analyzeWithGeminiVision({
  imageUrl,
  imageBuffer,
  imageMimeType = "image/jpeg",
  userName = "Concerned Citizen",
  locationAddress = "",
  authorityInfo = null,
  hintCategory = "",
}) {
  try {
    const { base64Image, mimeType } = await getImageBase64Data(imageUrl, imageBuffer, imageMimeType);

    const promptText = `You are an expert municipal infrastructure verification AI for civic complaint systems in India.
Analyze this photo with strict scrutiny to determine if it shows a GENUINE public civic infrastructure defect or municipal hazard in an outdoor public space.

VALID CIVIC ISSUES:
- Potholes / road surface damage / cracked asphalt / pavement erosion
- Garbage dumps / uncollected solid waste / litter piles / overflowing municipal bins
- Streetlight fault / bent, tilted, broken lamp posts / exposed electrical wiring
- Broken drainage / clogged gutters / open manholes / sewer overflow
- Water leakage / burst municipal pipeline / flooded street from pipeline
- Fallen trees / dangerous hanging branches blocking public roads or paths
- Damaged public footpaths / broken dividers / vandalized public road assets

STRICT INVALID / REJECTION CRITERIA (Set isValid = false):
If the image shows ANY of the following, it is NOT a civic infrastructure defect and you MUST set "isValid": false:
- Computer screens, terminal consoles, code, software UIs, desktop/mobile screenshots
- Indoor residential or office rooms (living room, bedroom, kitchen, furniture, interior floor/ceiling)
- Personal selfies, human portraits, group photos (unless pointing to a clear civic defect)
- Household pets, animals, food, documents, paper, personal belongings
- Vehicles without municipal damage, memes, digital wallpapers, drawings, random objects
- Completely black, blank, dark, blurry, or unidentifiable photos with no clear civic defect visible

Return strictly valid JSON:
{
  "imageValidation": {
    "isValid": true or false,
    "reason": "<clear 1-2 sentence explanation of what is actually visible in the photo>",
    "detectedContent": "<e.g. computer terminal screen, pothole on road, indoor sofa, etc.>"
  },
  "isCivicIssue": true or false,
  "problemType": "Pothole" | "Garbage Dump" | "Streetlight Fault" | "Broken Drainage" | "Water Leakage" | "Fallen Tree" | "Other" | "None",
  "severity": "Low" | "Medium" | "High",
  "confidence": <confidence score between 0.0 and 1.0>,
  "description": "<factual 1-2 sentence description of visible condition>"
}`;

    const geminiData = await callGeminiVision(base64Image, mimeType, promptText);

    const isInvalid =
      !geminiData.imageValidation?.isValid ||
      geminiData.isCivicIssue === false ||
      geminiData.problemType === "None" ||
      (typeof geminiData.confidence === "number" && geminiData.confidence < 0.35);

    if (isInvalid) {
      const reason =
        geminiData.imageValidation?.reason ||
        "The uploaded image does not appear to show a recognized civic infrastructure issue.";
      const detectedContent =
        geminiData.imageValidation?.detectedContent || "Non-civic content";

      return {
        success: false,
        imageUrl,
        problemType: "None",
        severity: "Low",
        confidence: 0,
        description: reason,
        formalLetter: "",
        priority: 0,
        analysisProvider: "gemini",
        geminiFallback: true,
        detectionCount: 0,
        detections: [],
        imageValidation: {
          isValid: false,
          reason,
          detectedContent,
        },
        canReportManually: true,
      };
    }

    const resolvedType = normalizeProblemType(geminiData.problemType);
    const severity =
      geminiData.severity === "High" ? "High" : geminiData.severity === "Low" ? "Low" : "Medium";
    const conf =
      typeof geminiData.confidence === "number"
        ? Math.min(1.0, Math.max(0.35, geminiData.confidence))
        : 0.85;

    let templateType = TEMPLATE_TYPES.GENERAL;
    if (resolvedType === "Pothole") templateType = TEMPLATE_TYPES.ROAD_DAMAGE;
    else if (resolvedType === "Garbage Dump") templateType = TEMPLATE_TYPES.GARBAGE;
    else if (resolvedType === "Streetlight Fault") templateType = TEMPLATE_TYPES.STREETLIGHT;
    else if (resolvedType === "Broken Drainage" || resolvedType === "Water Leakage")
      templateType = TEMPLATE_TYPES.DRAINAGE;

    const formalLetter = generateDeterministicLetter({
      templateType,
      userName,
      locationAddress,
      authorityInfo,
      problemType: resolvedType,
      detectionCount: 1,
      severity,
    });

    return {
      success: true,
      imageUrl,
      problemType: resolvedType,
      severity,
      confidence: conf,
      description: geminiData.description || `Observed civic infrastructure issue: ${resolvedType}.`,
      formalLetter,
      priority: severity === "High" ? 30 : severity === "Medium" ? 20 : 10,
      analysisProvider: "gemini",
      geminiFallback: true,
      detectionCount: 1,
      detections: [],
      imageValidation: {
        isValid: true,
        reason:
          geminiData.imageValidation?.reason ||
          `Verified civic infrastructure condition: ${resolvedType}.`,
        detectedContent: geminiData.imageValidation?.detectedContent || resolvedType,
      },
      canReportManually: true,
    };
  } catch (error) {
    console.error("Gemini Vision Verification Error (Logged Server-Side):", error.message);

    // Check if error is an external service disruption (503, 500, 429, quota, timeout, network)
    const errMsg = (error.message || "").toLowerCase();
    const isServiceDisruption =
      errMsg.includes("503") ||
      errMsg.includes("500") ||
      errMsg.includes("429") ||
      errMsg.includes("quota") ||
      errMsg.includes("unavailable") ||
      errMsg.includes("high demand") ||
      errMsg.includes("timeout") ||
      errMsg.includes("fetch") ||
      errMsg.includes("network");

    if (isServiceDisruption) {
      // Graceful degradation: do NOT reject the photo or leak technical error codes.
      // Generate standard template so citizen can still report the issue manually.
      const fallbackProblem = hintCategory === "pothole" ? "Pothole" : hintCategory === "garbage" ? "Garbage Dump" : "Other";
      const formalLetter = generateDeterministicLetter({
        templateType: TEMPLATE_TYPES.GENERAL,
        userName,
        locationAddress,
        authorityInfo,
        problemType: fallbackProblem,
        detectionCount: 1,
        severity: "Medium",
      });

      return {
        success: true,
        imageUrl,
        problemType: fallbackProblem,
        severity: "Medium",
        confidence: 0.6,
        description: "Civic issue submitted. Automated AI verification is currently busy — details can be reviewed manually.",
        formalLetter,
        priority: 15,
        analysisProvider: "manual_fallback",
        geminiFallback: true,
        aiFallback: true,
        detectionCount: 1,
        detections: [],
        imageValidation: {
          isValid: true,
          reason: "Automated verification temporarily busy. Manual submission enabled.",
          detectedContent: "Civic Report",
        },
        canReportManually: true,
      };
    }

    // For any other unexpected error: return clean, sanitized message with zero technical leakage
    return {
      success: false,
      imageUrl,
      problemType: "None",
      severity: "Low",
      confidence: 0,
      description: "Unable to verify the image. Please upload a clear photo of an outdoor civic infrastructure issue.",
      formalLetter: "",
      priority: 0,
      analysisProvider: "gemini",
      geminiFallback: true,
      detectionCount: 0,
      detections: [],
      imageValidation: {
        isValid: false,
        reason: "Image verification was unable to confirm an outdoor civic issue. Please upload a clear, focused photo.",
        detectedContent: "unverified",
      },
      canReportManually: true,
    };
  }
}

// ===================================================
// SYSTEM STATUS ENDPOINT
// ===================================================
router.get("/status", async (req, res) => {
  try {
    const localModels = checkLocalModelsAvailable();
    const serviceHealth = await checkYoloServiceHealth();

    let cliDiagnostic = "unknown";
    try {
      const { promisify } = await import("util");
      const { execFile } = await import("child_process");
      const execFileAsync = promisify(execFile);
      const pythonCmd = process.platform === "win32" ? "python" : "python3";
      const { stdout } = await execFileAsync(pythonCmd, ["--version"]);
      cliDiagnostic = `Python: ${stdout.trim()}`;
      try {
        const { stdout: pipOut } = await execFileAsync(pythonCmd, ["-m", "pip", "--version"]);
        cliDiagnostic += `, Pip: ${pipOut.trim()}`;
      } catch (pipErr) {
        cliDiagnostic += `, Pip error: ${pipErr.message}`;
      }
      try {
        const { stdout: ultra } = await execFileAsync(pythonCmd, ["-c", "import ultralytics; print(ultralytics.__version__)"]);
        cliDiagnostic += `, ultralytics: ${ultra.trim()}`;
      } catch (uErr) {
        cliDiagnostic += `, ultralytics error: ${uErr.message}`;
      }
    } catch (pErr) {
      cliDiagnostic = `Python error: ${pErr.message}`;
    }

    res.json({
      status: "online",
      architecture: "YOLO-First with Gemini Vision Fallback",
      yoloModels: {
        pothole_best: {
          available: localModels.pothole,
          threshold: INFERENCE_CONFIG.potholeConfidenceThreshold,
        },
        garbage_best: {
          available: localModels.garbage,
          threshold: INFERENCE_CONFIG.garbageConfidenceThreshold,
        },
      },
      inferenceService: {
        httpServiceActive: serviceHealth.online,
        cliFallbackReady: true,
        cliDiagnostic,
      },
      geminiVision: {
        ready: !!getGeminiApiKey(),
        primaryFor: ["streetlight"],
        fallbackFor: ["pothole", "garbage", "unidentified"],
      },
      translation: {
        ready: !!getGeminiApiKey(),
        languagesCount: supportedLanguages.length,
      },
    });
  } catch (error) {
    res.status(500).json({ status: "error", message: error.message });
  }
});

router.get("/diag-yolo", async (req, res) => {
  try {
    const testUrl = req.query.url || "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7";
    const startTime = Date.now();
    const yoloResult = await runYoloInference({
      imageUrl: testUrl,
      modelType: req.query.model || "pothole",
      confidenceThreshold: 0.25,
    });
    const duration = Date.now() - startTime;
    res.json({
      durationMs: duration,
      yoloResult,
      modelsAvailable: checkLocalModelsAvailable(),
    });
  } catch (err) {
    console.error("Diagnostic error:", err.message);
    res.status(500).json({
      error: "Diagnostic execution failed. Please verify worker service.",
    });
  }
});

// ===================================================
// MAIN ANALYZE ENDPOINT (YOLO-FIRST + GEMINI FALLBACK)
// ===================================================
router.post("/analyze", upload.single("image"), async (req, res) => {
  try {
    let imageUrl = req.body?.imageUrl;
    let imageBuffer = req.file?.buffer;
    const imageMimeType = req.file?.mimetype || "image/jpeg";
    const userName = req.body?.userName || "Concerned Citizen";
    const locationAddress = req.body?.locationAddress || "";
    let authorityInfo = req.body?.authorityInfo || null;
    if (typeof authorityInfo === "string") {
      try {
        authorityInfo = JSON.parse(authorityInfo);
      } catch {}
    }
    const category = req.body?.category || "";
    const problemType = req.body?.problemType || "";

    if (!imageUrl && !imageBuffer) {
      return res.status(400).json({ message: "Image URL or image file required" });
    }

    const selectedCategory = (category || "").toLowerCase();
    const selectedProblemType = (problemType || "").toLowerCase();

    const isRoadDamage =
      selectedCategory.includes("pothole") ||
      selectedCategory.includes("road") ||
      selectedProblemType.includes("pothole");

    const isGarbage =
      selectedCategory.includes("garbage") ||
      selectedCategory.includes("waste") ||
      selectedProblemType.includes("garbage");

    const isStreetlight =
      selectedCategory.includes("street light") ||
      selectedCategory.includes("streetlight") ||
      selectedCategory.includes("light") ||
      selectedCategory.includes("electricity") ||
      selectedProblemType.includes("streetlight") ||
      selectedProblemType.includes("light");

    // ==============================================================
    // ROUTE 1: ROAD DAMAGE / POTHOLE (Local YOLO11n pothole_best.pt First)
    // ==============================================================
    if (isRoadDamage) {
      console.log("🛣️ Routing image to local YOLO model: pothole_best.pt");
      const yoloResult = await runYoloInference({
        imageUrl,
        imageBuffer,
        modelType: "pothole",
        confidenceThreshold: INFERENCE_CONFIG.potholeConfidenceThreshold,
      });

      const hasHits =
        yoloResult.success &&
        yoloResult.detectionCount > 0 &&
        yoloResult.maxConfidence >= INFERENCE_CONFIG.potholeConfidenceThreshold;

      if (hasHits) {
        const conf = yoloResult.maxConfidence;
        const count = yoloResult.detectionCount;
        const severity = calculateYoloSeverity(count, conf);
        const resolvedType = "Pothole";

        console.log(
          `✅ YOLO pothole inference completed (${count} detection(s), max conf: ${conf}). Analysis provider: yolo.`
        );

        const formalLetter = generateDeterministicLetter({
          templateType: TEMPLATE_TYPES.ROAD_DAMAGE,
          userName,
          locationAddress,
          authorityInfo,
          problemType: resolvedType,
          detectionCount: count,
          severity,
        });

        return res.json({
          success: true,
          imageUrl,
          problemType: resolvedType,
          severity,
          confidence: conf,
          description: `Verified road surface deterioration with ${count} prominent pothole depression(s) detected.`,
          formalLetter,
          priority: severity === "High" ? 30 : severity === "Medium" ? 20 : 10,
          analysisProvider: "yolo",
          geminiFallback: false,
          model: "pothole_best",
          detectionCount: count,
          detections: yoloResult.detections || [],
          imageValidation: {
            isValid: true,
            reason: `Local YOLO scan confirmed road damage with ${count} detection(s).`,
            detectedContent: "pothole / asphalt damage",
          },
          canReportManually: true,
        });
      }

      // No confident local YOLO hits — validate image via Gemini Vision before returning
      console.log("ℹ️ No confident local pothole detected. Validating image with Gemini Vision...");
      const visionResult = await analyzeWithGeminiVision({
        imageUrl,
        imageBuffer,
        imageMimeType,
        userName,
        locationAddress,
        authorityInfo,
        hintCategory: "pothole",
      });
      return res.json(visionResult);
    }

    // ==============================================================
    // ROUTE 2: GARBAGE / WASTE (Local YOLO11n garbage_best.pt First)
    // ==============================================================
    if (isGarbage) {
      console.log("🗑️ Routing image to local YOLO model: garbage_best.pt");
      const yoloResult = await runYoloInference({
        imageUrl,
        imageBuffer,
        modelType: "garbage",
        confidenceThreshold: INFERENCE_CONFIG.garbageConfidenceThreshold,
      });

      const hasHits =
        yoloResult.success &&
        yoloResult.detectionCount > 0 &&
        yoloResult.maxConfidence >= INFERENCE_CONFIG.garbageConfidenceThreshold;

      if (hasHits) {
        const conf = yoloResult.maxConfidence;
        const count = yoloResult.detectionCount;
        const severity = calculateYoloSeverity(count, conf);
        const resolvedType = "Garbage Dump";

        console.log(
          `✅ YOLO garbage inference completed (${count} detection(s), max conf: ${conf}). Analysis provider: yolo.`
        );

        const formalLetter = generateDeterministicLetter({
          templateType: TEMPLATE_TYPES.GARBAGE,
          userName,
          locationAddress,
          authorityInfo,
          problemType: resolvedType,
          detectionCount: count,
          severity,
        });

        return res.json({
          success: true,
          imageUrl,
          problemType: resolvedType,
          severity,
          confidence: conf,
          description: `Verified solid waste accumulation with ${count} dump cluster(s) detected.`,
          formalLetter,
          priority: severity === "High" ? 30 : severity === "Medium" ? 20 : 10,
          analysisProvider: "yolo",
          geminiFallback: false,
          model: "garbage_best",
          detectionCount: count,
          detections: yoloResult.detections || [],
          imageValidation: {
            isValid: true,
            reason: `Local YOLO scan confirmed garbage accumulation with ${count} detection(s).`,
            detectedContent: "solid waste / garbage accumulation",
          },
          canReportManually: true,
        });
      }

      // No confident local YOLO hits — validate image via Gemini Vision before returning
      console.log("ℹ️ No confident local garbage detected. Validating image with Gemini Vision...");
      const visionResult = await analyzeWithGeminiVision({
        imageUrl,
        imageBuffer,
        imageMimeType,
        userName,
        locationAddress,
        authorityInfo,
        hintCategory: "garbage",
      });
      return res.json(visionResult);
    }

    // ==============================================================
    // ROUTE 3: STREETLIGHT (Gemini Vision Primary Service)
    // ==============================================================
    if (isStreetlight) {
      console.log("💡 Routing image to Gemini Vision Primary Service for Streetlight Inspection");
      return await handleStreetlightGeminiPrimary({
        imageUrl,
        imageBuffer,
        imageMimeType,
        userName,
        locationAddress,
        authorityInfo,
        res,
      });
    }

    // ==============================================================
    // ROUTE 4: UNSELECTED / UNIDENTIFIED CATEGORY
    // ==============================================================
    console.log("🔍 Category unselected. Running both local YOLO models first...");
    const multiYolo = await runYoloInference({
      imageUrl,
      imageBuffer,
      modelType: "both",
      confidenceThreshold: Math.min(
        INFERENCE_CONFIG.potholeConfidenceThreshold,
        INFERENCE_CONFIG.garbageConfidenceThreshold
      ),
    });

    // Check if either local model produced a confident hit
    const potholeHits = (multiYolo.allDetections?.pothole || []).filter(
      (d) => d.confidence >= INFERENCE_CONFIG.potholeConfidenceThreshold
    );
    const garbageHits = (multiYolo.allDetections?.garbage || []).filter(
      (d) => d.confidence >= INFERENCE_CONFIG.garbageConfidenceThreshold
    );

    const bestPotholeConf = potholeHits.length > 0 ? potholeHits[0].confidence : 0;
    const bestGarbageConf = garbageHits.length > 0 ? garbageHits[0].confidence : 0;

    if (bestPotholeConf > 0 && bestPotholeConf >= bestGarbageConf) {
      console.log(`✅ Unselected category classified as Road Damage via YOLO (conf: ${bestPotholeConf}). Skipping Gemini.`);
      const severity = calculateYoloSeverity(potholeHits.length, bestPotholeConf);
      const formalLetter = generateDeterministicLetter({
        templateType: TEMPLATE_TYPES.ROAD_DAMAGE,
        userName,
        locationAddress,
        authorityInfo,
        problemType: "Pothole",
        detectionCount: potholeHits.length,
        severity,
      });

      return res.json({
        success: true,
        imageUrl,
        problemType: "Pothole",
        severity,
        confidence: bestPotholeConf,
        description: `Automated scan identified road damage with ${potholeHits.length} pothole(s).`,
        formalLetter,
        priority: severity === "High" ? 30 : 20,
        analysisProvider: "yolo",
        geminiFallback: false,
        model: "pothole_best",
        detectionCount: potholeHits.length,
        detections: potholeHits,
        imageValidation: {
          isValid: true,
          reason: "Classified as road damage by local YOLO detector.",
          detectedContent: "pothole",
        },
        canReportManually: true,
      });
    }

    if (bestGarbageConf > 0) {
      console.log(`✅ Unselected category classified as Garbage Dump via YOLO (conf: ${bestGarbageConf}). Skipping Gemini.`);
      const severity = calculateYoloSeverity(garbageHits.length, bestGarbageConf);
      const formalLetter = generateDeterministicLetter({
        templateType: TEMPLATE_TYPES.GARBAGE,
        userName,
        locationAddress,
        authorityInfo,
        problemType: "Garbage Dump",
        detectionCount: garbageHits.length,
        severity,
      });

      return res.json({
        success: true,
        imageUrl,
        problemType: "Garbage Dump",
        severity,
        confidence: bestGarbageConf,
        description: `Automated scan identified uncollected solid waste accumulation with ${garbageHits.length} dump site(s).`,
        formalLetter,
        priority: severity === "High" ? 30 : 20,
        analysisProvider: "yolo",
        geminiFallback: false,
        model: "garbage_best",
        detectionCount: garbageHits.length,
        detections: garbageHits,
        imageValidation: {
          isValid: true,
          reason: "Classified as garbage accumulation by local YOLO detector.",
          detectedContent: "garbage dump",
        },
        canReportManually: true,
      });
    }

    // Both local models found no confident civic hits — MUST validate with Gemini Vision
    console.log("ℹ️ Local YOLO found 0 confident hits. Validating content with Gemini Vision...");
    const visionResult = await analyzeWithGeminiVision({
      imageUrl,
      imageBuffer,
      imageMimeType,
      userName,
      locationAddress,
      authorityInfo,
    });
    return res.json(visionResult);
  } catch (error) {
    console.error("General AI Analyze Error:", error.message);
    const fallbackLetter = generateDeterministicLetter({
      templateType: TEMPLATE_TYPES.GENERAL,
      userName: req.body?.userName || "Concerned Citizen",
      locationAddress: req.body?.locationAddress || "",
      authorityInfo: req.body?.authorityInfo,
      problemType: "Civic Infrastructure Defect",
      severity: "Medium",
    });

    return res.json({
      problemType: "Other",
      severity: "Medium",
      description: "AI analysis temporarily unavailable. Issue details have been initialized for manual verification.",
      formalLetter: fallbackLetter,
      confidence: 0.6,
      priority: 20,
      analysisProvider: "gemini",
      geminiFallback: true,
      fallbackReason: "service_error",
      imageValidation: {
        isValid: true,
        reason: "Analysis service error — manual reporting permitted",
        detectedContent: "unknown",
      },
      canReportManually: true,
    });
  }
});

/**
 * Streetlight Primary Analysis using Gemini Vision
 * Enforces strict physical damage checks (broken fixture, bent pole, hanging wires)
 * explicitly avoiding assuming an electrical fault solely because lamp is unlit in daytime.
 */
async function handleStreetlightGeminiPrimary({
  imageUrl,
  imageBuffer = null,
  imageMimeType = "image/jpeg",
  userName,
  locationAddress,
  authorityInfo,
  res,
}) {
  try {
    const { base64Image, mimeType } = await getImageBase64Data(imageUrl, imageBuffer, imageMimeType);

    const promptText = `You are a professional municipal electrical & public works infrastructure inspector.
Analyze this image of a public streetlight, lamp post, or lighting installation.

CRITICAL PHYSICAL INSPECTION REQUIREMENTS:
1. Assess VISIBLE PHYSICAL DAMAGE to the fixture:
   - Broken, cracked, or shattered lamp glass/fixture
   - Bent, tilted, fractured, or fallen poles
   - Missing or detached lamp heads / luminaires
   - Exposed, dangling, or severed electrical wiring
   - Severe corrosion, rust, or vehicular collision impact at the pole base
2. IMPORTANT ELECTRICAL CONSERVATISM RULE:
   - Do NOT infer that a streetlight's electrical system is faulty solely because the lamp appears switched off during daytime or nighttime photos.
   - If the lamp is unlit during daylight hours but has NO visible physical defects, note this explicitly.

Return strictly valid JSON:
{
  "imageValidation": {
    "isValid": true/false,
    "reason": "<explanation of what is visible>",
    "detectedContent": "<e.g. damaged streetlight pole, daytime unlit lamp, non-civic item>"
  },
  "physicalDamageDetected": true/false,
  "detectedDefects": ["<defect 1>", "<defect 2>"],
  "problemType": "Streetlight Fault" or "None",
  "severity": "low" | "medium" | "high",
  "confidence": <0 to 100>,
  "description": "<detailed technical description of visible condition>",
  "isDaytimeUnlitOnly": true/false
}`;

    const geminiData = await callGeminiVision(base64Image, mimeType, promptText);

    // If image is unrelated to streetlights or civic issues
    if (geminiData.imageValidation && !geminiData.imageValidation.isValid) {
      return res.json({
        imageUrl,
        problemType: "None",
        severity: "Low",
        confidence: 0,
        description: geminiData.description || "No visible streetlight damage detected.",
        formalLetter: "",
        priority: 0,
        analysisProvider: "gemini",
        geminiFallback: false,
        imageValidation: geminiData.imageValidation,
        canReportManually: true,
      });
    }

    const normConfidence =
      geminiData.confidence > 1 ? geminiData.confidence / 100 : geminiData.confidence || 0.8;
    const severity =
      geminiData.severity === "high" ? "High" : geminiData.severity === "low" ? "Low" : "Medium";
    const detectedDefects = geminiData.detectedDefects || [];

    // Deterministic Letter Generation (Section 8)
    const formalLetter = generateDeterministicLetter({
      templateType: TEMPLATE_TYPES.STREETLIGHT,
      userName,
      locationAddress,
      authorityInfo,
      problemType: "Streetlight Fault",
      severity,
      detectedDefects,
    });

    return res.json({
      success: true,
      imageUrl,
      problemType: "Streetlight Fault",
      severity,
      confidence: normConfidence,
      description:
        geminiData.description ||
        `Streetlight infrastructure defect reported with physical defects: ${
          detectedDefects.join(", ") || "structural damage to luminaire"
        }.`,
      formalLetter,
      priority: severity === "High" ? 30 : severity === "Medium" ? 20 : 10,
      analysisProvider: "gemini",
      geminiFallback: false,
      detectedDefects,
      physicalDamageDetected: geminiData.physicalDamageDetected ?? true,
      isDaytimeUnlitOnly: geminiData.isDaytimeUnlitOnly ?? false,
      imageValidation: geminiData.imageValidation || {
        isValid: true,
        reason: "Verified streetlight infrastructure",
        detectedContent: "Streetlight fixture",
      },
      canReportManually: true,
    });
  } catch (error) {
    console.error("Gemini Streetlight Analysis Error:", error.message);
    const formalLetter = generateDeterministicLetter({
      templateType: TEMPLATE_TYPES.STREETLIGHT,
      userName,
      locationAddress,
      authorityInfo,
      problemType: "Streetlight Fault",
      severity: "Medium",
    });

    return res.json({
      problemType: "Streetlight Fault",
      severity: "Medium",
      confidence: 0.7,
      description: "Streetlight fault reported. Physical inspection recommended.",
      formalLetter,
      priority: 20,
      analysisProvider: "gemini",
      geminiFallback: false,
      imageValidation: {
        isValid: true,
        reason: "Inspection initialised — manual verification enabled",
        detectedContent: "Streetlight",
      },
      canReportManually: true,
    });
  }
}
// ===================================================
// DEDICATED ROAD DAMAGE DETECTION ENDPOINT
// ===================================================
router.post("/road-damage/detect", upload.single("image"), async (req, res) => {
  try {
    let imageUrl = req.body?.imageUrl;
    let imageBuffer = req.file?.buffer;

    if (!imageUrl && !imageBuffer) {
      return res.status(400).json({ message: "Either image file or imageUrl is required." });
    }

    const confThreshold = req.body?.confidence
      ? parseFloat(req.body.confidence)
      : INFERENCE_CONFIG.potholeConfidenceThreshold;

    const yoloRes = await runYoloInference({
      imageUrl,
      imageBuffer,
      modelType: "pothole",
      confidenceThreshold: confThreshold,
    });

    if (yoloRes.success && yoloRes.detectionCount > 0 && yoloRes.maxConfidence >= confThreshold) {
      const severity = calculateYoloSeverity(yoloRes.detectionCount, yoloRes.maxConfidence);
      const formalLetter = generateDeterministicLetter({
        templateType: TEMPLATE_TYPES.ROAD_DAMAGE,
        userName: req.body?.userName || "Concerned Citizen",
        locationAddress: req.body?.locationAddress || "",
        authorityInfo: req.body?.authorityInfo,
        problemType: "Pothole",
        detectionCount: yoloRes.detectionCount,
        severity,
      });

      return res.json({
        success: true,
        imageUrl,
        problemType: "Pothole",
        severity,
        confidence: yoloRes.maxConfidence,
        description: `Verified road surface deterioration with ${yoloRes.detectionCount} prominent pothole depression(s) detected.`,
        formalLetter,
        priority: severity === "High" ? 30 : severity === "Medium" ? 20 : 10,
        analysisProvider: "yolo",
        geminiFallback: false,
        model: "pothole_best",
        detections: yoloRes.detections,
        detectionCount: yoloRes.detectionCount,
        imageValidation: {
          isValid: true,
          reason: `Local YOLO scan confirmed road damage with ${yoloRes.detectionCount} detection(s).`,
          detectedContent: "pothole / asphalt damage",
        },
        canReportManually: true,
      });
    }

    // No confident local YOLO hits — validate image via Gemini Vision before returning
    console.log("ℹ️ Dedicated road damage endpoint: No confident YOLO hits. Validating with Gemini Vision...");
    const visionResult = await analyzeWithGeminiVision({
      imageUrl,
      imageBuffer,
      imageMimeType: req.file?.mimetype || "image/jpeg",
      userName: req.body?.userName || "Concerned Citizen",
      locationAddress: req.body?.locationAddress || "",
      authorityInfo: req.body?.authorityInfo,
      hintCategory: "pothole",
    });
    return res.json(visionResult);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================
// DEDICATED GARBAGE DETECTION ENDPOINT
// ===================================================
router.post("/garbage/detect", upload.single("image"), async (req, res) => {
  try {
    let imageUrl = req.body?.imageUrl;
    let imageBuffer = req.file?.buffer;

    if (!imageUrl && !imageBuffer) {
      return res.status(400).json({ message: "Either image file or imageUrl is required." });
    }

    const confThreshold = req.body?.confidence
      ? parseFloat(req.body.confidence)
      : INFERENCE_CONFIG.garbageConfidenceThreshold;

    const yoloRes = await runYoloInference({
      imageUrl,
      imageBuffer,
      modelType: "garbage",
      confidenceThreshold: confThreshold,
    });

    if (yoloRes.success && yoloRes.detectionCount > 0 && yoloRes.maxConfidence >= confThreshold) {
      const severity = calculateYoloSeverity(yoloRes.detectionCount, yoloRes.maxConfidence);
      const formalLetter = generateDeterministicLetter({
        templateType: TEMPLATE_TYPES.GARBAGE,
        userName: req.body?.userName || "Concerned Citizen",
        locationAddress: req.body?.locationAddress || "",
        authorityInfo: req.body?.authorityInfo,
        problemType: "Garbage Dump",
        detectionCount: yoloRes.detectionCount,
        severity,
      });

      return res.json({
        success: true,
        imageUrl,
        problemType: "Garbage Dump",
        severity,
        confidence: yoloRes.maxConfidence,
        description: `Verified solid waste accumulation with ${yoloRes.detectionCount} dump cluster(s) detected.`,
        formalLetter,
        priority: severity === "High" ? 30 : severity === "Medium" ? 20 : 10,
        analysisProvider: "yolo",
        geminiFallback: false,
        model: "garbage_best",
        detections: yoloRes.detections,
        detectionCount: yoloRes.detectionCount,
        imageValidation: {
          isValid: true,
          reason: `Local YOLO scan confirmed garbage accumulation with ${yoloRes.detectionCount} detection(s).`,
          detectedContent: "solid waste / garbage accumulation",
        },
        canReportManually: true,
      });
    }

    // No confident local YOLO hits — validate image via Gemini Vision before returning
    console.log("ℹ️ Dedicated garbage endpoint: No confident YOLO hits. Validating with Gemini Vision...");
    const visionResult = await analyzeWithGeminiVision({
      imageUrl,
      imageBuffer,
      imageMimeType: req.file?.mimetype || "image/jpeg",
      userName: req.body?.userName || "Concerned Citizen",
      locationAddress: req.body?.locationAddress || "",
      authorityInfo: req.body?.authorityInfo,
      hintCategory: "garbage",
    });
    return res.json(visionResult);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================
// DEDICATED STREETLIGHT DETECTION ENDPOINT
// ===================================================
router.post("/streetlight/detect", upload.single("image"), async (req, res) => {
  try {
    let imageUrl = req.body?.imageUrl;
    let imageBuffer = req.file?.buffer;

    if (!imageUrl && !imageBuffer) {
      return res.status(400).json({ message: "Either image file or imageUrl is required." });
    }

    return await handleStreetlightGeminiPrimary({
      imageUrl,
      imageBuffer,
      imageMimeType: req.file?.mimetype || "image/jpeg",
      userName: req.body?.userName,
      locationAddress: req.body?.locationAddress,
      authorityInfo: req.body?.authorityInfo,
      res,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ===================================================
// CATEGORY MATCH ENDPOINT — Cross-validate image vs selected category
// ===================================================
router.post("/validate-category", async (req, res) => {
  try {
    const { imageUrl, selectedCategory } = req.body;
    if (!imageUrl || !selectedCategory) {
      return res.status(400).json({ message: "imageUrl and selectedCategory required" });
    }

    if (!visionModel) {
      return res.json({ matches: true, confidence: 0, reason: "AI unavailable" });
    }

    const { base64Image, mimeType } = await fetchImageBase64(imageUrl);

    const prompt = `You are a verification AI. The user selected "${selectedCategory}" as the complaint category.
Look at this image and determine if it matches the selected category.

Return strictly valid JSON:
{"matches": true/false, "imageCategory": "<what the image actually shows>", "confidence": <0-100>, "reason": "<brief reason>"}`;

    const parsed = await callGeminiVision(base64Image, mimeType, prompt);

    res.json({
      matches: parsed.matches,
      imageCategory: parsed.imageCategory || "",
      selectedCategory,
      confidence: parsed.confidence || 0,
      reason: parsed.reason || "",
    });
  } catch (error) {
    console.error("Category validation error:", error.message);
    res.json({ matches: true, confidence: 0, reason: "Validation unavailable" });
  }
});

// ===================================================
// TRANSLATE ENDPOINT — Multi-Language Support
// ===================================================
router.post("/translate", async (req, res) => {
  try {
    const { text, targetLanguage } = req.body;

    if (!text || !targetLanguage) {
      return res.status(400).json({ message: "text and targetLanguage required" });
    }

    const lang = supportedLanguages.find((l) => l.code === targetLanguage);
    if (!lang) {
      return res.status(400).json({ message: `Unsupported language: ${targetLanguage}` });
    }

    if (targetLanguage === "en") {
      return res.json({ translatedText: text, language: lang });
    }

    if (!getGeminiApiKey()) {
      return res.status(500).json({ message: "Translation model not available" });
    }

    let translatedText;
    let lastError;

    for (let mIdx = 0; mIdx < GEMINI_MODEL_CANDIDATES.length && !translatedText; mIdx++) {
      const modelName = GEMINI_MODEL_CANDIDATES[mIdx];
      const activeTranslator = getTranslationModel(modelName);
      const maxAttempts = mIdx === 0 ? 2 : 1;

      for (let i = 0; i < maxAttempts; i++) {
        try {
          console.log(`Translation attempt ${i + 1}/${maxAttempts} (${modelName}) to ${lang.name}...`);
          const result = await activeTranslator.generateContent({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `Translate the following formal complaint letter into ${lang.name} (${lang.nativeName}).

CRITICAL TRANSLATION RULES:
- Maintain the EXACT formal tone and structure of the complaint letter
- Preserve headers (To, Subject, Date, Salutation, Body paragraphs, Closing signoff)
- Translate all formal vocabulary, department titles, and administrative phrases faithfully
- Preserve person names, reference IDs, and specific place names accurately
- Do NOT add any conversational remarks, introductions, explanations, or code blocks
- Return ONLY the clean, translated plain text letter

Complaint Letter:
${text}`,
                  },
                ],
              },
            ],
          });

          const response = await result.response;
          let rawTranslation = response.text().trim();
          rawTranslation = rawTranslation
            .replace(/^```[\w]*\n?/gm, "")
            .replace(/```$/gm, "")
            .trim();

          translatedText = rawTranslation;
          break;
        } catch (err) {
          lastError = err;
          const msg = err.message || "";
          const isRetryable =
            msg.includes("429") ||
            msg.includes("quota") ||
            msg.includes("rate") ||
            msg.includes("503") ||
            msg.includes("high demand") ||
            msg.includes("unavailable") ||
            msg.includes("404") ||
            msg.includes("Please retry");

          if (isRetryable && i + 1 < maxAttempts) {
            await sleep(1500);
          } else if (isRetryable && mIdx + 1 < GEMINI_MODEL_CANDIDATES.length) {
            break;
          } else {
            throw err;
          }
        }
      }
    }

    if (!translatedText) {
      throw lastError || new Error("Failed to translate text.");
    }

    res.json({ translatedText, language: lang });
  } catch (error) {
    console.error("Gemini Translation Error:", error.message);
    res.status(500).json({ message: "Translation service is temporarily busy. Please try again." });
  }
});

export default router;