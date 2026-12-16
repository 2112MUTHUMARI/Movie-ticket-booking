import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
let firebaseProjectId = '';
if (fs.existsSync(firebaseConfigPath)) {
  try {
    const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as { projectId?: string };
    if (raw.projectId && raw.projectId !== 'remixed-project-id') {
      firebaseProjectId = raw.projectId;
    }
  } catch {
    firebaseProjectId = '';
  }
}

if (firebaseProjectId) {
  if (!getApps().length) {
    initializeApp({ projectId: firebaseProjectId });
  } else {
    getApp();
  }
}

interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email: string;
  };
}

async function requireFirebaseAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  if (!firebaseProjectId) {
    res.status(503).json({ error: 'Firebase project is not configured.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token || token.length > 8192) {
    res.status(401).json({ error: 'Invalid Authorization token.' });
    return;
  }
  try {
    const decoded = await getAuth().verifyIdToken(token);
    if (!decoded.uid || !decoded.email) {
      res.status(403).json({ error: 'Authenticated customer account is required.' });
      return;
    }
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

function buildDefaultCatalog() {
  const movies = [
    {
      id: 'movie_amaran',
      title: 'Amaran',
      language: 'Tamil',
      genre: 'Action · Biographical Drama',
      rating: 9.1,
      duration: '2h 49m',
      certificate: 'UA',
      releaseDate: '31 Oct 2024',
      availabilityStatus: 'NOW_SHOWING',
      trending: true,
      cast: ['Sivakarthikeyan', 'Sai Pallavi', 'Bhuvan Arora', 'Rahul Bose'],
      synopsis:
        'An inspiring chronicle of courage, devotion, and sacrifice following an elite army officer leading high-altitude counter-insurgency operations in Kashmir.',
      posterUrl: '/src/assets/images/poster_amaran_1797425689440.jpg',
    },
    {
      id: 'movie_leo',
      title: 'Leo',
      language: 'Tamil',
      genre: 'Action · Thriller',
      rating: 8.6,
      duration: '2h 44m',
      certificate: 'UA',
      releaseDate: '19 Oct 2023',
      availabilityStatus: 'NOW_SHOWING',
      trending: true,
      cast: ['Vijay', 'Trisha Krishnan', 'Sanjay Dutt', 'Arjun Sarja'],
      synopsis:
        'A quiet cafe owner living in the snowy hills of Himachal finds his peaceful life shattered when a ruthless crime syndicate mistakes him for a feared figure from the past.',
      posterUrl: '/src/assets/images/poster_leo_1797425691145.jpg',
    },
    {
      id: 'movie_jailer',
      title: 'Jailer',
      language: 'Tamil',
      genre: 'Action · Comedy Thriller',
      rating: 8.4,
      duration: '2h 48m',
      certificate: 'UA',
      releaseDate: '10 Aug 2023',
      availabilityStatus: 'NOW_SHOWING',
      trending: true,
      cast: ['Rajinikanth', 'Vinayakan', 'Ramya Krishnan', 'Mohanlal'],
      synopsis:
        'A retired prison warden living a calm domestic life returns to his formidable old network when a powerful idol-smuggling gang threatens his family.',
      posterUrl: '/src/assets/images/poster_jailer_1797425691158.jpg',
    },
    {
      id: 'movie_vikram',
      title: 'Vikram',
      language: 'Tamil',
      genre: 'Action · Crime Mystery',
      rating: 8.9,
      duration: '2h 55m',
      certificate: 'UA',
      releaseDate: '03 Jun 2022',
      availabilityStatus: 'NOW_SHOWING',
      trending: true,
      cast: ['Kamal Haasan', 'Vijay Sethupathi', 'Fahadh Faasil', 'Suriya'],
      synopsis:
        'A covert special investigation team tracks a masked vigilante group dismantling a dangerous narcotics cartel operating across southern coastal cities.',
      posterUrl: '/src/assets/images/poster_vikram_1797425686918.jpg',
    },
    {
      id: 'movie_maharaja',
      title: 'Maharaja',
      language: 'Tamil',
      genre: 'Mystery · Crime Thriller',
      rating: 9.0,
      duration: '2h 21m',
      certificate: 'UA',
      releaseDate: '14 Jun 2024',
      availabilityStatus: 'NOW_SHOWING',
      trending: false,
      cast: ['Vijay Sethupathi', 'Anurag Kashyap', 'Mamta Mohandas', 'Natarajan Subramaniam'],
      synopsis:
        'A soft-spoken barber walks into a local police station demanding help to recover a seemingly ordinary iron dustbin, unravelling a dark web of secrets.',
      posterUrl: '/src/assets/images/poster_maharaja_1797425691495.jpg',
    },
    {
      id: 'movie_vettaiyan',
      title: 'Vettaiyan',
      language: 'Tamil',
      genre: 'Crime · Legal Drama',
      rating: 8.2,
      duration: '2h 43m',
      certificate: 'UA',
      releaseDate: '10 Oct 2024',
      availabilityStatus: 'NOW_SHOWING',
      trending: false,
      cast: ['Rajinikanth', 'Amitabh Bachchan', 'Fahadh Faasil', 'Manju Warrier'],
      synopsis:
        'A veteran encounter specialist uncovers systemic corruption inside an educational racket, forcing him to confront the consequences of vigilante justice.',
      posterUrl: '/src/assets/images/poster_vettaiyan_1797425691953.jpg',
    },
    {
      id: 'movie_coolie',
      title: 'Coolie',
      language: 'Tamil',
      genre: 'Action · Thriller',
      rating: 9.2,
      duration: '2h 45m',
      certificate: 'UA',
      releaseDate: '14 Aug 2025',
      availabilityStatus: 'COMING_SOON',
      trending: true,
      cast: ['Rajinikanth', 'Nagarjuna', 'Upendra', 'Shruti Haasan'],
      synopsis:
        'A formidable former dockyard leader confronts a shadowy gold-smuggling syndicate controlling India’s maritime trade corridors.',
      posterUrl: '/src/assets/images/poster_coolie_1797426362065.jpg',
    },
    {
      id: 'movie_thug_life',
      title: 'Thug Life',
      language: 'Tamil',
      genre: 'Crime · Gangster Drama',
      rating: 8.8,
      duration: '2h 50m',
      certificate: 'UA',
      releaseDate: '05 Jun 2025',
      availabilityStatus: 'COMING_SOON',
      trending: false,
      cast: ['Kamal Haasan', 'Silambarasan TR', 'Trisha Krishnan', 'Aishwarya Lekshmi'],
      synopsis:
        'An aging underworld patriarch fights to protect his empire when betrayal erupts from within his most trusted inner circle.',
      posterUrl: '/src/assets/images/poster_thug_life_1797426359950.jpg',
    },
  ];

  const cinemas = [
    {
      id: 'cinema_sathyam',
      name: 'Sathyam Cinemas',
      location: 'Royapettah, Chennai',
      screens: ['Screen 1 · Dolby Atmos', 'Screen 2 · 4K Laser'],
    },
    {
      id: 'cinema_ags',
      name: 'AGS Cinemas',
      location: 'T. Nagar, Chennai',
      screens: ['Screen 1 · IMAX', 'Screen 2 · Dolby 7.1'],
    },
    {
      id: 'cinema_pvr',
      name: 'PVR Grand Galada',
      location: 'Pallavaram, Chennai',
      screens: ['Audi 1 · LUXE', 'Audi 3 · 4K Atmos'],
    },
    {
      id: 'cinema_rohini',
      name: 'Rohini Silver Screens',
      location: 'Koyambedu, Chennai',
      screens: ['Main Screen · RGB Laser', 'Screen 2 · Dolby Digital'],
    },
  ];

  const baseDate = new Date();
  baseDate.setMinutes(0, 0, 0);

  const shows: {
    id: string;
    showCode: string;
    movieId: string;
    movieTitle: string;
    cinemaId: string;
    cinemaName: string;
    cinemaLocation: string;
    screen: string;
    showDateTimeIso: string;
    capacity: number;
    fareInr: number;
    bookedCount: number;
  }[] = [];

  const timeSlots = [
    { hourOffset: 4, fare: 190 },
    { hourOffset: 8, fare: 240 },
    { hourOffset: 12, fare: 290 },
  ];

  const nowShowingMovies = movies.filter((m) => m.availabilityStatus === 'NOW_SHOWING');

  nowShowingMovies.forEach((movie, mIdx) => {
    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      // Offer 2 cinemas per day so customers can compare venues and screens
      for (let cStep = 0; cStep < 2; cStep++) {
        const cinema = cinemas[(mIdx + dayOffset + cStep) % cinemas.length];
        const screen = cinema.screens[(mIdx + cStep) % cinema.screens.length];
        timeSlots.forEach((slot, sIdx) => {
          const dt = new Date(baseDate.getTime() + (dayOffset * 24 + slot.hourOffset) * 3600 * 1000);
          const showId = `show_${movie.id.replace('movie_', '')}_d${dayOffset}_c${cStep}_s${sIdx}`;
          shows.push({
            id: showId,
            showCode: `${movie.title.slice(0, 3).toUpperCase()}-${dayOffset + 1}${cStep + 1}${sIdx + 1}`,
            movieId: movie.id,
            movieTitle: movie.title,
            cinemaId: cinema.id,
            cinemaName: cinema.name,
            cinemaLocation: cinema.location,
            screen,
            showDateTimeIso: dt.toISOString(),
            capacity: 60,
            fareInr: slot.fare + (cinema.id === 'cinema_ags' ? 40 : 0),
            bookedCount: 0,
          });
        });
      }
    }
  });

  return { movies, cinemas, shows };
}

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/catalog/defaults', (_req: Request, res: Response) => {
    res.json(buildDefaultCatalog());
  });

  app.post('/api/bookings/reference', requireFirebaseAuth, (_req: AuthenticatedRequest, res: Response) => {
    const now = new Date();
    const y = now.getFullYear().toString();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
    res.json({ bookingReference: `MTB-${y}${m}${d}-${rand}` });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
