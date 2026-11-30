async startVideoGeneration(prompt: string, config: { resolution: '720p' | '1080p'; aspectRatio: '16:9' | '9:16' }) {
  if (usageService.hasReachedLimit()) {
    throw new Error("Limit harian tercapai. Silakan coba lagi besok.");
  }

  const videoAi = new GoogleGenAI({ apiKey: (process.env as any).API_KEY || process.env.GEMINI_API_KEY || "" });

  const operation = await videoAi.models.generateVideos({
    model: 'veo-2.0-generate-001', // sesuaikan dengan model video yang tersedia di akun Anda
    prompt,
    config: {
      numberOfVideos: 1,
      resolution: config.resolution,
      aspectRatio: config.aspectRatio,
    }
  });

  return operation;
},
