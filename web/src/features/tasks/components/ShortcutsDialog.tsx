import { type RefObject, useRef } from 'react'
import { CircleHelpIcon } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { SHORTCUTS, shortcutsSetting } from '../useShortcuts'

export function ShortcutsDialog({
  open,
  onOpenChange,
  onTakeTour,
  returnFocus,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onTakeTour: () => void
  returnFocus?: RefObject<HTMLElement | null>
}) {
  // Focus starts on the heading: on the first control (the checkbox), a
  // Space right after "?" would turn every shortcut off.
  const title = useRef<HTMLHeadingElement>(null)
  const enabled = shortcutsSetting.use() === 'on'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus={title} finalFocus={returnFocus}>
        <DialogHeader>
          <DialogTitle ref={title} tabIndex={-1} className="outline-none">
            Keyboard shortcuts
          </DialogTitle>
          <DialogDescription>
            Work anywhere on the page, except while typing in a field.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 text-sm">
          {SHORTCUTS.map(({ keys, label }) => (
            <div key={label} className="contents">
              <dt>
                {keys.map((key) =>
                  // A range ("2 – 9"): the dash is text, not a key.
                  key === '–' ? (
                    <span key={key} className="text-muted-foreground px-1">
                      <span aria-hidden>–</span>
                      <span className="sr-only">to</span>
                    </span>
                  ) : (
                    <Kbd key={key}>{key}</Kbd>
                  ),
                )}
              </dt>
              <dd className="text-muted-foreground">{label}</dd>
            </div>
          ))}
        </dl>
        <Label className="mt-2 flex items-center gap-2 text-sm font-normal">
          <Checkbox
            checked={enabled}
            onCheckedChange={(checked) => shortcutsSetting.set(checked ? 'on' : 'off')}
          />
          Single-key shortcuts
        </Label>
        {!enabled && (
          <p className="text-muted-foreground text-sm">
            Off: the keyboard button in the header still opens this list.
          </p>
        )}
        <Button variant="link" className="justify-self-start px-0" onClick={onTakeTour}>
          <CircleHelpIcon aria-hidden />
          Take the tour
        </Button>
      </DialogContent>
    </Dialog>
  )
}
