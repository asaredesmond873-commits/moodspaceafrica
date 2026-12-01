import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Film,
  Lock,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { uploadChallengeVideo } from '../services/challengeService';
import { CHALLENGE_LIMITS, SUBSCRIPTION_PLANS, type ChallengeVideo } from '../types';
import {
  formatDurationSeconds,
  formatFileSizeMb,
  validateChallengeVideoFile,
  type ChallengeRoundInfo,
  type ValidatedVideoMeta,
} from '../utils/challengeMedia';

interface VideoUploadModalProps {
  round: ChallengeRoundInfo;
  userTotalPostsCount: number;
  hasCreatorPass: boolean;
  isAdmin: boolean;
  onOpenSubscribe: () => void;
  onClose: () => void;
  onUploaded: (video: ChallengeVideo) => void;
}

export function VideoUploadModal({
  round,
  userTotalPostsCount,
  hasCreatorPass,
  isAdmin,
  onOpenSubscribe,
  onClose,
  onUploaded,
}: VideoUploadModalProps) {
  const { profile, signInWithGoogle } = useAuth();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [meta, setMeta] = useState<ValidatedVideoMeta | null>(null);
  const [validating, setValidating] = useState(false);
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressStage, setProgressStage] = useState('');

  const hasPremiumAccess = hasCreatorPass || isAdmin;
  const hitFreeLimit = !hasPremiumAccess && userTotalPostsCount >= SUBSCRIPTION_PLANS.FREE_POST_LIMIT;
  const remainingFreePosts = Math.max(0, SUBSCRIPTION_PLANS.FREE_POST_LIMIT - userTotalPostsCount);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    setError(null);
    setMeta(null);
    setFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl('');
    }
    if (!picked) return;

    setValidating(true);
    try {
      const checked = await validateChallengeVideoFile(picked);
      setFile(picked);
      setMeta(checked);
      setPreviewUrl(URL.createObjectURL(picked));
      if (!title.trim()) {
        const cleanName = picked.name
          .replace(/\.[^/.]+$/, '')
          .replace(/[_-]+/g, ' ')
          .slice(0, 80);
        if (cleanName) setTitle(cleanName);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Video validation failed.');
    } finally {
      setValidating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (hitFreeLimit) {
      setError('2 free posts used. Subscribe to continue posting.');
      return;
    }

    let activeProfile = profile;
    if (!activeProfile) {
      activeProfile = await signInWithGoogle();
      if (!activeProfile) return;
    }

    if (!file || !meta) {
      setError('Select a valid 30s to 90s video under 15 MB first.');
      return;
    }

    const finalTitle =
      title.trim() ||
      file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 80) ||
      'African Story';

    setUploading(true);
    setProgress(5);
    setProgressStage('Starting upload...');
    try {
      const created = await uploadChallengeVideo(
        round.roundId,
        activeProfile,
        file,
        meta,
        finalTitle,
        '',
        (pct, stage) => {
          setProgress(pct);
          setProgressStage(stage);
        },
        {
          priorTotalPosts: userTotalPostsCount,
          isPremiumOrAdmin: hasPremiumAccess,
        }
      );
      onUploaded(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
      setUploading(false);
    }
  };

  const accessBadgeText = isAdmin
    ? 'Admin · Unlimited Posting'
    : hasCreatorPass
      ? 'Creator Pass · Unlimited'
      : hitFreeLimit
        ? '2 of 2 Free Posts Used'
        : `Free Post ${Math.min(2, userTotalPostsCount + 1)} of 2`;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0C2340]/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="video-upload-title"
    >
      <div className="w-full sm:max-w-lg bg-white border border-[#CFE4F7] rounded-t-2xl sm:rounded-2xl text-[#0C2340] max-h-[92dvh] overflow-y-auto shadow-2xl">
        <div className="sticky top-0 z-10 bg-white px-5 py-4 border-b border-[#CFE4F7] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#E0F2FE] border border-[#BAE6FD] flex items-center justify-center text-[#0284C7]">
              <Video className="w-4 h-4" />
            </div>
            <div>
              <h2 id="video-upload-title" className="font-display text-base font-bold text-[#0C2340]">
                Upload Story ({round.label})
              </h2>
              <p className="text-xs text-[#4A6684]">Share a 30s–90s African video story</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            aria-label="Close upload modal"
            className="w-11 h-11 flex items-center justify-center rounded-lg text-[#4A6684] hover:text-[#0C2340] hover:bg-[#F4F9FF] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#4A6684] bg-[#F4F9FF] border border-[#CFE4F7] rounded-xl px-3.5 py-2.5">
            <span className="font-semibold text-[#0369A1]">{accessBadgeText}</span>
            <span aria-hidden="true">·</span>
            <span>30s–90s</span>
            <span aria-hidden="true">·</span>
            <span>&lt;15 MB</span>
          </div>

          {hitFreeLimit ? (
            <div className="bg-[#F4F9FF] border border-[#CFE4F7] rounded-2xl p-5 space-y-4 text-center">
              <div className="w-11 h-11 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-[#0C2340]">
                  Creator Pass Required
                </h3>
                <p className="text-xs text-[#4A6684]">
                  2 free posts used. Subscribe to keep posting · GH₵20/mo (Ghana) · $2/mo (Outside Ghana)
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#4A6684] bg-white border border-[#CFE4F7] rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSubscribe();
                  }}
                  className="flex-[1.5] min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#0284C7] rounded-xl hover:bg-[#0369A1] cursor-pointer"
                >
                  Subscribe
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              {!hasPremiumAccess && (
                <p className="text-xs text-[#4A6684]">
                  {remainingFreePosts} free {remainingFreePosts === 1 ? 'post' : 'posts'} left before Creator Pass.
                </p>
              )}

              <label
                htmlFor="challenge-video-file"
                className={`block border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                  meta
                    ? 'border-[#0284C7] bg-[#E0F2FE]/50'
                    : 'border-[#A6D2F5] bg-[#F4F9FF] hover:border-[#0284C7]'
                }`}
              >
                <input
                  id="challenge-video-file"
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime,video/*"
                  onChange={(e) => void handleFileChange(e)}
                  disabled={uploading || validating}
                  className="sr-only"
                />
                {previewUrl && meta ? (
                  <div className="space-y-3">
                    <video
                      src={previewUrl}
                      controls
                      playsInline
                      className="w-full max-h-60 rounded-lg bg-black object-contain mx-auto"
                    />
                    <div className="flex items-center justify-center gap-4 text-xs font-medium text-[#0369A1]">
                      <span className="flex items-center gap-1">
                        <Film className="w-3.5 h-3.5" />
                        {formatDurationSeconds(meta.durationSeconds)}
                      </span>
                      <span>{formatFileSizeMb(meta.fileSizeBytes)}</span>
                      <span className="underline">Change video</span>
                    </div>
                  </div>
                ) : (
                  <div className="py-5 space-y-2">
                    <Upload className="w-8 h-8 text-[#0284C7] mx-auto" />
                    <p className="text-sm font-semibold text-[#0C2340]">
                      {validating ? 'Checking video...' : 'Choose Video'}
                    </p>
                    <p className="text-xs text-[#4A6684]">
                      MP4 / WebM · 30s–90s · &lt;15 MB
                    </p>
                  </div>
                )}
              </label>

              <div className="space-y-1.5">
                <label htmlFor="video-title" className="block text-xs font-semibold text-[#0C2340]">
                  Title
                </label>
                <input
                  id="video-title"
                  type="text"
                  maxLength={CHALLENGE_LIMITS.TITLE_MAX}
                  placeholder="Story title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={uploading}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-white border border-[#CFE4F7] rounded-xl text-base sm:text-sm text-[#0C2340] placeholder-[#7D99B5] focus:outline-none focus:border-[#0284C7]"
                  required
                />
              </div>

              {uploading && (
                <div className="space-y-1.5 bg-[#F4F9FF] border border-[#CFE4F7] rounded-xl p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#0C2340] font-medium">{progressStage}</span>
                    <span className="text-[#0284C7] font-bold tabular-nums">{progress}%</span>
                  </div>
                  <div className="h-2 bg-[#CFE4F7] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0284C7] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>
              )}

              {error && (
                <div className="flex items-start gap-2 text-xs font-medium text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={uploading}
                  className="flex-1 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-[#4A6684] bg-[#F4F9FF] border border-[#CFE4F7] rounded-xl hover:text-[#0C2340] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || validating || !meta}
                  className="flex-[1.5] min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#0284C7] rounded-xl hover:bg-[#0369A1] disabled:opacity-50 cursor-pointer"
                >
                  {uploading ? 'Uploading Video...' : 'Upload Story'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
