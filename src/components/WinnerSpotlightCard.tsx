import { useEffect, useRef, useState } from 'react';
import { Award, MapPin, PartyPopper, Pause, Play, Trophy } from 'lucide-react';
import { loadChallengeVideoChunks } from '../services/challengeService';
import type { ChallengeConfig, ChallengeVideo } from '../types';
import {
  computeCreatorSupportScore,
  getMonthlyPostCountByAuthor,
  loadCachedOrRemoteVideoUrl,
  MONTHLY_WIN_MIN_VIDEOS,
} from '../utils/challengeMedia';

interface WinnerSpotlightCardProps {
  config: ChallengeConfig;
  roundVideos: ChallengeVideo[];
  isAdmin: boolean;
  dataSaver: boolean;
  onSelectWinner: (video: ChallengeVideo) => Promise<void>;
}

const CONFETTI_PIECES = [
  { left: '8%', delay: '0s', color: '#0284C7' },
  { left: '18%', delay: '0.4s', color: '#7DD3FC' },
  { left: '29%', delay: '0.9s', color: '#38BDF8' },
  { left: '41%', delay: '0.2s', color: '#BAE6FD' },
  { left: '53%', delay: '1.1s', color: '#0369A1' },
  { left: '66%', delay: '0.6s', color: '#38BDF8' },
  { left: '78%', delay: '0.3s', color: '#0284C7' },
  { left: '90%', delay: '0.8s', color: '#7DD3FC' },
];

export function WinnerSpotlightCard({
  config,
  roundVideos,
  isAdmin,
  dataSaver,
  onSelectWinner,
}: WinnerSpotlightCardProps) {
  const [confettiOn, setConfettiOn] = useState(true);
  const [winnerVideoUrl, setWinnerVideoUrl] = useState<string>('');
  const [loadingVideo, setLoadingVideo] = useState(false);
  const [reelPlaying, setReelPlaying] = useState(true);
  const [pickingWinner, setPickingWinner] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    setWinnerVideoUrl('');
    if (!config.winnerVideoId || dataSaver) return;

    const matchingVideo = roundVideos.find((v) => v.id === config.winnerVideoId);
    const mimeType = matchingVideo?.mimeType || 'video/mp4';

    setLoadingVideo(true);
    loadCachedOrRemoteVideoUrl(config.winnerVideoId, mimeType, loadChallengeVideoChunks)
      .then((url) => {
        if (active) setWinnerVideoUrl(url);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingVideo(false);
      });

    return () => {
      active = false;
    };
  }, [config.winnerVideoId, dataSaver, roundVideos]);

  // Canvas fallback visual when no remote video clip is linked yet
  useEffect(() => {
    if (winnerVideoUrl) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let phase = 0;

    const drawFrame = () => {
      const w = canvas.width;
      const h = canvas.height;
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#0C2340');
      grad.addColorStop(0.6, '#0369A1');
      grad.addColorStop(1, '#0284C7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h * 0.43;
      for (let ring = 0; ring < 3; ring += 1) {
        const radius = 26 + ring * 14 + Math.sin(phase * 1.5 + ring) * 4;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          ring === 1 ? 'rgba(186, 230, 253, 0.7)' : 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      ctx.fillStyle = '#BAE6FD';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PREVIOUS WINNER', cx, h * 0.72);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText(config.winnerName || 'Ama Serwaa', cx, h * 0.82);

      ctx.fillStyle = '#7DD3FC';
      ctx.font = '600 11px sans-serif';
      ctx.fillText('Monthly Champion', cx, h * 0.91);

      if (reelPlaying) {
        phase += 0.04;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [winnerVideoUrl, reelPlaying, config.winnerName]);

  const handleLoadWinnerVideo = async () => {
    if (!config.winnerVideoId || loadingVideo) return;
    const matchingVideo = roundVideos.find((v) => v.id === config.winnerVideoId);
    setLoadingVideo(true);
    try {
      const url = await loadCachedOrRemoteVideoUrl(
        config.winnerVideoId,
        matchingVideo?.mimeType || 'video/mp4',
        loadChallengeVideoChunks
      );
      setWinnerVideoUrl(url);
    } finally {
      setLoadingVideo(false);
    }
  };

  const monthlyCounts = getMonthlyPostCountByAuthor(roundVideos);
  const sortedBySupport = [...roundVideos].sort((a, b) => {
    const aEligible = (monthlyCounts[a.authorId] ?? 0) >= MONTHLY_WIN_MIN_VIDEOS ? 1 : 0;
    const bEligible = (monthlyCounts[b.authorId] ?? 0) >= MONTHLY_WIN_MIN_VIDEOS ? 1 : 0;
    if (aEligible !== bEligible) return bEligible - aEligible;
    return computeCreatorSupportScore(b) - computeCreatorSupportScore(a);
  });

  return (
    <section
      aria-label="Previous round winner"
      className="relative overflow-hidden bg-white border border-[#CFE4F7] rounded-2xl p-4 sm:p-5"
    >
      {confettiOn && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {CONFETTI_PIECES.map((piece, idx) => (
            <span
              key={idx}
              className="animate-confetti-fall absolute top-0 w-2 h-2.5 rounded-xs"
              style={{
                left: piece.left,
                animationDelay: piece.delay,
                backgroundColor: piece.color,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative z-10 flex flex-col sm:flex-row gap-4 items-stretch">
        <div className="relative w-full sm:w-36 aspect-[9/12] sm:aspect-[3/4] rounded-xl overflow-hidden bg-[#0C2340] border border-[#CFE4F7] shrink-0">
          {winnerVideoUrl ? (
            <video
              src={winnerVideoUrl}
              poster={config.winnerThumbnailUrl || undefined}
              controls
              playsInline
              muted
              loop
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="relative w-full h-full">
              {config.winnerThumbnailUrl ? (
                <img
                  src={config.winnerThumbnailUrl}
                  alt={config.winnerTitle}
                  className="w-full h-full object-cover"
                />
              ) : (
                <canvas
                  ref={canvasRef}
                  width={220}
                  height={290}
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/75 to-transparent flex items-center justify-between">
                {config.winnerVideoId ? (
                  <button
                    type="button"
                    onClick={() => void handleLoadWinnerVideo()}
                    className="w-full min-h-[36px] px-2.5 py-1 text-xs font-semibold text-white bg-[#0284C7] hover:bg-[#0369A1] rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {loadingVideo ? 'Loading...' : 'Watch Story'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReelPlaying((p) => !p)}
                    aria-label={reelPlaying ? 'Pause winner highlight' : 'Play winner highlight'}
                    className="w-9 h-9 rounded-full bg-black/55 text-white flex items-center justify-center border border-white/25 cursor-pointer"
                  >
                    {reelPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col justify-between min-w-0 space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0284C7]">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>Previous Winner · {config.winnerRoundLabel || 'Last Month'}</span>
              </div>
              <button
                type="button"
                onClick={() => setConfettiOn((prev) => !prev)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#CFE4F7] bg-[#F4F9FF] text-[11px] font-medium text-[#4A6684] hover:text-[#0C2340] flex items-center gap-1 cursor-pointer"
              >
                <PartyPopper className="w-3.5 h-3.5 text-[#0284C7]" />
                {confettiOn ? 'Confetti On' : 'Celebrate'}
              </button>
            </div>

            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#0C2340] leading-snug">
                {config.winnerName || 'Ama Serwaa'}
              </h3>
              <p className="text-xs text-[#4A6684] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                <span>{config.winnerLocation || 'Africa'}</span>
              </p>
            </div>

            <p className="text-xs sm:text-sm text-[#1E3A5F] line-clamp-2">
              "{config.winnerTitle || 'Voices Along the Coast — Pan-African Rhythm'}"
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#CFE4F7]">
            <div className="flex items-center gap-2 text-xs">
              <Award className="w-4 h-4 text-[#0284C7]" />
              <span className="font-semibold text-[#0369A1]">Monthly Surprise Reward</span>
            </div>

            {isAdmin && sortedBySupport.length > 0 && (
              <button
                type="button"
                onClick={() => setPickingWinner((v) => !v)}
                className="min-h-[36px] px-3 py-1 text-xs font-semibold text-[#0369A1] bg-[#E0F2FE] border border-[#7DD3FC] rounded-lg hover:bg-[#BAE6FD] cursor-pointer"
              >
                {pickingWinner ? 'Hide Picker' : 'Pick Winner'}
              </button>
            )}
          </div>

          {isAdmin && pickingWinner && sortedBySupport.length > 0 && (
            <div className="bg-[#F4F9FF] border border-[#CFE4F7] rounded-xl p-2.5 space-y-1.5 max-h-44 overflow-y-auto">
              <p className="text-[11px] font-semibold text-[#4A6684]">
                Ranked by eligibility, votes &amp; engagement:
              </p>
              {sortedBySupport.slice(0, 12).map((v) => {
                const count = monthlyCounts[v.authorId] ?? 0;
                const eligible = count >= MONTHLY_WIN_MIN_VIDEOS;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!eligible}
                    onClick={() => {
                      if (!eligible) return;
                      setPickingWinner(false);
                      void onSelectWinner(v);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                      eligible
                        ? 'hover:bg-white border-transparent hover:border-[#CFE4F7] cursor-pointer'
                        : 'opacity-55 border-transparent cursor-not-allowed'
                    }`}
                  >
                    <span className="truncate text-[#0C2340] font-medium">
                      {v.authorName} — {v.title}
                    </span>
                    <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          eligible
                            ? 'bg-[#E0F2FE] text-[#0369A1]'
                            : 'bg-[#E6F2FC] text-[#4A6684]'
                        }`}
                      >
                        {eligible ? 'Eligible' : 'Not Eligible'}
                      </span>
                      <span className="text-[#0284C7] font-semibold">
                        {v.votesCount}v
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
