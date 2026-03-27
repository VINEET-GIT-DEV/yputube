import { useState } from 'react';
import { Youtube, Music, ArrowRight, CheckCircle2, Loader2, AlertCircle, Copy, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [isConverting, setIsConverting] = useState(false);
  const [progress, setProgress] = useState({ step: '', percent: 0 });
  const [result, setResult] = useState<{ url: string; added: number; total: number; wasTruncated: boolean } | null>(null);
  const [error, setError] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  const handleCopy = async () => {
    if (result?.url) {
      try {
        await navigator.clipboard.writeText(result.url);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      } catch (err) {
        console.error('Failed to copy', err);
      }
    }
  };

  const handleConvert = () => {
    if (!playlistUrl) {
      setError('Please enter a Spotify playlist URL');
      return;
    }
    
    if (!playlistUrl.includes('spotify.com/playlist/')) {
      setError('Invalid Spotify playlist URL format');
      return;
    }

    setError('');
    setIsConverting(true);
    setResult(null);
    setProgress({ step: 'Starting conversion...', percent: 0 });

    const eventSource = new EventSource(`/api/convert?url=${encodeURIComponent(playlistUrl)}`);

    eventSource.onmessage = (event) => {
      // Not used, we listen to specific events
    };

    eventSource.addEventListener('progress', (e: any) => {
      const data = JSON.parse(e.data);
      setProgress(data);
    });

    eventSource.addEventListener('complete', (e: any) => {
      const data = JSON.parse(e.data);
      setResult({ 
        url: data.playlistUrl, 
        added: data.addedCount, 
        total: data.totalCount,
        wasTruncated: data.wasTruncated
      });
      setIsConverting(false);
      eventSource.close();
    });

    eventSource.addEventListener('error', (e: any) => {
      const data = JSON.parse(e.data);
      setError(data.message || 'An error occurred during conversion');
      setIsConverting(false);
      eventSource.close();
    });
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-50 font-sans selection:bg-green-500/30">
      {/* Header */}
      <header className="border-b border-neutral-800 bg-neutral-900/50 backdrop-blur-md sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-green-400 to-green-600 flex items-center justify-center">
              <Music className="w-4 h-4 text-white" />
            </div>
            <span className="font-semibold tracking-tight">SpotTube</span>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-6 py-20">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Spotify to YouTube
          </h1>
          <p className="text-neutral-400 text-lg">
            Convert your Spotify playlists into YouTube playlists instantly, without needing any API keys.
          </p>
        </div>

        <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 md:p-8 shadow-2xl">
          <div className="space-y-6">
            <div>
              <label htmlFor="playlist" className="block text-sm font-medium text-neutral-300 mb-2">
                Spotify Playlist URL
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Music className="h-5 w-5 text-neutral-500" />
                </div>
                <input
                  id="playlist"
                  type="url"
                  value={playlistUrl}
                  onChange={(e) => setPlaylistUrl(e.target.value)}
                  placeholder="https://open.spotify.com/playlist/..."
                  className="block w-full pl-11 pr-4 py-3 bg-neutral-950 border border-neutral-800 rounded-xl text-white placeholder-neutral-500 focus:ring-2 focus:ring-green-500 focus:border-transparent transition-all outline-none"
                  disabled={isConverting}
                />
              </div>
            </div>

            <AnimatePresence mode="wait">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl flex items-start gap-3 text-sm"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>{error}</p>
                </motion.div>
              )}
            </AnimatePresence>

            {!isConverting && !result && (
              <button
                onClick={handleConvert}
                className="w-full bg-green-500 hover:bg-green-400 text-black font-semibold py-3.5 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                Convert Playlist
                <ArrowRight className="w-5 h-5" />
              </button>
            )}

            {isConverting && (
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm font-medium text-neutral-300">{progress.step}</span>
                  <span className="text-sm font-mono text-green-400">{progress.percent}%</span>
                </div>
                <div className="w-full bg-neutral-800 rounded-full h-2 overflow-hidden">
                  <motion.div 
                    className="bg-green-500 h-full rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `${progress.percent}%` }}
                    transition={{ ease: "linear" }}
                  />
                </div>
                <div className="mt-4 flex items-center justify-center gap-2 text-sm text-neutral-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Please don't close this window
                </div>
              </div>
            )}

            {result && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-green-500/10 border border-green-500/20 rounded-xl p-6 text-center"
              >
                <div className="w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                  <CheckCircle2 className="w-6 h-6 text-green-400" />
                </div>
                <h3 className="text-lg font-semibold text-green-400 mb-2">Conversion Complete!</h3>
                <p className="text-neutral-300 mb-2 text-sm">
                  Successfully found {result.added} tracks on YouTube.
                </p>
                {result.wasTruncated && (
                  <p className="text-yellow-400/90 text-xs mb-6 bg-yellow-400/10 py-2 px-3 rounded-lg inline-block">
                    Note: Anonymous YouTube playlists are limited to 50 videos. Only the first 50 tracks were added.
                  </p>
                )}
                <div className="flex flex-col gap-3 mt-4">
                  <a 
                    href={result.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 bg-white text-black hover:bg-neutral-200 font-medium px-6 py-2.5 rounded-full transition-colors text-sm"
                  >
                    <Youtube className="w-4 h-4 text-red-600" />
                    Open in YouTube
                  </a>
                  
                  <button
                    onClick={handleCopy}
                    className="inline-flex items-center justify-center gap-2 bg-neutral-800 text-white hover:bg-neutral-700 font-medium px-6 py-2.5 rounded-full transition-colors text-sm"
                  >
                    {isCopied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
                    {isCopied ? 'Copied!' : 'Copy Playlist Link'}
                  </button>
                </div>
                
                <button 
                  onClick={() => {
                    setResult(null);
                    setPlaylistUrl('');
                  }}
                  className="block w-full mt-6 text-sm text-neutral-500 hover:text-neutral-300 transition-colors"
                >
                  Convert another playlist
                </button>
              </motion.div>
            )}
          </div>
        </div>
        
        <div className="mt-12 text-center text-sm text-neutral-600">
          <p>No API keys required. Uses public scraping and anonymous YouTube playlists.</p>
        </div>
      </main>
    </div>
  );
}
