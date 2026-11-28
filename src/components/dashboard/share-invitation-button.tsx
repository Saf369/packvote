"use client";

import { MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

function absoluteInviteUrl(path: string) {
  return `${window.location.origin}${path}`;
}

export function ShareInvitationButton({ path }: { path: string }) {
  async function handleShare() {
    const url = absoluteInviteUrl(path);
    try {
      if (navigator.share) {
        await navigator.share({
          title: "PackVote invitation",
          text: "Join my PackVote trip and help choose where we go.",
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast.success("Invitation link copied");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Couldn't share automatically", {
        description: "Copy the link manually instead.",
      });
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleShare}>
      <Share2 data-icon="inline-start" aria-hidden="true" />
      Share
    </Button>
  );
}

export function WhatsAppInvitationButton({ path }: { path: string }) {
  function handleShare() {
    const url = absoluteInviteUrl(path);
    const text = `Join my PackVote trip: ${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(text)}`,
      "_blank",
      "noopener,noreferrer",
    );
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={handleShare}>
      <MessageCircle data-icon="inline-start" aria-hidden="true" />
      WhatsApp
    </Button>
  );
}
