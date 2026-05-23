// FanCraze Image Worker — Cloudflare AI Image Generation
// Deploy this to: fancraze-images.laptopperson4.workers.dev

const MODELS = [
  "@cf/lykon/dreamshaper-8-lcm",
  "@cf/bytedance/stable-diffusion-xl-lightning",
  "@cf/runwayml/stable-diffusion-v1-5-inpainting",
];

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { headers: CORS });
    }

    if (request.method !== "POST") {
      return new Response("POST only", { status: 405, headers: CORS });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return new Response("Invalid JSON", { status: 400, headers: CORS });
    }

    const prompt = (body.prompt || "comic panel art").slice(0, 400);
    const width  = Math.min(body.width  || 512, 768);
    const height = Math.min(body.height || 512, 768);
    const modelIndex = Math.min(body.model || 0, MODELS.length - 1);
    const model = MODELS[modelIndex];

    // Try requested model, then fallback
    for (let i = modelIndex; i < MODELS.length; i++) {
      try {
        const response = await env.AI.run(MODELS[i], {
          prompt,
          width,
          height,
          num_inference_steps: 20,
          guidance_scale: 7.5,
        });

        if (response && response.byteLength > 500) {
          return new Response(response, {
            headers: {
              ...CORS,
              "Content-Type": "image/png",
              "Cache-Control": "public, max-age=3600",
              "X-Model-Used": MODELS[i],
            },
          });
        }
      } catch (err) {
        console.error(`Model ${MODELS[i]} failed:`, err.message);
        continue;
      }
    }

    return new Response(JSON.stringify({ error: "All models failed" }), {
      status: 500,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  },
};
