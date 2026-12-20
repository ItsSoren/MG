import { AnimatePresence, motion } from 'motion/react';
import { Dices, Eye, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Language, TranslationKey } from '../game/i18n';
import {
  type CosmeticCategory,
  ENCHANTMENT_COLORS,
  ENERGY_COLORS,
  TESSERACT_COLORS,
  TESSERACT_MATERIALS,
  getCompatLevelForMissionTier,
  getCosmeticPolygonCost,
  getEnchantmentColorDef,
  getEnergyColorDef,
  getTesseractColorDef,
  getTesseractMaterialDef,
  getUnlockKey,
  getUnlockTierForLevel,
  isCosmeticOwned,
} from '../game/progression';
import { CUSTOM_MAP_STYLES, MAP_STYLES, getMapStyleDef } from '../game/mapStyles';
import { gameAudio } from '../game/sound';
import type { MapStyleId, PlayerProgressionStore } from '../game/types';
import { PolygonResourceIcon } from './AstralIcons';
import { UiIcon } from './MonolithIcons';
import {
  LOCKED_HATCH_STYLE,
  PolygonBadge,
  PurchaseStateCornerGlyph,
  type PurchaseVisualState,
  formatPolygonAmount,
  getPurchaseSurfaceClasses,
} from './PolygonUi';
import { NotifyBadge, ScrollArea } from './ScrollArea';

export type CubeStudioTab = 'hue' | 'material' | 'energy' | 'aura' | 'style';

function CubeSpecimenPreview({
  hullCss,
  materialGradient,
  materialTransparent,
  energyPrimary,
  energySecondary,
  enchantEnabled,
  enchantGradient,
}: {
  hullCss: string;
  materialGradient: string;
  materialTransparent: boolean;
  energyPrimary: string;
  energySecondary: string;
  enchantEnabled: boolean;
  enchantGradient: string;
}) {
  return (
    <div className="relative w-14 h-14 border-[2.5px] border-[#0E0E10] bg-[#18181B] flex items-center justify-center shrink-0 overflow-hidden shadow-[0_3px_0_#0E0E10]">
      <div
        className="absolute inset-0 opacity-65"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${energyPrimary} 0%, ${energySecondary}55 48%, transparent 78%)`,
        }}
      />
      <div
        className={`relative w-9 h-9 border-2 border-[#0E0E10] flex items-center justify-center ${
          enchantEnabled ? 'enchant-swatch-glint' : ''
        }`}
        style={{
          backgroundColor: hullCss,
          opacity: materialTransparent ? 0.82 : 1,
        }}
      >
        <div
          className="absolute inset-0 mix-blend-soft-light opacity-85"
          style={{ background: materialGradient }}
        />
        {enchantEnabled && (
          <div
            className="absolute inset-0 opacity-45 mix-blend-screen"
            style={{ background: enchantGradient }}
          />
        )}
        <div
          className="relative w-4 h-4 border-[1.5px] border-[#0E0E10] rotate-45"
          style={{
            background: `linear-gradient(135deg, ${energyPrimary} 0%, ${energySecondary} 100%)`,
            boxShadow: `0 0 10px ${energyPrimary}`,
          }}
        />
      </div>
    </div>
  );
}

interface TesseractStudioModalProps {
  progression: PlayerProgressionStore;
  polygonBank: number;
  unseenKeys: Set<string>;
  lang: Language;
  t: (key: TranslationKey) => string;
  initialTab?: CubeStudioTab;
  onUpdateProgression: (patch: Partial<PlayerProgressionStore>) => void;
  onPurchaseCosmetic: (category: CosmeticCategory, id: string) => void;
  onAcknowledgeKeys: (keys: string[]) => void;
  onClose: () => void;
}

export function TesseractStudioModal({
  progression,
  polygonBank,
  unseenKeys,
  lang,
  t,
  initialTab = 'hue',
  onUpdateProgression,
  onPurchaseCosmetic,
  onAcknowledgeKeys,
  onClose,
}: TesseractStudioModalProps) {
  const [activeTab, setActiveTab] = useState<CubeStudioTab>(initialTab);
  const [peek3D, setPeek3D] = useState(false);

  const activeColor = getTesseractColorDef(progression.selectedTesseractColor);
  const activeMaterial = getTesseractMaterialDef(progression.selectedTesseractMaterial);
  const activeEnergy = getEnergyColorDef(progression.selectedEnergyColor);
  const activeEnchant = getEnchantmentColorDef(progression.selectedEnchantColor);
  const activeMapStyle = getMapStyleDef(progression.selectedMapStyle ?? 'default');

  const effectiveUnlockLevel = getCompatLevelForMissionTier(progression.missionTier ?? 0);

  const getSkinState = (
    category: CosmeticCategory,
    id: string,
    unlockLevel: number,
    isEquipped: boolean
  ): { state: PurchaseVisualState; cost: number; owned: boolean; levelMet: boolean } => {
    const owned = isCosmeticOwned(progression, category, id);
    const levelMet = owned || effectiveUnlockLevel >= unlockLevel;
    const cost = getCosmeticPolygonCost(category, id);
    if (owned) return { state: isEquipped ? 'equipped' : 'owned', cost: 0, owned: true, levelMet: true };
    if (!levelMet) return { state: 'locked', cost, owned: false, levelMet: false };
    return {
      state: polygonBank >= cost ? 'affordable' : 'unaffordable',
      cost,
      owned: false,
      levelMet: true,
    };
  };

  const tabStats = useMemo(() => {
    const countUnseen = (cat: Exclude<CosmeticCategory, 'style'>, ids: string[], levels: number[]) =>
      ids.reduce((acc, id, idx) => {
        if (effectiveUnlockLevel >= levels[idx] && unseenKeys.has(getUnlockKey(cat, id))) {
          return acc + 1;
        }
        return acc;
      }, 0);

    return {
      hueOwned: TESSERACT_COLORS.filter(
        (c) => effectiveUnlockLevel >= c.unlockLevel && isCosmeticOwned(progression, 'color', c.id)
      ).length,
      hueUnseen: countUnseen(
        'color',
        TESSERACT_COLORS.map((c) => c.id),
        TESSERACT_COLORS.map((c) => c.unlockLevel)
      ),
      matOwned: TESSERACT_MATERIALS.filter(
        (m) => effectiveUnlockLevel >= m.unlockLevel && isCosmeticOwned(progression, 'material', m.id)
      ).length,
      matUnseen: countUnseen(
        'material',
        TESSERACT_MATERIALS.map((m) => m.id),
        TESSERACT_MATERIALS.map((m) => m.unlockLevel)
      ),
      energyOwned: ENERGY_COLORS.filter(
        (e) => effectiveUnlockLevel >= e.unlockLevel && isCosmeticOwned(progression, 'energy', e.id)
      ).length,
      energyUnseen: countUnseen(
        'energy',
        ENERGY_COLORS.map((e) => e.id),
        ENERGY_COLORS.map((e) => e.unlockLevel)
      ),
      auraOwned: ENCHANTMENT_COLORS.filter((a) => isCosmeticOwned(progression, 'enchant', a.id)).length,
      auraUnseen: countUnseen(
        'enchant',
        ENCHANTMENT_COLORS.map((a) => a.id),
        ENCHANTMENT_COLORS.map((a) => a.unlockLevel)
      ),
      styleOwned: CUSTOM_MAP_STYLES.filter((s) => isCosmeticOwned(progression, 'style', s.id)).length,
    };
  }, [progression, unseenKeys, effectiveUnlockLevel]);

  const handleRandomize = () => {
    const colors = TESSERACT_COLORS.filter((c) => isCosmeticOwned(progression, 'color', c.id));
    const mats = TESSERACT_MATERIALS.filter((m) => isCosmeticOwned(progression, 'material', m.id));
    const energies = ENERGY_COLORS.filter((e) => isCosmeticOwned(progression, 'energy', e.id));
    const enchants = ENCHANTMENT_COLORS.filter((a) => isCosmeticOwned(progression, 'enchant', a.id));

    const pick = <T,>(arr: T[], fallback: T): T =>
      arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : fallback;

    const nextColor = pick(colors, activeColor);
    const nextMat = pick(mats, activeMaterial);
    const nextEnergy = pick(energies, activeEnergy);
    const nextEnchant = pick(enchants, activeEnchant);
    const enableEnchant = enchants.length > 0 && Math.random() < 0.72;

    gameAudio.playUiSelect();
    onUpdateProgression({
      selectedTesseractColor: nextColor.id,
      selectedTesseractMaterial: nextMat.id,
      selectedEnergyColor: nextEnergy.id,
      enchantEnabled: enableEnchant,
      selectedEnchantColor: nextEnchant.id,
    });
  };

  return (
    <motion.div
      key="cube-studio-backdrop"
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
      className={`fixed inset-0 z-40 flex items-end justify-center lg:items-center lg:justify-end ${
        peek3D ? 'bg-transparent pointer-events-none' : 'bg-[#0E0E10]/15'
      } safe-modal-backdrop lg:pr-7`}
      role="dialog"
      aria-modal="true"
      aria-label={t('cubeStudioTitle')}
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, x: 24, y: 12, scale: 0.975 }}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        exit={{ opacity: 0, x: 20, y: 10, scale: 0.98 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-auto w-full max-w-xl max-h-[92dvh] sm:max-h-[86dvh] lg:max-h-[88dvh] flex flex-col bg-[#F7F7F5] text-[#0E0E10] border-[3px] border-[#0E0E10] chromatic-plinth overflow-hidden"
      >
        <div className="h-2 w-full border-b-[2.5px] border-[#0E0E10] prism-spectrum-bar shrink-0" />

        {/* Studio Header */}
        <header className="px-3.5 sm:px-6 pt-2.5 sm:pt-3.5 pb-2 sm:pb-3 border-b-[2.5px] border-[#0E0E10] bg-[#ECECE8] space-y-2 sm:space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm sm:text-xl font-extrabold tracking-tight text-[#0E0E10] leading-tight chromatic-title">
                {t('cubeStudioTitle')}
              </h2>
              <p className="hidden xs:block text-[11px] font-mono text-[#52525B] leading-snug">
                {t('cubeStudioSub')}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <div
                data-polygon-wallet="true"
                className="h-10 px-2.5 bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] flex items-center gap-1.5 font-mono text-xs font-extrabold text-[#0E0E10] tabular-nums"
                title={t('miniTesseractsUnit')}
              >
                <PolygonResourceIcon size={13} animate={false} />
                <span>{formatPolygonAmount(polygonBank, lang)}</span>
              </div>
              <button
                type="button"
                onClick={handleRandomize}
                title={t('cubeRandomize')}
                className="h-10 px-2.5 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] active:translate-y-[1px] text-[11px] font-extrabold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Dices size={14} />
              </button>
              <button
                type="button"
                onClick={() => {
                  gameAudio.playUiClick();
                  setPeek3D((v) => !v);
                }}
                aria-pressed={peek3D}
                title={peek3D ? t('expandPanel') : t('peek3d')}
                className={`h-10 px-2.5 border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] text-[11px] font-mono font-extrabold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  peek3D ? 'bg-[#0E0E10] text-[#FFFFFF]' : 'bg-[#FFFFFF] hover:bg-[#F7F7F5] text-[#0E0E10]'
                }`}
              >
                <Eye size={14} />
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-10 h-10 bg-[#FFFFFF] hover:bg-[#0E0E10] hover:text-[#FFFFFF] border-[2.5px] border-[#0E0E10] shadow-[0_3px_0_#0E0E10] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <UiIcon kind="close" size={16} />
              </button>
            </div>
          </div>

          {/* Live Composite Specimen Readout */}
          <div className="bg-[#FFFFFF] border-2 border-[#0E0E10] p-2.5 flex items-center gap-3">
            <CubeSpecimenPreview
              hullCss={activeColor.css}
              materialGradient={activeMaterial.swatchGradient}
              materialTransparent={activeMaterial.transparent}
              energyPrimary={activeEnergy.palette.cssPrimary}
              energySecondary={activeEnergy.palette.cssSecondary}
              enchantEnabled={progression.enchantEnabled}
              enchantGradient={activeEnchant.swatchGradient}
            />
            <div className="min-w-0 flex-1 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
              <div className="truncate">
                <span className="font-mono text-[10px] text-[#52525B] mr-1">{t('cubeLayerHue')}:</span>
                <span className="font-extrabold text-[#0E0E10]">{activeColor.name}</span>
              </div>
              <div className="truncate">
                <span className="font-mono text-[10px] text-[#52525B] mr-1">{t('cubeLayerMat')}:</span>
                <span className="font-extrabold text-[#0E0E10]">{activeMaterial.name}</span>
              </div>
              <div className="truncate">
                <span className="font-mono text-[10px] text-[#52525B] mr-1">{t('cubeLayerEnergy')}:</span>
                <span className="font-extrabold text-[#0E0E10]">{activeEnergy.name}</span>
              </div>
              <div className="truncate">
                <span className="font-mono text-[10px] text-[#52525B] mr-1">{t('cubeLayerAura')}:</span>
                <span className="font-extrabold text-[#0E0E10]">
                  {progression.enchantEnabled ? activeEnchant.name : t('offState')}
                </span>
              </div>
            </div>
          </div>

          {/* 5-Layer Studio Tabs */}
          {!peek3D && (
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  {
                    id: 'hue' as CubeStudioTab,
                    label: t('cubeTabHue'),
                    count: `${tabStats.hueOwned}/${TESSERACT_COLORS.length}`,
                    unseen: tabStats.hueUnseen,
                  },
                  {
                    id: 'material' as CubeStudioTab,
                    label: t('cubeTabMaterial'),
                    count: `${tabStats.matOwned}/${TESSERACT_MATERIALS.length}`,
                    unseen: tabStats.matUnseen,
                  },
                  {
                    id: 'energy' as CubeStudioTab,
                    label: t('cubeTabEnergy'),
                    count: `${tabStats.energyOwned}/${ENERGY_COLORS.length}`,
                    unseen: tabStats.energyUnseen,
                  },
                  {
                    id: 'aura' as CubeStudioTab,
                    label: t('cubeTabAura'),
                    count: `${tabStats.auraOwned}/${ENCHANTMENT_COLORS.length}`,
                    unseen: tabStats.auraUnseen,
                  },
                  {
                    id: 'style' as CubeStudioTab,
                    label: lang === 'fr' ? 'Map' : 'Map',
                    count: `${tabStats.styleOwned}/${CUSTOM_MAP_STYLES.length}`,
                    unseen: 0,
                  },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      gameAudio.playUiClick();
                      setActiveTab(tab.id);
                    }}
                    className={`relative min-h-[42px] px-1.5 py-1.5 border-2 border-[#0E0E10] transition-colors flex flex-col items-center justify-center leading-tight whitespace-nowrap cursor-pointer ${
                      active
                        ? 'text-[#FFFFFF] shadow-[0_2px_0_#0E0E10]'
                        : 'bg-[#FFFFFF] hover:bg-[#F7F7F5] text-[#0E0E10] shadow-[0_2px_0_#0E0E10]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="cube-studio-tab"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 bg-[#0E0E10]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 text-[11px] font-extrabold">{tab.label}</span>
                    <span className={`relative z-10 text-[9px] font-mono tabular-nums ${active ? 'text-[#D4D4D8]' : 'text-[#52525B]'}`}>
                      {tab.count}
                    </span>
                    {tab.unseen > 0 && (
                      <NotifyBadge
                        count={tab.unseen}
                        tone="amber"
                        className="absolute -top-1.5 -right-1 z-20 h-[14px] min-w-[14px] px-1 text-[8px]"
                      />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </header>

        {/* Active Layer Workbench */}
        {!peek3D && (
          <ScrollArea className="flex-1 min-h-0" contentClassName="p-4 sm:p-5 space-y-4" fadeColor="#F7F7F5">
            <AnimatePresence mode="wait">
              {activeTab === 'hue' && (
                <motion.section
                  key="studio-hue"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#52525B]">
                    <span>{t('forgeSkinsTitle')}</span>
                    <span className="tabular-nums">{tabStats.hueOwned}/{TESSERACT_COLORS.length}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {TESSERACT_COLORS.map((c) => {
                      const active = progression.selectedTesseractColor === c.id;
                      const { state, cost, owned, levelMet } = getSkinState('color', c.id, c.unlockLevel, active);
                      const key = getUnlockKey('color', c.id);
                      const isUnseen = levelMet && unseenKeys.has(key);
                      const clickable = state === 'owned' || state === 'equipped' || state === 'affordable';
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={!clickable}
                          style={state === 'locked' ? LOCKED_HATCH_STYLE : undefined}
                          onClick={() => {
                            if (owned) {
                              gameAudio.playUiSelect();
                              onUpdateProgression({ selectedTesseractColor: c.id });
                              onAcknowledgeKeys([key]);
                            } else if (state === 'affordable') {
                              gameAudio.playUltimate();
                              onPurchaseCosmetic('color', c.id);
                              onAcknowledgeKeys([key]);
                            }
                          }}
                          className={`relative p-3 border-[2.5px] text-left flex flex-col gap-2.5 transition-all ${getPurchaseSurfaceClasses(state)}`}
                        >
                          {state === 'affordable' && (
                            <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                          )}
                          {isUnseen && (
                            <NotifyBadge label="NEW" tone="amber" className="absolute -top-2 -right-1.5 z-10" />
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`w-8 h-8 border-2 border-[#0E0E10] shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] ${
                                state === 'locked' ? 'grayscale opacity-60' : ''
                              }`}
                              style={{ backgroundColor: c.css }}
                            />
                            <PurchaseStateCornerGlyph state={state} unlockLevel={c.unlockLevel} />
                          </div>
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="text-xs font-extrabold leading-tight truncate text-[#0E0E10]">
                              {c.name}
                            </div>
                            {!owned && cost > 0 && (
                              <PolygonBadge
                                amount={cost}
                                variant={state === 'locked' ? 'locked' : state === 'affordable' ? 'affordable' : 'unaffordable'}
                                size="xs"
                                lang={lang}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              {activeTab === 'material' && (
                <motion.section
                  key="studio-material"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#52525B]">
                    <span>{t('forgeMaterialsTitle')}</span>
                    <span className="tabular-nums">{tabStats.matOwned}/{TESSERACT_MATERIALS.length}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {TESSERACT_MATERIALS.map((m) => {
                      const active = progression.selectedTesseractMaterial === m.id;
                      const { state, cost, owned, levelMet } = getSkinState('material', m.id, m.unlockLevel, active);
                      const key = getUnlockKey('material', m.id);
                      const isUnseen = levelMet && unseenKeys.has(key);
                      const clickable = state === 'owned' || state === 'equipped' || state === 'affordable';
                      return (
                        <button
                          key={m.id}
                          type="button"
                          disabled={!clickable}
                          style={state === 'locked' ? LOCKED_HATCH_STYLE : undefined}
                          onClick={() => {
                            if (owned) {
                              gameAudio.playUiSelect();
                              onUpdateProgression({ selectedTesseractMaterial: m.id });
                              onAcknowledgeKeys([key]);
                            } else if (state === 'affordable') {
                              gameAudio.playUltimate();
                              onPurchaseCosmetic('material', m.id);
                              onAcknowledgeKeys([key]);
                            }
                          }}
                          className={`relative p-3 border-[2.5px] text-left flex items-center justify-between gap-2.5 transition-all ${getPurchaseSurfaceClasses(state)}`}
                        >
                          {state === 'affordable' && (
                            <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                          )}
                          {isUnseen && (
                            <NotifyBadge label="NEW" tone="amber" className="absolute -top-2 -right-1.5 z-10" />
                          )}
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`relative w-10 h-10 border-2 border-[#0E0E10] shrink-0 overflow-hidden ${
                                state === 'locked' ? 'grayscale opacity-60' : ''
                              }`}
                              style={{ backgroundColor: activeColor.css }}
                            >
                              <span
                                className="absolute inset-0"
                                style={{ background: m.swatchGradient }}
                              />
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold truncate text-[#0E0E10]">
                                {m.name}
                              </div>
                              <div className="text-[10.5px] text-[#52525B] truncate mt-0.5">
                                {m.subtitle}
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <PurchaseStateCornerGlyph state={state} unlockLevel={m.unlockLevel} />
                            {!owned && cost > 0 && (
                              <PolygonBadge
                                amount={cost}
                                variant={state === 'locked' ? 'locked' : state === 'affordable' ? 'affordable' : 'unaffordable'}
                                size="xs"
                                lang={lang}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              {activeTab === 'energy' && (
                <motion.section
                  key="studio-energy"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono font-bold text-[#52525B]">
                    <span>{t('forgeEnergyTitle')}</span>
                    <span className="tabular-nums">{tabStats.energyOwned}/{ENERGY_COLORS.length}</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {ENERGY_COLORS.map((c) => {
                      const active = progression.selectedEnergyColor === c.id;
                      const { state, cost, owned, levelMet } = getSkinState('energy', c.id, c.unlockLevel, active);
                      const key = getUnlockKey('energy', c.id);
                      const isUnseen = levelMet && unseenKeys.has(key);
                      const clickable = state === 'owned' || state === 'equipped' || state === 'affordable';
                      return (
                        <button
                          key={c.id}
                          type="button"
                          disabled={!clickable}
                          style={state === 'locked' ? LOCKED_HATCH_STYLE : undefined}
                          onClick={() => {
                            if (owned) {
                              gameAudio.playUiSelect();
                              onUpdateProgression({ selectedEnergyColor: c.id });
                              onAcknowledgeKeys([key]);
                            } else if (state === 'affordable') {
                              gameAudio.playUltimate();
                              onPurchaseCosmetic('energy', c.id);
                              onAcknowledgeKeys([key]);
                            }
                          }}
                          className={`relative p-3 border-[2.5px] text-left flex flex-col gap-2.5 transition-all ${getPurchaseSurfaceClasses(state)}`}
                        >
                          {state === 'affordable' && (
                            <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                          )}
                          {isUnseen && (
                            <NotifyBadge label="NEW" tone="amber" className="absolute -top-2 -right-1.5 z-10" />
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`w-8 h-8 bg-[#0E0E10] border-2 border-[#0E0E10] flex items-center justify-center shrink-0 ${
                                state === 'locked' ? 'opacity-55' : ''
                              }`}
                            >
                              <span
                                className="w-4 h-4 rounded-full"
                                style={{
                                  background: `radial-gradient(circle, ${c.palette.cssPrimary} 0%, ${c.palette.cssSecondary} 100%)`,
                                  boxShadow: `0 0 8px ${c.palette.cssPrimary}`,
                                }}
                              />
                            </span>
                            <PurchaseStateCornerGlyph state={state} unlockLevel={c.unlockLevel} />
                          </div>
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="text-xs font-extrabold leading-tight truncate text-[#0E0E10]">
                              {c.name}
                            </div>
                            {!owned && cost > 0 && (
                              <PolygonBadge
                                amount={cost}
                                variant={state === 'locked' ? 'locked' : state === 'affordable' ? 'affordable' : 'unaffordable'}
                                size="xs"
                                lang={lang}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              {activeTab === 'aura' && (
                <motion.section
                  key="studio-aura"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  <div className="bg-[#FFFFFF] border-[2.5px] border-[#0E0E10] p-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0E0E10]">
                        <Sparkles size={14} className="text-[#7C3AED] shrink-0" />
                        <span>{t('forgeEnchantTitle')}</span>
                      </div>
                      <p className="text-[11px] text-[#52525B] mt-0.5 leading-snug">
                        {t('forgeEnchantDesc')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playUiClick();
                        onUpdateProgression({ enchantEnabled: !progression.enchantEnabled });
                      }}
                      aria-pressed={progression.enchantEnabled}
                      className={`min-h-[38px] px-3.5 border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] text-[11px] font-mono font-extrabold uppercase tracking-wider shrink-0 transition-colors cursor-pointer ${
                        progression.enchantEnabled
                          ? 'bg-[#7C3AED] text-[#FFFFFF]'
                          : 'bg-[#F4F4F5] hover:bg-[#E4E4E7] text-[#0E0E10]'
                      }`}
                    >
                      {progression.enchantEnabled ? t('activeState') : t('offState')}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {ENCHANTMENT_COLORS.map((ench) => {
                      const active =
                        progression.enchantEnabled &&
                        progression.selectedEnchantColor === ench.id;
                      const { state, cost, owned, levelMet } = getSkinState('enchant', ench.id, ench.unlockLevel, active);
                      const key = getUnlockKey('enchant', ench.id);
                      const isUnseen = levelMet && unseenKeys.has(key);
                      const clickable = state === 'owned' || state === 'equipped' || state === 'affordable';
                      return (
                        <button
                          key={ench.id}
                          type="button"
                          disabled={!clickable}
                          style={state === 'locked' ? LOCKED_HATCH_STYLE : undefined}
                          onClick={() => {
                            if (owned) {
                              gameAudio.playUiSelect();
                              onUpdateProgression({
                                enchantEnabled: true,
                                selectedEnchantColor: ench.id,
                              });
                              onAcknowledgeKeys([key]);
                            } else if (state === 'affordable') {
                              gameAudio.playUltimate();
                              onPurchaseCosmetic('enchant', ench.id);
                              onAcknowledgeKeys([key]);
                            }
                          }}
                          className={`relative p-3 border-[2.5px] text-left flex flex-col gap-2.5 transition-all ${getPurchaseSurfaceClasses(state)}`}
                        >
                          {state === 'affordable' && (
                            <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                          )}
                          {isUnseen && (
                            <NotifyBadge label="NEW" tone="amber" className="absolute -top-2 -right-1.5 z-10" />
                          )}
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`w-8 h-8 border-2 border-[#0E0E10] shrink-0 ${
                                owned ? 'enchant-swatch-glint' : state === 'locked' ? 'grayscale opacity-60' : ''
                              }`}
                              style={{ background: ench.swatchGradient }}
                            />
                            <PurchaseStateCornerGlyph state={state} unlockLevel={ench.unlockLevel} />
                          </div>
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="text-xs font-extrabold leading-tight truncate text-[#0E0E10]">
                              {ench.name}
                            </div>
                            {!owned && cost > 0 && (
                              <PolygonBadge
                                amount={cost}
                                variant={state === 'locked' ? 'locked' : state === 'affordable' ? 'affordable' : 'unaffordable'}
                                size="xs"
                                lang={lang}
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.section>
              )}

              {activeTab === 'style' && (
                <motion.section
                  key="studio-map-style"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-3"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#52525B] gap-2">
                    <span className="font-bold">
                      {lang === 'fr'
                        ? 'Styles de Map · Purement visuels'
                        : 'Map Styles · Purely visual'}
                    </span>
                    <span className="truncate">
                      {lang === 'fr' ? activeMapStyle.nameFr : activeMapStyle.nameEn}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {MAP_STYLES.map((style) => {
                      const isEquipped = (progression.selectedMapStyle ?? 'default') === style.id;
                      const { state, cost, owned } = getSkinState(
                        'style',
                        style.id,
                        style.unlockLevel,
                        isEquipped
                      );
                      const clickable = owned || state === 'affordable';
                      const name = lang === 'fr' ? style.nameFr : style.nameEn;
                      const desc = lang === 'fr' ? style.descFr : style.descEn;
                      const decor = lang === 'fr' ? style.decorLabelFr : style.decorLabelEn;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          disabled={!clickable}
                          onClick={() => {
                            if (owned) {
                              gameAudio.playUiSelect();
                              onUpdateProgression({ selectedMapStyle: style.id as MapStyleId });
                            } else if (state === 'affordable') {
                              gameAudio.playUltimate();
                              onPurchaseCosmetic('style', style.id);
                            }
                          }}
                          className={`relative p-2.5 border-[2.5px] text-left flex flex-col gap-2 transition-all ${getPurchaseSurfaceClasses(state)}`}
                        >
                          {state === 'affordable' && (
                            <span className="absolute inset-x-0 top-0 h-1 bg-[#FACC15]" aria-hidden="true" />
                          )}
                          <div
                            className="relative h-14 w-full border-2 border-[#0E0E10] overflow-hidden flex items-end justify-between p-1.5"
                            style={{ background: style.previewGradient }}
                          >
                            <div className="flex items-center gap-1">
                              {style.swatches.map((hex) => (
                                <span
                                  key={hex}
                                  className="w-3 h-3 border border-[#0E0E10]"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                            <PurchaseStateCornerGlyph state={state} unlockLevel={style.unlockLevel} />
                          </div>

                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-[#0E0E10] truncate">
                                {name}
                              </span>
                              {!owned && cost > 0 && (
                                <PolygonBadge
                                  amount={cost}
                                  variant={state === 'affordable' ? 'affordable' : 'unaffordable'}
                                  size="xs"
                                  lang={lang}
                                />
                              )}
                            </div>
                            <p className="text-[10.5px] leading-snug text-[#52525B] line-clamp-2">
                              {desc}
                            </p>
                            <div className="flex items-center justify-between text-[10px] font-mono text-[#3F3F46] pt-0.5 gap-2">
                              <span className="truncate">{decor}</span>
                              {state === 'locked' ? (
                                <span className="font-extrabold text-[#71717A] shrink-0">
                                  {lang === 'fr'
                                    ? `Palier ${getUnlockTierForLevel(style.unlockLevel)}`
                                    : `Tier ${getUnlockTierForLevel(style.unlockLevel)}`}
                                </span>
                              ) : style.isGiftable && !owned ? (
                                <span className="font-bold text-[#DC2626] shrink-0">
                                  {lang === 'fr' ? 'Offert · Libre' : 'Free · Unlocked'}
                                </span>
                              ) : getUnlockTierForLevel(style.unlockLevel) > 0 && !owned ? (
                                <span className="font-bold text-[#15803D] shrink-0">
                                  {lang === 'fr'
                                    ? `Palier ${getUnlockTierForLevel(style.unlockLevel)} ✓`
                                    : `Tier ${getUnlockTierForLevel(style.unlockLevel)} ✓`}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </motion.section>
              )}
            </AnimatePresence>
          </ScrollArea>
        )}
      </motion.div>
    </motion.div>
  );
}
