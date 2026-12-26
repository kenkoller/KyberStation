'use client';

// ─── Sidebar — IA reorganization (2026-04-27) ───────────────────────────────
//
// Single nav for the entire editor. Replaces the page-tabs in the header
// AND the DesignPanel's old pill bar. One ID space, one selection store
// entry (`uiStore.activeSection`).
//
// Layout: Gallery on top, then what one blade is (Design), what it does when
// you move (Reactivity), and what counts for the whole saber (Your saber).
// Where the row under the blade is on screen, its pages are left out here.
//
// Click a section → renders the matching panel in MainContent.tsx via the
// activeSection switch. Group headers toggle their own collapse state.
// modulationGated now lives on individual sections so siblings stay visible
// when Routing is hidden.

import Link from 'next/link';
import { useUIStore, type SectionId, type SidebarGroupId } from '@/stores/uiStore';
import { useAccessibilityStore } from '@/stores/accessibilityStore';
import { useBladeStore } from '@/stores/bladeStore';
import { useBoardProfile } from '@/hooks/useBoardProfile';
import { useOneStop } from '@/hooks/useOneStop';
import { canBoardModulate } from '@/lib/boardProfiles';
import { rowPages } from '@/lib/rowPages';
import { SECTION_HELP } from '@/lib/sectionHelp';

interface SectionDef {
  id: SectionId;
  /** When true, hide this section on boards that can't modulate.
   *  (Was previously a group-level flag; now per-section so REACTIVITY
   *  siblings stay visible when Routing is hidden.) */
  modulationGated?: boolean;
  /** When true, render a small magenta "BETA" chip after the label. */
  beta?: boolean;
  /** When true, hide unless the user has explicitly opted in via the
   *  `showCrystal` toggle in Settings. Used for experimental UI panels
   *  that aren't launch-ready. */
  crystalGated?: boolean;
  /** When true, hide this section on non-Proffie boards (Xenopixel,
   *  CFX, Golden Harvest). These boards don't support the ProffieOS
   *  layer compositor or full motion simulation. */
  proffieOnly?: boolean;
}

interface GroupDef {
  id: SidebarGroupId;
  label: string;
  sections: SectionDef[];
}

const GROUPS: GroupDef[] = [
  {
    id: 'design',
    label: 'Design',
    sections: [
      { id: 'blade-style' },
      { id: 'color' },
      { id: 'ignition-retraction' },
      { id: 'combat-effects' },
      { id: 'fine-tuning', proffieOnly: true },
      { id: 'layer-compositor', proffieOnly: true },
      { id: 'phases', proffieOnly: true },
      { id: 'template-tree', proffieOnly: true },
    ],
  },
  {
    id: 'reactivity',
    label: 'Reactivity',
    sections: [
      { id: 'reactions', proffieOnly: true },
      { id: 'routing', modulationGated: true },
      { id: 'motion-simulation', proffieOnly: true },
    ],
  },
  {
    id: 'saber',
    label: 'Your saber',
    sections: [
      { id: 'my-saber' },
      { id: 'hardware' },
      { id: 'hilt' },
      { id: 'gesture-controls' },
      { id: 'audio' },
      { id: 'output' },
      { id: 'my-crystal', crystalGated: true },
    ],
  },
];

interface SidebarProps {
  className?: string;
  style?: React.CSSProperties;
  /** The row under the blade is on screen, so its pages open from there. */
  withRow?: boolean;
}

export function Sidebar({ className, style, withRow = false }: SidebarProps) {
  const list = useOneStop<HTMLElement>('a, button', '[aria-current]');
  const activeSection = useUIStore((s) => s.activeSection);
  const setActiveSection = useUIStore((s) => s.setActiveSection);
  const sidebarGroupCollapsed = useUIStore((s) => s.sidebarGroupCollapsed);
  const toggleSidebarGroup = useUIStore((s) => s.toggleSidebarGroup);
  const boardId = useBoardProfile().boardId;
  const boardSupportsModulation = canBoardModulate(boardId);
  const showCrystal = useAccessibilityStore((s) => s.showCrystal);

  const isProffie = boardId.startsWith('proffie');
  const driven = useBladeStore((s) => Boolean(s.config.importedRawCode));
  const elsewhere = withRow ? rowPages({ proffie: isProffie, driven }) : [];

  // Filter modulation-gated, crystal-gated, and proffieOnly sections
  // out per-group; if a group ends up with zero visible sections
  // (won't happen with the v0.15 taxonomy since every group has at
  // least one always-visible section), hide it.
  const visibleGroups = GROUPS
    .map((g) => ({
      ...g,
      sections: g.sections.filter((s) => {
        if (elsewhere.includes(s.id)) return false;
        if (s.modulationGated && !boardSupportsModulation) return false;
        if (s.crystalGated && !showCrystal) return false;
        if (s.proffieOnly && !isProffie) return false;
        return true;
      }),
    }))
    .filter((g) => g.sections.length > 0);

  const handleSectionClick = (id: SectionId) => {
    setActiveSection(id);
  };

  return (
    <aside
      ref={list.ref}
      onKeyDown={list.onKeyDown}
      className={[
        'flex flex-col bg-bg-secondary/60 border-r border-border-subtle shrink-0 overflow-y-auto',
        className ?? '',
      ].join(' ')}
      role="navigation"
      aria-label="Editor sections"
      style={style}
    >
      {/* Top: Gallery link (route, not a section selection) */}
      <Link
        href="/gallery"
        data-help="gallery"
        className="px-3 py-2 text-ui-xs text-text-muted hover:text-text-secondary hover:bg-bg-deep/30 border-b border-border-subtle transition-colors"
      >
        My blades and gallery
      </Link>

      {/* Groups */}
      <ul className="flex-1 min-h-0 py-1">
        {visibleGroups.map((group) => {
          const collapsed = sidebarGroupCollapsed[group.id];
          return (
            <li key={group.id} className="mb-1">
              <button
                type="button"
                onClick={() => toggleSidebarGroup(group.id)}
                aria-expanded={!collapsed}
                data-help="page-group"
                className="w-full flex items-center justify-between px-3 py-1.5 text-ui-xs text-text-secondary hover:text-text-primary hover:bg-bg-deep/30 transition-colors phone:min-h-11 tablet:min-h-9"
              >
                <span>{group.label}</span>
                <span aria-hidden="true" className="text-text-muted text-ui-xs">
                  {collapsed ? '▸' : '▾'}
                </span>
              </button>
              {!collapsed && (
                <ul role="list" className="mt-0.5">
                  {group.sections.map((section) => {
                    const active = activeSection === section.id;
                    return (
                      <li key={section.id}>
                        <button
                          type="button"
                          onClick={() => handleSectionClick(section.id)}
                          aria-current={active ? 'true' : undefined}
                          data-help={`page:${section.id}`}
                          className={[
                            'w-full text-left pl-6 pr-3 py-1 text-ui-xs transition-colors phone:min-h-11 phone:text-ui-sm tablet:min-h-9',
                            active
                              ? 'text-accent bg-accent-dim border-l-2 border-accent'
                              : 'text-text-secondary hover:text-text-primary hover:bg-bg-deep/30 border-l-2 border-transparent',
                          ].join(' ')}
                        >
                          {SECTION_HELP[section.id].label}
                          {section.beta && (
                            <span
                              className="ml-1.5 text-ui-xs tracking-wider"
                              style={{ color: 'rgb(var(--status-magenta))' }}
                            >
                              BETA
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
