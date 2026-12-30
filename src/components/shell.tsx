export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <div id="content">{children}</div>
    </>
  );
}
