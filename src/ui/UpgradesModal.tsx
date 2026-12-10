import React, { useState } from 'react';
import {
  CASTLE_DEFENDER_STATS,
  MAX_BATCH_COLS,
  MAX_BATCH_ROWS,
  getBatchUnlockCost,
  getExpandColsCost,
  getExpandRowsCost,
  getGlobalUpgradeCost,
  getTowerMageCost,
  getWallArcherCost,
} from '../game/config';
import type { SporewarsSave } from '../game/types';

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

  const waCost = getWallArcherCost(save.castleUpgrades.wallArchers);
  const tmCost = getTowerMageCost(save.castleUpgrades.towerMages);
  const rowCost = getExpandRowsCost(activeBatch.rows);
  const colCost = getExpandColsCost(activeBatch.cols);
  const batchCost = getBatchUnlockCost(save.batches.length);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          <div style={{ fontWeight: 700, fontSize: 16 }}>Castle & Army Upgrades</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 13, color: '#38bdf8' }}>● {save.spirits} Spirits</span>
            <span style={{ fontSize: 13, color: '#facc15' }}>● {save.coins} Coins</span>
            <button className="hud-btn" onClick={onClose} style={{ padding: '4px 10px' }}>
              ✕
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, padding: '10px 18px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <button className={`hud-btn ${tab === 'castle' ? 'active' : ''}`} onClick={() => setTab('castle')}>
            Castle Defenders
          </button>
          <button className={`hud-btn ${tab === 'grid' ? 'active' : ''}`} onClick={() => setTab('grid')}>
            Grid & Batches
          </button>
          <button className={`hud-btn ${tab === 'global' ? 'active' : ''}`} onClick={() => setTab('global')}>
            Global Upgrades
          </button>
        </div>

        <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto' }}>
          {tab === 'castle' && (
            <>
              <UpgradeRow
                title={`Wall Archer (${save.castleUpgrades.wallArchers}/${CASTLE_DEFENDER_STATS.wallArcher.maxCount})`}
                desc="Immortal rampart archer firing steady arrows."
                cost={waCost}
                costLabel="Coins"
                disabled={
                  save.castleUpgrades.wallArchers >= CASTLE_DEFENDER_STATS.wallArcher.maxCount ||
                  save.coins < waCost
                }
                maxed={save.castleUpgrades.wallArchers >= CASTLE_DEFENDER_STATS.wallArcher.maxCount}
                onBuy={onBuyWallArcher}
              />
              <UpgradeRow
                title={`Tower Mage (${save.castleUpgrades.towerMages}/${CASTLE_DEFENDER_STATS.towerMage.maxCount})`}
                desc="Immortal North/South tower mage casting long-range AoE bolts."
                cost={tmCost}
                costLabel="Coins"
                disabled={
                  save.castleUpgrades.towerMages >= CASTLE_DEFENDER_STATS.towerMage.maxCount ||
                  save.coins < tmCost
                }
                maxed={save.castleUpgrades.towerMages >= CASTLE_DEFENDER_STATS.towerMage.maxCount}
                onBuy={onBuyTowerMage}
              />
            </>
          )}

          {tab === 'grid' && (
            <>
              <UpgradeRow
                title={`Batch ${selectedBatchIdx + 1} Rows (${activeBatch.rows}/${MAX_BATCH_ROWS})`}
                desc="Add +2 rows to the active batch."
                cost={rowCost}
                costLabel="Coins"
                disabled={activeBatch.rows >= MAX_BATCH_ROWS || save.coins < rowCost}
                maxed={activeBatch.rows >= MAX_BATCH_ROWS}
                onBuy={onExpandRows}
              />
              <UpgradeRow
                title={`Batch ${selectedBatchIdx + 1} Columns (${activeBatch.cols}/${MAX_BATCH_COLS})`}
                desc="Add +1 column to the active batch."
                cost={colCost}
                costLabel="Coins"
                disabled={activeBatch.cols >= MAX_BATCH_COLS || save.coins < colCost}
                maxed={activeBatch.cols >= MAX_BATCH_COLS}
                onBuy={onExpandCols}
              />
              <UpgradeRow
                title={`Unlock Batch ${save.batches.length + 1} (${save.batches.length} active)`}
                desc="Expands your inner-castle courtyard & North wall to the left (deploys every 10s)."
                cost={batchCost}
                costLabel="Coins"
                disabled={save.coins < batchCost}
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
                    title: `Mushroom Vitality (Lv ${save.globalUpgrades.hpLevel})`,
                    desc: '+12% Max HP for all mushroom units.',
                    base: 30,
                  },
                  {
                    key: 'atkLevel',
                    title: `Spore Might (Lv ${save.globalUpgrades.atkLevel})`,
                    desc: '+12% Attack Damage for all mushroom units.',
                    base: 35,
                  },
                  {
                    key: 'deployTimerLevel',
                    title: `Swift March (Lv ${save.globalUpgrades.deployTimerLevel})`,
                    desc: '-0.8s batch deploy interval (min 4.0s).',
                    base: 45,
                  },
                  {
                    key: 'lootLevel',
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
                    title={item.title}
                    desc={item.desc}
                    cost={cost}
                    costLabel="Spirits/Coins"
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
  );
};

const UpgradeRow: React.FC<{
  title: string;
  desc: string;
  cost: number;
  costLabel: string;
  disabled: boolean;
  maxed: boolean;
  onBuy: () => void;
}> = ({ title, desc, cost, costLabel, disabled, maxed, onBuy }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      padding: '10px 14px',
      borderRadius: 12,
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.1)',
    }}
  >
    <div>
      <div style={{ fontWeight: 700, fontSize: 14 }}>{title}</div>
      <div style={{ fontSize: 12, color: '#b6c5ba', marginTop: 2 }}>{desc}</div>
    </div>
    <button className="hud-btn cta" onClick={onBuy} disabled={disabled} style={{ minWidth: 112 }}>
      {maxed ? 'MAX' : `${cost} ${costLabel}`}
    </button>
  </div>
);
