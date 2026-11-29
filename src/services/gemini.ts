import { GoogleGenAI, Modality, Type } from "@google/genai";
import { usageService } from "./usageService";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export const geminiService = {
  async generateText(prompt: string, image?: { data: string; mimeType: string }) {
    const model = ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: image 
        ? [{ parts: [{ text: prompt }, { inlineData: { data: image.data, mimeType: image.mimeType } }] }]
        : [{ parts: [{ text: prompt }] }],
    });
    const response = await model;
    return response.text || "";
  },

  async generateImage(prompt: string, images: { data: string; mimeType: string }[] = []) {
    if (usageService.hasReachedLimit()) {
      throw new Error("Limit harian tercapai. Silakan coba lagi besok atau upgrade akun.");
    }

    const parts: any[] = [{ text: prompt }];
    images.forEach((img) => {
      parts.push({
        inlineData: {
          data: img.data,
          mimeType: img.mimeType,
        },
      });
    });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: [{ parts }],
    });

    const imagePart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
    if (imagePart?.inlineData) {
      usageService.incrementUsage();
      return `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    }
    
    // Fallback to text if no image returned (e.g. safety filter)
    const textPart = response.candidates?.[0]?.content?.parts?.find((p) => p.text);
    if (textPart?.text) {
      throw new Error(textPart.text);
    }
    
    throw new Error("Failed to generate image");
  },

  async generateSpeech(text: string, voice: string = "Kore", instruction?: string) {
    const prompt = instruction ? `${instruction}: ${text}` : text;
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: prompt }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voice },
          },
        },
      },
    });

    const audioPart = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (audioPart?.inlineData?.data) {
      const base64Audio = audioPart.inlineData.data;
      
      // TTS returns raw PCM (16-bit, mono, 24kHz). 
      // We convert it to WAV to be playable in <audio> tag.
      const binaryString = atob(base64Audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const wavBlob = this.pcmToWav(bytes, 24000);
      return URL.createObjectURL(wavBlob);
    }
    throw new Error("Failed to generate speech");
  },

  async startVideoGeneration(prompt: string, config: { resolution: '720p' | '1080p'; aspectRatio: '16:9' | '9:16' }) {
    if (usageService.hasReachedLimit()) {
      throw new Error("Limit harian tercapai. Silakan coba lagi besok.");
    }
    
    // Create a new instance to ensure we use the latest API key (from billing dialog)
    const videoAi = new GoogleGenAI({ apiKey: (process.env as any).API_KEY || process.env.GEMINI_API_KEY || "" });
    
    const operation = await videoAi.models.generateVideos({
      model: 'veo-3.1-lite-generate-preview',
      prompt,
      config: {
        numberOfVideos: 1,
        resolution: config.resolution,
        aspectRatio: config.aspectRatio,
      }
    });

    return operation;
  },

  async pollVideoOperation(operationId: any) {
    const videoAi = new GoogleGenAI({ apiKey: (process.env as any).API_KEY || process.env.GEMINI_API_KEY || "" });
    return await videoAi.operations.getVideosOperation({ operation: operationId });
  },

  async fetchVideo(uri: string) {
    const apiKey = (process.env as any).API_KEY || process.env.GEMINI_API_KEY || "";
    const response = await fetch(uri, {
      method: 'GET',
      headers: {
        'x-goog-api-key': apiKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch video: ${response.statusText}`);
    }

    const blob = await response.blob();
    return URL.createObjectURL(blob);
  },

  pcmToWav(pcmData: Uint8Array, sampleRate: number): Blob {
    const buffer = new ArrayBuffer(44 + pcmData.length);
    const view = new DataView(buffer);

    // RIFF identifier
    view.setUint32(0, 0x52494646, false); // "RIFF"
    // file length
    view.setUint32(4, 36 + pcmData.length, true);
    // RIFF type
    view.setUint32(8, 0x57415645, false); // "WAVE"
    // format chunk identifier
    view.setUint32(12, 0x666d7420, false); // "fmt "
    // format chunk length
    view.setUint32(16, 16, true);
    // sample format (raw PCM)
    view.setUint16(20, 1, true);
    // channel count
    view.setUint16(22, 1, true);
    // sample rate
    view.setUint32(24, sampleRate, true);
    // byte rate (sample rate * block align)
    view.setUint32(28, sampleRate * 2, true);
    // block align (channel count * bytes per sample)
    view.setUint16(32, 2, true);
    // bits per sample
    view.setUint16(34, 16, true);
    // data chunk identifier
    view.setUint32(36, 0x64617461, false); // "data"
    // data chunk length
    view.setUint32(40, pcmData.length, true);

    // write the PCM data
    for (let i = 0; i < pcmData.length; i++) {
      view.setUint8(44 + i, pcmData[i]);
    }

    return new Blob([buffer], { type: 'audio/wav' });
  },
};
