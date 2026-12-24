import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { CircleHelpIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Kbd } from '@/components/ui/kbd'
import { Label } from '@/components/ui/label'
import { SHORTCUTS, shortcutsSetting } from '../useShortcuts'

export function ShortcutsDialog({
  open,
  onOpenChange,
  onTakeTour,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onTakeTour: () => void
}) {
  const enabled = shortcutsSetting.use() === 'on'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Work anywhere on the page, except while typing in a field.
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-6 gap-y-2 text-sm">
          {SHORTCUTS.map(({ keys, label }) => (
            <div key={label} className="contents">
              <dt>
                {keys.map((key) => (
                  <Kbd key={key}>{key}</Kbd>
                ))}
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
