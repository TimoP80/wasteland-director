import express from "express";
import { createServer as createViteServer } from "vite";
import Replicate from "replicate";
import path from "path";
import { fileURLToPath } from "url";
import * as dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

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

      // We will use Minimax Video or Kling or Luma depending on Replicate models
      // Let's use minmax/video-01 as it is very capable.
      // format: replicate.run("minimax/video-01", { input: { prompt } })
      // actually, let's use:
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
  });
}

startServer();
