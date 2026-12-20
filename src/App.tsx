import { MotionConfig } from 'motion/react';
import { Component, type ErrorInfo, type ReactNode, useEffect } from 'react';
import { GameView } from './components/GameView';
import { GAME_VERSION } from './game/version';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false, message: '' };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Unexpected runtime error',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Magic Geometry ErrorBoundary:', error, info.componentStack);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      const isModuleLoadErr =
        /importing a module script failed|failed to fetch dynamically imported module|loading chunk|loading css chunk/i.test(
          this.state.message
        );
      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-[#F5F5F3] text-[#0E0E10] p-6">
          <div className="max-w-md w-full bg-[#FFFFFF] border-[3px] border-[#0E0E10] shadow-[0_6px_0_#0E0E10] p-6 space-y-4">
            <div className="text-xs font-mono font-extrabold uppercase tracking-widest text-[#BE123C]">
              Tesseract Recovery
            </div>
            <h1 className="text-lg font-extrabold tracking-tight">
              {isModuleLoadErr
                ? 'Mise à jour ou module introuvable'
                : 'Une erreur inattendue est survenue'}
            </h1>
            <p className="text-xs font-mono text-[#4C4E54] break-words">
              {isModuleLoadErr
                ? 'Le navigateur n’a pas pu charger un module du jeu (connexion interrompue ou version obsolète). Rechargez la page.'
                : this.state.message.slice(0, 220)}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-[#18181B] text-[#FFFFFF] border-2 border-[#0E0E10] text-xs font-mono font-extrabold uppercase cursor-pointer"
            >
              Recharger le jeu
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    try {
      const storedVer = localStorage.getItem('mg_app_version');
      if (storedVer !== GAME_VERSION) {
        localStorage.setItem('mg_app_version', GAME_VERSION);
      }
    } catch {
      // ignore storage restrictions
    }

    let cancelled = false;
    const checkRemoteVersion = async () => {
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { version?: string };
        const remoteVer = typeof data?.version === 'string' ? data.version : '';
        if (!remoteVer || remoteVer === 'unknown' || remoteVer === GAME_VERSION) return;
        try {
          if (sessionStorage.getItem('mg_reloaded_for_ver') === remoteVer) return;
          sessionStorage.setItem('mg_reloaded_for_ver', remoteVer);
        } catch {
          // ignore storage restrictions
        }
        window.location.reload();
      } catch {
        // ignore offline / fetch errors
      }
    };

    void checkRemoteVersion();
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void checkRemoteVersion();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    const interval = window.setInterval(() => {
      void checkRemoteVersion();
    }, 90_000);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      window.clearInterval(interval);
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}>
      <AppErrorBoundary>
        <GameView />
      </AppErrorBoundary>
    </MotionConfig>
  );
}
