import { useEffect, useMemo, useState } from 'react';
import {
  RUN_MODIFIERS,
  RUN_MODIFIER_ORDER,
  V4_CONTRACT_REROLL_COST,
  V4_CORE_ARCHETYPES,
  V4_CORE_MAX_LEVEL,
  V4_CORE_SYNTHESIS_COST,
  V4_MAX_CORE_INVENTORY,
  aggregateRunModifiers,
  claimV4Contract,
  convertPolygonsToShards,
  equipCore,
  getArenaVariantDef,
  getCoreEffectiveStats,
  getCoreSalvageValue,
  getCoreUpgradeCost,
  getPrismConverterStatus,
  rerollV4Contracts,
  salvageCore,
  synthesizeRandomCore,
  toggleRunModifier,
  unequipCore,
  upgradeCore,
  type V4CoreInstance,
  type V4CoreStatKey,
  type V4MetaStore,
} from '../game/v4Meta';
import { useTranslation, type Language } from '../game/i18n';
import type { AbilityRarity } from '../game/types';
import { getRarityChromeTint } from './ChromeTiltCard';
import { PolygonResourceIcon } from './AstralIcons';
import { WEAPON_DEFS } from '../game/catalog';
import { getWeaponBaseText } from '../game/weaponLocalization';
import { gameAudio } from '../game/sound';

export type V4HubTab = 'contracts' | 'cores' | 'calibration' | 'converter';

interface V4HubModalProps {
  isOpen: boolean;
  initialTab?: V4HubTab;
  onClose: () => void;
  v4Store: V4MetaStore;
  onUpdateV4Store: (next: V4MetaStore) => void;
  completedTier: number;
  availablePolygons?: number;
  onAwardPolygons: (amount: number) => void;
  onOpenRoadmap?: () => void;
  lang: Language;
}

const STAT_LABELS: Record<V4CoreStatKey, { fr: string; en: string; isRaw?: boolean }> = {
  damagePct: { fr: 'Dégâts', en: 'Damage' },
  areaPct: { fr: 'Zone', en: 'Area' },
  reloadPct: { fr: 'Cadence', en: 'Fire Rate' },
  projCountBonus: { fr: 'Projectiles', en: 'Projectiles', isRaw: true },
  moveSpeedPct: { fr: 'Vitesse', en: 'Move Speed' },
  critChanceBonus: { fr: 'Critique', en: 'Crit Chance' },
  magnetPct: { fr: 'Aimant', en: 'Magnet' },
  maxHpPct: { fr: 'PV Max', en: 'Max HP' },
};

const RARITY_LABELS: Record<AbilityRarity, { fr: string; en: string }> = {
  common: { fr: 'COMMUN', en: 'COMMON' },
  rare: { fr: 'RARE', en: 'RARE' },
  epic: { fr: 'ÉPIQUE', en: 'EPIC' },
  mythic: { fr: 'MYTHIQUE', en: 'MYTHIC' },
};

const MILESTONE_TIERS = [21, 22, 23, 24, 25, 26, 27, 28, 29, 30] as const;

function formatStatDelta(statKey: V4CoreStatKey, value: number, lang: Language): string {
  const meta = STAT_LABELS[statKey];
  const label = lang === 'fr' ? meta.fr : meta.en;
  const sign = value >= 0 ? '+' : '−';
  const abs = Math.abs(value);
  if (meta.isRaw) {
    return `${sign}${abs.toFixed(2)} ${label}`;
  }
  const pct = Math.round(abs * 100);
  return `${sign}${pct}% ${label}`;
}

export function PrismShardIcon({ className = 'w-3.5 h-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" className={className} aria-hidden="true">
      <polygon points="8,1 14,6 8,15 2,6" fill="#0284C7" stroke="#0E0E10" strokeWidth="1.4" strokeLinejoin="miter" />
      <polygon points="8,1 14,6 8,8" fill="#7DD3FC" />
      <polygon points="8,8 14,6 8,15" fill="#0369A1" opacity="0.6" />
    </svg>
  );
}

export function V4HubModal({
  isOpen,
  initialTab = 'contracts',
  onClose,
  v4Store,
  onUpdateV4Store,
  completedTier,
  availablePolygons = 0,
  onAwardPolygons,
  onOpenRoadmap,
  lang,
}: V4HubModalProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<V4HubTab>(initialTab);
  const [lastSynthesizedCore, setLastSynthesizedCore] = useState<V4CoreInstance | null>(null);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const converterStatus = useMemo(
    () => getPrismConverterStatus(v4Store),
    [v4Store],
  );

  const modAgg = useMemo(
    () => aggregateRunModifiers(v4Store.selectedRunModifierIds),
    [v4Store.selectedRunModifierIds],
  );

  const claimableContractsCount = useMemo(
    () => v4Store.contracts.active.filter((c) => !c.claimed && c.progress >= c.target).length,
    [v4Store.contracts.active],
  );

  const claimableMilestonesCount = useMemo(
    () =>
      MILESTONE_TIERS.filter(
        (tier) => completedTier >= tier && !v4Store.claimedShardMilestones.includes(tier),
      ).length,
    [completedTier, v4Store.claimedShardMilestones],
  );

  const equippedCount = useMemo(
    () => v4Store.equippedCoreIds.filter((id) => Boolean(id)).length,
    [v4Store.equippedCoreIds],
  );

  if (!isOpen) return null;

  const isFr = lang === 'fr';

  const handleClaimContract = (contractId: string) => {
    const res = claimV4Contract(v4Store, contractId);
    if (res.polygons > 0 || res.shards > 0) {
      gameAudio.playUiClick();
      if (res.polygons > 0) onAwardPolygons(res.polygons);
      onUpdateV4Store(res.nextStore);
    }
  };

  const handleRerollContracts = () => {
    const res = rerollV4Contracts(v4Store, V4_CONTRACT_REROLL_COST);
    if (res.ok) {
      gameAudio.playUiClick();
      onUpdateV4Store(res.nextStore);
    }
  };

  const handleEquipCore = (coreId: string, slotIndex: 0 | 1) => {
    gameAudio.playUiClick();
    onUpdateV4Store(equipCore(v4Store, coreId, slotIndex));
  };

  const handleUnequipCore = (slotIndex: 0 | 1) => {
    gameAudio.playUiClick();
    onUpdateV4Store(unequipCore(v4Store, slotIndex));
  };

  const handleUpgradeCore = (coreId: string) => {
    const next = upgradeCore(v4Store, coreId);
    if (next !== v4Store) {
      gameAudio.playUiClick();
      onUpdateV4Store(next);
    }
  };

  const handleSalvageCore = (coreId: string) => {
    const next = salvageCore(v4Store, coreId);
    if (next !== v4Store) {
      gameAudio.playUiClick();
      onUpdateV4Store(next);
    }
  };

  const handleToggleModifier = (id: (typeof RUN_MODIFIER_ORDER)[number]) => {
    gameAudio.playUiClick();
    onUpdateV4Store(toggleRunModifier(v4Store, id));
  };

  const renderCoreCard = (core: V4CoreInstance, slotContext: 'equipped' | 'inventory', slotIdx?: 0 | 1) => {
    const tint = getRarityChromeTint(core.rarity);
    const arch = V4_CORE_ARCHETYPES[core.archetypeId];
    const eff = getCoreEffectiveStats(core);
    const upgradeCost = getCoreUpgradeCost(core);
    const canUpgrade = upgradeCost !== null && v4Store.prismShards >= upgradeCost;
    const salvageValue = getCoreSalvageValue(core);
    const equippedSlot0 = v4Store.equippedCoreIds[0] === core.id;
    const equippedSlot1 = v4Store.equippedCoreIds[1] === core.id;

    return (
      <div
        key={`${slotContext}-${slotIdx ?? 'inv'}-${core.id}`}
        className="flex flex-col justify-between p-3 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] transition-transform"
        style={{ backgroundColor: tint.baseBg }}
      >
        <div>
          <div className="flex items-start justify-between gap-2 mb-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span
                  className="px-1.5 py-0.5 text-[9px] font-mono font-black tracking-wider border border-[#0E0E10]"
                  style={{ backgroundColor: tint.accent, color: '#FFFFFF' }}
                >
                  {RARITY_LABELS[core.rarity][lang]}
                </span>
                <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-[#0E0E10] text-[#FFFFFF] tabular-nums">
                  {t('v4CoreLevelPrefix')} {core.level}/{V4_CORE_MAX_LEVEL}
                </span>
              </div>
              <h4 className="mt-1.5 text-sm font-display font-black text-[#0E0E10] leading-tight truncate">
                {isFr ? arch.nameFr : arch.nameEn}
              </h4>
            </div>
            {slotContext === 'equipped' && slotIdx !== undefined && (
              <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-[#FFFFFF] text-[#0E0E10] border border-[#0E0E10] shrink-0">
                #{slotIdx + 1}
              </span>
            )}
          </div>

          <div className="space-y-1.5 my-2.5 text-[11px] font-mono font-bold">
            <div className="flex items-center justify-between px-2 py-1 bg-[#ECFDF5] border border-[#059669]/60 text-[#047857]">
              <span className="text-[9px] uppercase tracking-wider opacity-80">{t('v4CorePositiveLabel')}</span>
              <span className="tabular-nums font-black">{formatStatDelta(core.positiveStat, eff[core.positiveStat], lang)}</span>
            </div>
            <div className="flex items-center justify-between px-2 py-1 bg-[#FFFBEB] border border-[#D97706]/60 text-[#B45309]">
              <span className="text-[9px] uppercase tracking-wider opacity-80">{t('v4CoreTradeoffLabel')}</span>
              <span className="tabular-nums font-black">{formatStatDelta(core.tradeoffStat, eff[core.tradeoffStat], lang)}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-[#0E0E10]/20">
          {slotContext === 'equipped' && slotIdx !== undefined ? (
            <button
              type="button"
              onClick={() => handleUnequipCore(slotIdx)}
              className="flex-1 min-w-[78px] px-2 py-1.5 text-[10px] font-mono font-black uppercase bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer"
            >
              {t('v4CoreUnequip')}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleEquipCore(core.id, 0)}
                className={`flex-1 min-w-[54px] px-1.5 py-1.5 text-[10px] font-mono font-black uppercase border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer ${
                  equippedSlot0
                    ? 'bg-[#0E0E10] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
                }`}
              >
                {equippedSlot0 ? 'S1 ✓' : 'S1'}
              </button>
              <button
                type="button"
                onClick={() => handleEquipCore(core.id, 1)}
                className={`flex-1 min-w-[54px] px-1.5 py-1.5 text-[10px] font-mono font-black uppercase border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer ${
                  equippedSlot1
                    ? 'bg-[#0E0E10] text-[#FFFFFF]'
                    : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
                }`}
              >
                {equippedSlot1 ? 'S2 ✓' : 'S2'}
              </button>
            </>
          )}

          {upgradeCost !== null ? (
            <button
              type="button"
              disabled={!canUpgrade}
              onClick={() => handleUpgradeCore(core.id)}
              className={`flex-1 min-w-[84px] px-2 py-1.5 text-[10px] font-mono font-black uppercase border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] flex items-center justify-center gap-1 ${
                canUpgrade
                  ? 'bg-[#E0F2FE] hover:bg-[#BAE6FD] text-[#0369A1] cursor-pointer'
                  : 'bg-[#E4E4E7] text-[#71717A] opacity-70 cursor-not-allowed'
              }`}
            >
              <span>{t('v4CoreUpgrade')}</span>
              <span className="tabular-nums">{upgradeCost}</span>
            </button>
          ) : (
            <span className="px-2 py-1.5 text-[10px] font-mono font-black uppercase bg-[#0E0E10] text-[#FDE047] border border-[#0E0E10]">
              {t('v4CoreMaxLevel')}
            </span>
          )}

          {slotContext === 'inventory' && (
            <button
              type="button"
              onClick={() => handleSalvageCore(core.id)}
              className="px-2 py-1.5 text-[10px] font-mono font-black uppercase bg-[#FEE2E2] hover:bg-[#FECACA] text-[#991B1B] border border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer flex items-center gap-1"
              title={`${t('v4CoreSalvage')} (+${salvageValue})`}
            >
              <span>+{salvageValue}</span>
              <PrismShardIcon className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="safe-modal-backdrop fixed inset-0 z-[120] flex items-center justify-center bg-[#0E0E10]/75 p-2 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t('v4HubTitle')}
    >
      <div className="relative flex flex-col w-full max-w-4xl max-h-[92vh] bg-[#F7F7F5] border-[3px] border-[#0E0E10] shadow-[0_6px_0_#0E0E10] overflow-hidden">
        {/* Top prism accent bar */}
        <div className="h-1.5 w-full prism-spectrum-bar shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#FFFFFF] border-b-2 border-[#0E0E10] shrink-0">
          <div className="min-w-0">
            <h2 className="font-display font-black text-base sm:text-xl tracking-tight text-[#0E0E10] truncate">
              {t('v4HubTitle')}
            </h2>
            <p className="text-[11px] sm:text-xs font-medium text-[#52525B] truncate">
              {t('v4HubSubtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#E0F2FE] text-[#0369A1] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10]">
              <PrismShardIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono font-black text-xs sm:text-sm tabular-nums">
                {v4Store.prismShards.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 flex items-center justify-center bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] font-mono font-black text-sm cursor-pointer"
              aria-label={isFr ? 'Fermer' : 'Close'}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-x-2 divide-y sm:divide-y-0 divide-[#0E0E10] border-b-2 border-[#0E0E10] bg-[#FFFFFF] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('contracts')}
            className={`relative flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-display font-black uppercase tracking-wide transition-colors cursor-pointer ${
              activeTab === 'contracts'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span className="truncate">{t('v4TabContracts')}</span>
            {claimableContractsCount + claimableMilestonesCount > 0 && (
              <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-[#F59E0B] text-[#0E0E10] tabular-nums">
                {claimableContractsCount + claimableMilestonesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cores')}
            className={`relative flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-display font-black uppercase tracking-wide transition-colors cursor-pointer ${
              activeTab === 'cores'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span className="truncate">{t('v4TabCores')}</span>
            <span
              className={`px-1.5 py-0.5 text-[9px] font-mono font-black tabular-nums ${
                activeTab === 'cores' ? 'bg-[#E0F2FE] text-[#0369A1]' : 'bg-[#F4F4F5] text-[#0E0E10] border border-[#0E0E10]/30'
              }`}
            >
              {equippedCount}/2
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calibration')}
            className={`relative flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-display font-black uppercase tracking-wide transition-colors cursor-pointer ${
              activeTab === 'calibration'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span className="truncate">{t('v4TabCalibration')}</span>
            {v4Store.selectedRunModifierIds.length > 0 && (
              <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-[#D97706] text-[#FFFFFF] tabular-nums">
                {v4Store.selectedRunModifierIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('converter')}
            className={`relative flex items-center justify-center gap-1.5 px-2 py-2.5 text-[11px] sm:text-xs font-display font-black uppercase tracking-wide transition-colors cursor-pointer ${
              activeTab === 'converter'
                ? 'bg-[#0E0E10] text-[#FFFFFF]'
                : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10]'
            }`}
          >
            <span className="truncate">{t('v4TabConverter')}</span>
            {converterStatus.remaining > 0 && (
              <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-[#0284C7] text-[#FFFFFF] tabular-nums">
                {converterStatus.remaining}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="scroll-touch-y brutal-scroll flex-1 overflow-y-auto p-3 sm:p-5 space-y-5">
          <p className="text-xs font-semibold text-[#36363a]">
            {isFr ? 'Éclats, noyaux et contrats sont sauvegardés dans ce navigateur uniquement.' : 'Shards, cores and contracts are saved in this browser only.'}
          </p>
          {/* TAB 1: STÈLE DES CONTRATS */}
          {activeTab === 'contracts' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-black text-sm sm:text-base text-[#0E0E10]">
                    {t('v4ContractsTitle')}
                  </h3>
                  <p className="text-[11px] text-[#52525B]">{t('v4ContractsSubtitle')}</p>
                </div>
                <button
                  type="button"
                  disabled={v4Store.prismShards < V4_CONTRACT_REROLL_COST}
                  onClick={handleRerollContracts}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-mono font-black uppercase border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] ${
                    v4Store.prismShards >= V4_CONTRACT_REROLL_COST
                      ? 'bg-[#FFFFFF] hover:bg-[#E0F2FE] text-[#0E0E10] cursor-pointer'
                      : 'bg-[#E4E4E7] text-[#71717A] opacity-70 cursor-not-allowed'
                  }`}
                >
                  <span>{t('v4ContractReroll')}</span>
                  <span className="inline-flex items-center gap-0.5 px-1 py-0.5 bg-[#E0F2FE] text-[#0369A1] border border-[#0E0E10]/40 text-[9px] tabular-nums">
                    {V4_CONTRACT_REROLL_COST}
                    <PrismShardIcon className="w-2.5 h-2.5" />
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {v4Store.contracts.active.map((contract) => {
                  const pct = Math.min(100, Math.round((contract.progress / Math.max(1, contract.target)) * 100));
                  const canClaim = !contract.claimed && contract.progress >= contract.target;
                  const arenaVariant = contract.arenaId ? getArenaVariantDef(contract.arenaId) : null;

                  return (
                    <div
                      key={contract.id}
                      className={`flex flex-col justify-between p-3.5 border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10] ${
                        contract.claimed
                          ? 'bg-[#F4F4F5] opacity-75'
                          : canClaim
                            ? 'bg-[#FFFBEB]'
                            : 'bg-[#FFFFFF]'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5 flex-wrap mb-2">
                          <span className="px-1.5 py-0.5 text-[9px] font-mono font-black uppercase bg-[#0E0E10] text-[#FFFFFF]">
                            {({
  kills: ['Éliminations','Kills'], bosses: ['Boss','Bosses'], arena_kills: ['Arène','Arena'],
  survive_sec: ['Survie','Survival'], structures: ['Construction','Building'], weapon_damage: ['Dégâts','Damage'],
})[contract.metric][lang === 'fr' ? 0 : 1]}
                          </span>
                          {arenaVariant && (
                            <span
                              className="px-1.5 py-0.5 text-[9px] font-mono font-black text-[#FFFFFF] border border-[#0E0E10]"
                              style={{ backgroundColor: arenaVariant.colorHex }}
                            >
                              {isFr ? arenaVariant.nameFr : arenaVariant.nameEn}
                            </span>
                          )}
                          {contract.weaponId && (
                            <span className="px-1.5 py-0.5 text-[9px] font-mono font-black bg-[#FEF3C7] text-[#B45309] border border-[#B45309]">
                              {WEAPON_DEFS[contract.weaponId]
                                ? getWeaponBaseText(WEAPON_DEFS[contract.weaponId], lang).shortName
                                : contract.weaponId}
                            </span>
                          )}
                        </div>

                        <h4 className="font-display font-black text-sm text-[#0E0E10] leading-snug">
                          {isFr ? contract.titleFr : contract.titleEn}
                        </h4>

                        {/* Progress bar */}
                        <div className="mt-3">
                          <div className="flex items-center justify-between text-[10px] font-mono font-bold text-[#52525B] mb-1">
                            <span>{t('v4ContractProgress')}</span>
                            <span className="tabular-nums text-[#0E0E10]">
                              {contract.progress.toLocaleString()} / {contract.target.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-2.5 w-full bg-[#E4E4E7] border border-[#0E0E10] overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 ${
                                contract.claimed || canClaim ? 'bg-[#059669]' : 'bg-[#0284C7]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      </div>

                      <div className="mt-3 pt-2.5 border-t border-[#0E0E10]/15 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#FEF9C3] border border-[#0E0E10] text-[10px] font-mono font-black text-[#0E0E10] tabular-nums">
                            <PolygonResourceIcon size={12} />
                            +{contract.polygonReward.toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#E0F2FE] border border-[#0E0E10] text-[10px] font-mono font-black text-[#0369A1] tabular-nums">
                            <PrismShardIcon className="w-3 h-3" />
                            +{contract.shardReward}
                          </span>
                        </div>

                        {contract.claimed ? (
                          <span className="px-2 py-1 text-[10px] font-mono font-black uppercase bg-[#E4E4E7] text-[#52525B] border border-[#0E0E10]">
                            {t('v4ContractClaimed')}
                          </span>
                        ) : canClaim ? (
                          <button
                            type="button"
                            onClick={() => handleClaimContract(contract.id)}
                            className="px-2.5 py-1 text-[10px] font-mono font-black uppercase bg-[#F59E0B] hover:bg-[#D97706] text-[#0E0E10] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer"
                          >
                            {t('v4ContractClaim')}
                          </button>
                        ) : (
                          <span className="text-[10px] font-mono font-black text-[#71717A] tabular-nums">
                            {pct}%
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* T21–T30 Éclats Milestones now live inside the unified Tiers Roadmap */}
              <div className="pt-3 border-t-2 border-[#0E0E10] flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-display font-black text-xs sm:text-sm text-[#0E0E10] flex items-center gap-1.5">
                    <PrismShardIcon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('v4MilestonesTitle')}</span>
                  </h3>
                  <p className="text-[10.5px] text-[#52525B]">
                    {isFr
                      ? 'Les Éclats de palier T21–T30 se réclament directement dans la Feuille de route.'
                      : 'T21–T30 shard milestones are claimed directly inside the Tiers Roadmap.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] font-mono font-black px-2 py-1 bg-[#FFFFFF] border border-[#0E0E10] text-[#0E0E10] tabular-nums">
                    {claimableMilestonesCount > 0
                      ? `${claimableMilestonesCount} ${isFr ? 'à réclamer' : 'ready'}`
                      : `${isFr ? 'P.' : 'T.'}${completedTier}/30`}
                  </span>
                  {onOpenRoadmap && (
                    <button
                      type="button"
                      onClick={() => {
                        gameAudio.playUiSelect();
                        onClose();
                        onOpenRoadmap();
                      }}
                      className={`px-2.5 py-1 text-[10px] font-mono font-black uppercase border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer ${
                        claimableMilestonesCount > 0
                          ? 'bg-[#38BDF8] hover:bg-[#0EA5E9] text-[#0E0E10]'
                          : 'bg-[#FFFFFF] hover:bg-[#E0F2FE] text-[#0E0E10]'
                      }`}
                    >
                      {isFr ? 'Voir Paliers →' : 'View Tiers →'}
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {/* TAB 2: NOYAUX 4D */}
          {activeTab === 'cores' && (
            <>
              <div>
                <h3 className="font-display font-black text-sm sm:text-base text-[#0E0E10]">
                  {t('v4CoresTitle')}
                </h3>
                <p className="text-[11px] text-[#52525B]">{t('v4CoresSubtitle')}</p>
              </div>

              {/* 2 Equipped Slots */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {([0, 1] as const).map((slotIdx) => {
                  const equippedId = v4Store.equippedCoreIds[slotIdx];
                  const core = equippedId ? v4Store.cores.find((c) => c.id === equippedId) ?? null : null;
                  if (core) {
                    return renderCoreCard(core, 'equipped', slotIdx);
                  }
                  return (
                    <div
                      key={`empty-slot-${slotIdx}`}
                      className="flex flex-col items-center justify-center min-h-[120px] p-4 border-2 border-dashed border-[#0E0E10]/50 bg-[#FFFFFF]/60 text-[#71717A]"
                    >
                      <span className="text-[10px] font-mono font-black uppercase tracking-wider">
                        {t('v4CoreSlotLabel')} {slotIdx + 1}
                      </span>
                      <span className="mt-1 text-xs font-display font-bold">{t('v4CoreEmptySlot')}</span>
                    </div>
                  );
                })}
              </div>

              {/* Inventory */}
              <div className="pt-3 border-t-2 border-[#0E0E10]">
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="font-display font-black text-xs uppercase tracking-wider text-[#0E0E10]">
                    {isFr ? 'Réserve' : 'Inventory'} ({v4Store.cores.length})
                  </h4>
                </div>
                {v4Store.cores.length === 0 ? (
                  <div className="p-6 text-center bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_2px_0_#0E0E10]">
                    <p className="text-xs font-mono font-bold text-[#52525B]">
                      {t('v4CoreInventoryEmpty')}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {v4Store.cores.map((core) => renderCoreCard(core, 'inventory'))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 3: CALIBRAGE */}
          {activeTab === 'calibration' && (
            <>
              <div>
                <h3 className="font-display font-black text-sm sm:text-base text-[#0E0E10]">
                  {t('v4CalibrationTitle')}
                </h3>
                <p className="text-[11px] text-[#52525B]">{t('v4CalibrationSubtitle')}</p>
              </div>

              {/* Live Combined Multipliers Summary */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-[#FFFFFF] border-2 border-[#0E0E10] shadow-[0_3px_0_#0E0E10]">
                <div>
                  <div className="text-[10px] font-mono font-black uppercase text-[#991B1B] mb-1.5">
                    {t('v4CalibrationRiskLabel')} ({v4Store.selectedRunModifierIds.length} {t('v4CalibrationActiveCount')})
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono font-black tabular-nums">
                    <span className="px-1.5 py-0.5 bg-[#FEE2E2] text-[#991B1B] border border-[#0E0E10]">
                      ×{modAgg.enemyRateMult.toFixed(2)} {isFr ? 'Flux' : 'Rate'}
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#FEE2E2] text-[#991B1B] border border-[#0E0E10]">
                      ×{modAgg.enemyHpMult.toFixed(2)} HP
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#FEE2E2] text-[#991B1B] border border-[#0E0E10]">
                      +{Math.round(modAgg.eliteChanceBonus * 100)}% {isFr ? 'Élites' : 'Elites'}
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#FEE2E2] text-[#991B1B] border border-[#0E0E10]">
                      ×{modAgg.enemySpeedMult.toFixed(2)} {isFr ? 'Vitesse' : 'Speed'}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-mono font-black uppercase text-[#047857] mb-1.5">
                    {t('v4CalibrationRewardLabel')}
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-mono font-black tabular-nums">
                    <span className="px-1.5 py-0.5 bg-[#FEF9C3] text-[#0E0E10] border border-[#0E0E10]">
                      ×{modAgg.polygonMult.toFixed(2)} {isFr ? 'Polygones' : 'Polygons'}
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#E0F2FE] text-[#0369A1] border border-[#0E0E10]">
                      ×{modAgg.shardMult.toFixed(2)} {t('prismShardsShort')}
                    </span>
                    <span className="px-1.5 py-0.5 bg-[#ECFDF5] text-[#047857] border border-[#0E0E10]">
                      +{Math.round(modAgg.rareDropBonus * 100)}% Drop
                    </span>
                  </div>
                </div>
              </div>

              {/* Modifier Toggle Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {RUN_MODIFIER_ORDER.map((id) => {
                  const mod = RUN_MODIFIERS[id];
                  const active = v4Store.selectedRunModifierIds.includes(id);

                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => handleToggleModifier(id)}
                      className={`text-left p-3.5 border-2 border-[#0E0E10] active:translate-y-[1px] transition-all cursor-pointer ${
                        active
                          ? 'bg-[#0E0E10] text-[#FFFFFF] shadow-[0_3px_0_#D97706]'
                          : 'bg-[#FFFFFF] hover:bg-[#ECECE8] text-[#0E0E10] shadow-[0_3px_0_#0E0E10]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-display font-black text-sm">
                            {isFr ? mod.nameFr : mod.nameEn}
                          </div>
                          <p className={`text-[11px] mt-0.5 ${active ? 'text-[#D4D4D8]' : 'text-[#52525B]'}`}>
                            {isFr ? mod.descFr : mod.descEn}
                          </p>
                        </div>
                        <span
                          className={`px-1.5 py-0.5 text-[9px] font-mono font-black uppercase border shrink-0 ${
                            active
                              ? 'bg-[#F59E0B] text-[#0E0E10] border-[#F59E0B]'
                              : 'bg-[#F4F4F5] text-[#52525B] border-[#0E0E10]/40'
                          }`}
                        >
                          {lang === 'fr' ? (active ? 'Actif' : 'Inactif') : (active ? 'ON' : 'OFF')}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 mt-3 text-[9px] font-mono font-black tabular-nums">
                        <span
                          className={`px-1.5 py-0.5 border ${
                            active
                              ? 'bg-[#FEF9C3] text-[#0E0E10] border-[#FEF9C3]'
                              : 'bg-[#FEF9C3] text-[#0E0E10] border-[#0E0E10]'
                          }`}
                        >
                          ×{mod.polygonMult.toFixed(2)} Poly
                        </span>
                        <span
                          className={`px-1.5 py-0.5 border ${
                            active
                              ? 'bg-[#E0F2FE] text-[#0369A1] border-[#E0F2FE]'
                              : 'bg-[#E0F2FE] text-[#0369A1] border-[#0E0E10]'
                          }`}
                        >
                          ×{mod.shardMult.toFixed(2)} {t('prismShardsShort')}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 border ${
                            active
                              ? 'bg-[#ECFDF5] text-[#047857] border-[#ECFDF5]'
                              : 'bg-[#ECFDF5] text-[#047857] border-[#0E0E10]'
                          }`}
                        >
                          +{Math.round(mod.rareDropBonus * 100)}% Drop
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 4: CONVERTISSEUR DE PRISME */}
          {activeTab === 'converter' && (
            <>
              <div>
                <h3 className="font-display font-black text-sm sm:text-base text-[#0E0E10]">
                  {t('v4ConverterTitle')}
                </h3>
                <p className="text-[11px] text-[#52525B]">{t('v4ConverterSubtitle')}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Panel A: Polygons -> Prism Shards */}
                <div className="border-2 border-[#0E0E10] bg-[#FFFFFF] p-4 shadow-[0_3px_0_#0E0E10] flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-black uppercase tracking-wider text-[#52525B]">
                        {t('v4ConverterDailyLabel')}
                      </span>
                      <span className="px-1.5 py-0.5 border border-[#0E0E10] bg-[#E0F2FE] text-[#0369A1] font-mono text-[10px] font-black tabular-nums">
                        {converterStatus.usedToday}/{converterStatus.limit}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 py-1">
                      {Array.from({ length: converterStatus.limit }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-2.5 flex-1 border border-[#0E0E10] ${
                            i < converterStatus.usedToday ? 'bg-[#0284C7]' : 'bg-[#F4F4F5]'
                          }`}
                        />
                      ))}
                    </div>

                    <div className="flex items-center justify-center gap-3 py-3 border-y border-dashed border-[#0E0E10]/30">
                      <div className="flex items-center gap-1.5 font-mono text-sm font-black text-[#0E0E10] tabular-nums">
                        <PolygonResourceIcon className="w-4 h-4" />
                        <span>{converterStatus.nextPolygonCost.toLocaleString(isFr ? 'fr-FR' : 'en-US')}</span>
                      </div>
                      <span className="font-mono text-xs font-black text-[#52525B]">→</span>
                      <div className="flex items-center gap-1.5 font-mono text-sm font-black text-[#0284C7] tabular-nums">
                        <PrismShardIcon className="w-4 h-4" />
                        <span>+{converterStatus.shardsPerConversion}</span>
                      </div>
                    </div>

                    <div className="text-[10px] font-mono text-[#52525B] flex items-center justify-between">
                      <span>{isFr ? 'Disponible' : 'Available'}</span>
                      <span className="font-black text-[#0E0E10] tabular-nums">
                        {Math.floor(availablePolygons).toLocaleString(isFr ? 'fr-FR' : 'en-US')} Poly
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={converterStatus.remaining <= 0 || availablePolygons < converterStatus.nextPolygonCost}
                    onClick={() => {
                      const res = convertPolygonsToShards(v4Store, availablePolygons);
                      if (res.ok) {
                        onAwardPolygons(-res.polygonCost);
                        onUpdateV4Store(res.nextStore);
                        gameAudio.playUiClick();
                      }
                    }}
                    className={`w-full py-2.5 border-2 border-[#0E0E10] font-display font-black text-xs uppercase tracking-wider transition-colors ${
                      converterStatus.remaining > 0 && availablePolygons >= converterStatus.nextPolygonCost
                        ? 'bg-[#0284C7] hover:bg-[#0369A1] text-[#FFFFFF] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer'
                        : 'bg-[#E4E4E7] text-[#71717A] cursor-not-allowed'
                    }`}
                  >
                    {converterStatus.remaining <= 0 ? t('v4ConverterLimitReached') : t('v4ConverterConvertBtn')}
                  </button>
                </div>

                {/* Panel B: Shards -> Synthesize 4D Core */}
                <div className="border-2 border-[#0E0E10] bg-[#FFFFFF] p-4 shadow-[0_3px_0_#0E0E10] flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-black text-xs uppercase text-[#0E0E10]">
                        {t('v4ConverterSynthesizeTitle')}
                      </span>
                      <span className="px-1.5 py-0.5 border border-[#0E0E10] bg-[#F4F4F5] text-[#0E0E10] font-mono text-[10px] font-black tabular-nums">
                        {v4Store.cores.length}/{V4_MAX_CORE_INVENTORY}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#52525B] leading-snug">
                      {t('v4ConverterSynthesizeDesc')}
                    </p>

                    <div className="flex items-center justify-center gap-2 py-3 border-y border-dashed border-[#0E0E10]/30 font-mono text-sm font-black text-[#0284C7] tabular-nums">
                      <PrismShardIcon className="w-4 h-4" />
                      <span>{V4_CORE_SYNTHESIS_COST}</span>
                      <span className="text-[#52525B] text-xs">→</span>
                      <span className="text-[#0E0E10]">{isFr ? '1 Noyau 4D' : '1 4D Core'}</span>
                    </div>

                    {lastSynthesizedCore && (
                      <div className="p-2 border border-[#0E0E10] bg-[#F0F9FF] text-[10px] font-mono flex items-center justify-between gap-2">
                        <span className="font-black text-[#0E0E10] truncate">
                          {isFr
                            ? V4_CORE_ARCHETYPES[lastSynthesizedCore.archetypeId].nameFr
                            : V4_CORE_ARCHETYPES[lastSynthesizedCore.archetypeId].nameEn}
                        </span>
                        <span className="px-1.5 py-0.5 border border-[#0E0E10] bg-[#FFFFFF] font-black uppercase text-[9px] text-[#0369A1]">
                          {isFr
                            ? RARITY_LABELS[lastSynthesizedCore.rarity].fr
                            : RARITY_LABELS[lastSynthesizedCore.rarity].en}
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={
                      v4Store.prismShards < V4_CORE_SYNTHESIS_COST ||
                      v4Store.cores.length >= V4_MAX_CORE_INVENTORY
                    }
                    onClick={() => {
                      const res = synthesizeRandomCore(v4Store, completedTier);
                      if (res.ok && res.core) {
                        setLastSynthesizedCore(res.core);
                        onUpdateV4Store(res.nextStore);
                        gameAudio.playUiSelect();
                      }
                    }}
                    className={`w-full py-2.5 border-2 border-[#0E0E10] font-display font-black text-xs uppercase tracking-wider transition-colors ${
                      v4Store.prismShards >= V4_CORE_SYNTHESIS_COST &&
                      v4Store.cores.length < V4_MAX_CORE_INVENTORY
                        ? 'bg-[#0E0E10] hover:bg-[#27272A] text-[#FFFFFF] shadow-[0_2px_0_#0E0E10] active:translate-y-[1px] cursor-pointer'
                        : 'bg-[#E4E4E7] text-[#71717A] cursor-not-allowed'
                    }`}
                  >
                    {v4Store.cores.length >= V4_MAX_CORE_INVENTORY
                      ? t('v4ConverterInventoryFull')
                      : `${t('v4ConverterSynthesizeBtn')} (${V4_CORE_SYNTHESIS_COST})`}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
