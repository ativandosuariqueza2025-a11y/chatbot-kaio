import React, { useEffect, useRef, useState } from "react";
import { Play, Pause } from "lucide-react";

interface AudioMessageProps {
  audioUrl: string;
  senderName: string;
  avatarUrl: string;
  time: string;
  onPlayAudio?: () => void;
  onAudioHalfway?: () => void;
  onAudioEnded?: () => void;
}

const SPEEDS: Array<{ value: 1 | 1.5 | 2; label: string }> = [
  { value: 1, label: "1×" },
  { value: 1.5, label: "1,5×" },
  { value: 2, label: "2×" },
];

const WAVEFORM_BARS = [
  65, 92, 58, 86, 95, 72, 82, 90, 66, 76, 16, 88, 96, 82, 74, 90, 62, 46, 72,
  84, 66, 76, 16, 82, 96, 72, 84, 90, 64, 76, 62, 72, 86, 96, 78, 58, 16, 16,
];

function formatSeconds(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
}

export const AudioMessage: React.FC<AudioMessageProps> = ({
  audioUrl,
  senderName,
  avatarUrl,
  time,
  onPlayAudio,
  onAudioHalfway,
  onAudioEnded,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastValidTimeRef = useRef(0);
  const isInternalSeekRef = useRef(false);
  const hasTriggeredHalfwayRef = useRef(false);
  const speedPreviewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [showSpeedPreview, setShowSpeedPreview] = useState(false);
  const [hasListened, setHasListened] = useState(false);
  const [hasCompleted, setHasCompleted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(14);
  const [useSyntheticAudio, setUseSyntheticAudio] = useState(
    !audioUrl || audioUrl === "#"
  );
  const [avatarError, setAvatarError] = useState(false);

  const currentSpeed = SPEEDS[speedIndex];

  useEffect(() => {
    return () => {
      if (speedPreviewTimeoutRef.current) {
        clearTimeout(speedPreviewTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = currentSpeed.value;
    }
  }, [currentSpeed.value]);

  useEffect(() => {
    if (!useSyntheticAudio || !isPlaying) return;

    const intervalMs = 100;
    const timer = setInterval(() => {
      setCurrentTime((prev) => {
        const next = prev + (intervalMs / 1000) * currentSpeed.value;
        if (!hasTriggeredHalfwayRef.current && duration > 0 && next >= duration * 0.5) {
          hasTriggeredHalfwayRef.current = true;
          onAudioHalfway?.();
        }
        if (next >= duration) {
          clearInterval(timer);
          setIsPlaying(false);
          if (!hasCompleted) {
            setHasCompleted(true);
            onAudioEnded?.();
          }
          return 0;
        }
        return next;
      });
    }, intervalMs);

    return () => clearInterval(timer);
  }, [useSyntheticAudio, isPlaying, duration, hasCompleted, onAudioHalfway, onAudioEnded, currentSpeed.value]);

  const togglePlay = () => {
    if (!hasListened) {
      setHasListened(true);
    }

    if (!isPlaying) {
      onPlayAudio?.();
    }

    if (useSyntheticAudio) {
      setIsPlaying((prev) => !prev);
      return;
    }

    const aud = audioRef.current;
    if (!aud) return;

    if (aud.paused || aud.ended) {
      if (aud.ended) {
        lastValidTimeRef.current = 0;
        isInternalSeekRef.current = true;
        aud.currentTime = 0;
      }
      aud.playbackRate = currentSpeed.value;
      aud
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          setUseSyntheticAudio(true);
          setIsPlaying(true);
        });
    } else {
      aud.pause();
      setIsPlaying(false);
    }
  };

  const handleCycleSpeed = () => {
    const nextIdx = (speedIndex + 1) % SPEEDS.length;
    setSpeedIndex(nextIdx);
    const nextSpeed = SPEEDS[nextIdx].value;

    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
    }

    if (!isPlaying) {
      setShowSpeedPreview(true);
      if (speedPreviewTimeoutRef.current) {
        clearTimeout(speedPreviewTimeoutRef.current);
      }
      speedPreviewTimeoutRef.current = setTimeout(() => {
        setShowSpeedPreview(false);
      }, 1800);
    }
  };

  const handleAudioSeeking = (e: React.SyntheticEvent<HTMLAudioElement>) => {
    const aud = e.currentTarget;
    if (isInternalSeekRef.current) return;

    if (Math.abs(aud.currentTime - lastValidTimeRef.current) > 0.6) {
      isInternalSeekRef.current = true;
      aud.currentTime = lastValidTimeRef.current;
    }
  };

  const handleAudioTimeUpdate = (e: React.SyntheticEvent<HTMLAudioElement>) => {
    const aud = e.currentTarget;
    const maxAllowedJump = Math.max(1.5, currentSpeed.value * 1.1);
    const delta = aud.currentTime - lastValidTimeRef.current;

    if (!isInternalSeekRef.current && (delta > maxAllowedJump || delta < -0.6)) {
      isInternalSeekRef.current = true;
      aud.currentTime = lastValidTimeRef.current;
      return;
    }

    if (aud.currentTime >= lastValidTimeRef.current) {
      lastValidTimeRef.current = aud.currentTime;
    }

    const effectiveDuration =
      aud.duration > 0 && isFinite(aud.duration) ? aud.duration : duration;

    if (
      !hasTriggeredHalfwayRef.current &&
      effectiveDuration > 0 &&
      aud.currentTime >= effectiveDuration * 0.5
    ) {
      hasTriggeredHalfwayRef.current = true;
      onAudioHalfway?.();
    }

    setCurrentTime(aud.currentTime);
  };

  const progressPct =
    duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const showSpeedBadge = isPlaying || showSpeedPreview;

  return (
    <div className="bg-white rounded-2xl rounded-tl-sm px-3.5 pt-3 pb-2 shadow-2xs w-[305px] sm:w-[335px] max-w-full border border-black/5">
      {!useSyntheticAudio && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (d && isFinite(d) && d > 0) setDuration(d);
          }}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            if (d && isFinite(d) && d > 0) setDuration(d);
          }}
          onSeeking={handleAudioSeeking}
          onSeeked={() => {
            isInternalSeekRef.current = false;
          }}
          onTimeUpdate={handleAudioTimeUpdate}
          onEnded={(e) => {
            const aud = e.currentTarget;
            if (aud.duration && aud.duration > 2 && lastValidTimeRef.current < aud.duration - 2.5) {
              isInternalSeekRef.current = true;
              aud.currentTime = lastValidTimeRef.current;
              aud.play().catch(() => {});
              return;
            }
            setIsPlaying(false);
            setShowSpeedPreview(false);
            lastValidTimeRef.current = 0;
            setCurrentTime(0);
            if (!hasCompleted) {
              setHasCompleted(true);
              onAudioEnded?.();
            }
          }}
          onError={() => setUseSyntheticAudio(true)}
        />
      )}

      {/* Top main row: Play button + Waveform + Avatar / Speed Control */}
      <div className="flex items-start gap-2.5">
        {/* Play / Pause Button */}
        <button
          type="button"
          onClick={togglePlay}
          className="w-8 h-8 mt-0.5 flex items-center justify-center shrink-0 text-[#667075] hover:text-[#4a5256] transition-colors cursor-pointer"
          aria-label={isPlaying ? "Pausar áudio" : "Reproduzir áudio"}
        >
          {isPlaying ? (
            <Pause className="w-6 h-6 fill-current" />
          ) : (
            <Play className="w-6 h-6 fill-current ml-0.5" />
          )}
        </button>

        {/* Waveform & Duration */}
        <div className="flex-1 flex flex-col min-w-0 pt-1">
          <div className="relative flex items-center w-full h-7">
            {/* Waveform bars */}
            <div className="w-full flex items-center justify-between gap-[2px] h-6 px-1 pointer-events-none">
              {WAVEFORM_BARS.map((heightPct, idx) => {
                const barPct = (idx / (WAVEFORM_BARS.length - 1)) * 100;
                const isPlayed = hasListened && barPct <= progressPct;
                return (
                  <span
                    key={idx}
                    className={`w-[2.5px] rounded-full transition-colors duration-100 ${
                      isPlayed ? "bg-[#34b7f1]" : "bg-[#b4b9bc]"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                );
              })}
            </div>

            {/* Scrubber Dot (read-only): Green (#1daa61) before listening, WhatsApp Blue (#34b7f1) after clicking/listening */}
            <div
              className={`absolute w-3.5 h-3.5 rounded-full pointer-events-none transition-colors duration-150 z-10 ${
                hasListened ? "bg-[#34b7f1]" : "bg-[#1daa61]"
              }`}
              style={{
                left: `calc(${progressPct}% - ${(progressPct / 100) * 14}px)`,
              }}
            />
          </div>

          {/* Duration text directly below waveform */}
          <span className="text-[12px] text-[#667781] leading-none mt-1 pl-0.5">
            {isPlaying || currentTime > 0
              ? formatSeconds(currentTime)
              : formatSeconds(duration)}
          </span>
        </div>

        {/* Circular Profile Avatar / WhatsApp Speed Toggle (1x -> 1,5x -> 2x) */}
        <button
          type="button"
          onClick={handleCycleSpeed}
          title={`Velocidade: ${currentSpeed.label} (clique para acelerar)`}
          aria-label={`Velocidade de reprodução ${currentSpeed.label}`}
          className="relative w-12 h-12 shrink-0 ml-1 flex items-center justify-center rounded-full cursor-pointer focus:outline-none select-none"
        >
          {showSpeedBadge ? (
            <span className="w-11 h-7 rounded-full bg-[#54656f] hover:bg-[#3b4a54] active:scale-95 text-white text-[12px] font-semibold tracking-tight flex items-center justify-center shadow-2xs transition-all">
              {currentSpeed.label}
            </span>
          ) : (
            <>
              {avatarUrl && !avatarError ? (
                <img
                  src={avatarUrl}
                  alt={senderName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarError(true)}
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-[#0f5c45] text-white flex items-center justify-center font-bold text-sm select-none">
                  KM
                </div>
              )}

              {/* WhatsApp Microphone icon on bottom-left of avatar (green before listening, blue after) */}
              <span
                className={`absolute -bottom-0.5 -left-1.5 flex items-center justify-center transition-colors duration-150 ${
                  hasListened ? "text-[#34b7f1]" : "text-[#1daa61]"
                }`}
              >
                <svg
                  viewBox="0 0 19 26"
                  className="w-4 h-5 drop-shadow-[0_0_2px_#ffffff]"
                  fill="currentColor"
                >
                  <path
                    stroke="#ffffff"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9.5 15.5c2.21 0 4-1.79 4-4V5.5c0-2.21-1.79-4-4-4s-4 1.79-4 4v6c0 2.21 1.79 4 4 4zm6.5-4c0 3.53-2.61 6.43-6 6.92V22h-1v-3.58c-3.39-.49-6-3.39-6-6.92h1.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5H16z"
                  />
                  <path d="M9.5 15.5c2.21 0 4-1.79 4-4V5.5c0-2.21-1.79-4-4-4s-4 1.79-4 4v6c0 2.21 1.79 4 4 4zm6.5-4c0 3.53-2.61 6.43-6 6.92V22h-1v-3.58c-3.39-.49-6-3.39-6-6.92h1.5c0 3.04 2.46 5.5 5.5 5.5s5.5-2.46 5.5-5.5H16z" />
                </svg>
              </span>
            </>
          )}
        </button>
      </div>

      {/* Bottom Row: Timestamp on right */}
      <div className="flex items-center justify-end mt-1 pt-0.5">
        <span className="text-[11px] text-[#667781] leading-none">{time}</span>
      </div>
    </div>
  );
};
