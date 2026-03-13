const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

const COMMENTS_FILE = "./comments.json";


app.use(express.static('public'));
app.use(express.json());


function loadComments() {
  try { return JSON.parse(fs.readFileSync(COMMENTS_FILE, "utf8")); }
  catch { return {}; }
}

function saveComments(data) {
  fs.writeFileSync(COMMENTS_FILE, JSON.stringify(data, null, 2));
}

app.get("/api/comments/:movie", (req, res) => {
  const all = loadComments();
  res.json(all[req.params.movie] || []);
});

app.post("/api/comments/:movie", express.json(), (req, res) => {
  const all = loadComments();
  if (!all[req.params.movie]) all[req.params.movie] = [];
  all[req.params.movie].unshift(req.body);
  saveComments(all);
  res.json({ ok: true });
});

// CORS headers for TMDB requests
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  next();
});

app.get('/api/proxy-image', async (req, res) => {
  const url = req.query.url;
  if (!url) return res.status(400).send('No URL');
  try {
    const response = await fetch(url);
    const buffer = await response.arrayBuffer();
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    res.set('Content-Type', contentType);
    res.set('Access-Control-Allow-Origin', '*');
    res.send(Buffer.from(buffer));
  } catch (err) {
    res.status(500).send('Failed');
  }
});

app.get('/api/movies', (req, res) => {
  const moviesDir = path.join(__dirname, 'movies');
  fs.readdir(moviesDir, (err, files) => {
    if (err) return res.json([]);
    const movies = files
      .filter(file => ['.mp4', '.mkv', '.avi', '.mov'].includes(path.extname(file).toLowerCase()))
      .map(file => ({
        name: path.basename(file, path.extname(file)).replace(/\./g, ' '),
        file: file,
      }));
    res.json(movies);
  });
});

app.get('/api/stream/:filename', (req, res) => {
  const filename = decodeURIComponent(req.params.filename);
  const filepath = path.join(__dirname, 'movies', filename);
  if (!fs.existsSync(filepath)) return res.status(404).send('Movie not found');

  const stat = fs.statSync(filepath);
  const fileSize = stat.size;
  const range = req.headers.range;

  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    const chunksize = (end - start) + 1;
    const file = fs.createReadStream(filepath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${fileSize}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunksize,
      'Content-Type': 'video/mp4',
    });
    file.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': fileSize,
      'Content-Type': 'video/mp4',
    });
    fs.createReadStream(filepath).pipe(res);
  }
});

// serve subtitles — convert srt to vtt on the fly!!
app.get('/api/subtitle/:filename', (req, res) => {
  const filename = decodeURIComponent(req.params.filename);
  const srtPath = path.join(__dirname, 'subtitles', filename);

  if (!fs.existsSync(srtPath)) {
    return res.status(404).send('Subtitle not found');
  }

  const srt = fs.readFileSync(srtPath, 'utf8');

  // convert srt to vtt
  const vtt = 'WEBVTT\n\n' + srt
    .replace(/\r\n/g, '\n')
    .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2')
    .trim();

  res.setHeader('Content-Type', 'text/vtt');
  res.send(vtt);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`🎬 MoodFlix running at http://localhost:${PORT}`);
});