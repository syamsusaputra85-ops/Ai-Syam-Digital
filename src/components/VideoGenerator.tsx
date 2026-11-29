import React, { useState, useEffect } from 'react';
import { Video, ExternalLink, PlayCircle, Info, Send, Loader2, Download, AlertCircle, Settings, Layout, Key } from 'lucide-react';
import { geminiService } from '../services/gemini';
import { motion, AnimatePresence } from 'motion/react';

interface VideoPlatform {
  name: string;
  link: string;
  tutorial: string;
  description: string;
}

const platforms: VideoPlatform[] = [
  {
    name: 'Gemini Enterprise',
    link: 'https://gemini.google.com/app',
    tutorial: 'https://youtu.be/WD_VuqmzJ3s',
    description: 'Versi enterprise dari Google Gemini untuk kebutuhan bisnis dan konten profesional.'
  },
  {
    name: 'Arena AI',
    link: 'https://arena.ai',
    tutorial: 'https://youtu.be/vaTzLICSOgE',
    description: 'Platform AI inovatif untuk pembuatan konten video dan visual masa depan.'
  },
  {
    name: 'Pixverse AI',
    link: 'https://app.pixverse.ai/onboard',
    tutorial: 'https://youtu.be/iCeI1MX-WdQ?si=ndFOBfvVSc8pd7N-',
    description: 'Platform khusus untuk generate video sinematik berkualitas tinggi dari teks atau gambar.'
  }
];

const LOADING_MESSAGES = [
  "Mempersiapkan mesin kreativitas...",
  "Menganalisis prompt Anda dengan AI...",
  "Menyusun pixel demi pixel...",
  "Hampir selesai, video sedang dirender...",
  "Sedikit lagi, hasil terbaik butuh waktu...",
  "Sabar ya, AI sedang bekerja keras...",
];

export const VideoGenerator: React.FC = () => {
  const [prompt, setPrompt] = useState('');
  const [resolution, setResolution] = useState<'720p' | '1080p'>('720p');
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16'>('16:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [status, setStatus] = useState('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);
  const [loadingMessageIndex, setLoadingMessageIndex] = useState(0);

  useEffect(() => {
    const checkApiKey = async () => {
      const aistudio = (window as any).aistudio;
      if (aistudio) {
        const selected = await aistudio.hasSelectedApiKey();
        setHasApiKey(selected);
      }
    };
    checkApiKey();
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isGenerating) {
      interval = setInterval(() => {
        setLoadingMessageIndex((prev) => (prev + 1) % LOADING_MESSAGES.length);
      }, 5000);
    }
    return () => clearInterval(interval);
  }, [isGenerating]);

  const handleSelectKey = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio) {
      await aistudio.openSelectKey();
      const selected = await aistudio.hasSelectedApiKey();
      setHasApiKey(selected);
    }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return;

    setIsGenerating(true);
    setError(null);
    setVideoUrl(null);
    setStatus('Inisialisasi...');

    try {
      let operation = await geminiService.startVideoGeneration(prompt, { resolution, aspectRatio });
      
      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await geminiService.pollVideoOperation(operation);
        // Progress can be inferred as "still processing"
        setStatus('Sedang memproses video...');
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        setStatus('Mengambil video...');
        const url = await geminiService.fetchVideo(downloadLink);
        setVideoUrl(url);
        setStatus('Berhasil!');
      } else {
        throw new Error('Video tidak ditemukan dalam respons.');
      }
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes("Requested entity was not found")) {
        setHasApiKey(false);
        setError("API Key tidak valid atau telah kadaluarsa. Silakan pilih kembali.");
      } else {
        setError(err.message || 'Terjadi kesalahan saat generate video.');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-12">
      <div className="text-center">
        <h2 className="text-4xl font-bold text-white flex items-center justify-center gap-4">
          <div className="p-3 bg-brand-primary/20 rounded-2xl">
            <Video className="text-brand-primary w-8 h-8" />
          </div>
          Veo Video AI
        </h2>
        <p className="text-slate-400 mt-4 text-lg">Ubah teks menjadi video sinematik berkualitas tinggi secara instan.</p>
      </div>

      {hasApiKey === false && (
        <div className="bg-brand-secondary/20 p-6 rounded-2xl border border-brand-secondary/30 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-start gap-4">
            <div className="p-3 bg-brand-primary/10 rounded-xl shrink-0">
              <Key className="w-6 h-6 text-brand-primary" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">Aktivasi Video Generation (Veo)</h3>
              <p className="text-sm text-slate-400 mt-1">
                Generate video langsung dengan Veo memerlukan API Key Google Cloud berbayar (Pay-as-you-go). Anda tetap dapat menggunakan rekomendasi platform video AI di bawah ini secara gratis.
              </p>
              <a
                href="https://ai.google.dev/gemini-api/docs/billing"
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand-primary hover:underline inline-flex items-center gap-1.5 text-xs mt-2"
              >
                Pelajari tentang Billing & API Key <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
          <button
            onClick={handleSelectKey}
            className="btn-primary whitespace-nowrap px-6 py-3 text-sm shrink-0"
          >
            Aktifkan API Key
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Input Panel */}
        <div className="lg:col-span-5 space-y-6">
          <div className="card p-6 bg-slate-900/50 border-white/10">
            <label className="block text-sm font-medium text-slate-300 mb-4 flex items-center gap-2">
              <Send className="w-4 h-4" /> Deskripsikan Video Anda
            </label>
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Contoh: Seekor kucing astronot berjalan di permukaan bulan dengan latar belakang bumi yang bercahaya, gaya sinematik, detail tinggi..."
              className="input-field min-h-[150px] bg-slate-800/50 border-white/5 text-white placeholder:text-slate-500 resize-none"
              disabled={isGenerating}
            />
            
            <div className="grid grid-cols-2 gap-4 mt-6">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider flex items-center gap-2">
                  <Layout className="w-3 h-3" /> Aspect Ratio
                </label>
                <div className="flex gap-2">
                  {(['16:9', '9:16'] as const).map((ratio) => (
                    <button
                      key={ratio}
                      onClick={() => setAspectRatio(ratio)}
                      className={`flex-1 py-3 px-2 rounded-xl text-xs font-bold border transition-all ${
                        aspectRatio === ratio 
                        ? 'bg-brand-primary border-brand-primary text-white shadow-lg shadow-brand-primary/20' 
                        : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
                      }`}
                      disabled={isGenerating}
                    >
                      {ratio === '16:9' ? 'Lanskap' : 'Potret'} ({ratio})
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-2 uppercase tracking-wider flex items-center gap-2">
                  <Settings className="w-3 h-3" /> Resolusi
                </label>
                <div className="flex gap-2">
                  {(['720p', '1080p'] as const).map((res) => (
                    <button
                      key={res}
                      onClick={() => setResolution(res)}
                      className={`flex-1 py-3 px-2 rounded-xl text-xs font-bold border transition-all ${
                        resolution === res 
                        ? 'bg-brand-primary border-brand-primary text-white shadow-lg shadow-brand-primary/20' 
                        : 'bg-slate-800 border-white/5 text-slate-400 hover:bg-slate-700'
                      }`}
                      disabled={isGenerating}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              onClick={handleGenerate}
              disabled={isGenerating || !prompt.trim() || hasApiKey === false}
              className="btn-primary w-full mt-8 py-4 gap-3 shadow-xl"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-6 h-6 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Video className="w-6 h-6" />
                  Buat Video Sekarang
                </>
              )}
            </button>
          </div>

          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex items-start gap-3">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
              <p className="text-sm">{error}</p>
            </div>
          )}

          <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs text-blue-400 leading-relaxed">
              <strong>Tips:</strong> Deskripsikan gerakan, pencahayaan, dan gaya kamera untuk hasil terbaik. Proses generate video Veo biasanya memakan waktu 1-3 menit.
            </div>
          </div>
        </div>

        {/* Preview Panel */}
        <div className="lg:col-span-7">
          <div className="card h-full min-h-[400px] bg-slate-900 border-white/5 flex flex-col items-center justify-center p-8 relative overflow-hidden">
            <AnimatePresence mode="wait">
              {isGenerating ? (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="text-center space-y-6 z-10"
                >
                  <div className="relative">
                    <div className="w-24 h-24 border-4 border-brand-primary/20 border-t-brand-primary rounded-full animate-spin mx-auto" />
                    <Video className="w-10 h-10 text-brand-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 opacity-50" />
                  </div>
                  <div className="space-y-2">
                    <p className="text-white font-medium text-lg">{LOADING_MESSAGES[loadingMessageIndex]}</p>
                    <p className="text-slate-500 text-sm">{status}</p>
                  </div>
                </motion.div>
              ) : videoUrl ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="w-full h-full flex flex-col items-center gap-6"
                >
                  <div className={`relative w-full rounded-2xl overflow-hidden shadow-2xl bg-black ${aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[9/16] max-h-[60vh] mx-auto'}`}>
                    <video 
                      src={videoUrl} 
                      controls 
                      autoPlay 
                      loop 
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <a 
                    href={videoUrl} 
                    download="generated-video.mp4"
                    className="flex items-center gap-2 px-8 py-3 bg-brand-primary text-white font-bold rounded-xl hover:brightness-110 transition-all shadow-lg shadow-brand-primary/20"
                  >
                    <Download className="w-5 h-5" /> Download Video
                  </a>
                </motion.div>
              ) : (
                <div className="text-center space-y-4 opacity-30 group">
                  <PlayCircle className="w-24 h-24 text-slate-500 mx-auto group-hover:text-brand-primary transition-colors duration-500" />
                  <p className="text-slate-400 font-medium">Video preview akan muncul di sini</p>
                </div>
              )}
            </AnimatePresence>

            {/* Background pattern */}
            <div className="absolute inset-0 opacity-[0.03] pointer-events-none">
              <div className="absolute inset-0" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '40px 40px' }} />
            </div>
          </div>
        </div>
      </div>

      {/* External Platforms section */}
      <div className="pt-20 border-t border-white/5">
        <div className="flex items-center justify-between mb-8">
          <h3 className="text-2xl font-bold text-white">Rekomendasi Platform Video AI Lainnya</h3>
          <p className="text-slate-500 text-sm">Pelajari lebih lanjut tentang beragam alat video AI</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {platforms.map((platform, idx) => (
            <div key={idx} className="card p-6 bg-slate-900/30 border-white/5 hover:border-brand-primary/30 transition-all group">
              <h4 className="text-lg font-bold text-white mb-2">{platform.name}</h4>
              <p className="text-sm text-slate-400 mb-6">{platform.description}</p>
              <div className="flex gap-2">
                <a href={platform.link} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-2 py-2 bg-white/5 text-slate-300 rounded-lg text-xs font-bold hover:bg-brand-primary hover:text-white transition-all">
                  <ExternalLink className="w-3 h-3" /> Link
                </a>
                <a href={platform.tutorial} target="_blank" rel="noopener noreferrer" className="flex-1 flex items-center justify-center gap-2 py-2 bg-slate-800 text-slate-400 rounded-lg text-xs font-bold hover:bg-slate-700 transition-all">
                  <PlayCircle className="w-3 h-3" /> Tutorial
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
