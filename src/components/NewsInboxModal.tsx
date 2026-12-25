import { motion } from 'motion/react';
import { AlertTriangle, Check, Clock, Gift, Newspaper } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language } from '../game/i18n';
import {
  type NewsEntry,
  BETA_WARNING_NOTICE,
  OG_MATRIX_MAP_STYLE,
  OG_RESET_NEWS_ID,
  RESET_GIFT_MAP_STYLE,
  RESET_GIFT_RED_COLOR,
  formatGiftCountdown,
  getGiftRemainingMs,
  getVisibleNewsEntries,
  isNewsEntryExpired,
} from '../game/newsInbox';
import { gameAudio } from '../game/sound';
import { PolygonResourceIcon } from './AstralIcons';
import { UiIcon } from './MonolithIcons';
import { formatPolygonAmount } from './PolygonUi';
import { ScrollArea } from './ScrollArea';
import { PrismShardIcon } from './V4HubModal';

interface NewsInboxModalProps {
  claimedNewsIds: string[];
  lang: Language;
  onClaimReward: (entry: NewsEntry) => void;
  onEquipChristmasPack: () => void;
  onEquipOgMatrixPack?: () => void;
  onClose: () => void;
}

export function NewsInboxModal({
  claimedNewsIds,
  lang,
  onClaimReward,
  onEquipChristmasPack,
  onEquipOgMatrixPack,
  onClose,
}: NewsInboxModalProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const isFr = lang === 'fr';
  const claimedSet = new Set(claimedNewsIds);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const entries = getVisibleNewsEntries(claimedNewsIds, nowMs);

  return (
    <motion.div
      key="news-inbox-backdrop"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0E0E10]/45 safe-modal-backdrop p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={isFr ? 'Boîte des News' : 'News Inbox'}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, y: 16, scale: 0.975 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-2xl max-h-[90dvh] flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
      >
        <div className="h-1.5 w-full bg-[#0E0E10] shrink-0" />

        <header className="px-4 sm:px-6 py-3.5 border-b-[2.5px] border-[#0E0E10] bg-[#ECECE8] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-3">
            <span className="w-10 h-10 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] flex items-center justify-center shrink-0">
              <Newspaper size={18} strokeWidth={2.2} />
            </span>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-snug py-0.5">
                {isFr ? 'Boîte des News' : 'News Inbox'}
              </h2>
              <p className="text-[11px] font-mono text-[#52525B] leading-snug whitespace-normal">
                {isFr
                  ? 'Cadeaux temporaires et notes de mise à jour'
                  : 'Limited-time gifts and patch notes'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFr ? 'Fermer' : 'Close'}
            className="w-10 h-10 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <UiIcon kind="close" size={16} />
          </button>
        </header>

        <div className="px-4 sm:px-6 py-2.5 bg-[#FEF3C7] border-b-2 border-[#0E0E10] flex items-start gap-2.5 shrink-0">
          <AlertTriangle size={16} strokeWidth={2.5} className="text-[#B45309] shrink-0 mt-0.5" />
          <p className="text-[11px] font-mono font-bold text-[#78350F] leading-snug">
            {BETA_WARNING_NOTICE[lang]}
          </p>
        </div>

        <ScrollArea
          className="flex-1 min-h-0"
          contentClassName="p-4 sm:p-6 space-y-5"
          fadeColor="#F7F7F5"
        >
          {entries.map((entry) => {
            const hasRewards = Boolean(entry.rewards);
            const isClaimed = claimedSet.has(entry.id);
            const expired = isNewsEntryExpired(entry, nowMs);
            const remainingMs = getGiftRemainingMs(entry, nowMs);
            const title = isFr ? entry.titleFr : entry.titleEn;
            const summary = isFr ? entry.summaryFr : entry.summaryEn;
            const category = isFr ? entry.categoryFr : entry.categoryEn;
            const dateLabel = isFr ? entry.dateLabelFr : entry.dateLabelEn;
            const highlights = isFr ? entry.highlightsFr : entry.highlightsEn;

            if (hasRewards && entry.rewards) {
              return (
                <article
                  key={entry.id}
                  className="bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_4px_0_#0E0E10] overflow-hidden"
                >
                  <div
                    className="h-1.5 w-full border-b-2 border-[#0E0E10]"
                    style={{
                      background:
                        'linear-gradient(90deg, #B91C1C 0%, #B91C1C 50%, #15803D 50%, #15803D 100%)',
                    }}
                  />
                  <div className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[#52525B]">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-[#DC2626]">{category}</span>
                        <span aria-hidden="true">·</span>
                        <span>{dateLabel}</span>
                      </div>
                      {!isClaimed && !expired && (
                        <span className="flex items-center gap-1 font-bold text-[#B45309] tabular-nums">
                          <Clock size={12} />
                          <span>
                            {isFr
                              ? `Expire dans ${formatGiftCountdown(remainingMs, lang)}`
                              : `Expires in ${formatGiftCountdown(remainingMs, lang)}`}
                          </span>
                        </span>
                      )}
                      {isClaimed && (
                        <span className="flex items-center gap-1 font-bold text-[#15803D]">
                          <Check size={13} />
                          <span>{isFr ? 'Réclamé' : 'Claimed'}</span>
                        </span>
                      )}
                    </div>

                    <div className="space-y-1">
                      <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0E0E10]">
                        {title}
                      </h3>
                      <p className="text-xs sm:text-[13px] leading-relaxed text-[#3F3F46]">
                        {summary}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                      <div className="p-2.5 bg-[#FEFCE8] border-2 border-[#0E0E10] flex items-center gap-2.5">
                        <PolygonResourceIcon size={18} animate={false} />
                        <div className="min-w-0">
                          <div className="text-xs font-mono font-extrabold text-[#0E0E10] tabular-nums">
                            +{formatPolygonAmount(entry.rewards.polygons, lang)}
                          </div>
                          <div className="text-[10px] text-[#52525B] truncate">
                            {isFr ? 'Polygones' : 'Polygons'}
                          </div>
                        </div>
                      </div>
                      {entry.rewards.prismShards && entry.rewards.prismShards > 0 && (
                        <div className="p-2.5 bg-[#E0F2FE] border-2 border-[#0E0E10] flex items-center gap-2.5">
                          <PrismShardIcon className="w-5 h-5 shrink-0" />
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-extrabold text-[#0369A1] tabular-nums">
                              +{entry.rewards.prismShards}
                            </div>
                            <div className="text-[10px] text-[#0C4A6E] truncate">
                              {isFr ? 'Éclats de Prisme' : 'Prism Shards'}
                            </div>
                          </div>
                        </div>
                      )}
                      {entry.rewards.mapStyleId === OG_MATRIX_MAP_STYLE && (
                        <div className="p-2.5 bg-[#020805] border-2 border-[#00FF66] flex items-center gap-2.5">
                          <span
                            className="w-6 h-6 border border-[#00FF66] shrink-0"
                            style={{
                              background:
                                'linear-gradient(135deg, #020805 0%, #052E16 45%, #00FF66 100%)',
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-mono font-extrabold text-[#00FF66] truncate">
                              OG [GLITCH]
                            </div>
                            <div className="text-[10px] text-[#86EFAC] truncate">
                              {isFr ? 'Map + Skin + Glow + Titre' : 'Map + Skin + Glow + Title'}
                            </div>
                          </div>
                        </div>
                      )}
                      {entry.rewards.mapStyleId === RESET_GIFT_MAP_STYLE && (
                        <div className="p-2.5 bg-[#F0FDF4] border-2 border-[#0E0E10] flex items-center gap-2.5">
                          <span
                            className="w-6 h-6 border border-[#0E0E10] shrink-0"
                            style={{
                              background:
                                'linear-gradient(135deg, #DCE9F7 0%, #15803D 52%, #DC2626 100%)',
                            }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0E0E10] truncate">
                              {isFr ? 'Style Noël' : 'Christmas Map'}
                            </div>
                            <div className="text-[10px] text-[#52525B] truncate">
                              {isFr ? 'Sapins & cadeaux' : 'Pines & gifts'}
                            </div>
                          </div>
                        </div>
                      )}
                      {entry.rewards.tesseractColorId === RESET_GIFT_RED_COLOR && (
                        <div className="p-2.5 bg-[#FEF2F2] border-2 border-[#0E0E10] flex items-center gap-2.5">
                          <span
                            className="w-6 h-6 border border-[#0E0E10] shrink-0"
                            style={{ backgroundColor: '#DC2626' }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-[#0E0E10] truncate">
                              {isFr ? 'Tesseract Rouge' : 'Red Tesseract'}
                            </div>
                            <div className="text-[10px] text-[#52525B] truncate">
                              Vermilion Lacquer
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {!isClaimed && !expired ? (
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playUltimate();
                            onClaimReward(entry);
                          }}
                          className={`h-11 px-5 border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[1px] text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer ${
                            entry.id === OG_RESET_NEWS_ID
                              ? 'bg-[#052E16] hover:bg-[#064E3B] text-[#00FF66]'
                              : 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#FFFFFF]'
                          }`}
                        >
                          <Gift size={15} />
                          <span>
                            {entry.id === OG_RESET_NEWS_ID
                              ? isFr
                                ? 'Réclamer le Pack OG'
                                : 'Claim OG Pack'
                              : isFr
                                ? 'Réclamer le cadeau'
                                : 'Claim gift'}
                          </span>
                        </button>
                      ) : entry.id === OG_RESET_NEWS_ID && onEquipOgMatrixPack ? (
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playUiSelect();
                            onEquipOgMatrixPack();
                          }}
                          className="h-10 px-4 bg-[#020805] hover:bg-[#052E16] text-[#00FF66] border-2 border-[#00FF66] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-xs font-mono font-extrabold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>{isFr ? 'Équiper OG Matrix [GLITCH]' : 'Equip OG Matrix [GLITCH]'}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            gameAudio.playUiSelect();
                            onEquipChristmasPack();
                          }}
                          className="h-10 px-4 bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-xs font-extrabold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <span>{isFr ? 'Équiper Noël & Rouge' : 'Equip Christmas & Red'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={entry.id}
                className="pt-4 border-t border-[#0E0E10]/15 first:border-t-0 first:pt-0 space-y-2"
              >
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono text-[#52525B] tabular-nums">
                  <span>{dateLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#0E0E10]">{entry.version}</span>
                  <span aria-hidden="true">·</span>
                  <span>{category}</span>
                </div>
                <h3 className="text-[15px] font-extrabold tracking-tight text-[#0E0E10]">
                  {title}
                </h3>
                <p className="text-xs sm:text-[13px] leading-relaxed text-[#3F3F46]">
                  {summary}
                </p>
                <ul className="space-y-1 pt-0.5 text-xs text-[#27272A]">
                  {highlights.map((line) => (
                    <li key={line} className="flex items-start gap-2">
                      <span className="text-[#71717A] mt-[1px]" aria-hidden="true">
                        —
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </ScrollArea>
      </motion.div>
    </motion.div>
  );
}
