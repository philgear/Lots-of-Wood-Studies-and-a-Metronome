import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Consult Artisan
  app.post("/api/consult-artisan", async (req, res) => {
    try {
      const { name, phil } = req.body;
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });
      const prompt = `Act as a chill life philosopher named ${name}. One brief piece of advice (10 words) about ${phil}. Quote format.`;
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt
      });
      res.json({ text: response.text || "Silence is also an answer.", fallback: false });
    } catch (error: any) {
      const isQuotaExceeded = error.message?.includes("RESOURCE_EXHAUSTED") || error.status === 429;
      if (isQuotaExceeded) {
        console.warn(`[Artisan Consult] Gemini API quota limited (429). Sourcing random quote fallback.`);
      } else {
        console.warn("[Artisan Consult] API error: ", error.message || error);
      }
      
      const FALLBACK_QUOTES: Record<string, string[]> = {
        "Unconventional": [
          "\"Let the fiber direct your chisel's natural, unusual path.\"",
          "\"True beauty hides in the asymmetric grains of life.\"",
          "\"Deviation from the plan often yields the finest masterpieces.\""
        ],
        "Atmosphere": [
          "\"Resonate with the ambient warmth of natural timber walls.\"",
          "\"Inner quiet translates directly to structural spatial clarity.\"",
          "\"The space between the slats holds the breathing atmosphere.\""
        ],
        "Utility": [
          "\"A tool is useless unless guided by absolute stillness.\"",
          "\"Fulfill the simple purpose first; excess is structural noise.\"",
          "\"Honesty of material is the absolute core of utility.\""
        ],
        "Experimental": [
          "\"Synthesize new rhythms from raw, untamed timber grain.\"",
          "\"Test the stress limit of your wood, and soul.\"",
          "\"Unorthodox cuts reveal the secret stories of the log.\""
        ],
        "Impact": [
          "\"The deepest chisel stroke leaves the most lasting resonance.\"",
          "\"Let every tap of your mallet be heavy with intent.\"",
          "\"Surface details catch light only when gouged with conviction.\""
        ],
        "Triage": [
          "\"Splits in the wood can be filled with patience.\"",
          "\"Address structural fault lines before sanding the rough surface.\"",
          "\"Fix the foundation; finish work is secondary to stability.\""
        ],
        "Pragmatic": [
          "\"Measure twice; cut once; worry not about aesthetic purism.\"",
          "\"Use what you have; the forest provides ample wood.\"",
          "\"Pragmatism is the sturdiest joinery of modern life.\""
        ],
        "Precision": [
          "\"A perfect mortise fits snugly without a single rattle.\"",
          "\"Micron alignment brings complete peace to the maker.\"",
          "\"Chisel sharp, heart aligned, joints locking like solid bedrock.\""
        ],
        "Hidden": [
          "\"Internal braces support the roof; keep your foundations hidden.\"",
          "\"The best joints are invisible from the outer facade.\"",
          "\"True structural integrity is lived quietly, beneath the surface.\""
        ],
        "Meticulous": [
          "\"A grain misaligned is a mind seeking distraction. Refocus.\"",
          "\"Every sanding grit level is an act of micro-dedication.\"",
          "\"Savor each stroke of the planes to smooth raw fiber.\""
        ],
        "Tearout": [
          "\"Tearout happens; dress it with a cabinet scraper patiently.\"",
          "\"Rough fibers yield the most dramatic high-contrast finish eventually.\"",
          "\"Do not resist wild grain; adapt your angle of attack.\""
        ],
        "Flawless": [
          "\"Seek perfect harmony between the annual rings and space.\"",
          "\"Purity of lines invites complete clarity of silent focus.\"",
          "\"Let the surface be so flat it reflects moonlight.\""
        ],
        "Robust": [
          "\"Deep oak rings laugh at the passing of storm centuries.\"",
          "\"Build to endure generations, not just to catch eyes.\"",
          "\"Solid heartwood needs no paint to demonstrate its resilience.\""
        ],
        "Raw": [
          "\"Keep the bark; do not strip away wild truth.\"",
          "\"Earthy scents ground the maker back into the roots.\"",
          "\"Raw boards have a wild frequency that calms modern panic.\""
        ]
      };

      const philType = req.body.phil || "Precision";
      const list = FALLBACK_QUOTES[philType] || FALLBACK_QUOTES["Precision"];
      const randomQuote = list[Math.floor(Math.random() * list.length)];

      res.json({ text: randomQuote, fallback: true });
    }
  });

  // Generate Texture
  app.post("/api/generate-texture", async (req, res) => {
    try {
      const { style, phil, isNightMode, aspectRatio } = req.body;
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });
      const prompt = `High-resolution macro photography of raw wood and carpentry techniques. Style: ${style}. Philosophy: ${phil}. Clear, realistic wood grain, showing structural details, tool marks, and joinery. Shot in a 'Zen Architect' aesthetic: minimalist, ethereal lighting, ${isNightMode ? 'deep shadows with warm amber accents' : 'bright, natural daylight with soft shadows'}, evoking clarity and mindfulness. Composed using the golden ratio. Perfect for studying carpentry, instructional, natural timber qualities.`;
      
      const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: prompt,
        config: {
          imageConfig: {
            aspectRatio: aspectRatio || "1:1"
          }
        }
      });

      let imageUrl = null;
      if (response.candidates?.[0]?.content?.parts) {
        for (const part of response.candidates[0].content.parts) {
          if (part.inlineData) {
            imageUrl = `data:image/png;base64,${part.inlineData.data}`;
            break;
          }
        }
      }

      if (imageUrl) {
        res.json({ imageUrl, fallback: false });
      } else {
        throw new Error("No image data found in response");
      }
    } catch (error: any) {
      const isQuotaExceeded = error.message?.includes("RESOURCE_EXHAUSTED") || error.status === 429;
      if (isQuotaExceeded) {
        console.warn(`[Image Generation] Gemini API quota limited (429). Applying high-res timber fallback style: ${req.body.style || 'burl'}`);
      } else {
        console.warn("[Image Generation] API error: ", error.message || error);
      }
      
      // Fallback curated high-res premium wood textures mapping (from Unsplash, free creative commons)
      const FALLBACK_WOOD_IMAGES: Record<string, string> = {
        slatted: "https://images.unsplash.com/photo-1541123437800-1bb1317badc2?auto=format&fit=crop&w=800&q=80",
        fluted: "https://images.unsplash.com/photo-1507340522434-61194e4ee466?auto=format&fit=crop&w=800&q=80",
        "v-ribbed": "https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=800&q=80",
        reeded: "https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80",
        burl: "https://images.unsplash.com/photo-1546483875-06048be9b97f?auto=format&fit=crop&w=800&q=80"
      };

      const style = req.body.style || "burl";
      const imageUrl = FALLBACK_WOOD_IMAGES[style] || FALLBACK_WOOD_IMAGES["burl"];
      
      res.json({ imageUrl, fallback: true, message: "Exceeded free-tier image generation quota. Using beautiful real wood fallback texture!" });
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
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
