import { MOBILE_TAB_ITEMS } from '../../constants'
import { LockGlyph } from '../shared/LockGlyph'
import type { MobileTabBarProps, TabGlyphProps } from '../../types/components'

// Glifos geométricos propios, sin librería de iconos — ver handoff_loc/05-movil.md.
// El peso de trazo (~1.6px) y el rombo de Aprendizaje son lo único que hay
// que conservar si algún día se reemplazan por una librería real.
function TabGlyph({ tab, active }: TabGlyphProps) {
  const stroke = active ? 'var(--hf-gold)' : 'var(--hf-muted-4)'
  const fill = stroke

  if (tab === 'inicio') {
    return (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
        <path d="M3 10.5 11 3.5l8 7V19H3Z" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="8.5" y="13" width="5" height="6" rx="1" fill={fill} />
      </svg>
    )
  }
  if (tab === 'aprendizaje') {
    return (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
        <rect x="4" y="4" width="14" height="14" rx="3" transform="rotate(45 11 11)" stroke={stroke} strokeWidth="1.6" />
        <circle cx="11" cy="11" r="2.5" fill={fill} />
      </svg>
    )
  }
  if (tab === 'pool-champ') {
    return (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
        <rect x="2.5" y="2.5" width="7" height="8.5" rx="1.8" stroke={stroke} strokeWidth="1.6" />
        <rect x="12.5" y="2.5" width="7" height="8.5" rx="1.8" stroke={stroke} strokeWidth="1.6" />
        <rect x="2.5" y="13" width="7" height="6.5" rx="1.8" stroke={stroke} strokeWidth="1.6" />
        <rect x="12.5" y="13" width="7" height="6.5" rx="1.8" fill={fill} />
      </svg>
    )
  }
  if (tab === 'torneos') {
    return (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
        <path d="M2.5 4.5h5v5h-5M2.5 12.5h5v5h-5M7.5 7h4v8h-4M11.5 11h4" stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
        <circle cx="18" cy="11" r="2.5" fill={fill} />
      </svg>
    )
  }
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden>
      <circle cx="11" cy="11" r="9" stroke={stroke} strokeWidth="1.6" />
      <circle cx="11" cy="11" r="4" fill={fill} />
    </svg>
  )
}

export function MobileTabBar({ activeTab, onTabChange, lockedTabs }: MobileTabBarProps) {
  return (
    <nav className="mobile-tabbar" role="tablist" aria-label="Navegación principal">
      {MOBILE_TAB_ITEMS.map((tab) => {
        const active = tab.key === activeTab
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            data-tour={tab.tour}
            className={active ? 'mobile-tab active' : 'mobile-tab'}
            onClick={() => onTabChange(tab.key)}
          >
            <span className="mobile-tab-glyph-wrap">
              <TabGlyph tab={tab.key} active={active} />
              {lockedTabs.includes(tab.key) && <LockGlyph className="mobile-tab-lock" />}
            </span>
            <span className="mobile-tab-label">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
