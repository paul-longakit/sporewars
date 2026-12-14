import React, { useState } from 'react';
import { soundEngine } from '../game/audio';
import {
  CASTLE_DEFENDER_STATS,
  MAX_BATCH_COLS,
  MAX_BATCH_ROWS,
  canUnlockNextBatch,
  getBatchUnlockCost,
  getExpandColsCost,
  getExpandRowsCost,
  getGlobalUpgradeCost,
  getTowerMageCost,
  getTowerMageStats,
  getWallArcherCost,
  getWallArcherStats,
} from '../game/config';
import type { SporewarsSave } from '../game/types';
import {
  CoinIconSvg,
  RibbonHeaderSvg,
  SpiritIconSvg,
  UpgradeIconSvg,
  UtilityIconSvg,
  type UpgradeIconKind,
} from './woodlandSvg';

interface UpgradesModalProps {
  save: SporewarsSave;
  selectedBatchIdx: number;
  onClose: () => void;
  onBuyWallArcher: () => void;
  onBuyTowerMage: () => void;
  onExpandRows: () => void;
  onExpandCols: () => void;
  onUnlockBatch: () => void;
  onBuyGlobal: (key: 'hpLevel' | 'atkLevel' | 'deployTimerLevel' | 'lootLevel') => void;
}

export const UpgradesModal: React.FC<UpgradesModalProps> = ({
  save,
  selectedBatchIdx,
  onClose,
  onBuyWallArcher,
  onBuyTowerMage,
  onExpandRows,
  onExpandCols,
  onUnlockBatch,
  onBuyGlobal,
}) => {
  const [tab, setTab] = useState<'castle' | 'grid' | 'global'>('castle');
  const activeBatch = save.batches[selectedBatchIdx] ?? save.batches[0];
  const budget = save.spirits + save.coins;

  const waLevel = save.castleUpgrades.wallArchers;
  const tmLevel = save.castleUpgrades.towerMages;
  const waStats = getWallArcherStats(waLevel);
  const tmStats = getTowerMageStats(tmLevel);
  const waCost = getWallArcherCost(waLevel);
  const tmCost = getTowerMageCost(tmLevel);
  const rowCost = getExpandRowsCost(activeBatch.rows);
  const colCost = getExpandColsCost(activeBatch.cols);
  const batchCost = getBatchUnlockCost(save.batches.length);
  const batchUnlockReady = canUnlockNextBatch(save.batches);
  const latestBatch = save.batches[save.batches.length - 1];

  const castleAffordable =
    (save.coins >= waCost ? 1 : 0) +
    (save.coins >= tmCost ? 1 : 0);

  const gridAffordable =
    (activeBatch.rows < MAX_BATCH_ROWS && save.coins >= rowCost ? 1 : 0) +
    (activeBatch.cols < MAX_BATCH_COLS && save.coins >= colCost ? 1 : 0) +
    (batchUnlockReady && save.coins >= batchCost ? 1 : 0);

  const globalBases = [30, 35, 45, 40];
  const globalKeys: Array<'hpLevel' | 'atkLevel' | 'deployTimerLevel' | 'lootLevel'> = [
    'hpLevel',
    'atkLevel',
    'deployTimerLevel',
    'lootLevel',
  ];
  const globalAffordable = globalKeys.filter(
    (k, i) => budget >= getGlobalUpgradeCost(save.globalUpgrades[k], globalBases[i])
  ).length;

  return (
    <div
      className="modal-backdrop"
      onClick={() => {
        soundEngine.play('ui_back');
        onClose();
      }}
    >
      <div
        className="wl-modal-frame"
        style={{ marginTop: 18 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wl-rivet" style={{ top: 10, left: 10 }} />
        <div className="wl-rivet" style={{ top: 10, right: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, left: 10 }} />
        <div className="wl-rivet" style={{ bottom: 10, right: 10 }} />

        <div
          style={{
            position: 'absolute',
            top: -26,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 2,
          }}
        >
          <RibbonHeaderSvg title="CASTLE UPGRADES" tone="crimson" width={310} height={46} />
        </div>

        <button
          className="wl-close-btn"
          aria-label="Close"
          onClick={() => {
            soundEngine.play('ui_back');
            onClose();
          }}
        >
          <UtilityIconSvg kind="close" size={18} />
        </button>

        <div className="wl-modal-body" style={{ paddingTop: 14 }}>
          {/* Folder Tabs + Inline Currency Pills */}
          <div className="wl-folder-tabs" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 6 }}>
              <button
                className={`wl-folder-tab ${tab === 'castle' ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  setTab('castle');
                }}
              >
                CASTLE
                {castleAffordable > 0 && <span className="wl-tab-badge">{castleAffordable}</span>}
              </button>

              <button
                className={`wl-folder-tab ${tab === 'grid' ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  setTab('grid');
                }}
              >
                GRID &amp; BATCHES
                {gridAffordable > 0 && <span className="wl-tab-badge">{gridAffordable}</span>}
              </button>

              <button
                className={`wl-folder-tab ${tab === 'global' ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.play('ui_confirm');
                  setTab('global');
                }}
              >
                GLOBAL
                {globalAffordable > 0 && <span className="wl-tab-badge">{globalAffordable}</span>}
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, paddingBottom: 6 }}>
              <div className="wl-pill" style={{ padding: '2px 8px 2px 5px', fontSize: 12 }}>
                <SpiritIconSvg size={15} />
                <span>{save.spirits}</span>
              </div>
              <div className="wl-pill" style={{ padding: '2px 8px 2px 5px', fontSize: 12 }}>
                <CoinIconSvg size={15} />
                <span>{save.coins}</span>
              </div>
            </div>
          </div>

          {/* Scrollable Upgrade Rows */}
          <div
            className="wl-scroll"
            style={{
              padding: 16,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              overflowY: 'auto',
            }}
          >
            {tab === 'castle' && (
              <>
                <UpgradeRow
                  icon="bow"
                  iconBg="linear-gradient(180deg, var(--wl-emerald-hi), var(--wl-emerald-lo))"
                  title={
                    waStats.count < CASTLE_DEFENDER_STATS.wallArcher.maxCount
                      ? `Wall Archer (${waStats.count}/${CASTLE_DEFENDER_STATS.wallArcher.maxCount})`
                      : `Wall Archers (6/6 · Power Lv.${waStats.upgradeTier + 1})`
                  }
                  desc={
                    waStats.count < CASTLE_DEFENDER_STATS.wallArcher.maxCount
                      ? `Hire rampart archer (${waStats.dmg} dmg). Cap 6, then upgrades power.`
                      : `Upgrades all 6 Wall Archers (+22% dmg, +6% speed · now ${waStats.dmg} dmg).`
                  }
                  pips={{ current: waStats.count, max: CASTLE_DEFENDER_STATS.wallArcher.maxCount }}
                  cost={waCost}
                  costLabel="C"
                  disabled={save.coins < waCost}
                  maxed={false}
                  onBuy={onBuyWallArcher}
                />
                <UpgradeRow
                  icon="staff"
                  iconBg="linear-gradient(180deg, var(--wl-violet-hi), var(--wl-violet-lo))"
                  title={
                    tmStats.count < CASTLE_DEFENDER_STATS.towerMage.maxCount
                      ? `Tower Mage (${tmStats.count}/${CASTLE_DEFENDER_STATS.towerMage.maxCount})`
                      : `Tower Mages (2/2 · Power Lv.${tmStats.upgradeTier + 1})`
                  }
                  desc={
                    tmStats.count < CASTLE_DEFENDER_STATS.towerMage.maxCount
                      ? `Station 1 mage per corner tower (North & South · ${tmStats.dmg} AoE dmg).`
                      : `Upgrades both corner Tower Mages (+25% dmg, +6% speed · now ${tmStats.dmg} dmg).`
                  }
                  pips={{ current: tmStats.count, max: CASTLE_DEFENDER_STATS.towerMage.maxCount }}
                  cost={tmCost}
                  costLabel="C"
                  disabled={save.coins < tmCost}
                  maxed={false}
                  onBuy={onBuyTowerMage}
                />
              </>
            )}

            {tab === 'grid' && (
              <>
                <UpgradeRow
                  icon="grid"
                  iconBg="linear-gradient(180deg, var(--wl-stone-hi), var(--wl-stone-lo))"
                  title={`Batch ${selectedBatchIdx + 1} Rows (${activeBatch.rows}/${MAX_BATCH_ROWS})`}
                  desc="Add +2 rows to the active courtyard batch."
                  cost={rowCost}
                  costLabel="C"
                  disabled={activeBatch.rows >= MAX_BATCH_ROWS || save.coins < rowCost}
                  maxed={activeBatch.rows >= MAX_BATCH_ROWS}
                  onBuy={onExpandRows}
                />
                <UpgradeRow
                  icon="grid"
                  iconBg="linear-gradient(180deg, var(--wl-timber-hi), var(--wl-timber-lo))"
                  title={`Batch ${selectedBatchIdx + 1} Columns (${activeBatch.cols}/${MAX_BATCH_COLS})`}
                  desc="Add +1 column to the active courtyard batch."
                  cost={colCost}
                  costLabel="C"
                  disabled={activeBatch.cols >= MAX_BATCH_COLS || save.coins < colCost}
                  maxed={activeBatch.cols >= MAX_BATCH_COLS}
                  onBuy={onExpandCols}
                />
                <UpgradeRow
                  icon="castle"
                  iconBg="linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber-lo))"
                  title={`Unlock Batch ${save.batches.length + 1} (${save.batches.length} active)`}
                  desc={
                    batchUnlockReady
                      ? 'Expands your inner-castle courtyard to the left (deploys every 10s).'
                      : `Requires Batch ${save.batches.length} maxed first (${latestBatch?.rows ?? 0}/${MAX_BATCH_ROWS} rows, ${latestBatch?.cols ?? 0}/${MAX_BATCH_COLS} cols).`
                  }
                  cost={batchCost}
                  costLabel="C"
                  disabled={!batchUnlockReady || save.coins < batchCost}
                  maxed={false}
                  onBuy={onUnlockBatch}
                />
              </>
            )}

            {tab === 'global' && (
              <>
                {(
                  [
                    {
                      key: 'hpLevel',
                      icon: 'heart',
                      iconBg: 'linear-gradient(180deg, var(--wl-crimson-hi), var(--wl-crimson-lo))',
                      title: `Mushroom Vitality (Lv ${save.globalUpgrades.hpLevel})`,
                      desc: '+12% Max HP for all mushroom units.',
                      base: 30,
                    },
                    {
                      key: 'atkLevel',
                      icon: 'sword',
                      iconBg: 'linear-gradient(180deg, var(--wl-amber-hi), var(--wl-amber-lo))',
                      title: `Spore Might (Lv ${save.globalUpgrades.atkLevel})`,
                      desc: '+12% Attack Damage for all mushroom units.',
                      base: 35,
                    },
                    {
                      key: 'deployTimerLevel',
                      icon: 'clock',
                      iconBg: 'linear-gradient(180deg, var(--wl-emerald-hi), var(--wl-emerald-lo))',
                      title: `Swift March (Lv ${save.globalUpgrades.deployTimerLevel})`,
                      desc: '-0.8s batch deploy interval (min 4.0s).',
                      base: 45,
                    },
                    {
                      key: 'lootLevel',
                      icon: 'coin',
                      iconBg: 'linear-gradient(180deg, var(--wl-timber-hi), var(--wl-timber-lo))',
                      title: `Bug Bounty (Lv ${save.globalUpgrades.lootLevel})`,
                      desc: '+15% Spore Coins dropped by defeated bugs.',
                      base: 40,
                    },
                  ] as const
                ).map((item) => {
                  const lvl = save.globalUpgrades[item.key];
                  const cost = getGlobalUpgradeCost(lvl, item.base);
                  return (
                    <UpgradeRow
                      key={item.key}
                      icon={item.icon}
                      iconBg={item.iconBg}
                      title={item.title}
                      desc={item.desc}
                      cost={cost}
                      costLabel="S/C"
                      disabled={budget < cost}
                      maxed={false}
                      onBuy={() => onBuyGlobal(item.key)}
                    />
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

const UpgradeRow: React.FC<{
  icon: UpgradeIconKind;
  iconBg: string;
  title: string;
  desc: string;
  pips?: { current: number; max: number };
  cost: number;
  costLabel: string;
  disabled: boolean;
  maxed: boolean;
  onBuy: () => void;
}> = ({ icon, iconBg, title, desc, pips, cost, costLabel, disabled, maxed, onBuy }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      padding: '10px 12px',
      borderRadius: 12,
      background: '#E9D6B0',
      border: '2px solid #A68B60',
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
      <div
        style={{
          width: 50,
          height: 50,
          borderRadius: 10,
          background: iconBg,
          border: '2.5px solid var(--wl-ink)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <UpgradeIconSvg kind={icon} size={32} />
      </div>

      <div style={{ minWidth: 0 }}>
        <div
          style={{
            fontFamily: 'var(--wl-font-display)',
            fontSize: 15,
            fontWeight: 800,
            color: 'var(--wl-ink)',
          }}
        >
          {title}
        </div>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--wl-timber-lo)', marginTop: 2 }}>
          {desc}
        </div>

        {pips && (
          <div style={{ display: 'flex', gap: 4, marginTop: 6 }}>
            {Array.from({ length: pips.max }, (_, idx) => (
              <span
                key={idx}
                style={{
                  width: 20,
                  height: 8,
                  borderRadius: 4,
                  background: idx < pips.current ? 'var(--wl-emerald)' : '#B5A07D',
                  border: '1.5px solid var(--wl-ink)',
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>

    <button
      className={`wl-btn ${maxed ? 'wl-btn-stone' : disabled ? 'wl-btn-stone' : 'wl-btn-amber'}`}
      onClick={onBuy}
      disabled={disabled}
      style={{ minWidth: 102, flexShrink: 0, fontSize: 14 }}
    >
      {maxed ? 'MAX' : `${cost} ${costLabel}`}
    </button>
  </div>
);
