import Link from "next/link";

export function Logo() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2.5" aria-label="BRCA IIT Delhi home">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary font-serif text-lg font-bold text-amber shadow-sm dark:bg-plum">
        B
      </span>
      <span className="leading-none whitespace-nowrap">
        <span className="block font-serif text-lg font-bold tracking-wide">BRCA</span>
        <span className="block text-[10px] font-semibold tracking-[0.18em] text-muted-foreground uppercase">IIT Delhi</span>
      </span>
    </Link>
  );
}
