"use client";

import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { openFreeSessionModal } from "@/components/free-session-booking-widget";

export function FreeSessionTrigger() {
  return (
    <Button
      type="button"
      size="lg"
      className="bg-secondary text-primary hover:bg-secondary/90"
      onClick={() => openFreeSessionModal()}
    >
      Discuss Research Training
      <ArrowUpRight className="h-4 w-4" />
    </Button>
  );
}
