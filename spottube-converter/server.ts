import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import ytSearch from 'yt-search';
import spotifyUrlInfo from 'spotify-url-info';
import { fileURLToPath } from 'url';

// Initialize spotify-url-info with the global fetch
const spotify = spotifyUrlInfo(fetch);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json());

// --- API Routes ---

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// SSE Endpoint for conversion progress
app.get('/api/convert', async (req, res) => {
  const playlistUrl = req.query.url as string;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendEvent = (type: string, data: any) => {
    res.write(`event: ${type}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  if (!playlistUrl) {
    sendEvent('error', { message: 'Spotify playlist URL is required' });
    return res.end();
  }

  try {
    sendEvent('progress', { step: 'Fetching Spotify playlist...', percent: 5 });

    // 1. Get Spotify Tracks using scraping
    let tracksData;
    try {
      tracksData = await spotify.getTracks(playlistUrl);
    } catch (err) {
      console.error('Spotify fetch error:', err);
      throw new Error('Failed to fetch Spotify playlist. Make sure the URL is public and valid.');
    }

    if (!tracksData || tracksData.length === 0) {
      throw new Error('No tracks found in the playlist.');
    }

    // YouTube anonymous playlists support max 50 videos
    const MAX_TRACKS = 50;

    sendEvent('progress', { 
      step: `Found ${tracksData.length} tracks. Searching YouTube...`, 
      percent: 15 
    });

    // 2. Search YouTube for each track
    const videoIds: string[] = [];
    let processedCount = 0;
    const BATCH_SIZE = 5;

    for (let i = 0; i < tracksData.length; i += BATCH_SIZE) {
      if (videoIds.length >= MAX_TRACKS) {
        break;
      }

      const batch = tracksData.slice(i, i + BATCH_SIZE);
      const batchPromises = batch.map(async (track: any) => {
        const artistName = track.artists ? track.artists.map((a: any) => a.name).join(', ') : '';
        const query = `${track.name} ${artistName} audio`;
        
        try {
          const searchResult = await ytSearch(query);
          return searchResult.videos.length > 0 ? searchResult.videos[0].videoId : null;
        } catch (err) {
          console.error(`Failed to search track ${track.name}`, err);
          return null;
        }
      });

      const results = await Promise.all(batchPromises);
      
      for (const videoId of results) {
        if (videoId && videoIds.length < MAX_TRACKS) {
          videoIds.push(videoId);
        }
      }

      processedCount += batch.length;
      const targetCount = Math.min(tracksData.length, MAX_TRACKS);
      const percent = 15 + Math.floor((videoIds.length / targetCount) * 80);
      sendEvent('progress', { 
        step: `Found ${videoIds.length} videos so far (Processed ${Math.min(processedCount, tracksData.length)}/${tracksData.length})...`, 
        percent: Math.min(percent, 95)
      });
    }

    const wasTruncated = processedCount < tracksData.length;

    if (videoIds.length === 0) {
      throw new Error('Could not find any matching videos on YouTube.');
    }

    sendEvent('progress', { step: 'Generating YouTube playlist URL...', percent: 98 });

    // 3. Generate YouTube watch_videos URL
    const ytPlaylistUrl = `https://www.youtube.com/watch_videos?video_ids=${videoIds.join(',')}`;

    sendEvent('complete', { 
      message: 'Conversion complete!', 
      playlistUrl: ytPlaylistUrl,
      addedCount: videoIds.length,
      totalCount: tracksData.length,
      wasTruncated
    });

  } catch (error: any) {
    console.error('Conversion error:', error);
    sendEvent('error', { message: error.message || 'An error occurred during conversion' });
  } finally {
    res.end();
  }
});

// --- Vite Middleware ---

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, '..', 'dist'); // esbuild outputs to dist/server.cjs
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
