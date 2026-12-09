"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface LinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  className?: string
}

export function Link({ className, ...props }: LinkProps) {
  return (
    <a
      className={cn(
        "text-primary underline-offset-4 hover:underline",
        className
      )}
      {...props}
    />
  )
}
