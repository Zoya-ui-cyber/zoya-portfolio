import Link from "next/link";

type HeaderProps = {
  /** 传入后才显示中 / EN 按钮；页面没有双语内容时不传。 */
  onToggleLanguage?: () => void;
};

export default function Header({ onToggleLanguage }: HeaderProps) {
  return (
    <header className="site-header">
      <Link href="/" className="site-logo">
        ZOYA YIN
      </Link>

      <nav className="site-nav">
        <Link href="/">WORK</Link>
        <Link href="/about">ABOUT</Link>

        {onToggleLanguage && (
          <button
            className="language-switch"
            type="button"
            onClick={onToggleLanguage}
          >
            中 / EN
          </button>
        )}
      </nav>
    </header>
  );
}
