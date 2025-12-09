import { Monitor, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useMobileView } from "@/lib/mobile-view";

export function MobileToggle() {
  const { isMobileView, toggleMobileView } = useMobileView();

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleMobileView}
          data-testid="button-mobile-toggle"
        >
          {isMobileView ? (
            <Monitor className="h-5 w-5" />
          ) : (
            <Smartphone className="h-5 w-5" />
          )}
          <span className="sr-only">
            {isMobileView ? "Switch to desktop view" : "Switch to mobile view"}
          </span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        <p>{isMobileView ? "Switch to desktop view" : "Switch to mobile view"}</p>
      </TooltipContent>
    </Tooltip>
  );
}
