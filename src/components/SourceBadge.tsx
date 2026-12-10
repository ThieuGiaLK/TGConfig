import React from 'react';
import { CreatureDef, EngramDef, LootDropDef } from '../types/beacon';

interface SourceBadgeProps {
  isOfficial?: boolean;
  pack?: string | null;
  className?: string;
}

export function getSourceText(isOfficial?: boolean, pack?: string | null): string {
  if (isOfficial !== false) {
    return pack && !['Ark Official', 'Ark Prime'].includes(pack)
      ? `(Vanilla · ${pack})`
      : '(Vanilla)';
  }
  return `(Mod: ${pack || 'Custom'})`;
}

export const SourceBadge: React.FC<SourceBadgeProps> = ({ isOfficial, pack, className = '' }) => {
  const isVanilla = isOfficial !== false;
  if (isVanilla) {
    return (
      <span
        className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 shrink-0 ${className}`}
        title={pack ? `Vanilla (${pack})` : 'Vanilla'}
      >
        Vanilla
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-500/15 text-amber-300 border border-amber-500/35 shrink-0 max-w-[160px] truncate ${className}`}
      title={`Mod: ${pack || 'Custom'}`}
    >
      Mod: {pack || 'Custom'}
    </span>
  );
};

export function collectModNames(items: { isOfficial?: boolean; pack?: string | null }[]): string[] {
  const set = new Set<string>();
  for (const it of items) {
    if (it.isOfficial === false && it.pack) {
      set.add(it.pack);
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function matchesSourceFilter(
  item: { isOfficial?: boolean; pack?: string | null },
  filter: string
): boolean {
  if (filter === 'all') return true;
  if (filter === 'vanilla') return item.isOfficial !== false;
  if (filter === 'all_mods') return item.isOfficial === false;
  if (filter.startsWith('mod:')) {
    const modName = filter.slice(4);
    return item.isOfficial === false && (item.pack || '') === modName;
  }
  return true;
}

interface SourceFilterSelectProps {
  value: string;
  onChange: (value: string) => void;
  modNames: string[];
  className?: string;
}

export function parseExternalClass(raw: string, customLabel?: string): { cls: string; label: string } | null {
  const txt = raw.trim();
  if (!txt) return null;
  let cls = '';
  const bpMatch = txt.match(/\.([A-Za-z0-9_]+)(?:['"\s]|$)/);
  const summonMatch = txt.match(/(?:summon|gmsummon|giveitem)\s+["']?([A-Za-z0-9_]+)["']?/i);

  if (bpMatch) {
    cls = bpMatch[1];
  } else if (summonMatch) {
    cls = summonMatch[1];
  } else {
    cls = txt.replace(/^["']|["']$/g, '').split(/\s+/)[0];
  }

  if (!cls) return null;
  if (!cls.endsWith('_C')) cls += '_C';

  const autoLabel = cls
    .replace(/^DinoDropInventoryComponent_/i, '')
    .replace(/^PrimalItem(Resource|Armor|Weapon|Consumable|Structure|Skin|Ammo|Artifact|Trophy)?_/i, '')
    .replace(/_Character_BP_C$|_BP_C$|_C$/i, '')
    .replace(/_/g, ' ')
    .trim();

  return {
    cls,
    label: (customLabel && customLabel.trim()) || autoLabel || cls,
  };
}

export function resolveExternalEngram(
  raw: string,
  engrams: EngramDef[],
  customLabel?: string
): { found: boolean; engram?: EngramDef; cls: string; label: string; isOfficial?: boolean; pack?: string | null } | null {
  const parsed = parseExternalClass(raw, customLabel);
  if (!parsed) return null;
  const clsLower = parsed.cls.toLowerCase();
  const rawLower = raw.trim().toLowerCase();
  const match = engrams.find(
    (e) =>
      e.cls.toLowerCase() === clsLower ||
      (e.entry && e.entry.toLowerCase() === clsLower) ||
      (e.gfi && e.gfi.toLowerCase() === rawLower)
  );
  if (match) {
    return {
      found: true,
      engram: match,
      cls: match.cls,
      label: match.label,
      isOfficial: match.isOfficial,
      pack: match.pack,
    };
  }
  return { found: false, cls: parsed.cls, label: `${parsed.label} (Mã ngoài)` };
}

export function resolveExternalCreature(
  raw: string,
  creatures: CreatureDef[],
  customLabel?: string
): { found: boolean; creature?: CreatureDef; cls: string; label: string; isOfficial?: boolean; pack?: string | null } | null {
  const parsed = parseExternalClass(raw, customLabel);
  if (!parsed) return null;
  const clsLower = parsed.cls.toLowerCase();
  const rawLower = raw.trim().toLowerCase();
  const match = creatures.find(
    (c) => c.cls.toLowerCase() === clsLower || (c.tag && c.tag.toLowerCase() === rawLower)
  );
  if (match) {
    return {
      found: true,
      creature: match,
      cls: match.cls,
      label: match.label,
      isOfficial: match.isOfficial,
      pack: match.pack,
    };
  }
  return { found: false, cls: parsed.cls, label: `${parsed.label} (Mã ngoài)` };
}

export function resolveExternalDrop(
  raw: string,
  allDrops: LootDropDef[],
  allCreatures: CreatureDef[],
  customLabel?: string
): {
  foundDrop?: LootDropDef;
  foundCreature?: CreatureDef;
  cls: string;
  label: string;
} | null {
  const parsed = parseExternalClass(raw, customLabel);
  if (!parsed) return null;
  const clsLower = parsed.cls.toLowerCase();

  const dropMatch = allDrops.find((d) => d.cls.toLowerCase() === clsLower);
  if (dropMatch) {
    return { foundDrop: dropMatch, cls: dropMatch.cls, label: dropMatch.label };
  }

  const crMatch = allCreatures.find((c) => {
    if (c.cls.toLowerCase() === clsLower) return true;
    const baseToken = c.cls
      .replace(/_Character_BP(_C)?$/i, '')
      .replace(/_BP(_C)?$/i, '')
      .replace(/_C$/i, '');
    return clsLower === `dinodropinventorycomponent_${baseToken.toLowerCase()}_c`;
  });
  if (crMatch) {
    return { foundCreature: crMatch, cls: parsed.cls, label: crMatch.label };
  }

  return { cls: parsed.cls, label: parsed.label };
}

export const SourceFilterSelect: React.FC<SourceFilterSelectProps> = ({
  value,
  onChange,
  modNames,
  className = '',
}) => {
  return (
    <select
      className={`beacon-input text-xs ${className}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="all">Tất cả (Vanilla + Mod)</option>
      <option value="vanilla">Vanilla</option>
      {modNames.length > 0 && <option value="all_mods">Tất cả Mod ({modNames.length})</option>}
      {modNames.map((name) => (
        <option key={name} value={`mod:${name}`}>
          Mod: {name}
        </option>
      ))}
    </select>
  );
};
