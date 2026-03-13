// ============================================
// MOODFLIX — app.js
// ============================================

const TMDB_KEY = "528fde648814d4ecd497839c7936742e";
const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p/w500";
const TMDB_IMG_SMALL = "https://image.tmdb.org/t/p/w185";

// MAIN PAGE ELEMENTS
const moviesGrid = document.getElementById("moviesGrid");
const aiSection = document.getElementById("aiSection");
const aiResponse = document.getElementById("aiResponse");
const searchInput = document.getElementById("searchInput");
const movieCount = document.getElementById("movieCount");

// PLAYER PAGE ELEMENTS
const playerPage = document.getElementById("playerPage");
const videoPlayer = document.getElementById("videoPlayer");
const playerTitle = document.getElementById("playerTitle");
const playerMeta = document.getElementById("playerMeta");
const playerOverview = document.getElementById("playerOverview");
const playerMovieTitle = document.getElementById("playerMovieTitle");
const sidebarPoster = document.getElementById("sidebarPoster");
const sidebarRating = document.getElementById("sidebarRating");
const sidebarOverview = document.getElementById("sidebarOverview");
const backBtn = document.getElementById("backBtn");
const commentsList = document.getElementById("commentsList");
const submitComment = document.getElementById("submitComment");
const commentName = document.getElementById("commentName");
const commentText = document.getElementById("commentText");

let allMovies = [];
let currentMovieIndex = 0;
let timestampInterval = null;
let activeGenre = "All";

// ============================================
// PARTICLES
// ============================================
function createParticles() {
  const container = document.getElementById("particles");
  const symbols = ["🎬", "🎭", "⭐", "🎥", "🎞️", "▶", "◉", "✦", "◈"];
  for (let i = 0; i < 20; i++) {
    const p = document.createElement("div");
    p.className = "particle";
    p.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    p.style.left = Math.random() * 100 + "vw";
    p.style.animationDuration = 12 + Math.random() * 20 + "s";
    p.style.animationDelay = Math.random() * 15 + "s";
    p.style.fontSize = 10 + Math.random() * 14 + "px";
    container.appendChild(p);
  }
}

// ============================================
// MOOD RECOMMENDATIONS DATA
// ============================================
const moodRecs = {
  happy: {
    message: "You're in a great mood!! Here are some fun picks 🎉",
    picks: ["Migration", "John Wick"],
  },
  sad: {
    message: "Feeling down? Sometimes a great movie is the best therapy 🎬",
    picks: ["Shutter Island", "The Little Things"],
  },
  excited: {
    message: "You're pumped up!! Time for some serious action 🔥",
    picks: ["John Wick", "Final Destination"],
  },
  scared: {
    message: "Ready to be terrified?? Your horror collection is waiting 😱",
    picks: [
      "A Quiet Place",
      "Evil Dead",
      "Clown In A Cornfield",
      "Silent Zone",
    ],
  },
  romantic: {
    message: "In the mood for something deep and emotional ❤️",
    picks: ["Shutter Island", "The Amateur"],
  },
  bored: {
    message: "Bored?? Not anymore!! These will keep you GLUED 😏",
    picks: ["Sinners", "Nightcrawler", "2012"],
  },
  adventurous: {
    message: "Adventure awaits!! Grab some popcorn bro 🌍",
    picks: ["2012", "Migration", "John Wick"],
  },
  chill: {
    message: "Just wanna relax?? These are perfect for a chill night 😌",
    picks: ["Migration", "The Little Things", "Shutter Island"],
  },
};

// ============================================
// FETCH TMDB — now also grabs genres, runtime, credits
// ============================================
async function fetchTMDB(movieName) {
  const cleanName = movieName
    .replace(/\(\d{4}\)/g, "")
    .replace(/\[\d{4}\]/g, "")
    .trim();
  try {
    const res = await fetch(
      `${TMDB_BASE}/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(cleanName)}`,
    );
    const data = await res.json();
    if (data.results && data.results.length > 0) {
      const movie = data.results[0];
      const id = movie.id;

      // fetch details + credits in parallel
      const [detailsRes, creditsRes] = await Promise.all([
        fetch(`${TMDB_BASE}/movie/${id}?api_key=${TMDB_KEY}`),
        fetch(`${TMDB_BASE}/movie/${id}/credits?api_key=${TMDB_KEY}`),
      ]);
      const details = await detailsRes.json();
      const credits = await creditsRes.json();

      // director
      const director = credits.crew?.find((p) => p.job === "Director");

      // top 8 cast
      const cast =
        credits.cast?.slice(0, 8).map((p) => ({
          name: p.name,
          character: p.character,
          photo: p.profile_path ? `${TMDB_IMG_SMALL}${p.profile_path}` : null,
        })) || [];

      // runtime
      const runtime = details.runtime
        ? `${Math.floor(details.runtime / 60)}h ${details.runtime % 60}m`
        : null;

      // genres
      const genres = details.genres?.map((g) => g.name) || [];

      return {
        poster: movie.poster_path ? `${TMDB_IMG}${movie.poster_path}` : null,
        overview: movie.overview || "No description available.",
        rating: movie.vote_average ? movie.vote_average.toFixed(1) : "N/A",
        year: movie.release_date ? movie.release_date.split("-")[0] : "",
        id,
        genres,
        runtime,
        director: director?.name || null,
        cast,
      };
    }
  } catch (err) {
    console.log("TMDB fetch failed:", movieName);
  }
  return null;
}

// ============================================
// LOAD MOVIES
// ============================================
async function loadMovies() {
  try {
    const res = await fetch("/api/movies");
    const movies = await res.json();
    if (movies.length === 0) {
      moviesGrid.innerHTML = `<div class="empty">🎬 No movies found!! Add .mp4 files to your movies/ folder!!</div>`;
      return;
    }
    movieCount.textContent = movies.length;
    const enriched = await Promise.all(
      movies.map(async (movie) => {
        const tmdb = await fetchTMDB(movie.name);
        return { ...movie, tmdb };
      }),
    );
    allMovies = enriched;
    renderContinueWatching();
    renderWatchlist();
    renderGenreFilters();
    renderMovies(allMovies);
  } catch (err) {
    moviesGrid.innerHTML = `<div class="empty">❌ Error loading movies!!</div>`;
  }
}

// ============================================
// GENRE FILTERS
// ============================================
function renderGenreFilters() {
  const container = document.getElementById("genreFilters");
  if (!container) return;

  // collect all unique genres
  const genreSet = new Set();
  allMovies.forEach((m) => m.tmdb?.genres?.forEach((g) => genreSet.add(g)));
  const genres = ["All", ...Array.from(genreSet).sort()];

  container.innerHTML = genres
    .map(
      (g) => `
    <button class="genre-btn ${g === activeGenre ? "active" : ""}" onclick="filterByGenre('${g}')">
      ${g}
    </button>
  `,
    )
    .join("");
}

function filterByGenre(genre) {
  activeGenre = genre;
  // update active button
  document.querySelectorAll(".genre-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.textContent.trim() === genre);
  });
  // filter + re-render
  const query = searchInput.value.toLowerCase();
  let filtered = allMovies;
  if (genre !== "All") {
    filtered = filtered.filter((m) => m.tmdb?.genres?.includes(genre));
  }
  if (query) {
    filtered = filtered.filter((m) => m.name.toLowerCase().includes(query));
  }
  renderMovies(filtered);
}

// ============================================
// CONTINUE WATCHING
// ============================================
function renderContinueWatching() {
  const section = document.getElementById("continueSection");
  const list = document.getElementById("continueList");

  const inProgress = allMovies
    .map((movie, index) => {
      const savedTime = parseFloat(
        localStorage.getItem("moodflix_time_" + index) || 0,
      );
      const duration = parseFloat(
        localStorage.getItem("moodflix_duration_" + index) || 0,
      );
      if (savedTime < 30 || !duration) return null;
      const pct = Math.min(Math.round((savedTime / duration) * 100), 99);
      if (pct >= 99) return null;
      return { movie, index, savedTime, pct };
    })
    .filter(Boolean)
    .sort((a, b) => b.savedTime - a.savedTime);

  if (inProgress.length === 0) {
    section.style.display = "none";
    return;
  }

  section.style.display = "block";
  list.innerHTML = inProgress
    .map(
      ({ movie, index, pct }) => `
    <div class="continue-card" onclick="handlePlay(${index})">
      <div class="continue-thumb">
        ${movie.tmdb?.poster ? `<img src="${movie.tmdb.poster}" alt="${movie.name}" loading="lazy" />` : `<div class="continue-placeholder">🎬</div>`}
        <div class="continue-overlay"><div class="continue-play">▶</div></div>
        <div class="continue-pct">${pct}%</div>
        <div class="continue-progress-bar"><div class="continue-progress-fill" style="width:${pct}%"></div></div>
      </div>
      <div class="continue-info">
        <div class="continue-name">${movie.name}</div>
        <div class="continue-sub">${pct}% watched</div>
      </div>
    </div>
  `,
    )
    .join("");
}

// ============================================
// FAVORITES / WATCHLIST
// ============================================
function getFavorites() {
  return JSON.parse(localStorage.getItem("moodflix_favorites") || "[]");
}

function toggleFavorite(index) {
  let favs = getFavorites();
  if (favs.includes(index)) {
    favs = favs.filter((i) => i !== index);
  } else {
    favs.push(index);
  }
  localStorage.setItem("moodflix_favorites", JSON.stringify(favs));
  renderWatchlist();
  // update just the heart button without re-rendering whole grid
  document.querySelectorAll(`.fav-btn`).forEach((btn, i) => {
    const cardIdx = parseInt(btn.getAttribute("onclick").match(/\d+/)[0]);
    const isFav = favs.includes(cardIdx);
    btn.textContent = isFav ? "❤️" : "🤍";
    btn.classList.toggle("active", isFav);
    btn.title = isFav ? "Remove from watchlist" : "Add to watchlist";
  });
}

function renderWatchlist() {
  const section = document.getElementById("watchlistSection");
  const list = document.getElementById("watchlistList");
  if (!section || !list) return;

  const favs = getFavorites();
  const favMovies = favs
    .map((i) => ({ movie: allMovies[i], index: i }))
    .filter((f) => f.movie);

  if (favMovies.length === 0) {
    section.style.display = "none";
    return;
  }

  section.style.display = "block";
  list.innerHTML = favMovies
    .map(
      ({ movie, index }) => `
    <div class="continue-card" onclick="handlePlay(${index})">
      <div class="continue-thumb">
        ${movie.tmdb?.poster ? `<img src="${movie.tmdb.poster}" alt="${movie.name}" loading="lazy" />` : `<div class="continue-placeholder">🎬</div>`}
        <div class="continue-overlay"><div class="continue-play">▶</div></div>
        <button class="watchlist-remove" onclick="event.stopPropagation(); toggleFavorite(${index})" title="Remove">✕</button>
      </div>
      <div class="continue-info">
        <div class="continue-name">${movie.name}</div>
        <div class="continue-sub" style="color:var(--accent2)">❤️ In watchlist</div>
      </div>
    </div>
  `,
    )
    .join("");
}

// ============================================
// RENDER MOVIES
// ============================================
// ============================================
// RENDER MOVIES
// ============================================
function renderMovies(movies) {
  if (movies.length === 0) {
    moviesGrid.innerHTML = `<div class="empty">😕 No movies match your search!!</div>`;
    return;
  }
  const favorites = getFavorites();
  moviesGrid.innerHTML = movies
    .map((movie) => {
      const idx = allMovies.indexOf(movie);
      const genres = movie.tmdb?.genres?.slice(0, 2) || [];
      const isFav = favorites.includes(idx);
      return `
    <div class="movie-card" onclick="handlePlay(${idx})">
      <div class="movie-thumbnail">
        ${movie.tmdb?.poster ? `<img src="${movie.tmdb.poster}" alt="${movie.name}" loading="lazy" />` : `<div class="placeholder">🎬</div>`}
        ${movie.tmdb?.rating ? `<div class="rating-badge">⭐ ${movie.tmdb.rating}</div>` : ""}
        <button class="fav-btn ${isFav ? "active" : ""}" onclick="event.stopPropagation(); toggleFavorite(${idx})" title="${isFav ? "Remove from watchlist" : "Add to watchlist"}">
          ${isFav ? "❤️" : "🤍"}
        </button>
        <button class="info-btn" onclick="event.stopPropagation(); openDetail(${idx})" title="More info">ℹ</button>
        <div class="play-overlay"><div class="play-btn">▶</div></div>
        <button class="trailer-btn" onclick="event.stopPropagation(); openTrailer(${idx})">🎬 Trailer</button>
        ${genres.length ? `<div class="card-genres">${genres.map((g) => `<span class="card-genre">${g}</span>`).join("")}</div>` : ""}
      </div>
      <div class="movie-info">
        <div class="movie-name">${movie.name}</div>
        <div class="movie-year">${movie.tmdb?.year || ""}${movie.tmdb?.runtime ? ` · ${movie.tmdb.runtime}` : ""}</div>
      </div>
    </div>
  `;
    })
    .join("");
}

// ============================================
// TRAILER
// ============================================
async function openTrailer(index) {
  const movie = allMovies[index];
  try {
    const movieId = movie.tmdb?.id;
    if (!movieId) return showNoTrailer(movie.name);
    const videoRes = await fetch(
      `${TMDB_BASE}/movie/${movieId}/videos?api_key=${TMDB_KEY}`,
    );
    const videoData = await videoRes.json();
    const trailer = videoData.results?.find(
      (v) =>
        v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser"),
    );
    if (!trailer) return showNoTrailer(movie.name);
    document.getElementById("trailerTitle").textContent = movie.name;
    document.getElementById("trailerFrame").src =
      `https://www.youtube.com/embed/${trailer.key}?autoplay=1&rel=0&modestbranding=1&showinfo=0&color=red`;
    document.getElementById("trailerOverlay").classList.add("active");
    document.body.style.overflow = "hidden";
  } catch (err) {
    showNoTrailer(movie.name);
  }
}

function showNoTrailer(name) {
  document.getElementById("trailerTitle").textContent =
    `${name} — No trailer found 😕`;
  document.getElementById("trailerFrame").src = "";
  document.getElementById("trailerOverlay").classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeTrailer() {
  document.getElementById("trailerOverlay").classList.remove("active");
  document.getElementById("trailerFrame").src = "";
  document.body.style.overflow = "";
}

// ============================================
// HANDLE PLAY
// ============================================
function handlePlay(index) {
  currentMovieIndex = index;
  openPlayer(allMovies[index]);
}

// ============================================
// OPEN PLAYER
// ============================================
function openPlayer(movie) {
  localStorage.setItem("moodflix_current", currentMovieIndex);
  if (timestampInterval) clearInterval(timestampInterval);

  videoPlayer.src = `/api/stream/${encodeURIComponent(movie.file)}`;

  // subtitles
  const existingTrack = videoPlayer.querySelector("track");
  if (existingTrack) existingTrack.remove();
  const srtName = movie.file.replace(/\.(mp4|mkv|avi|mov)$/i, ".srt");
  const track = document.createElement("track");
  track.kind = "subtitles";
  track.label = "English";
  track.srclang = "en";
  track.src = `/api/subtitle/${encodeURIComponent(srtName)}`;
  track.default = true;
  videoPlayer.appendChild(track);

  playerTitle.textContent = movie.name;
  playerMovieTitle.textContent = movie.name;

  if (movie.tmdb) {
    // build meta row
    const genres = movie.tmdb.genres || [];
    playerMeta.innerHTML = `
      ${movie.tmdb.year ? `<span>📅 ${movie.tmdb.year}</span>` : ""}
      ${movie.tmdb.rating ? `<span>⭐ ${movie.tmdb.rating} / 10</span>` : ""}
      ${movie.tmdb.runtime ? `<span>🕐 ${movie.tmdb.runtime}</span>` : ""}
      ${movie.tmdb.director ? `<span>🎬 ${movie.tmdb.director}</span>` : ""}
      ${genres.map((g) => `<span class="genre-tag">${g}</span>`).join("")}
    `;
    playerOverview.textContent = movie.tmdb.overview || "";

    // sidebar
    sidebarRating.textContent = movie.tmdb.rating
      ? `⭐ ${movie.tmdb.rating} / 10`
      : "";
    sidebarOverview.textContent = movie.tmdb.overview || "";
    if (movie.tmdb.poster) {
      sidebarPoster.src = movie.tmdb.poster;
      sidebarPoster.style.display = "block";
    } else {
      sidebarPoster.style.display = "none";
    }

    app.use((req, res, next) => {
      res.setHeader("ngrok-skip-browser-warning", "true");
      next();
    });
    // cast
    renderCast(movie.tmdb.cast || []);
    renderDNA(movie);
  } else {
    playerMeta.innerHTML = "";
    playerOverview.textContent = "";
    sidebarPoster.style.display = "none";
    sidebarRating.textContent = "";
    sidebarOverview.textContent = "";
    renderCast([]);
  }

  renderUpNext(currentMovieIndex);
  loadComments(movie.name);

  playerPage.classList.add("active");
  document.body.style.overflow = "hidden";
  playerPage.style.overflowY = "auto";
  playerPage.scrollTop = 0;

  videoPlayer.play();

  videoPlayer.addEventListener(
    "loadedmetadata",
    () => {
      localStorage.setItem(
        "moodflix_duration_" + currentMovieIndex,
        videoPlayer.duration,
      );
      const savedTime = localStorage.getItem(
        "moodflix_time_" + currentMovieIndex,
      );
      if (savedTime && parseFloat(savedTime) > 30) {
        videoPlayer.currentTime = parseFloat(savedTime);
      }
    },
    { once: true },
  );

  timestampInterval = setInterval(() => {
    if (!videoPlayer.paused && videoPlayer.currentTime > 0) {
      localStorage.setItem(
        "moodflix_time_" + currentMovieIndex,
        videoPlayer.currentTime,
      );
      if (videoPlayer.duration) {
        localStorage.setItem(
          "moodflix_duration_" + currentMovieIndex,
          videoPlayer.duration,
        );
      }
    }
  }, 5000);
}

// ============================================
// CAST
// ============================================
function renderCast(cast) {
  const section = document.getElementById("castSection");
  const list = document.getElementById("castList");
  if (!cast || cast.length === 0) {
    section.style.display = "none";
    return;
  }
  section.style.display = "block";
  list.innerHTML = cast
    .map(
      (p) => `
    <div class="cast-card">
      <div class="cast-photo">
        ${
          p.photo
            ? `<img src="${p.photo}" alt="${p.name}" loading="lazy" />`
            : `<div class="cast-placeholder">${p.name.charAt(0)}</div>`
        }
      </div>
      <div class="cast-name">${p.name}</div>
      <div class="cast-char">${p.character}</div>
    </div>
  `,
    )
    .join("");
}

// ============================================
// BACK BUTTON
// ============================================
backBtn.addEventListener("click", () => {
  if (videoPlayer.currentTime > 0) {
    localStorage.setItem(
      "moodflix_time_" + currentMovieIndex,
      videoPlayer.currentTime,
    );
  }
  if (timestampInterval) clearInterval(timestampInterval);
  playerPage.classList.remove("active");
  document.body.style.overflow = "";
  videoPlayer.pause();
  videoPlayer.src = "";
  localStorage.removeItem("moodflix_current");
  renderContinueWatching();
});

// ============================================
// UP NEXT
// ============================================
function renderUpNext(currentIndex) {
  const others = allMovies.filter((_, i) => i !== currentIndex).slice(0, 6);
  const html = others
    .map(
      (movie) => `
    <div class="up-next-item" onclick="handlePlay(${allMovies.indexOf(movie)})">
      ${
        movie.tmdb?.poster
          ? `<img class="up-next-thumb" src="${movie.tmdb.poster}" alt="${movie.name}" loading="lazy" />`
          : `<div class="up-next-thumb-placeholder">🎬</div>`
      }
      <div class="up-next-info">
        <div class="up-next-name">${movie.name}</div>
        <div class="up-next-year">${movie.tmdb?.year || ""}${movie.tmdb?.runtime ? ` · ${movie.tmdb.runtime}` : ""}</div>
      </div>
    </div>
  `,
    )
    .join("");
  document
    .querySelectorAll("#upNextList")
    .forEach((el) => (el.innerHTML = html));
}

// ============================================
// COMMENTS
// ============================================
async function loadComments(movieName) {
  const res = await fetch(`/api/comments/${encodeURIComponent(movieName)}`);
  const movieComments = await res.json();
  if (movieComments.length === 0) {
    commentsList.innerHTML = `<div class="no-comments">No comments yet. Be the first!! 🎬</div>`;
    return;
  }
  commentsList.innerHTML = movieComments
    .map(
      (c) => `
    <div class="comment-item">
      <div class="comment-header">
        <div class="comment-avatar">${c.name.charAt(0).toUpperCase()}</div>
        <div class="comment-name">${c.name}</div>
        <div class="comment-time">${c.time}</div>
      </div>
      <div class="comment-text">${c.text}</div>
    </div>
  `,
    )
    .join("");
}

submitComment.addEventListener("click", async () => {
  const name = commentName.value.trim();
  const text = commentText.value.trim();
  const movie = allMovies[currentMovieIndex];
  if (!name || !text) {
    alert("Please enter your name and comment!!");
    return;
  }
  const comment = {
    name,
    text,
    time: new Date().toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  };
  await fetch(`/api/comments/${encodeURIComponent(movie.name)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(comment),
  });
  commentText.value = "";
  loadComments(movie.name);
});

// ============================================
// SEARCH
// ============================================
searchInput.addEventListener("input", (e) => {
  const query = e.target.value.toLowerCase();
  let filtered = allMovies.filter((m) => m.name.toLowerCase().includes(query));
  if (activeGenre !== "All") {
    filtered = filtered.filter((m) => m.tmdb?.genres?.includes(activeGenre));
  }
  renderMovies(filtered);
});

// ============================================
// MOOD SELECTOR
// ============================================
document.querySelectorAll(".mood-card").forEach((card) => {
  card.addEventListener("click", () => {
    document
      .querySelectorAll(".mood-card")
      .forEach((c) => c.classList.remove("active"));
    card.classList.add("active");
    const mood = card.dataset.mood;
    aiSection.style.display = "block";
    aiSection.scrollIntoView({ behavior: "smooth", block: "start" });
    showRecommendation(mood);
  });
});

// ============================================
// SHOW RECOMMENDATION
// ============================================
function showRecommendation(mood) {
  aiResponse.innerHTML = `<div class="thinking"><span></span><span></span><span></span></div>`;
  setTimeout(() => {
    const rec = moodRecs[mood];
    if (!rec) return;
    const movieLinks = rec.picks
      .map((name) => {
        const found = allMovies.find((m) =>
          m.name.toLowerCase().includes(name.toLowerCase()),
        );
        if (found) {
          const idx = allMovies.indexOf(found);
          return `<strong style="color:var(--accent2);cursor:pointer;text-decoration:underline" onclick="handlePlay(${idx})">${found.name}</strong>`;
        }
        return `<strong style="color:var(--muted)">${name}</strong>`;
      })
      .join(", ");
    typeWriter(`${rec.message}<br><br>🎬 Recommended for you: ${movieLinks}`);
  }, 1500);
}

// ============================================
// TYPEWRITER
// ============================================
function typeWriter(html) {
  aiResponse.innerHTML = "";
  const temp = document.createElement("div");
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
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    if (
      document.getElementById("trailerOverlay").classList.contains("active")
    ) {
      closeTrailer();
      return;
    }
    if (document.getElementById("detailOverlay").classList.contains("active")) {
      closeDetail();
      return;
    }
    if (playerPage.classList.contains("active")) backBtn.click();
  }
});

// ============================================
// CUSTOM PLAYER CONTROLS
// ============================================
function initCustomPlayer() {
  const video = videoPlayer;
  const playPauseBtn = document.getElementById("playPauseBtn");
  const skipBackBtn = document.getElementById("skipBackBtn");
  const skipFwdBtn = document.getElementById("skipFwdBtn");
  const muteBtn = document.getElementById("muteBtn");
  const volumeSlider = document.getElementById("volumeSlider");
  const progressBar = document.getElementById("progressBar");
  const progressFilled = document.getElementById("progressFilled");
  const progressThumb = document.getElementById("progressThumb");
  const currentTimeEl = document.getElementById("currentTime");
  const totalTimeEl = document.getElementById("totalTime");
  const fullscreenBtn = document.getElementById("fullscreenBtn");
  const subtitleBtn = document.getElementById("subtitleBtn");
  const customPlayer = document.getElementById("customPlayer");

  const PLAY_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>`;
  const PAUSE_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>`;
  const EXPAND_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"/></svg>`;
  const COMPRESS_ICON = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"/></svg>`;

  function togglePlay() {
    if (video.paused) {
      video.play();
    } else {
      video.pause();
    }
  }

  playPauseBtn.addEventListener("click", togglePlay);
  video.addEventListener("click", togglePlay);
  video.addEventListener("play", () => {
    playPauseBtn.innerHTML = PAUSE_ICON;
    customPlayer.classList.remove("paused");
  });
  video.addEventListener("pause", () => {
    playPauseBtn.innerHTML = PLAY_ICON;
    customPlayer.classList.add("paused");
  });

  skipBackBtn.addEventListener("click", () => {
    video.currentTime -= 10;
  });
  skipFwdBtn.addEventListener("click", () => {
    video.currentTime += 10;
  });

  let isDragging = false;

  function updateProgress() {
    if (!isDragging && video.duration) {
      const pct = (video.currentTime / video.duration) * 100;
      progressFilled.style.width = pct + "%";
      progressThumb.style.left = pct + "%";
    }
    currentTimeEl.textContent = formatTime(video.currentTime);
    requestAnimationFrame(updateProgress);
  }
  requestAnimationFrame(updateProgress);

  video.addEventListener("loadedmetadata", () => {
    totalTimeEl.textContent = formatTime(video.duration);
  });

  function seekTo(clientX) {
    const rect = progressBar.getBoundingClientRect();
    const pct = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    progressFilled.style.width = pct * 100 + "%";
    progressThumb.style.left = pct * 100 + "%";
    if (video.duration) video.currentTime = pct * video.duration;
  }

  progressBar.addEventListener("click", (e) => {
    e.stopPropagation();
    seekTo(e.clientX);
  });
  progressBar.addEventListener("mousedown", (e) => {
    e.stopPropagation();
    isDragging = true;
    seekTo(e.clientX);
  });
  document.addEventListener("mouseup", () => {
    isDragging = false;
  });
  document.addEventListener("mousemove", (e) => {
    if (isDragging) seekTo(e.clientX);
  });
  progressBar.addEventListener("touchstart", (e) => {
    isDragging = true;
    seekTo(e.touches[0].clientX);
  });
  document.addEventListener("touchend", () => {
    isDragging = false;
  });
  document.addEventListener("touchmove", (e) => {
    if (isDragging) seekTo(e.touches[0].clientX);
  });

  volumeSlider.addEventListener("input", () => {
    video.volume = volumeSlider.value;
    updateMuteBtn();
  });
  muteBtn.addEventListener("click", () => {
    video.muted = !video.muted;
    updateMuteBtn();
  });

  function updateMuteBtn() {
    if (video.muted || video.volume === 0) {
      muteBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"/></svg>`;
    } else if (video.volume < 0.5) {
      muteBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.5 12c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM5 9v6h4l5 5V4L9 9H5z"/></svg>`;
    } else {
      muteBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>`;
    }
  }

  subtitleBtn.addEventListener("click", () => {
    const tracks = video.textTracks;
    if (tracks.length === 0) return;
    const track = tracks[0];
    if (track.mode === "showing") {
      track.mode = "hidden";
      subtitleBtn.classList.remove("active");
    } else {
      track.mode = "showing";
      subtitleBtn.classList.add("active");
    }
  });

  fullscreenBtn.addEventListener("click", () => {
    if (!document.fullscreenElement) {
      customPlayer.requestFullscreen();
      fullscreenBtn.innerHTML = COMPRESS_ICON;
    } else {
      document.exitFullscreen();
      fullscreenBtn.innerHTML = EXPAND_ICON;
    }
  });
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement) fullscreenBtn.innerHTML = EXPAND_ICON;
  });

  document.addEventListener("keydown", (e) => {
    if (!playerPage.classList.contains("active")) return;
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (e.code === "Space") {
      e.preventDefault();
      togglePlay();
    }
    if (e.code === "ArrowRight") {
      video.currentTime += 10;
    }
    if (e.code === "ArrowLeft") {
      video.currentTime -= 10;
    }
    if (e.code === "ArrowUp") {
      video.volume = Math.min(1, video.volume + 0.1);
      volumeSlider.value = video.volume;
      updateMuteBtn();
    }
    if (e.code === "ArrowDown") {
      video.volume = Math.max(0, video.volume - 0.1);
      volumeSlider.value = video.volume;
      updateMuteBtn();
    }
    if (e.code === "KeyF") {
      fullscreenBtn.click();
    }
    if (e.code === "KeyM") {
      muteBtn.click();
    }
  });

  function formatTime(seconds) {
    if (isNaN(seconds)) return "0:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0)
      return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }
}

// AUTO HIDE CONTROLS
let hideTimer;
document.querySelector(".custom-player")?.addEventListener("mousemove", () => {
  document.getElementById("playerControls").style.opacity = "1";
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    if (!videoPlayer.paused)
      document.getElementById("playerControls").style.opacity = "0";
  }, 3000);
});

// ============================================
// SURPRISE ME
// ============================================
function surpriseMe() {
  if (allMovies.length === 0) return;
  const randomIndex = Math.floor(Math.random() * allMovies.length);
  // little animation on button
  const btn = document.querySelector(".surprise-btn");
  btn.textContent = "🎲 Picking...";
  btn.disabled = true;
  setTimeout(() => {
    btn.textContent = "🎲 Surprise Me";
    btn.disabled = false;
    handlePlay(randomIndex);
  }, 600);
}

// ============================================
// VOICE COMMANDS
// ============================================
let recognition = null;
let isListening = false;

function initVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    console.log("Speech recognition not supported");
    return;
  }
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onstart = () => {
    isListening = true;
    document.getElementById("voiceBtn").classList.add("active");
    document.getElementById("voiceToast").classList.add("active");
    document.getElementById("voiceText").textContent = "Listening...";
    document.getElementById("voiceResult").textContent = "";
  };

  recognition.onresult = (e) => {
    const transcript = Array.from(e.results)
      .map((r) => r[0].transcript)
      .join("")
      .toLowerCase()
      .trim();
    document.getElementById("voiceResult").textContent = `"${transcript}"`;
    if (e.results[0].isFinal) {
      processVoiceCommand(transcript);
    }
  };

  recognition.onend = () => {
    isListening = false;
    document.getElementById("voiceBtn").classList.remove("active");
    setTimeout(() => {
      document.getElementById("voiceToast").classList.remove("active");
    }, 1500);
  };

  recognition.onerror = (e) => {
    isListening = false;
    document.getElementById("voiceBtn").classList.remove("active");
    document.getElementById("voiceText").textContent = "Couldn't hear you 😕";
    setTimeout(() => {
      document.getElementById("voiceToast").classList.remove("active");
    }, 2000);
  };
}

function toggleVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    alert("Voice commands not supported in this browser!! Try Chrome 👀");
    return;
  }
  if (!recognition) initVoice();
  if (isListening) {
    stopVoice();
    return;
  }
  recognition.start();
}

function stopVoice() {
  if (recognition && isListening) recognition.stop();
  document.getElementById("voiceToast").classList.remove("active");
}

function processVoiceCommand(cmd) {
  const voiceText = document.getElementById("voiceText");

  // GO BACK / CLOSE
  if (
    cmd.includes("go back") ||
    cmd.includes("close") ||
    cmd.includes("exit")
  ) {
    voiceText.textContent = "Going back!! 👋";
    if (playerPage.classList.contains("active")) backBtn.click();
    return;
  }

  // SURPRISE ME
  if (
    cmd.includes("surprise") ||
    cmd.includes("random") ||
    cmd.includes("feeling lucky")
  ) {
    voiceText.textContent = "Picking a random movie!! 🎲";
    setTimeout(() => surpriseMe(), 800);
    return;
  }

  // SCROLL TO WATCHLIST
  if (
    cmd.includes("watchlist") ||
    cmd.includes("favorites") ||
    cmd.includes("my list")
  ) {
    voiceText.textContent = "Opening watchlist!! ❤️";
    document
      .getElementById("watchlistSection")
      ?.scrollIntoView({ behavior: "smooth" });
    return;
  }

  // SEARCH GENRE
  const genres = [
    "action",
    "horror",
    "thriller",
    "comedy",
    "drama",
    "animation",
    "crime",
    "science fiction",
    "mystery",
    "adventure",
  ];
  const matchedGenre = genres.find((g) => cmd.includes(g));
  if (matchedGenre) {
    const formatted = matchedGenre
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
    voiceText.textContent = `Filtering ${formatted}!! 🎭`;
    setTimeout(() => filterByGenre(formatted), 800);
    return;
  }

  // PLAY MOVIE by name
  if (cmd.includes("play") || cmd.includes("open") || cmd.includes("watch")) {
    const searchTerm = cmd
      .replace("play", "")
      .replace("open", "")
      .replace("watch", "")
      .replace("the movie", "")
      .trim();

    const found = allMovies.find(
      (m) =>
        m.name.toLowerCase().includes(searchTerm) ||
        searchTerm.includes(
          m.name
            .toLowerCase()
            .replace(/\(\d{4}\)/g, "")
            .trim(),
        ),
    );

    if (found) {
      voiceText.textContent = `Playing ${found.name}!! 🎬`;
      setTimeout(() => handlePlay(allMovies.indexOf(found)), 800);
    } else {
      voiceText.textContent = `Couldn't find "${searchTerm}" 😕`;
      // fallback — put it in search box
      searchInput.value = searchTerm;
      searchInput.dispatchEvent(new Event("input"));
    }
    return;
  }

  // FALLBACK — treat as search
  voiceText.textContent = `Searching for "${cmd}"... 🔍`;
  searchInput.value = cmd;
  searchInput.dispatchEvent(new Event("input"));
  document
    .querySelector(".movies-section")
    ?.scrollIntoView({ behavior: "smooth" });
}

// ============================================
// CINEMA MODE
// ============================================
let cinemaMode = false;

function initCinemaMode() {
  const cinemaBtn = document.getElementById("cinemaBtn");
  if (!cinemaBtn) return;

  cinemaBtn.addEventListener("click", toggleCinemaMode);
}

function toggleCinemaMode() {
  cinemaMode = !cinemaMode;
  const cinemaBtn = document.getElementById("cinemaBtn");
  const page = document.getElementById("playerPage");

  if (cinemaMode) {
    cinemaBtn.classList.add("active");
    page.classList.add("cinema-mode");
    applyAmbientGlow();
    showCinemaHint();
  } else {
    exitCinemaMode();
  }
}

function exitCinemaMode() {
  cinemaMode = false;
  document.getElementById("cinemaBtn")?.classList.remove("active");
  document.getElementById("playerPage").classList.remove("cinema-mode");
  document.querySelector(".custom-player").style.boxShadow = "";
  document.getElementById("playerPage").style.background = "";
}

function applyAmbientGlow() {
  const movie = allMovies[currentMovieIndex];
  if (!movie?.tmdb?.poster) return;

  const img = new Image();
  img.src = `/api/proxy-image?url=${encodeURIComponent(movie.tmdb.poster)}`;
  img.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = 50;
    canvas.height = 75;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, 50, 75);
    const data = ctx.getImageData(0, 0, 50, 75).data;

    // bucket colors into hue groups and find dominant one
    const buckets = {};
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      // skip very dark and very light pixels
      const brightness = (r + g + b) / 3;
      if (brightness < 40 || brightness > 220) continue;
      // round to nearest 30 to bucket similar colors
      const rr = Math.round(r / 30) * 30;
      const gg = Math.round(g / 30) * 30;
      const bb = Math.round(b / 30) * 30;
      const key = `${rr},${gg},${bb}`;
      buckets[key] = (buckets[key] || 0) + 1;
    }

    // find most common color bucket
    let maxCount = 0;
    let dominantKey = null;
    for (const key in buckets) {
      if (buckets[key] > maxCount) {
        maxCount = buckets[key];
        dominantKey = key;
      }
    }

    let r = 229,
      g = 9,
      b = 20; // fallback red
    if (dominantKey) {
      [r, g, b] = dominantKey.split(",").map(Number);
    }

    const glow = `rgba(${r},${g},${b},0.7)`;
    const glowFaint = `rgba(${r},${g},${b},0.12)`;
    document.querySelector(".custom-player").style.boxShadow =
      `0 0 80px 20px ${glow}, 0 0 200px 80px rgba(${r},${g},${b},0.3)`;
    document.getElementById("playerPage").style.background =
      `radial-gradient(ellipse at center top, ${glowFaint} 0%, #000 60%)`;
  };
  img.onerror = () => {
    document.querySelector(".custom-player").style.boxShadow =
      `0 0 80px 20px rgba(229,9,20,0.5)`;
  };
}

function showCinemaHint() {
  const hint = document.createElement("div");
  hint.className = "cinema-hint";
  hint.textContent = "🌙 Cinema Mode — Press C or click 🎬 to exit";
  document.getElementById("playerPage").appendChild(hint);
  setTimeout(() => hint.classList.add("visible"), 100);
  setTimeout(() => {
    hint.classList.remove("visible");
    setTimeout(() => hint.remove(), 500);
  }, 3000);
}

// C key toggles cinema mode
document.addEventListener("keydown", (e) => {
  if (
    e.code === "KeyC" &&
    playerPage.classList.contains("active") &&
    !cinemaMode
  )
    toggleCinemaMode();
  else if (e.code === "KeyC" && cinemaMode) exitCinemaMode();
});

// ============================================
// VIBE CHECK
// ============================================
let vibeStream = null;
let vibeCheckInterval = null;

const expressionMap = {
  happy: {
    mood: "happy",
    emoji: "😄",
    label: "HAPPY",
    msg: "You're radiating good energy!! Here's your perfect pick 🎉",
  },
  sad: {
    mood: "sad",
    emoji: "😢",
    label: "SAD",
    msg: "Aww bro... let a great movie fix that 💙",
  },
  angry: {
    mood: "excited",
    emoji: "😤",
    label: "HEATED",
    msg: "You're fired up!! Channel that energy into this 🔥",
  },
  surprised: {
    mood: "adventurous",
    emoji: "😮",
    label: "SHOOK",
    msg: "You look surprised already — wait till you see this 😳",
  },
  disgusted: {
    mood: "bored",
    emoji: "🤢",
    label: "DONE",
    msg: "Nothing exciting you?? THIS will fix that 😏",
  },
  fearful: {
    mood: "scared",
    emoji: "😨",
    label: "SPOOKED",
    msg: "Already scared?? Let's make it worse 😈",
  },
  neutral: {
    mood: "chill",
    emoji: "😐",
    label: "UNBOTHERED",
    msg: "Dead inside?? Understandable. Here's your vibe 😌",
  },
};

async function startVibeCheck() {
  document.getElementById("vibecheckOverlay").classList.add("active");
  document.body.style.overflow = "hidden";

  // preload models in background
  if (!faceapi.nets.tinyFaceDetector.isLoaded) {
    await faceapi.nets.tinyFaceDetector.loadFromUri("/models");
    await faceapi.nets.faceExpressionNet.loadFromUri("/models");
  }
}

async function beginScan() {
  document.getElementById("vibeStep1").style.display = "none";
  document.getElementById("vibeStep2").style.display = "flex";

  try {
    vibeStream = await navigator.mediaDevices.getUserMedia({ video: true });
    const vibeVideo = document.getElementById("vibeVideo");
    vibeVideo.srcObject = vibeStream;

    let count = 4;
    const countdownEl = document.getElementById("vibeCountdown");
    const scanTexts = [
      "Look at the camera...",
      "Scanning your face...",
      "Reading your soul...",
      "Almost got it...",
    ];

    const countInterval = setInterval(() => {
      count--;
      countdownEl.textContent = count;
      countdownEl.classList.add("pop");
      setTimeout(() => countdownEl.classList.remove("pop"), 300);
      document.getElementById("vibeScanText").textContent =
        scanTexts[4 - count] || "Processing...";
      if (count <= 0) clearInterval(countInterval);
    }, 1000);

    // sample multiple times
    let expressionCounts = {};
    let detectCount = 0;
    const maxDetects = 6;

    await new Promise((r) => setTimeout(r, 800)); // wait for camera to warm up

    const detectInterval = setInterval(async () => {
      const result = await faceapi
        .detectSingleFace(vibeVideo, new faceapi.TinyFaceDetectorOptions())
        .withFaceExpressions();

      if (result) {
        const dominant = Object.keys(result.expressions).reduce((a, b) =>
          result.expressions[a] > result.expressions[b] ? a : b,
        );
        expressionCounts[dominant] = (expressionCounts[dominant] || 0) + 1;
      }

      detectCount++;

      if (detectCount >= maxDetects) {
        clearInterval(detectInterval);
        stopCamera();
        const final =
          Object.keys(expressionCounts).length > 0
            ? Object.keys(expressionCounts).reduce((a, b) =>
                expressionCounts[a] > expressionCounts[b] ? a : b,
              )
            : "neutral";
        showVibeResult(final);
      }
    }, 600);
  } catch (err) {
    stopCamera();
    alert("Camera access denied!! Allow camera to use Vibe Check 😅");
    closeVibeCheck();
  }
}

function showVibeResult(expression) {
  const map = expressionMap[expression] || expressionMap.neutral;
  const rec = moodRecs[map.mood];

  document.getElementById("vibeStep2").style.display = "none";
  document.getElementById("vibeStep3").style.display = "flex";

  document.getElementById("vibeEmoji").textContent = map.emoji;
  document.getElementById("vibeLabel").textContent = map.label;
  document.getElementById("vibeMsg").textContent = map.msg;

  const picks = rec?.picks || [];
  const movieMatches = picks
    .map((name) =>
      allMovies.find((m) => m.name.toLowerCase().includes(name.toLowerCase())),
    )
    .filter(Boolean);

  const moviesEl = document.getElementById("vibeMovies");
  moviesEl.innerHTML = movieMatches
    .map((m, i) => {
      const idx = allMovies.indexOf(m);
      const shortName = m.name.replace(/\s*\(\d{4}\)\s*/g, "").trim();
      return `
      <div class="vibe-movie-card ${i === 0 ? "featured" : ""}" onclick="closeVibeCheck(); handlePlay(${idx})">
        ${i === 0 ? `<div class="vibe-featured-tag">⭐ TOP PICK</div>` : ""}
        <div class="vibe-poster-wrap">
          ${
            m.tmdb?.poster
              ? `<img src="${m.tmdb.poster}" alt="${shortName}" />`
              : `<div class="vibe-no-poster">🎬</div>`
          }
          <div class="vibe-card-hover">▶ Play</div>
        </div>
        <div class="vibe-movie-name">${shortName}</div>
        ${m.tmdb?.rating ? `<div class="vibe-movie-rating">⭐ ${m.tmdb.rating}</div>` : ""}
      </div>
    `;
    })
    .join("");

  if (movieMatches.length > 0) {
    const topIdx = allMovies.indexOf(movieMatches[0]);
    document.getElementById("vibePlayBtn").onclick = () => {
      closeVibeCheck();
      handlePlay(topIdx);
    };
  }
}

function stopCamera() {
  if (vibeStream) {
    vibeStream.getTracks().forEach((t) => t.stop());
    vibeStream = null;
  }
}

function closeVibeCheck() {
  stopCamera();
  document.getElementById("vibecheckOverlay").classList.remove("active");
  document.body.style.overflow = "";
  setTimeout(() => resetVibeCheck(), 400);
}

function resetVibeCheck() {
  document.getElementById("vibeStep1").style.display = "flex";
  document.getElementById("vibeStep2").style.display = "none";
  document.getElementById("vibeStep3").style.display = "none";
  document.getElementById("vibeCountdown").textContent = "3";
  document.getElementById("vibeScanText").textContent =
    "Analyzing your vibe...";
}

// ============================================
// MOVIE DETAIL POPUP
// ============================================
let detailMovieIndex = null;

function openDetail(index) {
  const movie = allMovies[index];
  detailMovieIndex = index;

  document.getElementById("detailTitle").textContent = movie.name;
  document.getElementById("detailOverview").textContent =
    movie.tmdb?.overview || "No description available.";
  document.getElementById("detailPoster").src = movie.tmdb?.poster || "";

  // backdrop blur using poster
  const bd = document.getElementById("detailBackdrop");
  if (movie.tmdb?.poster) {
    bd.style.backgroundImage = `url(${movie.tmdb.poster})`;
  }

  // meta
  document.getElementById("detailMeta").innerHTML = `
    ${movie.tmdb?.year ? `<span>📅 ${movie.tmdb.year}</span>` : ""}
    ${movie.tmdb?.rating ? `<span>⭐ ${movie.tmdb.rating}</span>` : ""}
    ${movie.tmdb?.runtime ? `<span>🕐 ${movie.tmdb.runtime}</span>` : ""}
    ${movie.tmdb?.director ? `<span>🎬 ${movie.tmdb.director}</span>` : ""}
  `;

  // genres
  const genres = movie.tmdb?.genres || [];
  document.getElementById("detailGenres").innerHTML = genres
    .map((g) => `<span class="detail-genre-tag">${g}</span>`)
    .join("");

  // fav button
  const isFav = getFavorites().includes(index);
  const favBtn = document.getElementById("detailFavBtn");
  favBtn.textContent = isFav ? "❤️ In Watchlist" : "🤍 Watchlist";
  favBtn.classList.toggle("active", isFav);

  // play + trailer
  document.getElementById("detailPlayBtn").onclick = () => {
    closeDetail();
    handlePlay(index);
  };
  document.getElementById("detailTrailerBtn").onclick = () => {
    closeDetail();
    openTrailer(index);
  };

  document.getElementById("detailOverlay").classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeDetail() {
  document.getElementById("detailOverlay").classList.remove("active");
  document.body.style.overflow = "";
}

function toggleDetailFav() {
  if (detailMovieIndex === null) return;
  toggleFavorite(detailMovieIndex);
  const isFav = getFavorites().includes(detailMovieIndex);
  const favBtn = document.getElementById("detailFavBtn");
  favBtn.textContent = isFav ? "❤️ In Watchlist" : "🤍 Watchlist";
  favBtn.classList.toggle("active", isFav);
}

// ============================================
// MOVIE DNA
// ============================================
const genreColors = {
  Action: "#e50914",
  Thriller: "#ff6b35",
  Horror: "#8b00ff",
  Crime: "#ff4500",
  Drama: "#4a9eff",
  Comedy: "#ffd700",
  Animation: "#00e5ff",
  Adventure: "#00ff88",
  "Science Fiction": "#bf00ff",
  Mystery: "#ff00aa",
  Romance: "#ff69b4",
  Fantasy: "#7fff00",
  Family: "#ffaa00",
  History: "#a0522d",
  War: "#808080",
};

function renderDNA(movie) {
  const section = document.getElementById("dnaSection");
  const bars = document.getElementById("dnaBars");
  if (!movie.tmdb?.genres?.length) {
    section.style.display = "none";
    return;
  }
  section.style.display = "block";

  const genres = movie.tmdb.genres.slice(0, 6);
  const values = genres.map((_, i) =>
    Math.round(100 - ((i * 100) / genres.length) * 0.6 + Math.random() * 10),
  );

  bars.innerHTML = genres
    .map((g, i) => {
      const color = genreColors[g] || "#e50914";
      const val = Math.min(values[i], 98);
      return `
      <div class="dna-row">
        <div class="dna-label">${g}</div>
        <div class="dna-bar-track">
          <div class="dna-bar-fill" style="--color:${color}; --width:0%" data-width="${val}%"></div>
        </div>
        <div class="dna-pct">${val}%</div>
      </div>
    `;
    })
    .join("");

  // animate bars in
  setTimeout(() => {
    document.querySelectorAll(".dna-bar-fill").forEach((bar) => {
      bar.style.setProperty("--width", bar.dataset.width);
    });
  }, 100);
}

// ============================================
// INIT
// ============================================
createParticles();
loadMovies().then(() => {
  const saved = localStorage.getItem("moodflix_current");
  if (saved !== null && allMovies[parseInt(saved)]) {
    currentMovieIndex = parseInt(saved);
    openPlayer(allMovies[currentMovieIndex]);
  }
});
initCustomPlayer();
initVoice(); // ADD THIS
initCinemaMode(); // ADD THI
