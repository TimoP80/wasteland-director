import express from "express";
import { createServer as createViteServer } from "vite";
import Replicate from "replicate";
import path from "path";
import { fileURLToPath } from "url";
import * as dotenv from "dotenv";
import { spawn } from "child_process";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Modal video generation endpoint handler
async function runModalGeneration(args: Record<string, unknown>): Promise<any> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      "python",
      ["-m", "src.lib.python.client", ...buildArgs(args)],
      {
        cwd: process.cwd(),
        env: { ...process.env, MODAL_TOKEN_ID: process.env.MODAL_TOKEN_ID || "" },
      }
    );

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (data) => {
      stdout += data.toString();
    });

    child.stderr.on("data", (data) => {
      stderr += data.toString();
    });

    child.on("close", (code) => {
      if (code === 0) {
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve({ jobId: stdout.trim() });
        }
      } else {
        reject(new Error(stderr || `Process exited with code ${code}`));
      }
    });
  });
}

function buildArgs(args: Record<string, unknown>): string[] {
  const result: string[] = [];
  for (const [key, value] of Object.entries(args)) {
    if (value !== undefined && value !== null) {
      result.push(`--${key.replace(/_/g, "-")}`, String(value));
    }
  }
  return result;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Replicate video generation (existing)
  app.post("/api/generate-video", async (req, res) => {
    try {
      if (!process.env.REPLICATE_API_TOKEN) {
        return res
          .status(400)
          .json({
            error: "REPLICATE_API_TOKEN environment variable is not set.",
          });
      }

      const replicate = new Replicate({
        auth: process.env.REPLICATE_API_TOKEN,
      });

      const { prompt, imageUrl } = req.body;

      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      const output = await replicate.run("luma/ray", {
        input: {
          prompt: prompt,
        },
      });

      res.json({ videoUrl: output });
    } catch (error: any) {
      console.error("Video generation error:", error);
      res
        .status(500)
        .json({ error: error.message || "Failed to generate video" });
    }
  });

  // Modal video generation endpoint
  app.post("/api/generate-video/modal", async (req, res) => {
    try {
      const {
        prompt,
        negative_prompt,
        width,
        height,
        num_frames,
        guidance_scale,
        seed,
        model_name,
        wait,
      } = req.body;

      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      const args: Record<string, unknown> = {
        prompt,
        negative_prompt,
        width: width || 1024,
        height: height || 576,
        num_frames: num_frames || 24,
        guidance_scale: guidance_scale || 7.5,
        seed,
        model: model_name || "stable-video-diffusion",
      };

      if (wait) {
        args.wait = true;
      }

      const result = await runModalGeneration(args);
      res.json(result);
    } catch (error: any) {
      console.error("Modal video generation error:", error);
      res
        .status(500)
        .json({ error: error.message || "Failed to generate video via Modal" });
    }
  });

  // Get Modal job status
  app.get("/api/modal/status/:jobId", async (req, res) => {
    try {
      const { jobId } = req.params;

      const child = spawn(
        "python",
        ["-m", "src.lib.python.modal_app", "status", jobId],
        { cwd: process.cwd(), env: process.env }
      );

      let stdout = "";
      let stderr = "";

      child.stdout.on("data", (data) => {
        stdout += data.toString();
      });

      child.stderr.on("data", (data) => {
        stderr += data.toString();
      });

      child.on("close", (code) => {
        if (code === 0) {
          try {
            res.json(JSON.parse(stdout));
          } catch {
            res.json({ jobId, status: "unknown" });
          }
        } else {
          res.status(500).json({ error: stderr });
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Webhook endpoint for async notifications
  app.post("/api/webhook/modal", express.raw({ type: "application/json" }), (req, res) => {
    const signature = req.headers["x-modal-signature"] as string;
    const expectedSignature = process.env.WEBHOOK_SECRET || "";

    // Verify webhook signature if secret is configured
    if (expectedSignature && signature !== expectedSignature) {
      return res.status(401).json({ error: "Invalid signature" });
    }

    const payload = JSON.parse(req.body.toString());
    console.log("Modal webhook received:", payload);

    // Process webhook (e.g., update database, notify client)
    // Implementation depends on your application's needs

    res.json({ received: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log(`Modal endpoint: POST /api/generate-video/modal`);
    console.log(`Status endpoint: GET /api/modal/status/:jobId`);
  });
}

startServer();