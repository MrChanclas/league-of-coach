/** The landing's top bar, shared with the sign-in screen so both read as one site. */
export function LandingHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="landing-header landing-band">
      <a className="landing-brand" href="#">
        <img src="/loc-mark.svg" alt="" width={30} height={30} />
        <span>League of Coach</span>
      </a>
      {children && (
        <nav className="landing-header-actions" aria-label="Cuenta">
          {children}
        </nav>
      )}
    </header>
  )
}
