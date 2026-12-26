/******************************************************************************/
/* MSX Movies — configuration and constants (ES5)                           */
/******************************************************************************/
var MSXApp = MSXApp || {};

MSXApp.VERSION = "0.1.0";
MSXApp.NAME = "MSX Фильмы";

MSXApp.KEYS = {
  TMDB_KEY: "tmdb.key",
  TMDB_API: "tmdb.api",
  TMDB_IMG: "tmdb.img",
  TMDB_LANG: "tmdb.lang",
  TS_URL: "ts.url",
  JACKETT_URL: "jackett.url",
  JACKETT_KEY: "jackett.key",
  TS_SAVE: "ts.save"
};

MSXApp.DEFAULTS = {
  tmdbApi: "https://api.themoviedb.org/3",
  tmdbImg: "https://image.tmdb.org/t/p",
  tmdbLang: "ru-RU",
  tsUrl: "http://192.168.1.10:8090",
  jackettUrl: "http://192.168.1.10:9117",
  tsSave: false
};

/*
 * Freely licensed codec samples. Each URL was verified with a Range request
 * (HTTP 206/200 + video/* content-type). Prefer short clips for TV checks.
 */
MSXApp.TEST_VIDEOS = [
  {
    id: "bbb-h264",
    title: "Big Buck Bunny",
    label: "MP4 · H.264 · AAC",
    note: "Базовый сценарий для VIDAA (короткий клип).",
    url: "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h264/720/Big_Buck_Bunny_720_10s_1MB.mp4"
  },
  {
    id: "sintel-trailer",
    title: "Sintel (трейлер)",
    label: "MP4 · H.264 · AAC",
    note: "Трейлер Blender Foundation (W3C).",
    url: "https://media.w3.org/2010/05/sintel/trailer.mp4"
  },
  {
    id: "bbb-mkv",
    title: "Big Buck Bunny (MKV)",
    label: "MKV · H.264",
    note: "Проверка контейнера Matroska. Если чёрный экран — MKV не поддержан.",
    url: "https://test-videos.co.uk/vids/bigbuckbunny/mkv/720/Big_Buck_Bunny_720_10s_1MB.mkv"
  },
  {
    id: "bbb-h265",
    title: "Big Buck Bunny (HEVC)",
    label: "MP4 · H.265/HEVC",
    note: "Проверка HEVC. Если чёрный экран — кодек недоступен.",
    url: "https://test-videos.co.uk/vids/bigbuckbunny/mp4/h265/720/Big_Buck_Bunny_720_10s_1MB.mp4"
  },
  {
    id: "sintel-webm",
    title: "Sintel (WebM)",
    label: "WebM · VP8/VP9",
    note: "Альтернативный контейнер; на ТВ часто не играет.",
    url: "https://media.w3.org/2010/05/sintel/trailer.webm"
  }
];

/*
 * Sintel (Blender Foundation, CC) magnet for TorrServer diagnostics ONLY.
 * Public BitTorrent announce URLs below are an accepted exception for this
 * freely licensed test film so peers can be found without Jackett. Do NOT
 * add other tracker announce URLs elsewhere in the app.
 */
/* Single contiguous literal so the tracker guard can allowlist only this magnet. */
MSXApp.SINTEL_MAGNET =
  "magnet:?xt=urn:btih:08ada5a7a6183aae1e09d831df6748d566095a10&dn=Sintel&tr=udp%3A%2F%2Fexplodie.org%3A6969&tr=udp%3A%2F%2Ftracker.coppersurfer.tk%3A6969&tr=udp%3A%2F%2Ftracker.opentrackr.org%3A1337&tr=wss%3A%2F%2Ftracker.openwebtorrent.com&ws=https%3A%2F%2Fwebtorrent.io%2Ftorrents%2Fsintel-1024-surround.mp4";

MSXApp.SINTEL_MAGNET_ALLOWED_TRACKERS = [
  "explodie.org",
  "tracker.coppersurfer.tk",
  "tracker.opentrackr.org",
  "tracker.openwebtorrent.com"
];

MSXApp.SINTEL_TITLE = "Sintel (TorrServer)";

/* Fixture movies for demo catalog (no API key). Full public poster URLs. */
MSXApp.DEMO_MOVIES = [
  {
    id: "demo-sintel",
    title: "Синтел",
    original_title: "Sintel",
    year: "2010",
    rating: "7.4",
    overview: "Открытый короткометражный фильм Blender Foundation. Используется и в диагностике TorrServer.",
    genres: "Анимация, Фэнтези",
    runtime: 14,
    imdb: "tt1636826",
    poster: "img/sintel.jpg",
    backdrop: ""
  },
  {
    id: "demo-bbb",
    title: "Big Buck Bunny",
    original_title: "Big Buck Bunny",
    year: "2008",
    rating: "6.5",
    overview: "Комедийный короткометражный мультфильм Blender Foundation про гигантского кролика.",
    genres: "Анимация, Комедия",
    runtime: 10,
    imdb: "tt1254207",
    poster: "img/bbb.jpg",
    backdrop: ""
  },
  {
    id: "demo-ed",
    title: "Elephants Dream",
    original_title: "Elephants Dream",
    year: "2006",
    rating: "5.5",
    overview: "Первый открытый фильм Blender Foundation (2006).",
    genres: "Анимация, Фантастика",
    runtime: 11,
    imdb: "tt0800053",
    poster: "img/ed.jpg",
    backdrop: ""
  },
  {
    id: "demo-tos",
    title: "Tears of Steel",
    original_title: "Tears of Steel",
    year: "2012",
    rating: "6.8",
    overview: "Короткий фантастический фильм проекта Mango (Blender Institute).",
    genres: "Фантастика, Боевик",
    runtime: 12,
    imdb: "tt2285752",
    poster: "img/tos.jpg",
    backdrop: ""
  }
];
