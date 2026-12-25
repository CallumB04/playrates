import type { ComponentType, SVGProps } from "react";

export type IconComponent = ComponentType<
    SVGProps<SVGSVGElement> & { size?: number | string }
>;

// Platform and system marks live in platformIcons.tsx, alongside the brand
// marks that have to be inlined.
