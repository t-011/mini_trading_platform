import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 text-center">
      <div className="grid gap-4">
        <pre aria-hidden="true" className="font-mono text-xs text-muted-foreground">{"  _  _    ___   _  _\n | || |  / _ \\ | || |\n | || |_| | | || || |_\n |__   _| |_| ||__   _|\n    |_|  \\___/    |_|"}</pre>
        <h1 className="font-serif text-3xl tracking-tight">Nothing trades here.</h1>
        <Link href="/" className={buttonClasses("primary", "md", "justify-self-center")}>
          Back to the floor
        </Link>
      </div>
    </main>
  );
}
