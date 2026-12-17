"use client";

import { usePathname } from "next/navigation";

import { BarOverlay } from "@/components/BarOverlay";
import { Cursor } from "@/components/Cursor/Cursor";
import { DynamicFavicon } from "@/components/DynamicFavicon";
import { SystemModeProvider } from "@/components/EasterEggs/SystemModeProvider";
import { Loader } from "@/components/Loader/Loader";
import { Navigation } from "@/components/Navigation";
import { PixelIconClicks } from "@/components/PixelIcon";
import { ResumeModeProvider } from "@/components/Resume/resumeMode";
import { ShapeOverlay } from "@/components/ShapeOverlay";
import { useLenis } from "@/hooks/useLenis";
import { isPortfolioRoute } from "@/lib/routes";

type ProvidersProps = {
  children: React.ReactNode;
};

export function Providers({ children }: ProvidersProps) {
  const pathname = usePathname();
  const isResume = pathname?.startsWith("/resume") ?? false;
  const onPortfolio = isPortfolioRoute(pathname);

  useLenis(onPortfolio && !isResume);

  return (
    <SystemModeProvider>
      <ResumeModeProvider>
        {onPortfolio ? (
          <>
            <ShapeOverlay />
            {!isResume ? (
              <>
                <BarOverlay />
                <Loader />
              </>
            ) : null}
            <Navigation />
            <Cursor />
            <DynamicFavicon />
          </>
        ) : null}
        <PixelIconClicks />
        {children}
      </ResumeModeProvider>
    </SystemModeProvider>
  );
}
