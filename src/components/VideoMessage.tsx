import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, VolumeX, Loader2 } from "lucide-react";
import Hls from "hls.js";
import { demuxMp4Video, DemuxedTrack } from "../utils/mp4Demuxer";
import {
  getCachedVideoUrl,
  onVideoCached,
  preloadVideoImmediate,
} from "../utils/videoCache";

interface VideoMessageProps {
  mp4Url: string;
  hlsUrl?: string;
  mp3Url: string;
  posterUrl: string;
  previewUrl?: string;
  label: string;
  time: string;
  onVideoHalfway?: () => void;
  onVideoEnded: () => void;
  onUnmuteClick?: () => void;
}

const SPEEDS: Array<1 | 1.5 | 2> = [1, 1.5, 2];

function hasWebCodecsSupport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.VideoDecoder !== "undefined" &&
    typeof window.EncodedVideoChunk !== "undefined"
  );
}

export const VideoMessage: React.FC<VideoMessageProps> = ({
  mp4Url,
  hlsUrl,
  posterUrl,
  previewUrl,
  label,
  time,
  onVideoHalfway,
  onVideoEnded,
  onUnmuteClick,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewDecoderRef = useRef<VideoDecoder | null>(null);
  const previewFramesRef = useRef<VideoFrame[]>([]);
  const previewRafRef = useRef<number | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const hasPreviewFrameRef = useRef(false);
  const hasTriggeredHalfwayRef = useRef(false);
  const hasCompletedRef = useRef(false);
  const isVisibleRef = useRef(true);
  const speedRef = useRef<1 | 1.5 | 2>(1);
  const hasStartedRef = useRef(false);
  const bufferingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [resolvedSrc, setResolvedSrc] = useState<string | null>(() =>
    hlsUrl ? null : getCachedVideoUrl(mp4Url)
  );
  const [hasStarted, setHasStarted] = useState(false);
  const [hasPreviewFrame, setHasPreviewFrame] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [speed, setSpeed] = useState<1 | 1.5 | 2>(1);

  // Anexa stream HLS adaptativo (Cloudflare Stream) com pré-buffer generoso para 1x, 1.5x e 2x
  useEffect(() => {
    if (!hlsUrl) return;
    const vid = videoRef.current;
    if (!vid) return;

    const isIOS =
      typeof navigator !== "undefined" &&
      /iPad|iPhone|iPod/.test(navigator.userAgent);
    const hasNativeHls = Boolean(
      vid.canPlayType("application/vnd.apple.mpegurl")
    );

    // No iOS, o HLS nativo da Apple usa decodificação de hardware direta com máxima fluidez
    if (isIOS && hasNativeHls) {
      setResolvedSrc(hlsUrl);
      return;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        startLevel: -1,
        capLevelToPlayerSize: true,
        maxBufferLength: 45,
        maxMaxBufferLength: 90,
        backBufferLength: 30,
        autoStartLoad: true,
      });
      hlsRef.current = hls;
      hls.loadSource(hlsUrl);
      hls.attachMedia(vid);

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data.fatal) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
          hls.startLoad();
        } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
          hls.recoverMediaError();
        } else {
          // Fallback para MP4 local se HLS falhar fatalmente
          hls.destroy();
          hlsRef.current = null;
          setResolvedSrc(mp4Url);
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    }

    if (hasNativeHls) {
      setResolvedSrc(hlsUrl);
    } else {
      setResolvedSrc(mp4Url);
    }
  }, [hlsUrl, mp4Url]);

  // Para vídeos MP4 (sem HLS), pré-carrega em Blob na RAM para tocar sem travar em 1x, 1.5x e 2x
  useEffect(() => {
    if (hlsUrl) return;

    const cached = getCachedVideoUrl(mp4Url);
    if (cached) {
      if (!hasStartedRef.current) {
        setResolvedSrc(cached);
      }
      return;
    }

    const unsub = onVideoCached(mp4Url, (blobUrl) => {
      if (!hasStartedRef.current) {
        setResolvedSrc(blobUrl);
      }
    });
    void preloadVideoImmediate(mp4Url);
    return unsub;
  }, [mp4Url, hlsUrl]);

  const applyPlaybackRate = (vid: HTMLVideoElement, rate: 1 | 1.5 | 2) => {
    const pitchVid = vid as HTMLVideoElement & {
      preservesPitch?: boolean;
      webkitPreservesPitch?: boolean;
      mozPreservesPitch?: boolean;
    };
    if (pitchVid.preservesPitch === false) pitchVid.preservesPitch = true;
    if (pitchVid.webkitPreservesPitch === false) pitchVid.webkitPreservesPitch = true;
    if (pitchVid.mozPreservesPitch === false) pitchVid.mozPreservesPitch = true;
    if (vid.defaultPlaybackRate !== rate) vid.defaultPlaybackRate = rate;
    if (vid.playbackRate !== rate) vid.playbackRate = rate;
  };

  const clearBuffering = () => {
    if (bufferingTimerRef.current) {
      clearTimeout(bufferingTimerRef.current);
      bufferingTimerRef.current = null;
    }
    setIsBuffering(false);
  };

  const scheduleShowBuffering = (delayMs = 350) => {
    if (bufferingTimerRef.current) return;
    bufferingTimerRef.current = setTimeout(() => {
      bufferingTimerRef.current = null;
      const vid = videoRef.current;
      if (vid && !vid.paused && !vid.ended && vid.readyState < 3) {
        setIsBuffering(true);
      }
    }, delayMs);
  };

  useEffect(() => {
    return () => {
      if (bufferingTimerRef.current) {
        clearTimeout(bufferingTimerRef.current);
        bufferingTimerRef.current = null;
      }
    };
  }, []);

  const markVideoCompleted = () => {
    if (hasCompletedRef.current) return;
    hasCompletedRef.current = true;
    onVideoEnded();
  };

  const clearPreviewFrames = () => {
    for (const f of previewFramesRef.current) {
      try {
        f.close();
      } catch {
        // ignore
      }
    }
    previewFramesRef.current = [];
  };

  const stopPreviewLoop = () => {
    if (previewAbortRef.current) {
      previewAbortRef.current.abort();
      previewAbortRef.current = null;
    }
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    clearPreviewFrames();
    if (previewDecoderRef.current) {
      try {
        if (previewDecoderRef.current.state !== "closed") {
          previewDecoderRef.current.close();
        }
      } catch {
        // ignore
      }
      previewDecoderRef.current = null;
    }
  };

  // Observa se o cartão do vídeo está visível na tela para pausar a decodificação do preview quando fora de vista
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Preview mudo leve (~250KB, 5s) em loop via Canvas (WebCodecs) ANTES do clique — nunca abre tela cheia sozinho nem pesa no celular
  useEffect(() => {
    if (hasStarted || !previewUrl || !hasWebCodecsSupport()) return;

    let cancelled = false;
    const controller = new AbortController();
    previewAbortRef.current = controller;

    let track: DemuxedTrack | null = null;
    let sampleIdx = 0;
    let loopStartPerfMs = 0;
    let lastTickMs = 0;

    const startDecoder = async (t: DemuxedTrack) => {
      const config: VideoDecoderConfig = {
        codec: t.codec,
        codedWidth: t.codedWidth,
        codedHeight: t.codedHeight,
        description: t.description,
        optimizeForLatency: true,
      };
      try {
        const support = await VideoDecoder.isConfigSupported(config);
        if (!support.supported || cancelled) return;
      } catch {
        return;
      }

      const decoder = new VideoDecoder({
        output: (frame: VideoFrame) => {
          if (cancelled) {
            frame.close();
            return;
          }
          const q = previewFramesRef.current;
          // Limita fila de frames para evitar acúmulo de memória
          if (q.length >= 6) {
            const dropped = q.shift();
            dropped?.close();
          }
          q.push(frame);
        },
        error: () => {
          stopPreviewLoop();
        },
      });

      decoder.configure(config);
      previewDecoderRef.current = decoder;
      sampleIdx = 0;
      loopStartPerfMs = performance.now();
      lastTickMs = loopStartPerfMs;

      const durationUs = Math.max(t.durationSec * 1_000_000, 1_000_000);

      const tick = (nowMs: number) => {
        if (cancelled) return;
        const dec = previewDecoderRef.current;
        if (!dec || dec.state !== "configured") return;

        // Pausa trabalho quando a aba está oculta ou vídeo fora da tela
        if (document.hidden || !isVisibleRef.current) {
          loopStartPerfMs += nowMs - lastTickMs;
          lastTickMs = nowMs;
          previewRafRef.current = requestAnimationFrame(tick);
          return;
        }
        lastTickMs = nowMs;

        let elapsedUs = (nowMs - loopStartPerfMs) * 1000;
        if (elapsedUs >= durationUs) {
          // Reseta o decoder de forma limpa ao reiniciar o loop para evitar travamentos em GPU mobile
          try {
            dec.reset();
            dec.configure(config);
          } catch {
            stopPreviewLoop();
            return;
          }
          clearPreviewFrames();
          loopStartPerfMs = nowMs;
          elapsedUs = 0;
          sampleIdx = 0;
        }

        while (
          sampleIdx < t.samples.length &&
          previewFramesRef.current.length + dec.decodeQueueSize < 4
        ) {
          const s = t.samples[sampleIdx];
          if (s.dtsUs > elapsedUs + 350_000 && previewFramesRef.current.length >= 1) {
            break;
          }
          const data = new Uint8Array(t.buffer, s.offset, s.size);
          try {
            dec.decode(
              new EncodedVideoChunk({
                type: s.isKey ? "key" : "delta",
                timestamp: s.ptsUs,
                duration: s.durationUs,
                data,
              })
            );
          } catch {
            stopPreviewLoop();
            return;
          }
          sampleIdx++;
        }

        const q = previewFramesRef.current;
        let frameToDraw: VideoFrame | null = null;
        while (q.length > 0 && q[0].timestamp <= elapsedUs + 35_000) {
          const next = q.shift()!;
          if (frameToDraw) frameToDraw.close();
          frameToDraw = next;
        }

        if (frameToDraw) {
          const canvas = previewCanvasRef.current;
          if (canvas) {
            const w = frameToDraw.displayWidth || frameToDraw.codedWidth || t.codedWidth;
            const h = frameToDraw.displayHeight || frameToDraw.codedHeight || t.codedHeight;
            if (canvas.width !== w || canvas.height !== h) {
              canvas.width = w;
              canvas.height = h;
            }
            const ctx = canvas.getContext("2d", { alpha: false });
            if (ctx) {
              ctx.drawImage(frameToDraw, 0, 0, w, h);
              if (!hasPreviewFrameRef.current) {
                hasPreviewFrameRef.current = true;
                setHasPreviewFrame(true);
              }
            }
          }
          frameToDraw.close();
        }

        previewRafRef.current = requestAnimationFrame(tick);
      };

      previewRafRef.current = requestAnimationFrame(tick);
    };

    fetch(previewUrl, { signal: controller.signal })
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((buf) => {
        if (!buf || cancelled) return;
        track = demuxMp4Video(buf);
        if (!cancelled && track) {
          startDecoder(track);
        }
      })
      .catch(() => {
        // Mantém a imagem de capa silenciosamente caso o preview seja abortado ou não carregue
      });

    return () => {
      cancelled = true;
      track = null;
      stopPreviewLoop();
    };
  }, [hasStarted, previewUrl]);

  const handleStartClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    // Interrompe imediatamente o preview e libera toda memória/rede para o vídeo real
    stopPreviewLoop();
    hasStartedRef.current = true;
    const vid = videoRef.current;
    if (vid && !hlsRef.current) {
      const targetSrc = hlsUrl
        ? resolvedSrc ?? hlsUrl
        : getCachedVideoUrl(mp4Url) ?? mp4Url;
      if (vid.getAttribute("src") !== targetSrc) {
        vid.src = targetSrc;
        setResolvedSrc(targetSrc);
      }
    }

    const needsBuffer = !vid || vid.readyState < 3;
    setHasStarted(true);
    if (needsBuffer) {
      scheduleShowBuffering(250);
    } else {
      clearBuffering();
    }
    onUnmuteClick?.();

    if (vid) {
      vid.muted = false;
      applyPlaybackRate(vid, speedRef.current);
      if (vid.currentTime > 0.1) {
        try {
          vid.currentTime = 0;
        } catch {
          // Ignore if metadata not loaded yet
        }
      }
      vid
        .play()
        .then(() => {
          applyPlaybackRate(vid, speedRef.current);
          setIsPlaying(true);
          if (vid.readyState >= 3) {
            clearBuffering();
          }
        })
        .catch(() => {
          setIsPlaying(false);
          clearBuffering();
        });
    }
  };

  const togglePlayPause = (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    e?.stopPropagation();

    const vid = videoRef.current;
    if (!vid) return;

    // Se ainda está carregando o buffer inicial, não cancelar o play com um toque acidental
    if (isBuffering && !vid.paused) return;

    if (vid.paused || vid.ended) {
      if (vid.ended) {
        vid.currentTime = 0;
      }
      vid.muted = false;
      applyPlaybackRate(vid, speedRef.current);
      if (vid.readyState < 3) {
        scheduleShowBuffering(250);
      }
      vid
        .play()
        .then(() => {
          applyPlaybackRate(vid, speedRef.current);
          setIsPlaying(true);
        })
        .catch(() => {
          setIsPlaying(false);
          clearBuffering();
        });
    } else {
      vid.pause();
      setIsPlaying(false);
      clearBuffering();
    }
  };

  const handleSpeedChange = (newSpeed: 1 | 1.5 | 2) => {
    speedRef.current = newSpeed;
    setSpeed(newSpeed);
    if (videoRef.current) {
      applyPlaybackRate(videoRef.current, newSpeed);
    }
  };

  const handleTimeUpdate = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    if (!hasStarted) return;
    const vid = e.currentTarget;
    if (!vid.paused && vid.readyState >= 3) {
      clearBuffering();
    }
    if (!vid.duration || !isFinite(vid.duration)) return;

    if (
      !hasTriggeredHalfwayRef.current &&
      vid.currentTime >= vid.duration * 0.5
    ) {
      hasTriggeredHalfwayRef.current = true;
      onVideoHalfway?.();
    }

    const endMargin = Math.max(0.35, speedRef.current * 0.3);
    if (vid.duration > 2 && vid.currentTime >= vid.duration - endMargin) {
      markVideoCompleted();
    }
  };

  const handleEnded = () => {
    if (!hasStarted) return;
    setIsPlaying(false);
    clearBuffering();
    markVideoCompleted();
  };

  return (
    <div
      ref={containerRef}
      className="bg-white rounded-2xl rounded-tl-sm p-1.5 shadow-sm max-w-[260px] sm:max-w-[275px] border border-black/5"
    >
      <div
        className="relative w-full aspect-[9/16] rounded-xl overflow-hidden bg-[#0a2e23] select-none"
        onContextMenu={(e) => e.preventDefault()}
      >
        {/* Player nativo (Cloudflare Stream HLS ou Blob em RAM) — NUNCA faz autoplay; só inicia no clique */}
        <video
          ref={videoRef}
          src={hlsRef.current ? undefined : (resolvedSrc ?? undefined)}
          poster={posterUrl}
          preload={hlsUrl || resolvedSrc ? "auto" : "none"}
          playsInline
          disablePictureInPicture
          controls={false}
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleEnded}
          onWaiting={() => {
            if (hasStarted) scheduleShowBuffering(350);
          }}
          onPlaying={(e) => {
            if (hasStarted) {
              applyPlaybackRate(e.currentTarget, speedRef.current);
              setIsPlaying(true);
              clearBuffering();
            }
          }}
          onCanPlay={() => {
            if (hasStarted) clearBuffering();
          }}
          onCanPlayThrough={() => {
            if (hasStarted) clearBuffering();
          }}
          onPlay={(e) => {
            if (hasStarted) {
              applyPlaybackRate(e.currentTarget, speedRef.current);
              setIsPlaying(true);
            }
          }}
          onPause={(e) => {
            if (!hasStarted) return;
            setIsPlaying(false);
            clearBuffering();
            const vid = e.currentTarget;
            if (
              vid.duration > 2 &&
              isFinite(vid.duration) &&
              vid.currentTime >= vid.duration - 0.55
            ) {
              markVideoCompleted();
            }
          }}
          onError={() => {
            setIsPlaying(false);
            clearBuffering();
          }}
          onClick={hasStarted ? togglePlayPause : undefined}
          className={`w-full h-full object-cover cursor-pointer block ${
            hasStarted ? "opacity-100" : "opacity-0 pointer-events-none absolute inset-0"
          }`}
        />

        {/* Indicador discreto de carregamento enquanto o vídeo faz buffer */}
        {hasStarted && isBuffering && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-10 bg-black/20">
            <div className="w-11 h-11 rounded-full bg-black/60 flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-white animate-spin" />
            </div>
          </div>
        )}

        {/* Botão discreto para retomar caso o vídeo seja pausado após iniciar */}
        {hasStarted && !isPlaying && !isBuffering && (
          <button
            type="button"
            onClick={togglePlayPause}
            aria-label="Continuar assistindo vídeo"
            className="absolute inset-0 flex items-center justify-center cursor-pointer z-10"
          >
            <div className="w-12 h-12 rounded-full bg-black/55 flex items-center justify-center border border-white/75 shadow-md">
              <Play className="w-5 h-5 text-white fill-white ml-0.5" />
            </div>
          </button>
        )}

        {/* Preview mudo leve via Canvas antes do clique (nunca abre tela cheia sozinho) */}
        {!hasStarted && (
          <>
            <canvas
              ref={previewCanvasRef}
              className="w-full h-full object-cover pointer-events-none select-none block"
            />
            {!hasPreviewFrame && posterUrl && (
              <img
                src={posterUrl}
                alt={label}
                className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
              />
            )}

            {/* Overlay verde semitransparente */}
            <button
              type="button"
              onClick={handleStartClick}
              aria-label="Seu vídeo já começou. Clique para assistir com som"
              className="absolute inset-0 w-full h-full flex flex-col items-center justify-center p-4 text-center cursor-pointer z-20 bg-[#0f5c45]/60 hover:bg-[#0f5c45]/50 transition-colors"
            >
              <div className="bg-[#0f5c45]/90 border border-white/30 rounded-2xl px-4 py-3.5 shadow-lg flex flex-col items-center gap-2 max-w-[215px]">
                <div className="w-11 h-11 rounded-full bg-white/15 flex items-center justify-center border border-white/30">
                  <VolumeX className="w-6 h-6 text-white" />
                </div>
                <p className="text-white font-bold text-sm leading-snug">
                  Seu vídeo já começou 🔇
                </p>
                <p className="text-emerald-100 text-xs font-medium leading-snug">
                  Clique para assistir com som
                </p>
              </div>
            </button>
          </>
        )}
      </div>

      {/* Controles e horário abaixo do vídeo */}
      <div className="flex items-center justify-between gap-2 pt-1.5 px-1">
        {hasStarted ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlayPause}
              className="flex items-center gap-1 px-2 py-1 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-800 text-[11px] font-semibold transition-colors cursor-pointer"
              aria-label={isPlaying ? "Pausar vídeo" : "Reproduzir vídeo"}
            >
              {isPlaying ? (
                <>
                  <Pause className="w-3 h-3 fill-current" />
                  <span>Pausar</span>
                </>
              ) : (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span>Play</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1">
              {SPEEDS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSpeedChange(s)}
                  className={`px-1.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    speed === s
                      ? "bg-[#0f5c45] text-white"
                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                  }`}
                >
                  {s}×
                </button>
              ))}
            </div>
          </div>
        ) : (
          <span />
        )}

        <span className="text-[11px] text-gray-500 leading-none shrink-0">{time}</span>
      </div>
    </div>
  );
};
