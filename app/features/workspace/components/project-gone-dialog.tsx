'use client';

import { Button } from '@/app/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/app/components/ui/dialog';

/**
 * Shown once the conversation's project has been cleaned up. It cannot be
 * dismissed: restarting is the only way on.
 */
export function ProjectGoneDialog({
  open,
  title,
  description,
  restartLabel,
  onRestart,
}: {
  open: boolean;
  title: string;
  description: string;
  restartLabel: string;
  onRestart: () => void;
}) {
  return (
    <Dialog open={open}>
      <DialogContent
        className="contact-dialog project-gone-dialog"
        overlayClassName="contact-dialog-overlay"
        showCloseButton={false}
        onEscapeKeyDown={(event: Event) => event.preventDefault()}
        onInteractOutside={(event: Event) => event.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogFooter className="contact-dialog-footer">
          <Button onClick={onRestart}>{restartLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
