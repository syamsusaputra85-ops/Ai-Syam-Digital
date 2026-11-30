import { GoogleGenAI, Modality } from "@google/genai";
import { usageService } from "./usageService";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

function formatGeminiError(error: any, fallbackMessage: string): Error {
  const rawMessage = error?.message || (typeof error === "string" ? error : "");
  const normalized = rawMessage.toLowerCase();

  if (
    normalized.includes("429") ||
    normalized.includes("quota") ||
    normalized.includes("resource_exhausted") ||
    normalized.includes("limit: 0")
  ) {
    return new Error(
      "Kuota API sedang habis atau model belum tersedia pada paket gratis saat ini. Silakan coba lagi nanti atau periksa batas penggunaan API key Anda."
    );
  }

  return new Error(rawMessage || fallbackMessage);
}

export const geminiService = {
  async generateText(prompt: string, image?: { data: string; mimeType: string }) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: image
          ? [{ parts: [{ text: prompt }, { inlineData: { data: image.data, mimeType: image.mimeType } }] }]
          : [{ parts: [{ text: prompt }] }],
      });
      return response.text || "";
    } catch (error) {
      throw formatGeminiError(error, "Gagal menghasilkan teks.");
    }
  },

  async generateImage(prompt: string, images: { data: string; mimeType: string }[] = []) {
    if (usageService.hasReachedLimit()) {
      throw new Error("Limit harian tercapai. Silakan coba lagi besok atau upgrade akun.");
    }

    try {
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

      const textPart = response.candidates?.[0]?.content?.parts?.find((p) => p.text);
      if (textPart?.text) {
        throw new Error(textPart.text);
      }

      throw new Error("Failed to generate image");
    } catch (error) {
      throw formatGeminiError(error, "Gagal menghasilkan gambar.");
    }
  },

  async generateSpeech(text: string, voice: string = "Kore", instruction?: string) {
    try {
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

      const audioPart = response.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
      if (audioPart?.inlineData?.data) {
        const base64Audio = audioPart.inlineData.data;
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
    } catch (error) {
      throw formatGeminiError(error, "Gagal menghasilkan suara.");
    }
  },

  async startVideoGeneration(
    prompt: string,
    config: { resolution: "720p" | "1080p"; aspectRatio: "16:9" | "9:16" }
  ) {
    if (usageService.hasReachedLimit()) {
      throw new Error("Limit harian tercapai. Silakan coba lagi besok.");
    }

    throw new Error(
      "Fitur pembuatan video belum tersedia pada API key atau akun saat ini. Silakan gunakan fitur teks, gambar, atau suara."
    );
  },

  async pollVideoOperation(operationId: any) {
    throw new Error("Fitur pembuatan video belum tersedia pada API key atau akun saat ini.");
  },

  async fetchVideo(uri: string) {
    throw new Error("Fitur pembuatan video belum tersedia pada API key atau akun saat ini.");
  },

  pcmToWav(pcmData: Uint8Array, sampleRate: number): Blob {
    const buffer = new ArrayBuffer(44 + pcmData.length);
    const view = new DataView(buffer);

    view.setUint32(0, 0x52494646, false);
    view.setUint32(4, 36 + pcmData.length, true);
    view.setUint32(8, 0x57415645, false);
    view.setUint32(12, 0x666d7420, false);
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    view.setUint32(36, 0x64617461, false);
    view.setUint32(40, pcmData.length, true);

    for (let i = 0; i < pcmData.length; i++) {
      view.setUint8(44 + i, pcmData[i]);
    }

    return new Blob([buffer], { type: "audio/wav" });
  },
};
