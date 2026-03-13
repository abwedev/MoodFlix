// ============================================
// MOODFLIX — app.js
// ============================================

const TMDB_KEY = '528fde648814d4ecd497839c7936742e';
const TMDB_BASE = 'https://api.themoviedb.org/3';
const TMDB_IMG = 'https://image.tmdb.org/t/p/w500';

// MAIN PAGE ELEMENTS
const moviesGrid = document.getElementById('moviesGrid');
const aiSection = document.getElementById('aiSection');
const aiResponse = document.getElementById('aiResponse');
const searchInput = document.getElementById('searchInput');
const movieCount = document.getElementById('movieCount');

// PLAYER PAGE ELEMENTS
const playerPage = document.getElementById('playerPage');
const videoPlayer = document.getElementById('videoPlayer');
const playerTitle = document.getElementById('playerTitle');
const playerMeta = document.getElementById('playerMeta');
const playerOverview = document.getElementById('playerOverview');
const playerMovieTitle = document.getElementById('playerMovieTitle');
const sidebarPoster = document.getElementById('sidebarPoster');
const sidebarRating = document.getElementById('sidebarRating');
const sidebarOverview = document.getElementById('sidebarOverview');
const backBtn = document.getElementById('backBtn');
const upNextList = document.getElementById('upNextList');
const commentsList = document.getElementById('commentsList');
const submitComment = document.getElementById('submitComment');
const commentName = document.getElementById('commentName');
const commentText = document.getElementById('commentText');

let allMovies = [];
let currentMovieIndex = 0;
let comments = {};

// ============================================
// PARTICLES
// ============================================
function createParticles() {
  const container = document.getElementById('particles');
  const symbols = ['🎬', '🎭', '⭐', '🎥', '🎞️', '▶', '◉', '✦', '◈'];

  for (let i = 0; i < 20; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    p.style.left = Math.random() * 100 + 'vw';
    p.style.animationDuration = (12 + Math.random() * 20) + 's';
    p.style.animationDelay = (Math.random() * 15) + 's';
    p.style.fontSize = (10 + Math.random() * 14) + 'px';
    container.appendChild(p);
  }
}

// ============================================
// MOOD RECOMMENDATIONS
// ============================================
const moodRecs = {
  happy: {
    message: "You're in a great mood!! Here are some fun picks 🎉",
    picks: ['Migration', 'John Wick']
  },
  sad: {
    message: "Feeling down? Sometimes a great movie is the best therapy 🎬",
    picks: ['Shutter Island', 'The Little Things']
  },
  excited: {
    message: "You're pumped up!! Time for some serious action 🔥",
    picks: ['John Wick', 'Final Destination']
  },
  scared: {
    message: "Ready to be terrified?? Your horror collection is waiting 😱",
    picks: ['A Quiet Place', 'Evil Dead', 'Clown In A Cornfield', 'Silent Zone']
  },
  romantic: {
    message: "In the mood for something deep and emotional ❤️",
    picks: ['Shutter Island', 'The Amateur']
  },
  bored: {
    message: "Bored?? Not anymore!! These will keep you GLUED 😏",
    picks: ['Sinners', 'Nightcrawler', '2012']
  },
  adventurous: {
    message: "Adventure awaits!! Grab some popcorn bro 🌍",
    picks: ['2012', 'Migration', 'John Wick']
  },
  chill: {
    message: "Just wanna relax?? These are perfect for a chill night 😌",
    picks: ['Migration', 'The Little Things', 'Shutter Island']
  }
};

// ============================================
// FETCH TMDB
// ============================================
async function fetchTMDB(movieName) {
  const cleanName = movieName.replace(/\(\d{4}\)/g, '').replace(/\[\d{4}\]/g, '').trim();
  try {
    const res = await fetch(`${TMDB_BASE}/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(cleanName)}`);
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const movie = data.results[0];
      return {
        poster: movie.poster_path ? `${TMDB_IMG}${movie.poster_path}` : null,
        overview: movie.overview || 'No description available.',
        rating: movie.vote_average ? movie.vote_average.toFixed(1) : 'N/A',
        year: movie.release_date ? movie.release_date.split('-')[0] : '',
      };
    }
  } catch (err) {
    console.log('TMDB fetch failed:', movieName);
  }
  return null;
}

// ============================================
// LOAD MOVIES
// ============================================
async function loadMovies() {
  try {
    const res = await fetch('/api/movies');
    const movies = await res.json();

    if (movies.length === 0) {
      moviesGrid.innerHTML = `<div class="empty">🎬 No movies found!! Add .mp4 files to your movies/ folder!!</div>`;
      return;
    }

    movieCount.textContent = movies.length;

    const enriched = await Promise.all(movies.map(async (movie) => {
      const tmdb = await fetchTMDB(movie.name);
      return { ...movie, tmdb };
    }));

    allMovies = enriched;
    renderMovies(allMovies);

  } catch (err) {
    moviesGrid.innerHTML = `<div class="empty">❌ Error loading movies!!</div>`;
  }
}

// ============================================
// RENDER MOVIES
// ============================================
function renderMovies(movies) {
  if (movies.length === 0) {
    moviesGrid.innerHTML = `<div class="empty">😕 No movies match your search!!</div>`;
    return;
  }

  moviesGrid.innerHTML = movies.map((movie) => `
    <div class="movie-card" onclick="handlePlay(${allMovies.indexOf(movie)})">
      <div class="movie-thumbnail">
        ${movie.tmdb?.poster
          ? `<img src="${movie.tmdb.poster}" alt="${movie.name}" loading="lazy" />`
          : `<div class="placeholder">🎬</div>`
        }
        ${movie.tmdb?.rating ? `<div class="rating-badge">⭐ ${movie.tmdb.rating}</div>` : ''}
        <div class="play-overlay">
          <div class="play-btn">▶</div>
        </div>
      </div>
      <div class="movie-info">
        <div class="movie-name">${movie.name}</div>
        <div class="movie-year">${movie.tmdb?.year || ''}</div>
      </div>
    </div>
  `).join('');
}

// ============================================
// HANDLE PLAY
// ============================================
function handlePlay(index) {
  currentMovieIndex = index;
  const movie = allMovies[index];
  openPlayer(movie);
}

// ============================================
// OPEN PLAYER
// ============================================
function openPlayer(movie) {
  // set video
  videoPlayer.src = `/api/stream/${encodeURIComponent(movie.file)}`;

  // set subtitles — remove old track first!!
  const existingTrack = videoPlayer.querySelector('track');
  if (existingTrack) existingTrack.remove();

  const srtName = movie.file.replace(/\.(mp4|mkv|avi|mov)$/i, '.srt');
  const track = document.createElement('track');
  track.kind = 'subtitles';
  track.label = 'English';
  track.srclang = 'en';
  track.src = `/api/subtitle/${encodeURIComponent(srtName)}`;
  track.default = true;
  videoPlayer.appendChild(track);

  // set titles
  playerTitle.textContent = movie.name;
  playerMovieTitle.textContent = movie.name;

  // set meta
  if (movie.tmdb) {
    playerMeta.innerHTML = `
      ${movie.tmdb.year ? `<span>📅 ${movie.tmdb.year}</span>` : ''}
      ${movie.tmdb.rating ? `<span>⭐ ${movie.tmdb.rating} / 10</span>` : ''}
    `;
    playerOverview.textContent = movie.tmdb.overview || '';
    sidebarRating.textContent = movie.tmdb.rating ? `⭐ ${movie.tmdb.rating} / 10` : '';
    sidebarOverview.textContent = movie.tmdb.overview || '';

    if (movie.tmdb.poster) {
      sidebarPoster.src = movie.tmdb.poster;
      sidebarPoster.style.display = 'block';
    } else {
      sidebarPoster.style.display = 'none';
    }
  } else {
    playerMeta.innerHTML = '';
    playerOverview.textContent = '';
    sidebarPoster.style.display = 'none';
    sidebarRating.textContent = '';
    sidebarOverview.textContent = '';
  }

  // load up next
  renderUpNext(currentMovieIndex);

  // load comments for this movie
  loadComments(movie.name);

  // show player page
  playerPage.classList.add('active');
  document.body.style.overflow = 'hidden';
  playerPage.scrollTop = 0;

  // play!!
  videoPlayer.play();
}

// ============================================
// BACK BUTTON
// ============================================
backBtn.addEventListener('click', () => {
  playerPage.classList.remove('active');
  document.body.style.overflow = '';
  videoPlayer.pause();
  videoPlayer.src = '';
});

// ============================================
// UP NEXT
// ============================================
function renderUpNext(currentIndex) {
  const others = allMovies.filter((_, i) => i !== currentIndex).slice(0, 6);

  upNextList.innerHTML = others.map((movie) => `
    <div class="up-next-item" onclick="handlePlay(${allMovies.indexOf(movie)})">
      ${movie.tmdb?.poster
        ? `<img class="up-next-thumb" src="${movie.tmdb.poster}" alt="${movie.name}" loading="lazy" />`
        : `<div class="up-next-thumb-placeholder">🎬</div>`
      }
      <div class="up-next-info">
        <div class="up-next-name">${movie.name}</div>
        <div class="up-next-year">${movie.tmdb?.year || ''}</div>
      </div>
    </div>
  `).join('');
}

// ============================================
// COMMENTS
// ============================================
function loadComments(movieName) {
  const movieComments = comments[movieName] || [];
  if (movieComments.length === 0) {
    commentsList.innerHTML = `<div class="no-comments">No comments yet. Be the first!! 🎬</div>`;
    return;
  }

  commentsList.innerHTML = movieComments.map(c => `
    <div class="comment-item">
      <div class="comment-header">
        <div class="comment-avatar">${c.name.charAt(0).toUpperCase()}</div>
        <div class="comment-name">${c.name}</div>
        <div class="comment-time">${c.time}</div>
      </div>
      <div class="comment-text">${c.text}</div>
    </div>
  `).join('');
}

submitComment.addEventListener('click', () => {
  const name = commentName.value.trim();
  const text = commentText.value.trim();
  const movie = allMovies[currentMovieIndex];

  if (!name || !text) {
    alert('Please enter your name and comment!!');
    return;
  }

  if (!comments[movie.name]) comments[movie.name] = [];

  comments[movie.name].unshift({
    name,
    text,
    time: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  });

  commentText.value = '';
  loadComments(movie.name);
});

// ============================================
// SEARCH
// ============================================
searchInput.addEventListener('input', (e) => {
  const query = e.target.value.toLowerCase();
  const filtered = allMovies.filter(m => m.name.toLowerCase().includes(query));
  renderMovies(filtered);
});

// ============================================
// MOOD SELECTOR
// ============================================
document.querySelectorAll('.mood-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.mood-card').forEach(c => c.classList.remove('active'));
    card.classList.add('active');
    const mood = card.dataset.mood;
    aiSection.style.display = 'block';
    aiSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showRecommendation(mood);
  });
});

// ============================================
// MOOD RECOMMENDATIONS
// ============================================
function showRecommendation(mood) {
  aiResponse.innerHTML = `<div class="thinking"><span></span><span></span><span></span></div>`;

  setTimeout(() => {
    const rec = moodRecs[mood];
    if (!rec) return;

    const movieLinks = rec.picks.map(name => {
      const found = allMovies.find(m =>
        m.name.toLowerCase().includes(name.toLowerCase())
      );
      if (found) {
        const idx = allMovies.indexOf(found);
        return `<strong style="color:var(--accent2);cursor:pointer;text-decoration:underline" onclick="handlePlay(${idx})">${found.name}</strong>`;
      }
      return `<strong style="color:var(--muted)">${name}</strong>`;
    }).join(', ');

    typeWriter(`${rec.message}<br><br>🎬 Recommended for you: ${movieLinks}`);
  }, 1500);
}

// ============================================
// TYPEWRITER
// ============================================
function typeWriter(html) {
  aiResponse.innerHTML = '';
  const temp = document.createElement('div');
  temp.innerHTML = html;
  const text = temp.innerHTML;
  let i = 0;

  const timer = setInterval(() => {
    aiResponse.innerHTML = text.substring(0, i);
    i += 3;
    if (i >= text.length) {
      aiResponse.innerHTML = text;
      clearInterval(timer);
    }
  }, 16);
}

// ============================================
// KEYBOARD
// ============================================
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && playerPage.classList.contains('active')) {
    backBtn.click();
  }
});

// ============================================
// INIT
// ============================================
createParticles();
loadMovies();