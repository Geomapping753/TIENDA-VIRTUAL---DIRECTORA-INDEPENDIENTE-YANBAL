"use client";

import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2, Play } from "lucide-react";

type YTPlayer = {
  playVideo: () => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getPlayerState: () => number;
  destroy: () => void;
};
type YTEvent = { target: YTPlayer; data: number };
type YTApi = {
  Player: new (elementId: string, config: {
    videoId: string;
    playerVars: Record<string, number>;
    events: {
      onReady: (event: YTEvent) => void;
      onStateChange: (event: YTEvent) => void;
      onError: () => void;
    };
  }) => YTPlayer;
  PlayerState: { PLAYING: number };
};
declare global { interface Window { YT?: YTApi } }

export function InspirationVideo() {
  const player = useRef<YTPlayer | null>(null);
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [failed, setFailed] = useState(false);

  const mountPlayer = useCallback(() => {
    if (!window.YT?.Player || player.current) return;
    player.current = new window.YT.Player("jenny-inspiration-video", {
      videoId: "A6el2etpeLc",
      playerVars: { autoplay: 1, mute: 1, controls: 0, modestbranding: 1, rel: 0, playsinline: 1, disablekb: 1, fs: 0 },
      events: {
        onReady: event => {
          setReady(true);
          event.target.setVolume(28);
          event.target.mute();
          event.target.playVideo();
          window.setTimeout(() => {
            if (event.target.getPlayerState() !== window.YT?.PlayerState.PLAYING) setNeedsTap(true);
          }, 1800);
        },
        onStateChange: event => {
          const active = event.data === window.YT?.PlayerState.PLAYING;
          setPlaying(active);
          if (active) setNeedsTap(false);
        },
        onError: () => setFailed(true),
      },
    });
  }, []);

  useEffect(() => {
    if (window.YT?.Player) mountPlayer();
    return () => { player.current?.destroy(); player.current = null; };
  }, [mountPlayer]);

  function startWithSound() {
    player.current?.setVolume(28);
    player.current?.unMute();
    player.current?.playVideo();
    setNeedsTap(false);
  }

  return <div className="inspiration-player">
    <Script src="https://www.youtube.com/iframe_api" strategy="afterInteractive" onReady={mountPlayer} />
    <div id="jenny-inspiration-video" className="inspiration-iframe" aria-label="Video motivacional para consultoras Yanbal" />
    {(!playing || needsTap || failed) && <button className="inspiration-play" onClick={startWithSound} disabled={failed}>
      <span className="inspiration-play-icon"><Play fill="currentColor" size={24} /></span>
      <b>{failed ? "No se pudo cargar el video" : ready ? "Reproducir con sonido" : "Cargando tu video…"}</b>
      {!failed && <small>El volumen se ajusta automáticamente a un nivel suave</small>}
    </button>}
    {playing && <button className="inspiration-volume" onClick={startWithSound}><Volume2 size={16} /> Activar sonido · 28%</button>}
    <style>{`.inspiration-player{position:absolute;inset:0;overflow:hidden;background:#1a1513}.inspiration-iframe{position:absolute;inset:0;width:100%;height:100%}.inspiration-iframe iframe{position:absolute;inset:0;width:100%;height:100%;border:0}.inspiration-play{position:absolute;inset:0;width:100%;height:100%;border:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:#fff;background:linear-gradient(0deg,#24130c8c,#24130c40);cursor:pointer}.inspiration-play-icon{width:62px;height:62px;border-radius:50%;display:grid;place-items:center;background:var(--yanbal);box-shadow:0 7px 26px #0004}.inspiration-play b{font:20px Georgia,serif}.inspiration-play small{font-size:11px;opacity:.86}.inspiration-volume{position:absolute;right:14px;bottom:14px;border:1px solid #ffffff55;background:#211813bf;color:#fff;padding:10px 12px;display:flex;align-items:center;gap:7px;font-size:10px;backdrop-filter:blur(8px);cursor:pointer}.inspiration-play:disabled{cursor:default}@media(max-width:700px){.inspiration-play b{font-size:16px}.inspiration-play-icon{width:54px;height:54px}}`}</style>
  </div>;
}
