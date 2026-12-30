import type { ComponentProps } from 'react'
import { Popover as Primitive } from 'radix-ui'
import { cn } from '@/shared/lib/utils'

export const Popover = Primitive.Root
export const PopoverTrigger = Primitive.Trigger

export function PopoverContent({
  className,
  children,
  ...props
}: ComponentProps<typeof Primitive.Content>) {
  return (
    <Primitive.Portal>
      <Primitive.Content
        data-slot="popover-content"
        className={cn('outline-none', className)}
        {...props}
      >
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  )
}
