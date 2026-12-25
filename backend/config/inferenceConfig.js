import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const resolveModelPath = (envPath, defaultFilename) => {
  if (envPath) {
    if (path.isAbsolute(envPath) && fs.existsSync(envPath)) return envPath;
    const relFromBackend = path.resolve(__dirname, "..", envPath);
    if (fs.existsSync(relFromBackend)) return relFromBackend;
    const relFromCwd = path.resolve(process.cwd(), envPath);
    if (fs.existsSync(relFromCwd)) return relFromCwd;
  }
  return path.resolve(__dirname, "../models", defaultFilename);
};

export const INFERENCE_CONFIG = {
  // Service URLs
  yoloInferenceUrl: process.env.YOLO_INFERENCE_URL || "http://127.0.0.1:8000",
  
  // Model weights filesystem paths
  potholeModelPath: resolveModelPath(process.env.POTHOLE_MODEL_PATH, "pothole_best.pt"),
  garbageModelPath: resolveModelPath(process.env.GARBAGE_MODEL_PATH, "garbage_best.pt"),
  
  // Detection Confidence Thresholds (0.35 filters out non-civic noise/text while capturing real issues)
  potholeConfidenceThreshold: parseFloat(process.env.POTHOLE_CONFIDENCE_THRESHOLD || "0.35"),
  garbageConfidenceThreshold: parseFloat(process.env.GARBAGE_CONFIDENCE_THRESHOLD || "0.35"),
  
  // High confidence threshold for automatic acceptance
  highConfidenceThreshold: 0.50,

  // Timeouts (milliseconds)
  httpTimeoutMs: 1500,
  workerTimeoutMs: 8000,
  cliTimeoutMs: 12000,
  
  // Supported issue categories
  categories: {
    ROAD_DAMAGE: "pothole",
    GARBAGE: "garbage",
    STREETLIGHT: "streetlight",
    DRAINAGE: "drainage",
    OTHER: "other"
  }
};

export default INFERENCE_CONFIG;
